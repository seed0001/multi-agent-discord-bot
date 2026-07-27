import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from './config.js';

fs.mkdirSync(env.dataDir, { recursive: true });
const dbPath = path.join(env.dataDir, 'bot.sqlite');

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    openrouter_api_key TEXT NOT NULL DEFAULT '',
    openai_api_key TEXT NOT NULL DEFAULT '',
    default_model TEXT NOT NULL DEFAULT '',
    global_system_prompt TEXT NOT NULL DEFAULT ''
  );

  -- Legacy single-bot table, kept only so its data can be migrated into
  -- bot_guild_settings once on first boot after the multi-bot upgrade.
  CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS bots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    discord_bot_token TEXT NOT NULL,
    discord_client_id TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'text' CHECK (mode IN ('text', 'voice', 'both')),
    enabled INTEGER NOT NULL DEFAULT 1,
    default_system_prompt TEXT NOT NULL DEFAULT 'You are a helpful, friendly assistant in a Discord server.',
    default_model TEXT NOT NULL DEFAULT '',
    wake_word TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS bot_channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_id INTEGER NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    UNIQUE (bot_id, channel_id)
  );

  CREATE TABLE IF NOT EXISTS bot_voice_channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_id INTEGER NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    UNIQUE (bot_id, channel_id)
  );

  CREATE TABLE IF NOT EXISTS bot_guild_settings (
    bot_id INTEGER NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    guild_id TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (bot_id, guild_id)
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

function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('personas', 'bot_id', 'INTEGER REFERENCES bots (id) ON DELETE CASCADE');
ensureColumn('usage_logs', 'bot_id', 'INTEGER');
ensureColumn('message_logs', 'bot_id', 'INTEGER');
ensureColumn('config', 'openai_api_key', "TEXT NOT NULL DEFAULT ''");
db.exec('CREATE INDEX IF NOT EXISTS idx_bot_channels_bot ON bot_channels (bot_id)');
db.exec('CREATE INDEX IF NOT EXISTS idx_bot_voice_channels_bot ON bot_voice_channels (bot_id)');
db.exec('CREATE INDEX IF NOT EXISTS idx_personas_bot ON personas (bot_id)');

// Seed the singleton config row from env on first boot only.
const existingConfig = db.prepare('SELECT id FROM config WHERE id = 1').get();
if (!existingConfig) {
  db.prepare(
    `INSERT INTO config (id, openrouter_api_key, openai_api_key, default_model, global_system_prompt)
     VALUES (1, ?, ?, ?, ?)`
  ).run(env.openrouterApiKey, env.openaiApiKey, env.defaultModel, env.globalSystemPrompt);
}

// One-time migration: if this deploy predates multi-bot support, turn the
// single env-configured bot into the first row of `bots` and carry its
// existing personas/logs/guild settings forward so nothing is lost.
const botCount = db.prepare('SELECT COUNT(*) as count FROM bots').get().count;
if (botCount === 0 && env.discordBotToken && env.discordClientId) {
  const config = db.prepare('SELECT * FROM config WHERE id = 1').get();
  const result = db
    .prepare(
      `INSERT INTO bots (name, discord_bot_token, discord_client_id, mode, enabled, default_system_prompt, default_model)
       VALUES (?, ?, ?, 'text', 1, ?, ?)`
    )
    .run('Default bot', env.discordBotToken, env.discordClientId, config.global_system_prompt, config.default_model);
  const defaultBotId = result.lastInsertRowid;

  db.prepare('UPDATE personas SET bot_id = ? WHERE bot_id IS NULL').run(defaultBotId);
  db.prepare('UPDATE usage_logs SET bot_id = ? WHERE bot_id IS NULL').run(defaultBotId);
  db.prepare('UPDATE message_logs SET bot_id = ? WHERE bot_id IS NULL').run(defaultBotId);

  const legacyGuildSettings = db.prepare('SELECT * FROM guild_settings').all();
  const insertBotGuildSetting = db.prepare(
    `INSERT OR IGNORE INTO bot_guild_settings (bot_id, guild_id, name, enabled) VALUES (?, ?, ?, ?)`
  );
  for (const row of legacyGuildSettings) {
    insertBotGuildSetting.run(defaultBotId, row.guild_id, row.name, row.enabled);
  }

  console.log(`[db] Migrated legacy single-bot setup into bots.id=${defaultBotId} ("Default bot").`);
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

export function updateConfig({ openrouter_api_key, openai_api_key, default_model, global_system_prompt }) {
  const current = getConfig();
  db.prepare(
    `UPDATE config SET openrouter_api_key = ?, openai_api_key = ?, default_model = ?, global_system_prompt = ? WHERE id = 1`
  ).run(
    openrouter_api_key ?? current.openrouter_api_key,
    openai_api_key ?? current.openai_api_key,
    default_model ?? current.default_model,
    global_system_prompt ?? current.global_system_prompt
  );
  return getConfig();
}
