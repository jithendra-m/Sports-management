const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

mongoose.set('strictQuery', true);

async function connectDatabase() {
  const uri = env.mongoUri || 'mongodb://127.0.0.1:27017/sports_management';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    console.log(`[db] connected to MongoDB at ${uri}`);
    return { uri, memory: false };
  } catch (err) {
    if (!env.useMemoryDb) {
      throw err;
    }
    console.warn(`[db] could not reach ${uri} (${err.message})`);
    console.warn('[db] falling back to an in-memory MongoDB instance (data resets on restart).');
    try {
      return await startMemoryDatabase();
    } catch (memoryErr) {
      throw new Error(
        `MongoDB is unreachable and the in-memory fallback could not start (${memoryErr.message}). ` +
          'Set MONGO_URI in backend/.env to a running MongoDB (local or Atlas), ' +
          'or set USE_MEMORY_DB=false to disable the fallback.'
      );
    }
  }
}

async function startMemoryDatabase() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({ instance: { dbName: 'sports_management' } });
  const uri = memoryServer.getUri('sports_management');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 20000 });
  console.log(`[db] in-memory MongoDB ready at ${uri}`);
  return { uri, memory: true };
}

async function disconnectDatabase() {
  await mongoose.connection.close();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectDatabase, disconnectDatabase };
