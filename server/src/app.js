import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import discoverRoutes from './routes/discover.js';
import matchRoutes from './routes/matches.js';
import safetyRoutes from './routes/safety.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.isProd && config.devCodes) {
    console.warn('DEMO MODE: DEV_CODES=1, verification codes are shown on screen. Do not share this site publicly.');
  }
  if (config.isProd) app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors(config.clientOrigin ? { origin: config.clientOrigin } : undefined));
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api', discoverRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/safety', safetyRoutes);
  app.use('/api', notFound);

  // In production the Express server also serves the built React app.
  if (fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(config.clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
