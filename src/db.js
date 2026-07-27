import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from './config.js';

fs.mkdirSync(env.dataDir, { recursive: true });
const dbPath = path.join(env.dataDir, 'bot.sqlite');

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    openrouter_api_key TEXT NOT NULL DEFAULT '',
    default_model TEXT NOT NULL DEFAULT '',
    global_system_prompt TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS personas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    channel_id TEXT,
    name TEXT NOT NULL,
    system_prompt TEXT NOT NULL,
    model TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_personas_scope ON personas (guild_id, channel_id);

  CREATE TABLE IF NOT EXISTS usage_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT,
    channel_id TEXT,
    user_id TEXT,
    model TEXT NOT NULL,
    prompt_tokens INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_usage_logs_created ON usage_logs (created_at);

  CREATE TABLE IF NOT EXISTS message_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT,
    channel_id TEXT,
    user_id TEXT,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_message_logs_created ON message_logs (created_at);
`);

// Seed the singleton config row from env on first boot only.
const existingConfig = db.prepare('SELECT id FROM config WHERE id = 1').get();
if (!existingConfig) {
  db.prepare(
    `INSERT INTO config (id, openrouter_api_key, default_model, global_system_prompt)
     VALUES (1, ?, ?, ?)`
  ).run(env.openrouterApiKey, env.defaultModel, env.globalSystemPrompt);
}

// Keep message_logs bounded so the dashboard/db don't grow unbounded.
const MAX_MESSAGE_LOGS = 5000;
export function pruneMessageLogs() {
  db.prepare(
    `DELETE FROM message_logs WHERE id NOT IN (
       SELECT id FROM message_logs ORDER BY id DESC LIMIT ?
     )`
  ).run(MAX_MESSAGE_LOGS);
}

export function getConfig() {
  return db.prepare('SELECT * FROM config WHERE id = 1').get();
}

export function updateConfig({ openrouter_api_key, default_model, global_system_prompt }) {
  const current = getConfig();
  db.prepare(
    `UPDATE config SET openrouter_api_key = ?, default_model = ?, global_system_prompt = ? WHERE id = 1`
  ).run(
    openrouter_api_key ?? current.openrouter_api_key,
    default_model ?? current.default_model,
    global_system_prompt ?? current.global_system_prompt
  );
  return getConfig();
}
