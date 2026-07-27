import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useBots } from '../useBots.js';

export default function Servers() {
  const { bots, selectedBotId, setSelectedBotId, loaded } = useBots();
  const [guilds, setGuilds] = useState([]);
  const [busyId, setBusyId] = useState(null);

  function load() {
    if (!selectedBotId) return;
    api.getBotGuilds(selectedBotId).then(setGuilds);
  }

  useEffect(load, [selectedBotId]);

  async function toggle(guild) {
    setBusyId(guild.id);
    try {
      await api.updateBotGuild(selectedBotId, guild.id, { enabled: !guild.enabled, name: guild.name });
      load();
    } finally {
      setBusyId(null);
    }
  }

  if (loaded && bots.length === 0) {
    return (
      <div>
        <div className="page-title">Servers</div>
        <div className="empty-state">Create a bot on the Bots tab first, then invite it to a server.</div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-title">Servers</div>
      <div className="page-subtitle">
        Servers this bot has joined. Disable to stop AI responses there entirely, regardless of channel
        settings.
      </div>

      <div className="field" style={{ maxWidth: 320 }}>
        <label>Bot</label>
        <select value={selectedBotId ?? ''} onChange={(e) => setSelectedBotId(Number(e.target.value))}>
          {bots.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card">
        {guilds.length === 0 ? (
          <div className="empty-state">No servers yet — invite this bot to a Discord server.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Server</th>
                <th>Members</th>
                <th>Channels</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {guilds.map((g) => (
                <tr key={g.id}>
                  <td>{g.name}</td>
                  <td>{g.memberCount ?? '—'}</td>
                  <td>{g.channelCount ?? '—'}</td>
                  <td>
                    <span className={`pill ${g.enabled ? 'on' : 'off'}`}>
                      {g.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    <button
                      className={`btn ${g.enabled ? 'btn-danger' : 'btn-secondary'}`}
                      disabled={busyId === g.id}
                      onClick={() => toggle(g)}
                    >
                      {g.enabled ? 'Disable' : 'Enable'}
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
