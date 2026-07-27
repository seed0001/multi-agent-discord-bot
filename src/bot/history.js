const MAX_TURNS_PER_CHANNEL = 10;

/** @type {Map<string, {messages: {role: string, content: string}[], updatedAt: number}>} */
const channelHistory = new Map();

export function getHistory(channelId) {
  return channelHistory.get(channelId)?.messages ?? [];
}

export function appendTurn(channelId, role, content) {
  const entry = channelHistory.get(channelId) ?? { messages: [], updatedAt: 0 };
  entry.messages.push({ role, content });
  // Keep the last N turns (user+assistant pairs), trimmed from the front.
  const maxMessages = MAX_TURNS_PER_CHANNEL * 2;
  if (entry.messages.length > maxMessages) {
    entry.messages.splice(0, entry.messages.length - maxMessages);
  }
  entry.updatedAt = Date.now();
  channelHistory.set(channelId, entry);
}

export function clearHistory(channelId) {
  channelHistory.delete(channelId);
}

export function clearAllHistory() {
  channelHistory.clear();
}

export function listHistories() {
  return Array.from(channelHistory.entries()).map(([channelId, entry]) => ({
    channelId,
    turnCount: Math.floor(entry.messages.length / 2),
    updatedAt: entry.updatedAt,
  }));
}
