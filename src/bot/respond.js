import { db, pruneMessageLogs } from '../db.js';
import { chatCompletion } from './openrouter.js';
import { resolvePersona, isGuildEnabled } from './personaResolver.js';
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

function logMessage({ guildId, channelId, userId, role, content }) {
  db.prepare(
    `INSERT INTO message_logs (guild_id, channel_id, user_id, role, content) VALUES (?, ?, ?, ?, ?)`
  ).run(guildId ?? null, channelId ?? null, userId ?? null, role, content);
}

function logUsage({ guildId, channelId, userId, model, promptTokens, completionTokens }) {
  db.prepare(
    `INSERT INTO usage_logs (guild_id, channel_id, user_id, model, prompt_tokens, completion_tokens)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(guildId ?? null, channelId ?? null, userId ?? null, model, promptTokens, completionTokens);
}

/**
 * Generates an AI reply for a given guild/channel, handling persona resolution,
 * conversation history, OpenRouter call, and logging. Throws if the guild is
 * disabled from the dashboard — callers should check `isGuildEnabled` first if
 * they want to silently no-op instead.
 */
export async function generateReply({ guildId, channelId, userId, userMessage }) {
  if (!isGuildEnabled(guildId)) {
    return null;
  }

  const { systemPrompt, model } = resolvePersona({ guildId, channelId });
  const history = getHistory(channelId);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: userMessage },
  ];

  logMessage({ guildId, channelId, userId, role: 'user', content: userMessage });

  const result = await chatCompletion({ messages, model });

  appendTurn(channelId, 'user', userMessage);
  appendTurn(channelId, 'assistant', result.content);

  logMessage({ guildId, channelId, userId, role: 'assistant', content: result.content });
  logUsage({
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
