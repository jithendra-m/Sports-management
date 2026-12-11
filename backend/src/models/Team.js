const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Team name is required'], trim: true, unique: true },
    shortName: { type: String, uppercase: true, trim: true, maxlength: 5 },
    logo: { type: String, default: '' },
    sport: {
      type: String,
      required: true,
      enum: ['Cricket'],
      index: true,
    },
    city: { type: String, default: '' },
    coach: { type: String, default: '' },
    owner: { type: String, default: '' },
    foundedYear: { type: Number },
    captain: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    players: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
    budget: { type: Number, default: 10000000, min: 0 },
    purseRemaining: { type: Number, default: 10000000, min: 0 },
    stats: {
      played: { type: Number, default: 0 },
      won: { type: Number, default: 0 },
      lost: { type: Number, default: 0 },
      drawn: { type: Number, default: 0 },
      points: { type: Number, default: 0 },
      nrr: { type: Number, default: 0 },
    },
    color: { type: String, default: '#1e3a8a' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

teamSchema.virtual('playerCount').get(function playerCount() {
  return Array.isArray(this.players) ? this.players.length : 0;
});

teamSchema.virtual('winRate').get(function winRate() {
  const played = this.stats?.played || 0;
  if (!played) return 0;
  return Math.round(((this.stats.won || 0) / played) * 100);
});

module.exports = mongoose.model('Team', teamSchema);
