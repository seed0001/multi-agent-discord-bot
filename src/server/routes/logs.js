import { Router } from 'express';
import { db } from '../../db.js';

export const logsRouter = Router();

function parsePagination(req) {
  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
  return { limit, offset };
}

logsRouter.get('/messages', (req, res) => {
  const { limit, offset } = parsePagination(req);
  const { bot_id } = req.query;
  const rows = bot_id
    ? db.prepare('SELECT * FROM message_logs WHERE bot_id = ? ORDER BY id DESC LIMIT ? OFFSET ?').all(bot_id, limit, offset)
    : db.prepare('SELECT * FROM message_logs ORDER BY id DESC LIMIT ? OFFSET ?').all(limit, offset);
  res.json(rows);
});

logsRouter.get('/usage', (req, res) => {
  const { limit, offset } = parsePagination(req);
  const { bot_id } = req.query;
  const rows = bot_id
    ? db.prepare('SELECT * FROM usage_logs WHERE bot_id = ? ORDER BY id DESC LIMIT ? OFFSET ?').all(bot_id, limit, offset)
    : db.prepare('SELECT * FROM usage_logs ORDER BY id DESC LIMIT ? OFFSET ?').all(limit, offset);
  res.json(rows);
});

logsRouter.get('/stats', (req, res) => {
  const { bot_id } = req.query;
  const botFilter = bot_id ? 'WHERE bot_id = ?' : '';
  const botArgs = bot_id ? [bot_id] : [];

  const totals = db
    .prepare(
      `SELECT
         COUNT(*) as requestCount,
         COALESCE(SUM(prompt_tokens), 0) as promptTokens,
         COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs ${botFilter}`
    )
    .get(...botArgs);

  const today = db
    .prepare(
      `SELECT
         COUNT(*) as requestCount,
         COALESCE(SUM(prompt_tokens), 0) as promptTokens,
         COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs
       WHERE date(created_at) = date('now') ${bot_id ? 'AND bot_id = ?' : ''}`
    )
    .get(...botArgs);

  const byModel = db
    .prepare(
      `SELECT model,
              COUNT(*) as requestCount,
              COALESCE(SUM(prompt_tokens), 0) as promptTokens,
              COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs ${botFilter}
       GROUP BY model
       ORDER BY requestCount DESC`
    )
    .all(...botArgs);

  const byGuild = db
    .prepare(
      `SELECT guild_id,
              COUNT(*) as requestCount,
              COALESCE(SUM(prompt_tokens), 0) as promptTokens,
              COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs ${botFilter}
       GROUP BY guild_id
       ORDER BY requestCount DESC`
    )
    .all(...botArgs);

  const byBot = db
    .prepare(
      `SELECT bot_id,
              COUNT(*) as requestCount,
              COALESCE(SUM(prompt_tokens), 0) as promptTokens,
              COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs
       GROUP BY bot_id
       ORDER BY requestCount DESC`
    )
    .all();

  res.json({ totals, today, byModel, byGuild, byBot });
});
