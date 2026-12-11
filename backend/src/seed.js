/* eslint-disable no-console */
const bcrypt = require('bcryptjs');
const env = require('./config/env');
const User = require('./models/User');
const Player = require('./models/Player');
const Team = require('./models/Team');
const Tournament = require('./models/Tournament');
const Match = require('./models/Match');
const Auction = require('./models/Auction');
const Bid = require('./models/Bid');

/* ------------------------------------------------------------------ *
 * Deterministic pseudo random helpers (same dataset on every run)
 * ------------------------------------------------------------------ */
function mulberry32(seed) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(20261210);
const int = (min, max) => Math.floor(random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(random() * arr.length)];
const shuffle = (arr) => [...arr].sort(() => random() - 0.5);

const FIRST_NAMES = [
  'Aarav', 'Vihaan', 'Rohan', 'Karan', 'Arjun', 'Dev', 'Ishaan', 'Kabir', 'Aditya', 'Neel',
  'Rishabh', 'Manav', 'Yash', 'Siddharth', 'Aryan', 'Harsh', 'Naveen', 'Pranav', 'Rahul', 'Sameer',
  'Tejas', 'Varun', 'Zayan', 'Omkar', 'Nikhil', 'Farhan', 'Imran', 'Dhruv', 'Ankit', 'Kunal',
  'Meera', 'Ananya', 'Diya', 'Sanya', 'Riya', 'Ishita', 'Kavya', 'Tara', 'Nisha', 'Pooja',
];
const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Iyer', 'Nair', 'Menon', 'Reddy', 'Rao', 'Singh', 'Kulkarni',
  'Joshi', 'Chauhan', 'Bhatia', 'Desai', 'Gupta', 'Kapoor', 'Malhotra', 'Pillai', 'Sethi', 'Tandon',
  'Fernandes', 'Dsouza', 'Naik', 'Bose', 'Mukherjee', 'Chopra', 'Agarwal', 'Sinha', 'Bhatt', 'Mehta',
];
const COUNTRIES = [
  'India', 'India', 'India', 'India', 'India', 'India', 'India',
  'Australia', 'England', 'South Africa', 'New Zealand', 'West Indies', 'Afghanistan', 'Sri Lanka',
];
const POSITIONS = {
  Cricket: ['Batsman', 'Bowler', 'All-rounder', 'Wicket-keeper'],
};

const photoFor = (index) => `https://i.pravatar.cc/240?img=${(index % 70) + 1}`;

const roundLakh = (value) => Math.round(value / 100000) * 100000;

/* ------------------------------------------------------------------ *
 * Static league definition (Cricket only)
 * ------------------------------------------------------------------ */
const CRICKET_TEAMS = [
  { name: 'Mumbai Mavericks', shortName: 'MUM', city: 'Mumbai', coach: 'Prakash Devnani', owner: 'Mavericks Sports Pvt Ltd', foundedYear: 2015, color: '#1d4ed8' },
  { name: 'Delhi Dynamos', shortName: 'DEL', city: 'New Delhi', coach: 'Anil Chopra', owner: 'Capital Ventures', foundedYear: 2016, color: '#db2777' },
  { name: 'Bengaluru Blasters', shortName: 'BLR', city: 'Bengaluru', coach: 'Thomas Mathew', owner: 'Blasters Group', foundedYear: 2014, color: '#dc2626' },
  { name: 'Chennai Chargers', shortName: 'CHE', city: 'Chennai', coach: 'Suresh Balaji', owner: 'Marina Sports', foundedYear: 2013, color: '#f59e0b' },
  { name: 'Kolkata Kings', shortName: 'KOL', city: 'Kolkata', coach: 'Debashish Roy', owner: 'Bengal Tigers Holdings', foundedYear: 2017, color: '#7c3aed' },
  { name: 'Hyderabad Hurricanes', shortName: 'HYD', city: 'Hyderabad', coach: 'Iqbal Khan', owner: 'Deccan Sports', foundedYear: 2018, color: '#0ea5e9' },
  { name: 'Gujarat Giants', shortName: 'GUJ', city: 'Ahmedabad', coach: 'Hitesh Solanki', owner: 'Gujarat Sports LLP', foundedYear: 2019, color: '#0d9488' },
  { name: 'Rajasthan Rangers', shortName: 'RAJ', city: 'Jaipur', coach: 'Mahendra Rathore', owner: 'Pink City Sports', foundedYear: 2017, color: '#be123c' },
  { name: 'Punjab Pythons', shortName: 'PBK', city: 'Mohali', coach: 'Gurpreet Sandhu', owner: 'Punjab Warriors Pvt Ltd', foundedYear: 2016, color: '#65a30d' },
  { name: 'Lucknow Lions', shortName: 'LKO', city: 'Lucknow', coach: 'Ajay Srivastava', owner: 'Awadh Sports', foundedYear: 2020, color: '#ea580c' },
];

