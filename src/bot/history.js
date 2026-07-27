const MAX_TURNS_PER_CHANNEL = 10;

function historyKey(botId, channelId) {
  return `${botId}:${channelId}`;
}

/** @type {Map<string, {botId: number, channelId: string, messages: {role: string, content: string}[], updatedAt: number}>} */
const channelHistory = new Map();

export function getHistory(botId, channelId) {
  return channelHistory.get(historyKey(botId, channelId))?.messages ?? [];
}

export function appendTurn(botId, channelId, role, content) {
  const key = historyKey(botId, channelId);
  const entry = channelHistory.get(key) ?? { botId, channelId, messages: [], updatedAt: 0 };
  entry.messages.push({ role, content });
  // Keep the last N turns (user+assistant pairs), trimmed from the front.
  const maxMessages = MAX_TURNS_PER_CHANNEL * 2;
  if (entry.messages.length > maxMessages) {
    entry.messages.splice(0, entry.messages.length - maxMessages);
  }
  entry.updatedAt = Date.now();
  channelHistory.set(key, entry);
}

export function clearHistory(botId, channelId) {
  channelHistory.delete(historyKey(botId, channelId));
}

export function clearAllHistory(botId) {
  if (botId == null) {
    channelHistory.clear();
    return;
  }
  for (const [key, entry] of channelHistory.entries()) {
    if (entry.botId === botId) channelHistory.delete(key);
  }
}

export function listHistories(botId) {
  return Array.from(channelHistory.values())
    .filter((entry) => botId == null || entry.botId === botId)
    .map((entry) => ({
      botId: entry.botId,
      channelId: entry.channelId,
      turnCount: Math.floor(entry.messages.length / 2),
      updatedAt: entry.updatedAt,
    }));
}
