const express = require('express');
const Match = require('../models/Match');
const Team = require('../models/Team');
const { protect, requireManager, requireRole } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/ApiError');
const { emitMatch, broadcast, events } = require('../realtime');

const router = express.Router();

const POPULATE = [
  { path: 'teamA', select: 'name shortName logo color city' },
  { path: 'teamB', select: 'name shortName logo color city' },
  { path: 'tournament', select: 'name sport status' },
  { path: 'result.winner', select: 'name shortName logo color' },
  { path: 'result.manOfTheMatch', select: 'name photo position' },
];

/** GET /api/matches/live - ongoing matches */
router.get(
  '/live',
  asyncHandler(async (req, res) => {
    const matches = await Match.find({ status: 'live' }).populate(POPULATE).sort({ date: 1 });
    res.json({ success: true, count: matches.length, matches });
  })
);

/** GET /api/matches/upcoming */
router.get(
  '/upcoming',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Number(req.query.limit) || 5);
    const matches = await Match.find({ status: 'upcoming', date: { $gte: new Date(Date.now() - 864e5) } })
      .populate(POPULATE)
      .sort({ date: 1 })
      .limit(limit);
    res.json({ success: true, matches });
  })
);

/** GET /api/matches/recent - last completed matches */
router.get(
  '/recent',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Number(req.query.limit) || 5);
    const matches = await Match.find({ status: 'completed' }).populate(POPULATE).sort({ date: -1 }).limit(limit);
    res.json({ success: true, matches });
  })
);

/** GET /api/matches - list with filters */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Number(req.query.limit) || 10);
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.sport) query.sport = req.query.sport;
    if (req.query.tournament) query.tournament = req.query.tournament;
    if (req.query.team) query.$or = [{ teamA: req.query.team }, { teamB: req.query.team }];

    const [matches, total] = await Promise.all([
      Match.find(query)
        .populate(POPULATE)
        .sort({ date: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Match.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: matches.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      matches,
    });
  })
);

/** GET /api/matches/:id */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const match = await Match.findById(req.params.id)
      .populate(POPULATE)
      .populate('commentary.team', 'name shortName color')
      .populate('innings.team', 'name shortName logo');
    if (!match) throw ApiError.notFound('Match not found');
    res.json({ success: true, match });
  })
);

/** POST /api/matches - schedule a new match */
router.post(
  '/',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const { teamA, teamB } = req.body || {};
    if (!teamA || !teamB) throw ApiError.badRequest('Both teams are required');
    if (String(teamA) === String(teamB)) throw ApiError.badRequest('A team cannot play itself');

    const [a, b] = await Promise.all([Team.findById(teamA), Team.findById(teamB)]);
    if (!a || !b) throw ApiError.notFound('One of the selected teams does not exist');

    const match = await Match.create({
      ...req.body,
      matchCode: await Match.nextMatchCode(),
      title: req.body.title || `${a.name} vs ${b.name}`,
    });

    const populated = await Match.findById(match._id).populate(POPULATE);
    broadcast(events.MATCH_CREATED, populated);
    res.status(201).json({ success: true, match: populated });
  })
);

/** PUT /api/matches/:id - edit details */
router.put(
  '/:id',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const payload = { ...req.body };
    delete payload.matchCode;
    const match = await Match.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true }).populate(
      POPULATE
    );
    if (!match) throw ApiError.notFound('Match not found');
    emitMatch(match._id, events.MATCH_UPDATE, match);
    res.json({ success: true, match });
  })
);

/** PATCH /api/matches/:id/score - live score updates (pushes over Socket.IO) */
router.patch(
  '/:id/score',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const match = await Match.findById(req.params.id);
    if (!match) throw ApiError.notFound('Match not found');

    const { scoreA, scoreB, live, status, result } = req.body || {};
    if (scoreA) Object.assign(match.scoreA, scoreA);
    if (scoreB) Object.assign(match.scoreB, scoreB);
    if (live) Object.assign(match.live, live, { updatedAt: new Date() });
    if (status) match.status = status;
    if (result) Object.assign(match.result, result);
    if (match.status === 'live') match.live.updatedAt = new Date();

    await match.save();
    const populated = await Match.findById(match._id).populate(POPULATE);
    emitMatch(match._id, events.MATCH_UPDATE, populated);
    res.json({ success: true, match: populated });
  })
);

/** POST /api/matches/:id/commentary - append a commentary line */
router.post(
  '/:id/commentary',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const { text, type = 'info', over = '', minute = '', team = null } = req.body || {};
    if (!text) throw ApiError.badRequest('Commentary text is required');

    const match = await Match.findById(req.params.id);
    if (!match) throw ApiError.notFound('Match not found');

    match.commentary.unshift({ text, type, over, minute, team, createdAt: new Date() });
    match.commentary = match.commentary.slice(0, 200);
    match.live.updatedAt = new Date();
    await match.save();

    const entry = match.commentary[0];
    emitMatch(match._id, events.COMMENTARY_NEW, { matchId: match._id, entry });
    res.status(201).json({ success: true, entry });
  })
);

/** POST /api/matches/:id/start|end shortcuts */
router.post(
  '/:id/start',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const match = await Match.findByIdAndUpdate(
      req.params.id,
      { status: 'live', 'live.updatedAt': new Date() },
      { new: true }
    ).populate(POPULATE);
    if (!match) throw ApiError.notFound('Match not found');
    emitMatch(match._id, events.MATCH_UPDATE, match);
    res.json({ success: true, match });
  })
);

router.post(
  '/:id/end',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const match = await Match.findByIdAndUpdate(req.params.id, { status: 'completed' }, { new: true }).populate(
      POPULATE
    );
    if (!match) throw ApiError.notFound('Match not found');
    emitMatch(match._id, events.MATCH_UPDATE, match);
    res.json({ success: true, match });
  })
);

/** DELETE /api/matches/:id - admin only */
router.delete(
  '/:id',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const match = await Match.findByIdAndDelete(req.params.id);
    if (!match) throw ApiError.notFound('Match not found');
    broadcast(events.MATCH_UPDATE, { action: 'deleted', matchId: match._id });
    res.json({ success: true, message: 'Match deleted' });
  })
);

module.exports = router;