const CRICKET_VENUES = [
  'Wankhede Stadium, Mumbai',
  'Arun Jaitley Stadium, Delhi',
  'M. Chinnaswamy Stadium, Bengaluru',
  'Chepauk Stadium, Chennai',
  'Eden Gardens, Kolkata',
  'Rajiv Gandhi Stadium, Hyderabad',
  'Narendra Modi Stadium, Ahmedabad',
  'Sawai Mansingh Stadium, Jaipur',
  'PCA Stadium, Mohali',
  'Ekana Cricket Stadium, Lucknow',
];

/* ------------------------------------------------------------------ *
 * Generators
 * ------------------------------------------------------------------ */
let nameCursor = 0;
function nextName() {
  const first = FIRST_NAMES[nameCursor % FIRST_NAMES.length];
  const last = LAST_NAMES[(nameCursor * 7 + Math.floor(nameCursor / 10)) % LAST_NAMES.length];
  nameCursor += 1;
  return `${first} ${last}`;
}

function buildStats(isSold) {
  const matches = int(6, 28);
  const wins = int(Math.floor(matches * 0.35), Math.floor(matches * 0.85));
  const loss = matches - wins;
  const runs = int(60, 780);
  const wickets = int(0, 38);
  const base = {
    matches,
    wins,
    losses: loss,
    points: runs + wickets * 12,
    runs,
    wickets,
    goals: 0,
    assists: 0,
    rating: Number((random() * 3 + 6.2).toFixed(1)),
  };
  if (!isSold) base.rating = Number((base.rating - 0.6).toFixed(1));
  return base;
}

async function createPlayersForTeam(team, startIndex, options = {}) {
  const { soldCount = 3, totalCount = 4 } = options;
  const players = [];

  for (let i = 0; i < totalCount; i += 1) {
    const isSold = i < soldCount;
    const position = i === 0 ? 'Batsman' : pick(POSITIONS.Cricket);
    const basePrice = roundLakh(int(20, 90) * 100000);
    const soldPrice = isSold ? roundLakh(basePrice * (int(110, 380) / 100)) : 0;

    players.push({
      playerId: `PL-${String(startIndex + i).padStart(4, '0')}`,
      name: nextName(),
      age: int(19, 34),
      photo: photoFor(startIndex + i),
      sport: 'Cricket',
      position,
      country: pick(COUNTRIES),
      previousTeam: pick(['Unattached', 'State Academy', 'Junior XI', 'National B Team', 'Rising Stars CC']),
      basePrice,
      soldPrice,
      status: isSold ? 'sold' : 'available',
      team: isSold ? team._id : null,
      isCaptain: i === 0,
      jerseyNumber: int(1, 99),
      bio: `${position} known for consistency and match-winning contributions in the cricket circuit.`,
      stats: buildStats(isSold),
    });
  }

  const created = await Player.insertMany(players);

  if (soldCount > 0) {
    const soldPlayers = created.filter((p) => p.status === 'sold');
    team.players = soldPlayers.map((p) => p._id);
    team.captain = soldPlayers[0]._id;
    team.purseRemaining = team.budget - soldPlayers.reduce((sum, p) => sum + p.soldPrice, 0);
    await team.save();
  }

  return created;
}

function buildCricketScore(strength) {
  const overs = pick([20, 20, 20, 18.4, 19.2]);
  const runs = Math.round(strength * (int(110, 200) / 100));
  return { runs, wickets: int(2, 9), overs, goals: 0, points: runs, sets: 0 };
}

function commentaryFor(teamName, opponent) {
  return [
    { over: '19.4', text: `${teamName} finish the over with a boundary through the covers.`, type: 'boundary' },
    { over: '19.2', text: `Massive hit! The ball sails over long-on for six.`, type: 'six' },
    { over: '18.5', text: `WICKET! Clean bowled, the set batter departs.`, type: 'wicket' },
    { over: '17.1', text: `${opponent} are tightening the field with well-disguised slower balls.`, type: 'info' },
    { over: '15.3', text: `Half-century for the skipper - a composed innings under pressure.`, type: 'milestone' },
    { over: '12.0', text: `Drinks break. ${teamName} are 98/3 at the halfway mark.`, type: 'info' },
  ];
}

