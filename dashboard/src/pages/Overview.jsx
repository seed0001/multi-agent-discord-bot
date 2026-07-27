import { useEffect, useState } from 'react';
import { api } from '../api.js';

function formatUptime(seconds) {
  if (!seconds && seconds !== 0) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}

const STATUS_LABEL = {
  online: 'Online',
  starting: 'Starting…',
  error: 'Error',
  offline: 'Offline',
};

export default function Overview({ status, refreshStatus }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    refreshStatus();
    api.getStats().then(setStats).catch(() => setStats(null));
  }, [refreshStatus]);

  const bots = status?.bots ?? [];
  const onlineCount = bots.filter((b) => b.status === 'online').length;

  return (
    <div>
      <div className="page-title">Overview</div>
      <div className="page-subtitle">Live status of every bot and today's activity.</div>

      <div className="stat-grid">
        <div className="stat-tile">
          <div className="value">
            {onlineCount}/{bots.length}
          </div>
          <div className="label">Bots online</div>
        </div>
        <div className="stat-tile">
          <div className="value">{formatUptime(status?.uptimeSeconds)}</div>
          <div className="label">Process uptime</div>
        </div>
        <div className="stat-tile">
          <div className="value">{stats?.today.requestCount ?? '—'}</div>
          <div className="label">Requests today</div>
        </div>
        <div className="stat-tile">
          <div className="value">
            {stats ? stats.today.promptTokens + stats.today.completionTokens : '—'}
          </div>
          <div className="label">Tokens today</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h3>Bots</h3>
        {bots.length === 0 ? (
          <div className="empty-state">No bots yet — create one on the Bots tab.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Servers</th>
              </tr>
            </thead>
            <tbody>
              {bots.map((b) => (
                <tr key={b.id}>
                  <td>{b.name}</td>
                  <td>{b.mode}</td>
                  <td>
                    <span className={`pill ${b.status === 'online' ? 'on' : 'off'}`}>
                      {STATUS_LABEL[b.status] || b.status}
                    </span>
                    {b.tag ? ` (${b.tag})` : ''}
                  </td>
                  <td>{b.guildCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>All-time usage</h3>
        {stats ? (
          <table>
            <tbody>
              <tr>
                <td>Total requests</td>
                <td>{stats.totals.requestCount}</td>
              </tr>
              <tr>
                <td>Prompt tokens</td>
                <td>{stats.totals.promptTokens}</td>
              </tr>
              <tr>
                <td>Completion tokens</td>
                <td>{stats.totals.completionTokens}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <div className="empty-state">No usage yet.</div>
        )}
      </div>
    </div>
  );
}
