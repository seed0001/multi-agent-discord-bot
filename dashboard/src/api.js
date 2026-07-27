async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body.error || message;
    } catch {
      // ignore non-JSON error bodies
    }
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  me: () => request('/auth/me'),
  login: (password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ password }) }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  status: () => request('/status'),

  getConfig: () => request('/config'),
  updateConfig: (data) => request('/config', { method: 'PUT', body: JSON.stringify(data) }),

  getBots: () => request('/bots'),
  createBot: (data) => request('/bots', { method: 'POST', body: JSON.stringify(data) }),
  updateBot: (id, data) => request(`/bots/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBot: (id) => request(`/bots/${id}`, { method: 'DELETE' }),

  getBotChannels: (botId) => request(`/bots/${botId}/channels`),
  addBotChannel: (botId, data) => request(`/bots/${botId}/channels`, { method: 'POST', body: JSON.stringify(data) }),
  removeBotChannel: (botId, channelId) => request(`/bots/${botId}/channels/${channelId}`, { method: 'DELETE' }),

  getBotVoiceChannels: (botId) => request(`/bots/${botId}/voice-channels`),
  addBotVoiceChannel: (botId, data) => request(`/bots/${botId}/voice-channels`, { method: 'POST', body: JSON.stringify(data) }),
  removeBotVoiceChannel: (botId, channelId) => request(`/bots/${botId}/voice-channels/${channelId}`, { method: 'DELETE' }),

  getBotGuilds: (botId) => request(`/bots/${botId}/guilds`),
  updateBotGuild: (botId, guildId, data) => request(`/bots/${botId}/guilds/${guildId}`, { method: 'PUT', body: JSON.stringify(data) }),
  getBotGuildChannels: (botId, guildId) => request(`/bots/${botId}/guilds/${guildId}/channels`),
  getBotGuildVoiceChannels: (botId, guildId) => request(`/bots/${botId}/guilds/${guildId}/voice-channels`),

  getPersonas: (botId) => request(`/personas?${new URLSearchParams({ bot_id: botId })}`),
  createPersona: (data) => request('/personas', { method: 'POST', body: JSON.stringify(data) }),
  updatePersona: (id, data) => request(`/personas/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePersona: (id) => request(`/personas/${id}`, { method: 'DELETE' }),
  enhancePersona: (data) => request('/personas/enhance', { method: 'POST', body: JSON.stringify(data) }),

  getMessageLogs: (params = {}) => request(`/logs/messages?${new URLSearchParams(params)}`),
  getUsageLogs: (params = {}) => request(`/logs/usage?${new URLSearchParams(params)}`),
  getStats: (botId) => request(`/logs/stats?${new URLSearchParams(botId ? { bot_id: botId } : {})}`),

  getMemory: (botId) => request(`/memory?${new URLSearchParams(botId ? { bot_id: botId } : {})}`),
  clearMemory: (botId, channelId) => request(`/memory/${botId}/${channelId}`, { method: 'DELETE' }),
  clearAllMemory: (botId) => request(`/memory?${new URLSearchParams(botId ? { bot_id: botId } : {})}`, { method: 'DELETE' }),
};
