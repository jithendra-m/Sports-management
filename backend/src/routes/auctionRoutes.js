const express = require('express');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Player = require('../models/Player');
const Team = require('../models/Team');
const { protect, requireManager, requireRole } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/ApiError');
const { emitAuction, events } = require('../realtime');

const router = express.Router();

const POPULATE = [
  { path: 'participants', select: 'name shortName logo color budget purseRemaining' },
  { path: 'currentPlayer', select: 'name playerId photo sport position country basePrice stats' },
  { path: 'currentBidder', select: 'name shortName logo color purseRemaining' },
  { path: 'queue.player', select: 'name playerId photo sport position country basePrice status stats' },
  { path: 'queue.soldTo', select: 'name shortName logo color' },
  { path: 'tournament', select: 'name sport' },
];

const getPopulated = (id) => Auction.findById(id).populate(POPULATE);

/** GET /api/auctions */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.sport) query.sport = req.query.sport;

    const auctions = await Auction.find(query)
      .populate('participants', 'name shortName logo color purseRemaining')
      .populate('currentPlayer', 'name photo sport position basePrice')
      .populate('currentBidder', 'name shortName logo color')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: auctions.length, auctions });
  })
);

/** GET /api/auctions/active - the auction currently running (if any) */
router.get(
  '/active',
  asyncHandler(async (req, res) => {
    const auction = await Auction.findOne({ status: 'live' }).populate(POPULATE);
    res.json({ success: true, auction: auction || null });
  })
);

/** GET /api/auctions/:id */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const auction = await getPopulated(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');
    res.json({ success: true, auction });
  })
);

/** GET /api/auctions/:id/history - bids + sold players */
router.get(
  '/:id/history',
  asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id).populate('queue.player', 'name photo sport position');
    if (!auction) throw ApiError.notFound('Auction not found');

    const bids = await Bid.find({ auction: auction._id })
      .populate('team', 'name shortName logo color')
      .populate('player', 'name photo sport position')
      .sort({ createdAt: -1 })
      .limit(100);

    const purchased = auction.queue
      .filter((q) => q.status === 'sold')
      .map((q) => ({
        player: q.player,
        soldPrice: q.soldPrice,
        soldTo: q.soldTo,
      }));

    res.json({ success: true, bids, purchased });
  })
);

/** POST /api/auctions - create an auction with a player queue */
router.post(
  '/',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const { name, sport, tournament, participants = [], playerIds = [], bidIncrement, timerSeconds } = req.body || {};
    if (!name || !sport) throw ApiError.badRequest('Auction name and sport are required');

    const pool = playerIds.length
      ? await Player.find({ _id: { $in: playerIds } })
      : await Player.find({ sport, status: 'available' }).limit(40);

    if (!pool.length) throw ApiError.badRequest('No available players found for this auction');

    const auction = await Auction.create({
      name,
      sport,
      tournament: tournament || null,
      participants,
      bidIncrement: Number(bidIncrement) || 100000,
      timerSeconds: Number(timerSeconds) || 30,
      queue: pool.map((p, index) => ({
        player: p._id,
        basePrice: p.basePrice,
        status: 'pending',
        order: index,
      })),
    });

    const populated = await getPopulated(auction._id);
    res.status(201).json({ success: true, auction: populated });
  })
);

/** POST /api/auctions/:id/start */
router.post(
  '/:id/start',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');

    auction.status = 'live';
    auction.startedAt = new Date();
    if (!auction.currentPlayer) {
      const next = auction.queue.find((q) => q.status === 'pending');
      if (next) {
        next.status = 'live';
        auction.currentPlayer = next.player;
        auction.currentBasePrice = next.basePrice;
        auction.currentBid = 0;
        auction.currentBidder = null;
      }
    }
    await auction.save();

    const populated = await getPopulated(auction._id);
    emitAuction(auction._id, events.AUCTION_UPDATE, populated);
    res.json({ success: true, auction: populated });
  })
);

/** POST /api/auctions/:id/pause */
router.post(
  '/:id/pause',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const auction = await Auction.findByIdAndUpdate(req.params.id, { status: 'paused' }, { new: true });
    if (!auction) throw ApiError.notFound('Auction not found');
    const populated = await getPopulated(auction._id);
    emitAuction(auction._id, events.AUCTION_UPDATE, populated);
    res.json({ success: true, auction: populated });
  })
);

/** POST /api/auctions/:id/next - bring the next pending player to the block */
router.post(
  '/:id/next',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');

    // Any player still on the block without a bid becomes unsold.
    auction.queue.forEach((q) => {
      if (q.status === 'live') q.status = 'unsold';
    });

    const next = auction.queue.find((q) => q.status === 'pending');
    if (!next) throw ApiError.badRequest('No more players left in the auction queue');

    next.status = 'live';
    auction.currentPlayer = next.player;
    auction.currentBasePrice = next.basePrice;
    auction.currentBid = 0;
    auction.currentBidder = null;
    auction.status = 'live';
    await auction.save();

    const populated = await getPopulated(auction._id);
    emitAuction(auction._id, events.AUCTION_UPDATE, populated);
    res.json({ success: true, auction: populated });
  })
);

