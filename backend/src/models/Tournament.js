const mongoose = require('mongoose');

const tournamentSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Tournament name is required'], trim: true },
    sport: {
      type: String,
      required: true,
      enum: ['Cricket'],
      index: true,
    },
    organizer: { type: String, default: 'Sports League Board' },
    format: { type: String, default: 'Round Robin' },
    venue: { type: String, default: '' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    prizePool: { type: Number, default: 0 },
    status: { type: String, enum: ['upcoming', 'ongoing', 'completed'], default: 'upcoming', index: true },
    teams: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Team' }],
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Tournament', tournamentSchema);
