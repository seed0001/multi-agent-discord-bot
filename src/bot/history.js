const MAX_TURNS_PER_CHANNEL = 10;

/** @type {Map<string, {role: string, content: string}[]>} */
const channelHistory = new Map();

export function getHistory(channelId) {
  return channelHistory.get(channelId) ?? [];
}

export function appendTurn(channelId, role, content) {
  const history = channelHistory.get(channelId) ?? [];
  history.push({ role, content });
  // Keep the last N turns (user+assistant pairs), trimmed from the front.
  const maxMessages = MAX_TURNS_PER_CHANNEL * 2;
  if (history.length > maxMessages) {
    history.splice(0, history.length - maxMessages);
  }
  channelHistory.set(channelId, history);
}

export function clearHistory(channelId) {
  channelHistory.delete(channelId);
}