/** POST /api/auctions/:id/bid - place a bid for a team */
router.post(
  '/:id/bid',
  protect,
  asyncHandler(async (req, res) => {
    const { teamId, amount } = req.body || {};
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');
    if (auction.status !== 'live') throw ApiError.badRequest('The auction is not live');
    if (!auction.currentPlayer) throw ApiError.badRequest('No player is currently on the block');

    const team = await Team.findById(teamId);
    if (!team) throw ApiError.notFound('Team not found');
    if (!auction.participants.some((p) => String(p) === String(team._id))) {
      throw ApiError.badRequest(`${team.name} is not participating in this auction`);
    }
    if (auction.currentBidder && String(auction.currentBidder) === String(team._id)) {
      throw ApiError.badRequest(`${team.name} already holds the highest bid`);
    }

    const bidValue = Number(amount);
    if (!Number.isFinite(bidValue) || bidValue <= 0) throw ApiError.badRequest('Enter a valid bid amount');

    const minimum = auction.currentBid > 0 ? auction.currentBid + auction.bidIncrement : auction.currentBasePrice;
    if (bidValue < minimum) {
      throw ApiError.badRequest(`Bid must be at least ₹${minimum.toLocaleString('en-IN')}`);
    }
    if (bidValue > team.purseRemaining) {
      throw ApiError.badRequest(`${team.name} only has ₹${team.purseRemaining.toLocaleString('en-IN')} left in the purse`);
    }

    auction.currentBid = bidValue;
    auction.currentBidder = team._id;
    await auction.save();

    const bid = await Bid.create({
      auction: auction._id,
      player: auction.currentPlayer,
      team: team._id,
      amount: bidValue,
      placedBy: req.user?._id,
      type: 'bid',
    });

    const populated = await getPopulated(auction._id);
    const payload = {
      auction: populated,
      bid: { ...bid.toObject(), team: { _id: team._id, name: team.name, shortName: team.shortName, logo: team.logo, color: team.color } },
    };
    emitAuction(auction._id, events.AUCTION_BID, payload);
    res.status(201).json({ success: true, ...payload });
  })
);

/** POST /api/auctions/:id/sold - finalise the sale to the highest bidder */
router.post(
  '/:id/sold',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');
    if (!auction.currentPlayer) throw ApiError.badRequest('No player is currently on the block');
    if (!auction.currentBidder) throw ApiError.badRequest('There are no bids for this player - mark as unsold instead');

    const [player, team] = await Promise.all([
      Player.findById(auction.currentPlayer),
      Team.findById(auction.currentBidder),
    ]);
    if (!player || !team) throw ApiError.notFound('Player or team no longer exists');
    if (team.purseRemaining < auction.currentBid) throw ApiError.badRequest('Winning team has insufficient purse');

    team.purseRemaining -= auction.currentBid;
    if (!team.players.some((p) => String(p) === String(player._id))) team.players.push(player._id);
    await team.save();

    player.team = team._id;
    player.status = 'sold';
    player.soldPrice = auction.currentBid;
    await player.save();

    const entry = auction.queue.find((q) => String(q.player) === String(player._id));
    if (entry) {
      entry.status = 'sold';
      entry.soldPrice = auction.currentBid;
      entry.soldTo = team._id;
    }

    await Bid.create({
      auction: auction._id,
      player: player._id,
      team: team._id,
      amount: auction.currentBid,
      placedBy: req.user?._id,
      type: 'sold',
    });

    auction.currentPlayer = null;
    auction.currentBidder = null;
    auction.currentBid = 0;
    auction.currentBasePrice = 0;
    await auction.save();

    const populated = await getPopulated(auction._id);
    const payload = { auction: populated, player, team };
    emitAuction(auction._id, events.AUCTION_SOLD, payload);
    emitAuction(auction._id, events.AUCTION_UPDATE, populated);
    res.json({ success: true, ...payload });
  })
);

/** POST /api/auctions/:id/unsold */
router.post(
  '/:id/unsold',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');
    if (!auction.currentPlayer) throw ApiError.badRequest('No player is currently on the block');

    const entry = auction.queue.find((q) => String(q.player) === String(auction.currentPlayer));
    if (entry) entry.status = 'unsold';
    await Player.findByIdAndUpdate(auction.currentPlayer, { status: 'unsold' });

    auction.currentPlayer = null;
    auction.currentBid = 0;
    auction.currentBidder = null;
    auction.currentBasePrice = 0;
    await auction.save();

    const populated = await getPopulated(auction._id);
    emitAuction(auction._id, events.AUCTION_UPDATE, populated);
    res.json({ success: true, auction: populated });
  })
);

/** POST /api/auctions/:id/end */
router.post(
  '/:id/end',
  protect,
  requireManager,
  asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');

    auction.queue.forEach((q) => {
      if (q.status === 'live') q.status = 'unsold';
    });
    auction.status = 'completed';
    auction.endedAt = new Date();
    auction.currentPlayer = null;
    auction.currentBid = 0;
    auction.currentBidder = null;
    await auction.save();

    const populated = await getPopulated(auction._id);
    emitAuction(auction._id, events.AUCTION_UPDATE, populated);
    res.json({ success: true, auction: populated });
  })
);

/** DELETE /api/auctions/:id - admin only */
router.delete(
  '/:id',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const auction = await Auction.findByIdAndDelete(req.params.id);
    if (!auction) throw ApiError.notFound('Auction not found');
    await Bid.deleteMany({ auction: auction._id });
    emitAuction(auction._id, events.AUCTION_UPDATE, { action: 'deleted', auctionId: auction._id });
    res.json({ success: true, message: 'Auction deleted' });
  })
);

module.exports = router;
