import { useEffect, useState } from 'react';
import { api } from '../api.js';

function formatTime(iso) {
  return new Date(iso + 'Z').toLocaleString();
}

export default function Logs() {
  const [view, setView] = useState('messages');
  const [messages, setMessages] = useState([]);
  const [usage, setUsage] = useState([]);
  const [stats, setStats] = useState(null);
  const [bots, setBots] = useState([]);

  useEffect(() => {
    api.getStats().then(setStats);
    api.getBots().then(setBots);
  }, []);

  useEffect(() => {
    if (view === 'messages') {
      api.getMessageLogs({ limit: 100 }).then(setMessages);
    } else {
      api.getUsageLogs({ limit: 100 }).then(setUsage);
    }
  }, [view]);

  function botName(id) {
    if (id == null) return '—';
    return bots.find((b) => b.id === id)?.name || `Bot #${id}`;
  }

  return (
    <div>
      <div className="page-title">Logs & Usage</div>
      <div className="page-subtitle">Recent conversation activity and token usage across all bots.</div>

      {stats && stats.byBot.length > 0 && (
        <div className="card">
          <h3>Usage by bot</h3>
          <table>
            <thead>
              <tr>
                <th>Bot</th>
                <th>Requests</th>
                <th>Prompt tokens</th>
                <th>Completion tokens</th>
              </tr>
            </thead>
            <tbody>
              {stats.byBot.map((row) => (
                <tr key={row.bot_id ?? 'unknown'}>
                  <td>{botName(row.bot_id)}</td>
                  <td>{row.requestCount}</td>
                  <td>{row.promptTokens}</td>
                  <td>{row.completionTokens}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {stats && stats.byModel.length > 0 && (
        <div className="card">
          <h3>Usage by model</h3>
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Requests</th>
                <th>Prompt tokens</th>
                <th>Completion tokens</th>
              </tr>
            </thead>
            <tbody>
              {stats.byModel.map((row) => (
                <tr key={row.model}>
                  <td>{row.model}</td>
                  <td>{row.requestCount}</td>
                  <td>{row.promptTokens}</td>
                  <td>{row.completionTokens}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            className={`btn ${view === 'messages' ? '' : 'btn-secondary'}`}
            onClick={() => setView('messages')}
          >
            Messages
          </button>
          <button
            className={`btn ${view === 'usage' ? '' : 'btn-secondary'}`}
            onClick={() => setView('usage')}
          >
            Usage
          </button>
        </div>

        {view === 'messages' ? (
          messages.length === 0 ? (
            <div className="empty-state">No messages logged yet.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Bot</th>
                  <th>Role</th>
                  <th>Channel</th>
                  <th>Content</th>
                </tr>
              </thead>
              <tbody>
                {messages.map((m) => (
                  <tr key={m.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatTime(m.created_at)}</td>
                    <td>{botName(m.bot_id)}</td>
                    <td>{m.role}</td>
                    <td>{m.channel_id || '—'}</td>
                    <td style={{ maxWidth: 400, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {m.content}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : usage.length === 0 ? (
          <div className="empty-state">No usage logged yet.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Bot</th>
                <th>Model</th>
                <th>Channel</th>
                <th>Prompt tokens</th>
                <th>Completion tokens</th>
              </tr>
            </thead>
            <tbody>
              {usage.map((u) => (
                <tr key={u.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatTime(u.created_at)}</td>
                  <td>{botName(u.bot_id)}</td>
                  <td>{u.model}</td>
                  <td>{u.channel_id || '—'}</td>
                  <td>{u.prompt_tokens}</td>
                  <td>{u.completion_tokens}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
