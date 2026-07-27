import { useEffect, useState } from 'react';
import { api } from '../api.js';

function formatTime(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString();
}

export default function Memory() {
  const [histories, setHistories] = useState([]);
  const [bots, setBots] = useState([]);
  const [busyKey, setBusyKey] = useState(null);
  const [clearingAll, setClearingAll] = useState(false);

  function load() {
    api.getMemory().then(setHistories);
    api.getBots().then(setBots);
  }

  useEffect(load, []);

  function botName(id) {
    return bots.find((b) => b.id === id)?.name || `Bot #${id}`;
  }

  async function handleClear(botId, channelId) {
    setBusyKey(`${botId}:${channelId}`);
    try {
      await api.clearMemory(botId, channelId);
      load();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClearAll() {
    setClearingAll(true);
    try {
      await api.clearAllMemory();
      load();
    } finally {
      setClearingAll(false);
    }
  }

  return (
    <div>
      <div className="page-title">Memory</div>
      <div className="page-subtitle">
        Short-term chat memory each bot keeps per channel to stay coherent within a conversation. It resets
        on its own when the process restarts — clear a channel here if a conversation needs a fresh start.
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Active channel memory</h3>
          <button className="btn btn-danger" onClick={handleClearAll} disabled={clearingAll || histories.length === 0}>
            {clearingAll ? 'Clearing...' : 'Clear all'}
          </button>
        </div>

        {histories.length === 0 ? (
          <div className="empty-state">No active conversations in memory right now.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Bot</th>
                <th>Server</th>
                <th>Channel</th>
                <th>Turns remembered</th>
                <th>Last activity</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {histories.map((h) => (
                <tr key={`${h.botId}:${h.channelId}`}>
                  <td>{botName(h.botId)}</td>
                  <td>{h.guildName || h.guildId || '—'}</td>
                  <td>{h.channelName ? `#${h.channelName}` : h.channelId}</td>
                  <td>{h.turnCount}</td>
                  <td>{formatTime(h.updatedAt)}</td>
                  <td>
                    <button
                      className="btn btn-danger"
                      disabled={busyKey === `${h.botId}:${h.channelId}`}
                      onClick={() => handleClear(h.botId, h.channelId)}
                    >
                      Clear
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
