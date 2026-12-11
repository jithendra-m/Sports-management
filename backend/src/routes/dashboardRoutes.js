const express = require('express');
const Player = require('../models/Player');
const Team = require('../models/Team');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const Auction = require('../models/Auction');
const { asyncHandler } = require('../utils/ApiError');

const router = express.Router();

/** GET /api/dashboard/summary - everything the dashboard needs in one call */
router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const now = new Date();

    const [
      totalPlayers,
      totalTeams,
      totalMatches,
      upcomingCount,
      liveCount,
      pendingPlayers,
      totalTournaments,
      activeAuction,
    ] = await Promise.all([
      Player.countDocuments(),
      Team.countDocuments(),
      Match.countDocuments(),
      Match.countDocuments({ status: 'upcoming', date: { $gte: now } }),
      Match.countDocuments({ status: 'live' }),
      Player.countDocuments({ status: 'pending' }),
      Tournament.countDocuments(),
      Auction.findOne({ status: 'live' })
        .populate('currentPlayer', 'name photo sport position basePrice')
        .populate('currentBidder', 'name shortName logo color')
        .populate('participants', 'name shortName logo color purseRemaining budget'),
    ]);

    const [recentResults, upcomingMatches, topPlayers, upcomingTournaments, upcomingEvents, playerStatusBreakdown] =
      await Promise.all([
        Match.find({ status: 'completed' })
          .populate('teamA', 'name shortName logo color')
          .populate('teamB', 'name shortName logo color')
          .populate('result.winner', 'name shortName logo color')
          .populate('tournament', 'name')
          .sort({ date: -1 })
          .limit(5),
        Match.find({ status: 'upcoming', date: { $gte: now } })
          .populate('teamA', 'name shortName logo color')
          .populate('teamB', 'name shortName logo color')
          .populate('tournament', 'name')
          .sort({ date: 1 })
          .limit(5),
        Player.find({ 'stats.matches': { $gt: 0 } })
          .populate('team', 'name shortName logo color')
          .sort({ 'stats.rating': -1, 'stats.points': -1 })
          .limit(5),
        Tournament.find({ status: { $in: ['upcoming', 'ongoing'] } }).sort({ startDate: 1 }).limit(4),
        Match.find({ status: { $in: ['upcoming', 'live'] } })
          .populate('teamA', 'name shortName logo color')
          .populate('teamB', 'name shortName logo color')
          .sort({ date: 1 })
          .limit(6),
        Player.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      ]);

    const sportBreakdown = await Player.aggregate([
      { $group: { _id: '$sport', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const topTeams = await Team.find({ 'stats.played': { $gt: 0 } })
      .select('name shortName logo color stats')
      .sort({ 'stats.points': -1 })
      .limit(5);

    res.json({
      success: true,
      stats: {
        totalPlayers,
        totalTeams,
        totalMatches,
        upcomingMatches: upcomingCount,
        liveMatches: liveCount,
        pendingPlayers,
        totalTournaments,
      },
      recentResults,
      upcomingMatches,
      topPlayers,
      topTeams,
      upcomingTournaments,
      upcomingEvents,
      charts: {
        sportBreakdown: sportBreakdown.map((s) => ({ name: s._id, value: s.count })),
        playerStatus: playerStatusBreakdown.map((s) => ({ name: s._id, value: s.count })),
      },
      activeAuction: activeAuction || null,
    });
  })
);

/** GET /api/dashboard/reports - admin reporting widgets */
router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const [revenue, spendByTeam, mostExpensive] = await Promise.all([
      Player.aggregate([{ $match: { status: 'sold' } }, { $group: { _id: null, total: { $sum: '$soldPrice' } } }]),
      Team.find({ 'players.0': { $exists: true } })
        .select('name shortName color budget purseRemaining players')
        .sort({ budget: -1 }),
      Player.find({ status: 'sold' })
        .populate('team', 'name shortName logo color')
        .sort({ soldPrice: -1 })
        .limit(5),
    ]);

    res.json({
      success: true,
      totalAuctionSpend: revenue[0]?.total || 0,
      spendByTeam: spendByTeam.map((t) => ({
        _id: t._id,
        name: t.name,
        shortName: t.shortName,
        color: t.color,
        budget: t.budget,
        purseRemaining: t.purseRemaining,
        spent: t.budget - t.purseRemaining,
        players: t.players.length,
      })),
      mostExpensive,
    });
  })
);

module.exports = router;
