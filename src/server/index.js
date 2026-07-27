import express from 'express';
import session from 'express-session';
import path from 'node:path';
import fs from 'node:fs';
import { env } from '../config.js';
import { authRouter } from './routes/auth.js';
import { configRouter } from './routes/config.js';
import { personasRouter } from './routes/personas.js';
import { createGuildsRouter } from './routes/guilds.js';
import { logsRouter } from './routes/logs.js';
import { createMemoryRouter } from './routes/memory.js';
import { requireAuth } from './middleware/requireAuth.js';

const DASHBOARD_DIST = path.resolve('dashboard/dist');

/**
 * @param {{ getClient: () => import('discord.js').Client | null, startedAt: Date }} deps
 */
export function createServer({ getClient, startedAt }) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  app.use(
    session({
      secret: env.sessionSecret || 'insecure-dev-secret',
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24 * 7,
      },
    })
  );

  app.use('/api/auth', authRouter);

  // Everything else under /api requires an authenticated session.
  const api = express.Router();
  api.use(requireAuth);
  api.use('/config', configRouter);
  api.use('/personas', personasRouter);
  api.use('/guilds', createGuildsRouter(getClient));
  api.use('/logs', logsRouter);
  api.use('/memory', createMemoryRouter(getClient));
  api.get('/status', (req, res) => {
    const client = getClient();
    res.json({
      botConnected: !!client?.isReady(),
      botTag: client?.user?.tag ?? null,
      guildCount: client?.guilds.cache.size ?? 0,
      uptimeSeconds: Math.floor((Date.now() - startedAt.getTime()) / 1000),
    });
  });
  app.use('/api', api);

  if (fs.existsSync(DASHBOARD_DIST)) {
    app.use(express.static(DASHBOARD_DIST));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(DASHBOARD_DIST, 'index.html'));
    });
  } else {
    app.get('/', (req, res) => {
      res.status(200).send(
        'Dashboard not built yet. Run "npm run build" or "npm run dev" to serve it.'
      );
    });
  }

  return app;
}
