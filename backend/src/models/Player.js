const mongoose = require('mongoose');

const playerStatSchema = new mongoose.Schema(
  {
    matches: { type: Number, default: 0, min: 0 },
    wins: { type: Number, default: 0, min: 0 },
    losses: { type: Number, default: 0, min: 0 },
    points: { type: Number, default: 0, min: 0 },
    runs: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0 },
    goals: { type: Number, default: 0, min: 0 },
    assists: { type: Number, default: 0, min: 0 },
    rating: { type: Number, default: 0, min: 0, max: 10 },
  },
  { _id: false }
);

const playerSchema = new mongoose.Schema(
  {
    playerId: { type: String, unique: true, index: true },
    name: { type: String, required: [true, 'Player name is required'], trim: true, index: true },
    age: { type: Number, min: 10, max: 60, required: true },
    photo: { type: String, default: '' },
    sport: {
      type: String,
      required: true,
      enum: ['Cricket'],
      index: true,
    },
    position: { type: String, default: 'All-rounder' },
    country: { type: String, default: 'India', index: true },
    previousTeam: { type: String, default: 'Unattached' },
    basePrice: { type: Number, default: 0, min: 0 },
    soldPrice: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'available', 'sold', 'unsold', 'rejected'],
      default: 'pending',
      index: true,
    },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
    isCaptain: { type: Boolean, default: false },
    jerseyNumber: { type: Number },
    bio: { type: String, default: '' },
    stats: { type: playerStatSchema, default: () => ({}) },
  },
  { timestamps: true }
);

playerSchema.index({ name: 'text', country: 'text', position: 'text' });

playerSchema.statics.nextPlayerId = async function nextPlayerId() {
  const last = await this.findOne({ playerId: /^PL-\d+$/ }).sort({ playerId: -1 }).lean();
  const lastNumber = last ? Number(String(last.playerId).replace('PL-', '')) : 0;
  return `PL-${String(lastNumber + 1).padStart(4, '0')}`;
};

module.exports = mongoose.model('Player', playerSchema);
