const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: (process.env.MONGO_URI || '').trim(),
  useMemoryDb: String(process.env.USE_MEMORY_DB ?? 'true').toLowerCase() !== 'false',
  jwtSecret: process.env.JWT_SECRET || 'super_secret_sports_league_key_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  adminEmail: process.env.ADMIN_EMAIL || 'admin@sports.io',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
};

env.isProd = env.nodeEnv === 'production';

module.exports = env;
