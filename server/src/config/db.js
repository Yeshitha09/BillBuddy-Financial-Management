import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer;

/**
 * Connects to MongoDB using Mongoose.
 * If MONGODB_URI=memory, starts an in-memory MongoDB (great for first-time demos).
 * For production / assessment demos with persistence, use Atlas or local MongoDB.
 */
export async function connectDatabase() {
  mongoose.set('strictQuery', true);

  let uri = env.MONGODB_URI;

  if (uri === 'memory') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('billbuddy');
    console.log('🧠 Using in-memory MongoDB (data resets when server stops)');
  }

  await mongoose.connect(uri);
  console.log(`✅ MongoDB connected (${mongoose.connection.name})`);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = undefined;
  }
}

mongoose.connection.on('error', (error) => {
  console.error('MongoDB connection error:', error.message);
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});
