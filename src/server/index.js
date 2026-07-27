import express from 'express';
import session from 'express-session';
import path from 'node:path';
import fs from 'node:fs';
import { env } from '../config.js';
import { db } from '../db.js';
import { authRouter } from './routes/auth.js';
import { configRouter } from './routes/config.js';
import { personasRouter } from './routes/personas.js';
import { createBotsRouter } from './routes/bots.js';
import { logsRouter } from './routes/logs.js';
import { createMemoryRouter } from './routes/memory.js';
import { requireAuth } from './middleware/requireAuth.js';

const DASHBOARD_DIST = path.resolve('dashboard/dist');

/**
 * @param {{ manager: typeof import('../bot/manager.js'), startedAt: Date }} deps
 */
export function createServer({ manager, startedAt }) {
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
  api.use('/bots', createBotsRouter(manager));
  api.use('/logs', logsRouter);
  api.use('/memory', createMemoryRouter(manager));
  api.get('/status', (req, res) => {
    const bots = db.prepare('SELECT id, name, mode FROM bots ORDER BY id').all();
    res.json({
      bots: bots.map((bot) => {
        const client = manager.getClient(bot.id);
        return {
          id: bot.id,
          name: bot.name,
          mode: bot.mode,
          status: manager.getBotStatus(bot.id),
          tag: client?.isReady() ? client.user.tag : null,
          guildCount: client?.isReady() ? client.guilds.cache.size : 0,
        };
      }),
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
