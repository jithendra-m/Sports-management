const express = require('express');
const Player = require('../models/Player');
const Team = require('../models/Team');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const { ApiError, asyncHandler } = require('../utils/ApiError');

const router = express.Router();

/** GET /api/stats/overview - headline numbers + sport breakdown */
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const [players, teams, matches, tournaments] = await Promise.all([
      Player.countDocuments(),
      Team.countDocuments(),
      Match.countDocuments(),
      Tournament.countDocuments(),
    ]);

    const bySport = await Player.aggregate([
      { $group: { _id: '$sport', players: { $sum: 1 }, avgRating: { $avg: '$stats.rating' } } },
      { $sort: { players: -1 } },
    ]);

    const matchesByStatus = await Match.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);

    res.json({
      success: true,
      totals: { players, teams, matches, tournaments },
      bySport: bySport.map((s) => ({ sport: s._id, players: s.players, avgRating: Number((s.avgRating || 0).toFixed(2)) })),
      matchesByStatus: matchesByStatus.map((m) => ({ status: m._id, count: m.count })),
    });
  })
);

/** GET /api/stats/players - leaderboard, supports ?metric=runs|goals|points|rating&sport=&limit= */
router.get(
  '/players',
  asyncHandler(async (req, res) => {
    const limit = Math.min(50, Number(req.query.limit) || 20);
    const metric = ['runs', 'goals', 'wickets', 'points', 'rating', 'matches', 'wins', 'assists'].includes(
      req.query.metric
    )
      ? req.query.metric
      : 'points';

    const query = {};
    if (req.query.sport) query.sport = req.query.sport;

    const players = await Player.find(query)
      .populate('team', 'name shortName logo color')
      .sort({ [`stats.${metric}`]: -1 })
      .limit(limit);

    const leaderboard = players.map((p, index) => ({
      rank: index + 1,
      _id: p._id,
      playerId: p.playerId,
      name: p.name,
      photo: p.photo,
      sport: p.sport,
      position: p.position,
      country: p.country,
      team: p.team,
      stats: p.stats,
      value: p.stats?.[metric] ?? 0,
    }));

    res.json({ success: true, metric, leaderboard });
  })
);

/** GET /api/stats/teams - team performance chart data */
router.get(
  '/teams',
  asyncHandler(async (req, res) => {
    const teams = await Team.find().select('name shortName color logo sport stats players purseRemaining');
    res.json({
      success: true,
      teams: teams.map((t) => ({
        _id: t._id,
        name: t.name,
        shortName: t.shortName,
        color: t.color,
        logo: t.logo,
        sport: t.sport,
        players: t.players.length,
        purseRemaining: t.purseRemaining,
        played: t.stats?.played || 0,
        won: t.stats?.won || 0,
        lost: t.stats?.lost || 0,
        drawn: t.stats?.drawn || 0,
        points: t.stats?.points || 0,
        nrr: t.stats?.nrr || 0,
      })),
    });
  })
);

/** GET /api/stats/scoring - runs / goals trend over recent matches */
router.get(
  '/scoring',
  asyncHandler(async (req, res) => {
    const matches = await Match.find({ status: 'completed' })
      .populate('teamA', 'shortName name')
      .populate('teamB', 'shortName name')
      .sort({ date: 1 })
      .limit(30);

    const trend = matches.map((m) => ({
      match: m.matchCode,
      label: `${m.teamA?.shortName || 'T1'} v ${m.teamB?.shortName || 'T2'}`,
      date: m.date,
      sport: m.sport,
      scoreA: (m.scoreA?.runs || 0) + (m.scoreA?.goals || 0) + (m.scoreA?.points || 0),
      scoreB: (m.scoreB?.runs || 0) + (m.scoreB?.goals || 0) + (m.scoreB?.points || 0),
    }));

    res.json({ success: true, trend });
  })
);

/** GET /api/stats/players/:id - detailed statistical breakdown */
router.get(
  '/players/:id',
  asyncHandler(async (req, res) => {
    const player = await Player.findById(req.params.id).populate('team', 'name shortName logo color');
    if (!player) throw ApiError.notFound('Player not found');

    const matches = await Match.find({
      status: 'completed',
      $or: [{ teamA: player.team?._id }, { teamB: player.team?._id }],
    })
      .populate('teamA', 'name shortName')
      .populate('teamB', 'name shortName')
      .populate('tournament', 'name')
      .sort({ date: -1 })
      .limit(20);

    const s = player.stats || {};
    const played = s.matches || 0;

    res.json({
      success: true,
      player,
      derived: {
        winRate: played ? Math.round(((s.wins || 0) / played) * 100) : 0,
        lossRate: played ? Math.round(((s.losses || 0) / played) * 100) : 0,
        strikeRate: s.runs && played ? Number((s.runs / played).toFixed(1)) : 0,
      },
      timeline: matches.map((m) => {
        const isA = String(m.teamA?._id) === String(player.team?._id);
        return {
          matchCode: m.matchCode,
          date: m.date,
          tournament: m.tournament?.name || 'Friendly',
          opponent: isA ? m.teamB?.shortName : m.teamA?.shortName,
          won: m.result?.winner ? String(m.result.winner) === String(player.team?._id) : null,
        };
      }),
    });
  })
);

module.exports = router;
