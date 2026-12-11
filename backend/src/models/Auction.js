const mongoose = require('mongoose');

const auctionPlayerSchema = new mongoose.Schema(
  {
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    status: { type: String, enum: ['pending', 'live', 'sold', 'unsold'], default: 'pending' },
    basePrice: { type: Number, default: 0 },
    soldPrice: { type: Number, default: 0 },
    soldTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const auctionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sport: {
      type: String,
      required: true,
      enum: ['Cricket'],
    },
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', default: null },
    status: { type: String, enum: ['scheduled', 'live', 'paused', 'completed'], default: 'scheduled', index: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Team' }],
    queue: [auctionPlayerSchema],
    currentPlayer: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    currentBasePrice: { type: Number, default: 0 },
    currentBid: { type: Number, default: 0 },
    currentBidder: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    bidIncrement: { type: Number, default: 100000 },
    timerSeconds: { type: Number, default: 30 },
    startedAt: { type: Date },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Auction', auctionSchema);
