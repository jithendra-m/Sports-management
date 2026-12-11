const mongoose = require('mongoose');

const scoreSideSchema = new mongoose.Schema(
  {
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    overs: { type: Number, default: 0 },
    goals: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    sets: { type: Number, default: 0 },
  },
  { _id: false }
);

const commentarySchema = new mongoose.Schema(
  {
    over: { type: String, default: '' },
    minute: { type: String, default: '' },
    text: { type: String, required: true },
    type: {
      type: String,
      enum: ['info', 'boundary', 'six', 'wicket', 'goal', 'card', 'point', 'milestone'],
      default: 'info',
    },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const inningsSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Innings 1' },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    overs: { type: Number, default: 0 },
    batting: [
      {
        player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player' },
        name: String,
        runs: { type: Number, default: 0 },
        balls: { type: Number, default: 0 },
        fours: { type: Number, default: 0 },
        sixes: { type: Number, default: 0 },
      },
    ],
    bowling: [
      {
        player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player' },
        name: String,
        overs: { type: Number, default: 0 },
        runs: { type: Number, default: 0 },
        wickets: { type: Number, default: 0 },
      },
    ],
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchCode: { type: String, unique: true, index: true },
    title: { type: String, default: '' },
    sport: {
      type: String,
      required: true,
      enum: ['Cricket'],
      index: true,
    },
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', default: null },
    teamA: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    teamB: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    venue: { type: String, default: '' },
    date: { type: Date, required: true, index: true },
    time: { type: String, default: '19:00' },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'completed', 'abandoned'],
      default: 'upcoming',
      index: true,
    },
    scoreA: { type: scoreSideSchema, default: () => ({}) },
    scoreB: { type: scoreSideSchema, default: () => ({}) },
    live: {
      innings: { type: String, enum: ['A', 'B', 'none'], default: 'none' },
      progress: { type: String, default: '' },
      remaining: { type: String, default: '' },
      target: { type: Number, default: 0 },
      updatedAt: { type: Date },
    },
    innings: [inningsSchema],
    commentary: [commentarySchema],
    result: {
      winner: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
      margin: { type: String, default: '' },
      summary: { type: String, default: '' },
      manOfTheMatch: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    },
  },
  { timestamps: true }
);

matchSchema.statics.nextMatchCode = async function nextMatchCode() {
  const count = await this.countDocuments();
  return `M-${String(count + 1001).padStart(4, '0')}`;
};

module.exports = mongoose.model('Match', matchSchema);
