import 'dotenv/config';
import path from 'node:path';

function required(name) {
  const value = process.env[name];
  if (!value) {
    console.warn(`[config] Warning: ${name} is not set.`);
  }
  return value || '';
}

export const env = {
  // Only used for the one-time migration of a pre-multi-bot deploy (see src/db.js) —
  // bots are otherwise created and stored in the database via the dashboard.
  discordBotToken: process.env.DISCORD_BOT_TOKEN || '',
  discordClientId: process.env.DISCORD_CLIENT_ID || '',
  openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  defaultModel: process.env.DEFAULT_MODEL || 'openai/gpt-4o-mini',
  globalSystemPrompt:
    process.env.GLOBAL_SYSTEM_PROMPT ||
    'You are a helpful, friendly assistant in a Discord server.',
  dashboardPassword: required('DASHBOARD_PASSWORD'),
  sessionSecret: required('SESSION_SECRET'),
  port: parseInt(process.env.PORT || '3000', 10),
  dataDir: path.resolve(process.env.DATA_DIR || './data'),
};
