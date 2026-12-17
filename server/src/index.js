import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { startNotificationScheduler } from './jobs/notificationScheduler.js';
import authRoutes from './routes/auth.js';
import billRoutes from './routes/bills.js';
import notificationRoutes from './routes/notifications.js';

async function startServer() {
  await connectDatabase();

  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: [env.CLIENT_ORIGIN, env.APP_URL, 'http://localhost:5173', 'http://localhost:5174'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  app.get('/api/health', (_req, res) => {
    const databaseUp = mongoose.connection.readyState === 1;
    res.status(databaseUp ? 200 : 503).json({
      success: databaseUp,
      message: databaseUp ? 'BillBuddy API is running' : 'Database is unavailable',
      database: databaseUp ? 'connected' : 'unavailable',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/bills', billRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 BillBuddy API listening on http://localhost:${env.PORT}`);
    startNotificationScheduler();
  });

  function shutdown(signal) {
    console.log(`${signal} received, closing BillBuddy API`);
    server.close(() => {
      mongoose.disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
