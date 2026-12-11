const express = require('express');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const { protect, requireManager, requireRole } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/ApiError');

const router = express.Router();

/** GET /api/tournaments */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.sport) query.sport = req.query.sport;

    const tournaments = await Tournament.find(query)
      .populate('teams', 'name shortName logo color')
      .sort({ startDate: -1 });

    const withCounts = await Promise.all(
      tournaments.map(async (t) => {
        const matchCount = await Match.countDocuments({ tournament: t._id });
        return { ...t.toObject(), matchCount };
      })
    );

    res.json({ success: true, count: withCounts.length, tournaments: withCounts });
  })
);

/** GET /api/tournaments/:id */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const tournament = await Tournament.findById(req.params.id).populate('teams', 'name shortName logo color stats');
    if (!tournament) throw ApiError.notFound('Tournament not found');
    const matches = await Match.find({ tournament: tournament._id })
      .populate('teamA', 'name shortName logo color')
      .populate('teamB', 'name shortName logo color')
      .sort({ date: 1 });
    res.json({ success: true, tournament, matches });
  })
);

/** POST /api/tournaments */
router.post(
  '/',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const tournament = await Tournament.create(req.body);
    res.status(201).json({ success: true, tournament });
  })
);

/** PUT /api/tournaments/:id */
router.put(
  '/:id',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const tournament = await Tournament.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!tournament) throw ApiError.notFound('Tournament not found');
    res.json({ success: true, tournament });
  })
);

/** DELETE /api/tournaments/:id - admin only */
router.delete(
  '/:id',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const tournament = await Tournament.findByIdAndDelete(req.params.id);
    if (!tournament) throw ApiError.notFound('Tournament not found');
    res.json({ success: true, message: 'Tournament deleted' });
  })
);

module.exports = router;
