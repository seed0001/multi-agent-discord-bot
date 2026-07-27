import { useEffect, useState } from 'react';
import { api } from '../api.js';

function formatUptime(seconds) {
  if (!seconds && seconds !== 0) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}

export default function Overview({ status, refreshStatus }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    refreshStatus();
    api.getStats().then(setStats).catch(() => setStats(null));
  }, [refreshStatus]);

  return (
    <div>
      <div className="page-title">Overview</div>
      <div className="page-subtitle">Live status of the bot process and today's activity.</div>

      <div className="stat-grid">
        <div className="stat-tile">
          <div className="value">{status?.botConnected ? 'Online' : 'Offline'}</div>
          <div className="label">Bot status</div>
        </div>
        <div className="stat-tile">
          <div className="value">{status?.guildCount ?? '—'}</div>
          <div className="label">Servers</div>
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
        <h3>All-time</h3>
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
