const express = require('express');
const Player = require('../models/Player');
const Team = require('../models/Team');
const Match = require('../models/Match');
const { protect, requireManager, requireRole } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/ApiError');
const { broadcast, events } = require('../realtime');

const router = express.Router();

const buildQuery = ({ search, sport, status, country, team, minPrice, maxPrice }) => {
  const query = {};
  if (search) {
    const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: rx }, { playerId: rx }, { country: rx }, { position: rx }, { previousTeam: rx }];
  }
  if (sport) query.sport = sport;
  if (status) query.status = status;
  if (country) query.country = country;
  if (team) query.team = team;
  if (minPrice || maxPrice) {
    query.basePrice = {};
    if (minPrice) query.basePrice.$gte = Number(minPrice);
    if (maxPrice) query.basePrice.$lte = Number(maxPrice);
  }
  return query;
};

/** GET /api/players - list with search / filter / pagination */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));
    const sortField = req.query.sort || 'createdAt';
    const sortDir = req.query.order === 'asc' ? 1 : -1;

    const query = buildQuery(req.query);
    const [players, total] = await Promise.all([
      Player.find(query)
        .populate('team', 'name shortName logo color')
        .sort({ [sortField]: sortDir })
        .skip((page - 1) * limit)
        .limit(limit),
      Player.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: players.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      players,
    });
  })
);

/** GET /api/players/meta/filters - values for filter dropdowns */
router.get(
  '/meta/filters',
  asyncHandler(async (req, res) => {
    const [sports, countries] = await Promise.all([
      Player.distinct('sport'),
      Player.distinct('country'),
    ]);
    res.json({ success: true, sports, countries });
  })
);

/** GET /api/players/top - leaderboard for the dashboard */
router.get(
  '/top',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Number(req.query.limit) || 5);
    const players = await Player.find({ status: { $in: ['sold', 'available'] } })
      .populate('team', 'name shortName logo color')
      .sort({ 'stats.rating': -1, 'stats.points': -1 })
      .limit(limit);
    res.json({ success: true, players });
  })
);

/** GET /api/players/:id */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const player = await Player.findById(req.params.id).populate('team', 'name shortName logo color coach city');
    if (!player) throw ApiError.notFound('Player not found');
    res.json({ success: true, player });
  })
);

/** GET /api/players/:id/history - performance history derived from completed matches */
router.get(
  '/:id/history',
  asyncHandler(async (req, res) => {
    const player = await Player.findById(req.params.id);
    if (!player) throw ApiError.notFound('Player not found');
    if (!player.team) return res.json({ success: true, history: [], summary: player.stats });

    const matches = await Match.find({
      status: 'completed',
      $or: [{ teamA: player.team }, { teamB: player.team }],
    })
      .populate('teamA', 'name shortName logo')
      .populate('teamB', 'name shortName logo')
      .populate('tournament', 'name sport')
      .sort({ date: -1 })
      .limit(20);

    const history = matches.map((m) => {
      const isA = String(m.teamA?._id) === String(player.team);
      const side = isA ? m.scoreA : m.scoreB;
      const other = isA ? m.scoreB : m.scoreA;
      const own = isA ? m.scoreA : m.scoreB;
      const won = m.result?.winner && String(m.result.winner) === String(player.team);
      return {
        matchId: m._id,
        matchCode: m.matchCode,
        tournament: m.tournament?.name || 'Friendly',
        opponent: isA ? m.teamB : m.teamA,
        date: m.date,
        sport: m.sport,
        scoreFor: side,
        scoreAgainst: other,
        result: won ? 'Won' : String(m.result?.winner) === '' ? 'Draw' : 'Lost',
        summary: m.result?.summary || '',
      };
    });

    res.json({ success: true, history, summary: player.stats });
  })
);

/** POST /api/players - create (admin/manager) */
router.post(
  '/',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const payload = { ...req.body };
    if (!payload.playerId) payload.playerId = await Player.nextPlayerId();
    if (!payload.stats) payload.stats = {};
    const player = await Player.create(payload);
    broadcast(events.PLAYER_UPDATE, { action: 'created', player });
    res.status(201).json({ success: true, player });
  })
);

/** POST /api/players/register - public player registration (needs admin approval) */
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, age, sport, position, country, previousTeam, basePrice } = req.body || {};
    if (!name || !age || !sport) throw ApiError.badRequest('Name, age and sport are required');
    const player = await Player.create({
      playerId: await Player.nextPlayerId(),
      name,
      age,
      sport,
      position,
      country,
      previousTeam,
      basePrice: Number(basePrice) || 0,
      status: 'pending',
    });
    broadcast(events.PLAYER_UPDATE, { action: 'registered', player });
    res.status(201).json({ success: true, player, message: 'Registration submitted for admin approval' });
  })
);

/** PUT /api/players/:id */
router.put(
  '/:id',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const payload = { ...req.body };
    delete payload.playerId;
    const player = await Player.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate('team', 'name shortName logo color');
    if (!player) throw ApiError.notFound('Player not found');
    broadcast(events.PLAYER_UPDATE, { action: 'updated', player });
    res.json({ success: true, player });
  })
);

/** POST /api/players/:id/assign - attach player to a team (auction result / admin action) */
router.post(
  '/:id/assign',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const { teamId, soldPrice } = req.body || {};
    const [player, team] = await Promise.all([Player.findById(req.params.id), Team.findById(teamId)]);
    if (!player) throw ApiError.notFound('Player not found');
    if (!team) throw ApiError.notFound('Team not found');

    player.team = team._id;
    player.status = 'sold';
    if (soldPrice !== undefined) player.soldPrice = Number(soldPrice);
    await player.save();

    if (!team.players.some((p) => String(p) === String(player._id))) {
      team.players.push(player._id);
      await team.save();
    }
    broadcast(events.PLAYER_UPDATE, { action: 'assigned', player });
    res.json({ success: true, player, team });
  })
);

/** PATCH /api/players/:id/status - approve / reject / release */
router.patch(
  '/:id/status',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const { status } = req.body || {};
    const allowed = ['pending', 'available', 'sold', 'unsold', 'rejected'];
    if (!allowed.includes(status)) throw ApiError.badRequest(`Status must be one of ${allowed.join(', ')}`);

    const player = await Player.findById(req.params.id);
    if (!player) throw ApiError.notFound('Player not found');

    player.status = status;
    if (['rejected', 'available'].includes(status)) {
      if (player.team) {
        await Team.findByIdAndUpdate(player.team, { $pull: { players: player._id } });
      }
      player.team = null;
      player.soldPrice = 0;
    }
    await player.save();

    broadcast(events.PLAYER_UPDATE, { action: 'status', player });
    res.json({ success: true, player });
  })
);

/** DELETE /api/players/:id - admin only */
router.delete(
  '/:id',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const player = await Player.findByIdAndDelete(req.params.id);
    if (!player) throw ApiError.notFound('Player not found');
    if (player.team) await Team.findByIdAndUpdate(player.team, { $pull: { players: player._id } });
    broadcast(events.PLAYER_UPDATE, { action: 'deleted', playerId: player._id });
    res.json({ success: true, message: 'Player deleted', playerId: player._id });
  })
);

module.exports = router;
