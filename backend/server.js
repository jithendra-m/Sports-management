const http = require('http');
const app = require('./src/app');
const env = require('./src/config/env');
const { connectDatabase, disconnectDatabase } = require('./src/config/db');
const { initSocket } = require('./src/realtime');
const { seedDatabase } = require('./src/seed');
const User = require('./src/models/User');

async function bootstrap() {
  await connectDatabase();

  // Populate the demo dataset the first time the server runs.
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    console.log('[seed] empty database detected - loading sample data...');
    await seedDatabase({ reset: false });
  }

  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.port, () => {
    console.log(`[api] Sports Management API listening on http://localhost:${env.port}`);
    console.log(`[api] Allowed client origins: ${env.clientOrigins.join(', ') || '*'}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[api] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[api] failed to start:', err);
  process.exit(1);
});
