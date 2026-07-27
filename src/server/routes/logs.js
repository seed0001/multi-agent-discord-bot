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
  const rows = db
    .prepare('SELECT * FROM message_logs ORDER BY id DESC LIMIT ? OFFSET ?')
    .all(limit, offset);
  res.json(rows);
});

logsRouter.get('/usage', (req, res) => {
  const { limit, offset } = parsePagination(req);
  const rows = db
    .prepare('SELECT * FROM usage_logs ORDER BY id DESC LIMIT ? OFFSET ?')
    .all(limit, offset);
  res.json(rows);
});

logsRouter.get('/stats', (req, res) => {
  const totals = db
    .prepare(
      `SELECT
         COUNT(*) as requestCount,
         COALESCE(SUM(prompt_tokens), 0) as promptTokens,
         COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs`
    )
    .get();

  const today = db
    .prepare(
      `SELECT
         COUNT(*) as requestCount,
         COALESCE(SUM(prompt_tokens), 0) as promptTokens,
         COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs
       WHERE date(created_at) = date('now')`
    )
    .get();

  const byModel = db
    .prepare(
      `SELECT model,
              COUNT(*) as requestCount,
              COALESCE(SUM(prompt_tokens), 0) as promptTokens,
              COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs
       GROUP BY model
       ORDER BY requestCount DESC`
    )
    .all();

  const byGuild = db
    .prepare(
      `SELECT guild_id,
              COUNT(*) as requestCount,
              COALESCE(SUM(prompt_tokens), 0) as promptTokens,
              COALESCE(SUM(completion_tokens), 0) as completionTokens
       FROM usage_logs
       GROUP BY guild_id
       ORDER BY requestCount DESC`
    )
    .all();

  res.json({ totals, today, byModel, byGuild });
});
