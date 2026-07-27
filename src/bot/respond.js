import { db, pruneMessageLogs } from '../db.js';
import { chatCompletion } from './openrouter.js';
import { resolvePersona, isGuildEnabledForBot } from './personaResolver.js';
import { appendTurn, getHistory } from './history.js';

const DISCORD_MESSAGE_LIMIT = 2000;

export function splitForDiscord(text) {
  if (text.length <= DISCORD_MESSAGE_LIMIT) return [text];
  const chunks = [];
  let remaining = text;
  while (remaining.length > 0) {
    chunks.push(remaining.slice(0, DISCORD_MESSAGE_LIMIT));
    remaining = remaining.slice(DISCORD_MESSAGE_LIMIT);
  }
  return chunks;
}

// Exported so the voice pipeline (Phase B) can log transcribed utterances and
// spoken replies through the same tables/shape as text chat.
export function logUserTurn({ botId, guildId, channelId, userId, content }) {
  db.prepare(
    `INSERT INTO message_logs (bot_id, guild_id, channel_id, user_id, role, content) VALUES (?, ?, ?, ?, 'user', ?)`
  ).run(botId ?? null, guildId ?? null, channelId ?? null, userId ?? null, content);
}

export function logAssistantTurn({ botId, guildId, channelId, userId, content }) {
  db.prepare(
    `INSERT INTO message_logs (bot_id, guild_id, channel_id, user_id, role, content) VALUES (?, ?, ?, ?, 'assistant', ?)`
  ).run(botId ?? null, guildId ?? null, channelId ?? null, userId ?? null, content);
}

export function logUsage({ botId, guildId, channelId, userId, model, promptTokens, completionTokens }) {
  db.prepare(
    `INSERT INTO usage_logs (bot_id, guild_id, channel_id, user_id, model, prompt_tokens, completion_tokens)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(botId ?? null, guildId ?? null, channelId ?? null, userId ?? null, model, promptTokens, completionTokens);
}

/**
 * Generates an AI reply for a given bot/guild/channel, handling persona resolution,
 * conversation history, OpenRouter call, and logging. Returns null if the bot is
 * disabled for that guild from the dashboard. Callers that need channel-level
 * restriction (text messages/commands) should check `isChannelAllowed` themselves
 * before calling this — it's not baked in here since the voice pipeline also
 * reuses this function for channels that are voice-only.
 */
export async function generateReply({ botId, guildId, channelId, userId, userMessage }) {
  if (!isGuildEnabledForBot(botId, guildId)) {
    return null;
  }

  const { systemPrompt, model } = resolvePersona({ botId, guildId, channelId });
  const history = getHistory(botId, channelId);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: userMessage },
  ];

  logUserTurn({ botId, guildId, channelId, userId, content: userMessage });

  const result = await chatCompletion({ messages, model });

  appendTurn(botId, channelId, 'user', userMessage);
  appendTurn(botId, channelId, 'assistant', result.content);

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
  pruneMessageLogs();

  return result;
}
