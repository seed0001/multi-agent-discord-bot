import { db } from '../db.js';
import { createBotClient } from './client.js';
import { registerCommandsForBot } from './commands/registerCommands.js';
import { clearAllHistory } from './history.js';
import { registerVoiceHandling, checkAndJoinConfiguredChannels, stopAllVoiceForBot } from './voice/voiceManager.js';

/** @type {Map<number, import('discord.js').Client>} */
const clients = new Map();

/** @type {Map<number, 'starting' | 'online' | 'error'>} */
const statuses = new Map();

export function getClient(botId) {
  return clients.get(botId) ?? null;
}

export function getAllClients() {
  return clients;
}

export function getBotStatus(botId) {
  return statuses.get(botId) ?? 'offline';
}

export async function startBot(botRow) {
  if (clients.has(botRow.id)) {
    await stopBot(botRow.id);
  }

  statuses.set(botRow.id, 'starting');
  const client = createBotClient(botRow.id);

  client.once('clientReady', async () => {
    statuses.set(botRow.id, 'online');
    try {
      await registerCommandsForBot(botRow.discord_bot_token, botRow.discord_client_id);
    } catch (err) {
      console.error(`[bot ${botRow.id}] Failed to register slash commands:`, err.message);
    }

    if (botRow.mode === 'voice' || botRow.mode === 'both') {
      registerVoiceHandling(client, botRow.id);
      checkAndJoinConfiguredChannels(client, botRow.id);
    }
  });

  client.on('error', (err) => {
    console.error(`[bot ${botRow.id}] Client error:`, err.message);
    statuses.set(botRow.id, 'error');
  });

  try {
    await client.login(botRow.discord_bot_token);
    clients.set(botRow.id, client);
  } catch (err) {
    statuses.set(botRow.id, 'error');
    console.error(`[bot ${botRow.id}] Failed to log in:`, err.message);
    throw err;
  }

  return client;
}

export async function stopBot(botId) {
  stopAllVoiceForBot(botId);
  const client = clients.get(botId);
  if (client) {
    await client.destroy().catch(() => {});
    clients.delete(botId);
  }
  statuses.delete(botId);
  clearAllHistory(botId);
}

export async function restartBot(botId) {
  const botRow = db.prepare('SELECT * FROM bots WHERE id = ?').get(botId);
  if (!botRow) {
    await stopBot(botId);
    return null;
  }
  if (!botRow.enabled) {
    await stopBot(botId);
    return null;
  }
  return startBot(botRow);
}

export async function startAllEnabledBots() {
  const bots = db.prepare('SELECT * FROM bots WHERE enabled = 1').all();
  for (const bot of bots) {
    try {
      await startBot(bot);
    } catch {
      // startBot already logs the error; keep booting the rest of the fleet.
    }
  }
}
