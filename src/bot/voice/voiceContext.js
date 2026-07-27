const MAX_LINES_PER_CHANNEL = 20;

/** @type {Map<string, {userId: string, text: string, timestamp: number}[]>} */
const transcripts = new Map();

export function appendUtterance(channelId, userId, text) {
  const lines = transcripts.get(channelId) ?? [];
  lines.push({ userId, text, timestamp: Date.now() });
  if (lines.length > MAX_LINES_PER_CHANNEL) {
    lines.splice(0, lines.length - MAX_LINES_PER_CHANNEL);
  }
  transcripts.set(channelId, lines);
}

export function getRecentTranscript(channelId) {
  return transcripts.get(channelId) ?? [];
}

export function clearTranscript(channelId) {
  transcripts.delete(channelId);
}

export function containsWakeWord(text, wakeWord) {
  if (!wakeWord || !text) return false;
  return text.toLowerCase().includes(wakeWord.toLowerCase());
}
