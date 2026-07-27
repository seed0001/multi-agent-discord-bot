import { joinVoiceChannel, VoiceConnectionStatus, createAudioPlayer } from '@discordjs/voice';
import { db } from '../../db.js';
import { chatCompletion } from '../openrouter.js';
import { resolvePersona, isGuildEnabledForBot } from '../personaResolver.js';
import { logUserTurn, logAssistantTurn, logUsage } from '../respond.js';
import { subscribeToSpeaker } from './transcribe.js';
import { synthesizeSpeech } from './tts.js';
import { appendUtterance, getRecentTranscript, containsWakeWord, clearTranscript } from './voiceContext.js';

/** @type {Map<string, { connection: import('@discordjs/voice').VoiceConnection, player: import('@discordjs/voice').AudioPlayer, subscribedUsers: Set<string> }>} */
const activeConnections = new Map();

function connectionKey(botId, channelId) {
  return `${botId}:${channelId}`;
}

function humanMemberCount(channel) {
  return channel.members.filter((m) => !m.user.bot).size;
}

async function handleUtterance({ botId, guildId, channelId, userId, text, player }) {
  logUserTurn({ botId, guildId, channelId, userId, content: text });
  appendUtterance(channelId, userId, text);

  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(botId);
  if (!bot?.wake_word || !containsWakeWord(text, bot.wake_word)) return;
  if (!isGuildEnabledForBot(botId, guildId)) return;

  try {
    const { systemPrompt, model } = resolvePersona({ botId, guildId, channelId });
    const recent = getRecentTranscript(channelId);
    const transcriptText = recent.map((line) => `User ${line.userId}: ${line.text}`).join('\n');

    const messages = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Recent voice channel conversation:\n${transcriptText}\n\nRespond naturally to the most recent message, in character. Keep it conversational and brief — this will be spoken aloud.`,
      },
    ];

    const result = await chatCompletion({ messages, model });
    logAssistantTurn({ botId, guildId, channelId, userId, content: result.content });
    logUsage({
      botId,
      guildId,
      channelId,
      userId,
      model: result.model,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
    });

    const resource = await synthesizeSpeech(result.content);
    player.play(resource);
  } catch (err) {
    console.error(`[bot ${botId}] Failed to generate/speak voice reply:`, err.message);
  }
}

function joinChannel(client, botId, guildId, channelId) {
  const key = connectionKey(botId, channelId);
  if (activeConnections.has(key)) return;

  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels.cache.get(channelId);
  if (!guild || !channel) return;

  const connection = joinVoiceChannel({
    channelId,
    guildId,
    adapterCreator: guild.voiceAdapterCreator,
    selfDeaf: false,
  });

  const player = createAudioPlayer();
  connection.subscribe(player);

  const subscribedUsers = new Set();
  activeConnections.set(key, { connection, player, subscribedUsers });

  connection.receiver.speaking.on('start', (userId) => {
    if (subscribedUsers.has(userId)) return; // already capturing this user's current utterance
    subscribedUsers.add(userId);
    subscribeToSpeaker(
      connection,
      userId,
      async (text) => {
        subscribedUsers.delete(userId);
        await handleUtterance({ botId, guildId, channelId, userId, text, player });
      },
      (err) => {
        subscribedUsers.delete(userId);
        console.error(`[bot ${botId}] Voice transcription error:`, err.message);
      }
    );
  });

  connection.on(VoiceConnectionStatus.Disconnected, () => {
    leaveChannel(botId, channelId);
  });

  console.log(`[bot ${botId}] Joined voice channel ${channelId}`);
}

function leaveChannel(botId, channelId) {
  const key = connectionKey(botId, channelId);
  const entry = activeConnections.get(key);
  if (!entry) return;
  entry.connection.destroy();
  activeConnections.delete(key);
  clearTranscript(channelId);
  console.log(`[bot ${botId}] Left voice channel ${channelId}`);
}

/** Joins any configured voice channel that already has people in it (e.g. right after a restart). */
export function checkAndJoinConfiguredChannels(client, botId) {
  const rows = db.prepare('SELECT * FROM bot_voice_channels WHERE bot_id = ?').all(botId);
  for (const row of rows) {
    const guild = client.guilds.cache.get(row.guild_id);
    const channel = guild?.channels.cache.get(row.channel_id);
    if (channel && humanMemberCount(channel) > 0) {
      joinChannel(client, botId, row.guild_id, row.channel_id);
    }
  }
}

/** Wires join-on-demand / leave-when-empty behavior for this bot's configured voice channels. */
export function registerVoiceHandling(client, botId) {
  client.on('voiceStateUpdate', (oldState, newState) => {
    const guild = newState.guild;
    const configuredChannelIds = db
      .prepare('SELECT channel_id FROM bot_voice_channels WHERE bot_id = ? AND guild_id = ?')
      .all(botId, guild.id)
      .map((r) => r.channel_id);
    if (configuredChannelIds.length === 0) return;

    const touchedChannelIds = new Set([oldState.channelId, newState.channelId].filter(Boolean));
    for (const channelId of touchedChannelIds) {
      if (!configuredChannelIds.includes(channelId)) continue;
      const channel = guild.channels.cache.get(channelId);
      if (!channel) continue;

      const key = connectionKey(botId, channelId);
      const humans = humanMemberCount(channel);
      if (humans > 0 && !activeConnections.has(key)) {
        joinChannel(client, botId, guild.id, channelId);
      } else if (humans === 0 && activeConnections.has(key)) {
        leaveChannel(botId, channelId);
      }
    }
  });
}

export function stopAllVoiceForBot(botId) {
  const prefix = `${botId}:`;
  for (const key of Array.from(activeConnections.keys())) {
    if (key.startsWith(prefix)) {
      leaveChannel(botId, key.slice(prefix.length));
    }
  }
}
