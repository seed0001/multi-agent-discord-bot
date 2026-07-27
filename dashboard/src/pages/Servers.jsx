import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Servers() {
  const [guilds, setGuilds] = useState([]);
  const [busyId, setBusyId] = useState(null);

  function load() {
    api.getGuilds().then(setGuilds);
  }

  useEffect(load, []);

  async function toggle(guild) {
    setBusyId(guild.id);
    try {
      await api.updateGuild(guild.id, { enabled: !guild.enabled, name: guild.name });
      load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-title">Servers</div>
      <div className="page-subtitle">Servers the bot has joined. Disable to stop AI responses there entirely.</div>

      <div className="card">
        {guilds.length === 0 ? (
          <div className="empty-state">No servers yet — invite the bot to a Discord server.</div>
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