function buildScorecard(team, opponents, score) {
  const batters = (team.players || []).slice(0, 4);
  const bowlers = (opponents.players || []).slice(0, 3);
  return [
    {
      label: 'Innings 1',
      team: team._id,
      runs: score.runs,
      wickets: score.wickets,
      overs: score.overs,
      batting: batters.map((p) => ({
        player: p._id || p,
        name: `Player ${String(p._id || p).slice(-4)}`,
        runs: int(4, 72),
        balls: int(6, 52),
        fours: int(0, 8),
        sixes: int(0, 4),
      })),
      bowling: bowlers.map((p) => ({
        player: p._id || p,
        name: `Player ${String(p._id || p).slice(-4)}`,
        overs: int(2, 4),
        runs: int(14, 46),
        wickets: int(0, 3),
      })),
    },
  ];
}

/* ------------------------------------------------------------------ *
 * Main seeder
 * ------------------------------------------------------------------ */
async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Player.deleteMany({}),
      Team.deleteMany({}),
      Tournament.deleteMany({}),
      Match.deleteMany({}),
      Auction.deleteMany({}),
      Bid.deleteMany({}),
    ]);
    console.log('[seed] existing collections cleared');
  }

  /* 1. Users -------------------------------------------------------- */
  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  const users = await User.insertMany([
    { name: 'League Administrator', email: env.adminEmail, password: passwordHash, role: 'admin', avatar: photoFor(3) },
    { name: 'Team Manager', email: 'manager@sports.io', password: await bcrypt.hash('manager123', 10), role: 'manager', avatar: photoFor(11) },
    { name: 'Player', email: 'player@sports.io', password: await bcrypt.hash('player123', 10), role: 'player', avatar: photoFor(24) },
  ]);
  console.log(`[seed] users: ${users.length} (admin: ${env.adminEmail} / ${env.adminPassword})`);

  /* 2. Teams -------------------------------------------------------- */
  const teamDocs = await Team.insertMany(
    CRICKET_TEAMS.map((t) => ({
      ...t,
      sport: 'Cricket',
      logo: '',
      budget: 90000000,
      purseRemaining: 90000000,
      players: [],
      stats: { played: 0, won: 0, lost: 0, drawn: 0, points: 0, nrr: 0 },
    }))
  );
  console.log(`[seed] teams: ${teamDocs.length}`);

  /* 3. Players ------------------------------------------------------ */
  const cricketTeams = teamDocs.filter((t) => t.sport === 'Cricket');
  let cursor = 1;
  const allPlayers = [];
  for (const team of cricketTeams) {
    const created = await createPlayersForTeam(team, cursor);
    allPlayers.push(...created);
    cursor += created.length;
  }

  // Extra free agents
  const freeAgents = [];
  for (let i = 0; i < 6; i += 1) {
    freeAgents.push({
      playerId: `PL-${String(cursor + i).padStart(4, '0')}`,
      name: nextName(),
      age: int(19, 32),
      photo: photoFor(cursor + i),
      sport: 'Cricket',
      position: pick(POSITIONS.Cricket),
      country: pick(COUNTRIES),
      previousTeam: 'Free Agent',
      basePrice: roundLakh(int(20, 60) * 100000),
      status: 'available',
      jerseyNumber: int(1, 99),
      bio: 'Uncapped cricket talent looking for a league contract.',
      stats: buildStats(false),
    });
  }
  // Registrations awaiting admin approval
  for (let i = 0; i < 4; i += 1) {
    freeAgents.push({
      playerId: `PL-${String(cursor + 6 + i).padStart(4, '0')}`,
      name: nextName(),
      age: int(18, 28),
      photo: photoFor(cursor + 12 + i),
      sport: 'Cricket',
      position: pick(POSITIONS.Cricket),
      country: pick(COUNTRIES),
      previousTeam: pick(['University XI', 'District Academy', 'Club Reserves']),
      basePrice: roundLakh(int(10, 40) * 100000),
      status: 'pending',
      jerseyNumber: int(1, 99),
      bio: 'Newly registered player awaiting approval from the league administrator.',
      stats: buildStats(false),
    });
  }
  const extraPlayers = await Player.insertMany(freeAgents);
  allPlayers.push(...extraPlayers);
  console.log(`[seed] players: ${allPlayers.length}`);

  /* 4. Tournaments -------------------------------------------------- */
  const day = 86400000;
  const now = Date.now();
  const tournaments = await Tournament.insertMany([
    {
      name: 'Premier Cricket League 2026',
      sport: 'Cricket',
      organizer: 'National Cricket Board',
      format: 'Double Round Robin + Playoffs',
      venue: 'Multiple Venues',
      startDate: new Date(now - 24 * day),
      endDate: new Date(now + 26 * day),
      prizePool: 25000000,
      status: 'ongoing',
      teams: cricketTeams.map((t) => t._id),
      description: 'The flagship T20 competition featuring ten franchises across the country.',
    },
    {
      name: 'National T20 Cup',
      sport: 'Cricket',
      organizer: 'State Associations Union',
      format: 'Knockout',
      venue: 'Eden Gardens, Kolkata',
      startDate: new Date(now + 18 * day),
      endDate: new Date(now + 30 * day),
      prizePool: 8000000,
      status: 'upcoming',
      teams: shuffle(cricketTeams).slice(0, 4).map((t) => t._id),
      description: 'A fast-paced knockout tournament for the top four franchises.',
    },
    {
      name: 'Federation One-Day Trophy',
      sport: 'Cricket',
      organizer: 'National Cricket Board',
      format: 'Round Robin',
      venue: 'Multiple Venues',
      startDate: new Date(now - 10 * day),
      endDate: new Date(now + 12 * day),
      prizePool: 12000000,
      status: 'ongoing',
      teams: shuffle(cricketTeams).slice(0, 6).map((t) => t._id),
      description: 'Fifty-over competition testing squad depth across the season.',
    },
    {
      name: 'Champions Knockout Cup',
      sport: 'Cricket',
      organizer: 'Premier Cricket Council',
      format: 'Group Stage + Final',
      venue: 'Narendra Modi Stadium, Ahmedabad',
      startDate: new Date(now + 40 * day),
      endDate: new Date(now + 55 * day),
      prizePool: 5000000,
      status: 'upcoming',
      teams: shuffle(cricketTeams).slice(0, 8).map((t) => t._id),
      description: 'Invitational tournament bringing together the league champions.',
    },
  ]);
  console.log(`[seed] tournaments: ${tournaments.length}`);

  /* 5. Matches ------------------------------------------------------ */
  const cricketTournaments = tournaments.filter((t) => t.sport === 'Cricket');
  const matchDocs = [];
  let matchNumber = 1001;

  const pairTeams = (teams, count) => {
    const pairs = [];
    for (let i = 0; i < teams.length && pairs.length < count; i += 1) {
      for (let j = i + 1; j < teams.length && pairs.length < count; j += 1) {
        pairs.push([teams[i], teams[j]]);
      }
    }
    return shuffle(pairs).slice(0, count);
  };

  // --- Completed
  pairTeams(cricketTeams, 12).forEach(([a, b], idx) => {
    const scoreA = buildCricketScore(1);
    const scoreB = buildCricketScore(1);
    const aWins = random() > 0.5;
    const winner = aWins ? a : b;
    const margin = `${int(4, 9)} wickets`;
    const date = new Date(now - (24 - idx * 2) * day);
    matchDocs.push({
      matchCode: `M-${matchNumber++}`,
      title: `${a.name} vs ${b.name}`,
      sport: 'Cricket',
      tournament: cricketTournaments[idx % cricketTournaments.length]._id,
      teamA: a._id,
      teamB: b._id,
      venue: pick(CRICKET_VENUES),
      date,
      time: '19:30',
      status: 'completed',
      scoreA: aWins ? { ...scoreA, runs: Math.max(scoreA.runs, scoreB.runs + 12) } : scoreA,
      scoreB: aWins ? scoreB : { ...scoreB, runs: Math.max(scoreB.runs, scoreA.runs + 12) },
      live: { innings: 'none', progress: 'Match completed', updatedAt: date },
      commentary: commentaryFor(winner.name, 'opposition').map((c) => ({ ...c, team: winner._id, createdAt: date })),
      result: {
        winner: winner._id,
        margin,
        summary: `${winner.name} won by ${margin}`,
        manOfTheMatch: pick(winner.players),
      },
    });
  });

  // --- Live
  const [l1a, l1b, l2a, l2b] = shuffle(cricketTeams).slice(0, 4);
  const liveFixtures = [
    { a: l1a, b: l1b, scoreA: { runs: 168, wickets: 6, overs: 20, points: 168 }, scoreB: { runs: 94, wickets: 3, overs: 11.2, points: 94 }, live: { innings: 'B', progress: 'Innings 2 - Over 11.2', remaining: '52 balls remaining', target: 169, updatedAt: new Date() } },
    { a: l2a, b: l2b, scoreA: { runs: 121, wickets: 4, overs: 14.3, points: 121 }, scoreB: { runs: 156, wickets: 7, overs: 20, points: 156 }, live: { innings: 'B', progress: 'Innings 2 - Over 14.3', remaining: '33 balls remaining', target: 157, updatedAt: new Date() } },
  ];
  liveFixtures.forEach((f, idx) => {
    matchDocs.push({
      matchCode: `M-${matchNumber++}`,
      title: `${f.a.name} vs ${f.b.name}`,
      sport: 'Cricket',
      tournament: cricketTournaments[0]._id,
      teamA: f.a._id,
      teamB: f.b._id,
      venue: pick(CRICKET_VENUES),
      date: new Date(now - (idx + 1) * 3600000),
      time: '19:30',
      status: 'live',
      scoreA: f.scoreA,
      scoreB: f.scoreB,
      live: { ...f.live, updatedAt: new Date() },
      commentary: commentaryFor(f.b.name, f.a.name).map((c, i) => ({
        ...c,
        team: i % 2 === 0 ? f.b._id : f.a._id,
        createdAt: new Date(now - i * 90000),
      })),
      result: {},
    });
  });

  // --- Upcoming
  pairTeams(shuffle(cricketTeams), 6).forEach(([a, b], idx) => {
    matchDocs.push({
      matchCode: `M-${matchNumber++}`,
      title: `${a.name} vs ${b.name}`,
      sport: 'Cricket',
      tournament: cricketTournaments[idx % cricketTournaments.length]._id,
      teamA: a._id,
      teamB: b._id,
      venue: pick(CRICKET_VENUES),
      date: new Date(now + (idx + 1) * day),
      time: pick(['15:30', '19:30']),
      status: 'upcoming',
      scoreA: {},
      scoreB: {},
      live: { innings: 'none', progress: 'Match not started' },
      commentary: [],
      result: {},
    });
  });

  const matches = await Match.insertMany(matchDocs);

  // Add scorecards to completed matches
  await Promise.all(
    matches
      .filter((m) => m.status === 'completed')
      .map(async (m) => {
        const teamA = teamDocs.find((t) => String(t._id) === String(m.teamA));
        const teamB = teamDocs.find((t) => String(t._id) === String(m.teamB));
        m.innings = [
          ...buildScorecard(teamA, teamB, m.scoreA),
          ...buildScorecard(teamB, teamA, m.scoreB),
        ];
        await m.save();
      })
  );
  console.log(`[seed] matches: ${matches.length}`);

  /* 6. Team standings derived from matches -------------------------- */
  const table = new Map(teamDocs.map((t) => [String(t._id), { played: 0, won: 0, lost: 0, drawn: 0, points: 0, nrr: 0 }]));
  matches
    .filter((m) => m.status === 'completed')
    .forEach((m) => {
      const a = table.get(String(m.teamA));
      const b = table.get(String(m.teamB));
      a.played += 1;
      b.played += 1;
      const runsA = m.scoreA?.runs || 0;
      const runsB = m.scoreB?.runs || 0;
      if (String(m.result?.winner) === String(m.teamA)) {
        a.won += 1; b.lost += 1; a.points += 2;
      } else if (String(m.result?.winner) === String(m.teamB)) {
        b.won += 1; a.lost += 1; b.points += 2;
      } else {
        a.drawn += 1; b.drawn += 1; a.points += 1; b.points += 1;
      }
      a.nrr += (runsA - runsB) / 100;
      b.nrr += (runsB - runsA) / 100;
    });

  await Promise.all(
    teamDocs.map((t) => {
      const s = table.get(String(t._id));
      t.stats = {
        played: s.played,
        won: s.won,
        lost: s.lost,
        drawn: s.drawn,
        points: s.points,
        nrr: Number(s.nrr.toFixed(3)),
      };
      return t.save();
    })
  );

  /* 7. Auctions ----------------------------------------------------- */
  const soldCricket = await Player.find({ sport: 'Cricket', status: 'sold' });
  const availableCricket = await Player.find({ sport: 'Cricket', status: 'available' });

  const completedAuction = await Auction.create({
    name: 'Premier Cricket Auction 2026',
    sport: 'Cricket',
    tournament: cricketTournaments[0]._id,
    status: 'completed',
    participants: cricketTeams.map((t) => t._id),
    bidIncrement: 100000,
    timerSeconds: 30,
    startedAt: new Date(now - 30 * day),
    endedAt: new Date(now - 28 * day),
    queue: soldCricket.map((p, index) => ({
      player: p._id,
      status: 'sold',
      basePrice: p.basePrice,
      soldPrice: p.soldPrice,
      soldTo: p.team,
      order: index,
    })),
    currentPlayer: null,
    currentBid: 0,
  });

  // Bid history for the completed auction
  const bidHistory = [];
  for (const p of soldCricket.slice(0, 8)) {
    const rivals = cricketTeams.filter((t) => String(t._id) !== String(p.team));
    const rivalOne = pick(rivals);
    const rivalTwo = pick(rivals.filter((t) => String(t._id) !== String(rivalOne._id)));
    bidHistory.push({ auction: completedAuction._id, player: p._id, team: rivalOne._id, amount: roundLakh(p.basePrice * 1.1), type: 'bid' });
    bidHistory.push({ auction: completedAuction._id, player: p._id, team: rivalTwo._id, amount: roundLakh(p.basePrice * 1.25), type: 'bid' });
    bidHistory.push({ auction: completedAuction._id, player: p._id, team: p.team, amount: p.soldPrice, type: 'sold' });
  }

  const liveAuction = await Auction.create({
    name: 'Mid-Season Cricket Auction',
    sport: 'Cricket',
    tournament: cricketTournaments[2]._id,
    status: 'live',
    participants: cricketTeams.map((t) => t._id),
    bidIncrement: 100000,
    timerSeconds: 30,
    startedAt: new Date(now - 3600000),
    queue: availableCricket.map((p, index) => ({
      player: p._id,
      status: index === 0 ? 'live' : 'pending',
      basePrice: p.basePrice,
      order: index,
    })),
    currentPlayer: availableCricket[0]?._id || null,
    currentBasePrice: availableCricket[0]?.basePrice || 0,
    currentBid: availableCricket[0] ? roundLakh(availableCricket[0].basePrice * 1.2) : 0,
    currentBidder: availableCricket[0] ? cricketTeams[1]._id : null,
  });

  const scheduledAuction = await Auction.create({
    name: 'National Cup Auction',
    sport: 'Cricket',
    tournament: cricketTournaments[1]._id,
    status: 'scheduled',
    participants: cricketTeams.map((t) => t._id),
    bidIncrement: 100000,
    timerSeconds: 30,
    queue: availableCricket.map((p, index) => ({
      player: p._id,
      status: 'pending',
      basePrice: p.basePrice,
      order: index,
    })),
    currentBid: 0,
  });

  if (liveAuction.currentBidder) {
    bidHistory.push({
      auction: liveAuction._id,
      player: liveAuction.currentPlayer,
      team: liveAuction.currentBidder,
      amount: liveAuction.currentBid,
      type: 'bid',
    });
  }
  await Bid.insertMany(bidHistory);

  console.log(`[seed] auctions: 3 (completed: ${completedAuction.name}, live: ${liveAuction.name}, scheduled: ${scheduledAuction.name})`);
  console.log(`[seed] bids: ${bidHistory.length}`);

  return {
    users: users.length,
    teams: teamDocs.length,
    players: allPlayers.length,
    tournaments: tournaments.length,
    matches: matches.length,
    auctions: 3,
  };
}

module.exports = { seedDatabase, buildStats };

/* CLI: node src/seed.js [--reset] */
if (require.main === module) {
  const { connectDatabase, disconnectDatabase } = require('./config/db');

  (async () => {
    const reset = process.argv.includes('--reset');
    await connectDatabase();
    const result = await seedDatabase({ reset });
    console.log('[seed] done:', result);
    await disconnectDatabase();
    process.exit(0);
  })().catch((err) => {
    console.error('[seed] failed:', err);
    process.exit(1);
  });
}
