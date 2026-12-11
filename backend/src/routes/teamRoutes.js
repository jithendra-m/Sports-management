const express = require('express');
const Team = require('../models/Team');
const Player = require('../models/Player');
const Match = require('../models/Match');
const { protect, requireManager, requireRole } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/ApiError');
const { broadcast, events } = require('../realtime');

const router = express.Router();

/** GET /api/teams/standings - points table (optionally filtered by sport) */
router.get(
  '/standings',
  asyncHandler(async (req, res) => {
    const query = req.query.sport ? { sport: req.query.sport } : {};
    const teams = await Team.find(query).select('name shortName logo color sport stats players');
    const standings = teams
      .map((t) => ({
        _id: t._id,
        name: t.name,
        shortName: t.shortName,
        logo: t.logo,
        color: t.color,
        sport: t.sport,
        playerCount: t.players.length,
        played: t.stats?.played || 0,
        won: t.stats?.won || 0,
        lost: t.stats?.lost || 0,
        drawn: t.stats?.drawn || 0,
        points: t.stats?.points || 0,
        nrr: t.stats?.nrr || 0,
        winRate: t.stats?.played ? Math.round(((t.stats.won || 0) / t.stats.played) * 100) : 0,
      }))
      .sort((a, b) => b.points - a.points || b.nrr - a.nrr || b.won - a.won);

    res.json({ success: true, standings });
  })
);

/** GET /api/teams - list all teams */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = {};
    if (req.query.sport) query.sport = req.query.sport;
    if (req.query.search) query.name = new RegExp(String(req.query.search), 'i');

    const teams = await Team.find(query)
      .populate('captain', 'name photo position')
      .populate('players', 'name photo position sport status basePrice soldPrice stats')
      .sort({ 'stats.points': -1, name: 1 });

    res.json({ success: true, count: teams.length, teams });
  })
);

/** GET /api/teams/:id */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const team = await Team.findById(req.params.id)
      .populate('captain', 'name photo position sport')
      .populate('players', 'name playerId photo position sport status basePrice soldPrice stats age country');
    if (!team) throw ApiError.notFound('Team not found');

    const matches = await Match.find({ $or: [{ teamA: team._id }, { teamB: team._id }] })
      .populate('teamA', 'name shortName logo color')
      .populate('teamB', 'name shortName logo color')
      .populate('tournament', 'name')
      .sort({ date: -1 })
      .limit(30);

    res.json({ success: true, team, matches });
  })
);

/** POST /api/teams */
router.post(
  '/',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const payload = { ...req.body };
    if (payload.budget !== undefined && payload.purseRemaining === undefined) {
      payload.purseRemaining = payload.budget;
    }
    const team = await Team.create(payload);
    broadcast(events.TEAM_UPDATE, { action: 'created', team });
    res.status(201).json({ success: true, team });
  })
);

/** PUT /api/teams/:id */
router.put(
  '/:id',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const payload = { ...req.body };
    delete payload.players;
    const team = await Team.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!team) throw ApiError.notFound('Team not found');
    broadcast(events.TEAM_UPDATE, { action: 'updated', team });
    res.json({ success: true, team });
  })
);

/** POST /api/teams/:id/players - add player to roster */
router.post(
  '/:id/players',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const { playerId } = req.body || {};
    const [team, player] = await Promise.all([Team.findById(req.params.id), Player.findById(playerId)]);
    if (!team) throw ApiError.notFound('Team not found');
    if (!player) throw ApiError.notFound('Player not found');

    if (!team.players.some((p) => String(p) === String(player._id))) team.players.push(player._id);
    await team.save();

    player.team = team._id;
    player.status = 'sold';
    await player.save();

    res.json({ success: true, team, player });
  })
);

/** DELETE /api/teams/:id/players/:playerId - remove player from roster */
router.delete(
  '/:id/players/:playerId',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const team = await Team.findByIdAndUpdate(
      req.params.id,
      { $pull: { players: req.params.playerId } },
      { new: true }
    );
    if (!team) throw ApiError.notFound('Team not found');
    await Player.findByIdAndUpdate(req.params.playerId, { team: null, status: 'available', soldPrice: 0 });
    res.json({ success: true, team });
  })
);

/** POST /api/teams/recalculate-stats - rebuild the points table from completed matches */
router.post(
  '/recalculate-stats',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const teams = await Team.find();
    const matches = await Match.find({ status: 'completed' });

    const table = new Map();
    teams.forEach((t) => table.set(String(t._id), { played: 0, won: 0, lost: 0, drawn: 0, points: 0, nrr: 0 }));

    matches.forEach((m) => {
      const a = table.get(String(m.teamA));
      const b = table.get(String(m.teamB));
      if (!a || !b) return;
      a.played += 1;
      b.played += 1;

      const runsA = (m.scoreA?.runs || 0) + (m.scoreA?.goals || 0) + (m.scoreA?.points || 0);
      const runsB = (m.scoreB?.runs || 0) + (m.scoreB?.goals || 0) + (m.scoreB?.points || 0);

      if (m.result?.winner) {
        const winnerIsA = String(m.result.winner) === String(m.teamA);
        if (winnerIsA) {
          a.won += 1;
          b.lost += 1;
          a.points += 2;
        } else {
          b.won += 1;
          a.lost += 1;
          b.points += 2;
        }
      } else {
        a.drawn += 1;
        b.drawn += 1;
        a.points += 1;
        b.points += 1;
      }

      a.nrr += (runsA - runsB) / 100;
      b.nrr += (runsB - runsA) / 100;
    });

    await Promise.all(
      teams.map((t) => {
        const s = table.get(String(t._id));
        t.stats.nrr = Number(s.nrr.toFixed(3));
        t.stats.played = s.played;
        t.stats.won = s.won;
        t.stats.lost = s.lost;
        t.stats.drawn = s.drawn;
        t.stats.points = s.points;
        return t.save();
      })
    );

    broadcast(events.TEAM_UPDATE, { action: 'standings-recalculated' });
    res.json({ success: true, message: 'Standings recalculated', teams: teams.length, matches: matches.length });
  })
);

/** DELETE /api/teams/:id - admin only */
router.delete(
  '/:id',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const team = await Team.findByIdAndDelete(req.params.id);
    if (!team) throw ApiError.notFound('Team not found');
    await Player.updateMany({ team: team._id }, { team: null, status: 'available', soldPrice: 0 });
    broadcast(events.TEAM_UPDATE, { action: 'deleted', teamId: team._id });
    res.json({ success: true, message: 'Team deleted', teamId: team._id });
  })
);

module.exports = router;
