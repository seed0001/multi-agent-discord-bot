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

  getPersonas: () => request('/personas'),
  createPersona: (data) => request('/personas', { method: 'POST', body: JSON.stringify(data) }),
  updatePersona: (id, data) => request(`/personas/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePersona: (id) => request(`/personas/${id}`, { method: 'DELETE' }),
  enhancePersona: (data) => request('/personas/enhance', { method: 'POST', body: JSON.stringify(data) }),

  getGuilds: () => request('/guilds'),
  getGuildChannels: (guildId) => request(`/guilds/${guildId}/channels`),
  updateGuild: (guildId, data) => request(`/guilds/${guildId}`, { method: 'PUT', body: JSON.stringify(data) }),

  getMessageLogs: (params = {}) => request(`/logs/messages?${new URLSearchParams(params)}`),
  getUsageLogs: (params = {}) => request(`/logs/usage?${new URLSearchParams(params)}`),
  getStats: () => request('/logs/stats'),

  getMemory: () => request('/memory'),
  clearMemory: (channelId) => request(`/memory/${channelId}`, { method: 'DELETE' }),
  clearAllMemory: () => request('/memory', { method: 'DELETE' }),
};
