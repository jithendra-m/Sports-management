const { Server } = require('socket.io');
const env = require('./config/env');

let io = null;

const events = {
  MATCH_UPDATE: 'match:update',
  MATCH_CREATED: 'match:created',
  COMMENTARY_NEW: 'commentary:new',
  AUCTION_UPDATE: 'auction:update',
  AUCTION_BID: 'auction:bid',
  AUCTION_SOLD: 'auction:sold',
  PLAYER_UPDATE: 'player:update',
  TEAM_UPDATE: 'team:update',
  DASHBOARD_UPDATE: 'dashboard:update',
};

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.clientOrigins.length ? env.clientOrigins : '*', credentials: true },
  });

  io.on('connection', (socket) => {
    socket.emit('connected', { id: socket.id, at: new Date().toISOString() });

    // Room helpers so clients only receive what they subscribe to.
    socket.on('join:match', (matchId) => matchId && socket.join(`match:${matchId}`));
    socket.on('leave:match', (matchId) => matchId && socket.leave(`match:${matchId}`));
    socket.on('join:auction', (auctionId) => auctionId && socket.join(`auction:${auctionId}`));
    socket.on('leave:auction', (auctionId) => auctionId && socket.leave(`auction:${auctionId}`));
    socket.on('join:live', () => socket.join('live'));
    socket.on('leave:live', () => socket.leave('live'));
  });

  console.log('[socket] real-time server ready');
  return io;
}

const getIO = () => io;

/** Emit to everyone (dashboard level events). */
function broadcast(event, payload) {
  if (io) io.emit(event, payload);
}

/** Emit to a match room + the global live room. */
function emitMatch(matchId, event, payload) {
  if (!io) return;
  io.to(`match:${matchId}`).emit(event, payload);
  io.to('live').emit(event, payload);
  io.emit(event, payload);
}

/** Emit to an auction room. */
function emitAuction(auctionId, event, payload) {
  if (!io) return;
  io.to(`auction:${auctionId}`).emit(event, payload);
  io.emit(event, payload);
}

module.exports = { initSocket, getIO, events, broadcast, emitMatch, emitAuction };
