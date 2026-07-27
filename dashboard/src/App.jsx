import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import Login from './pages/Login.jsx';
import Overview from './pages/Overview.jsx';
import BotConfig from './pages/BotConfig.jsx';
import Bots from './pages/Bots.jsx';
import Personas from './pages/Personas.jsx';
import Servers from './pages/Servers.jsx';
import Memory from './pages/Memory.jsx';
import Logs from './pages/Logs.jsx';

const TABS = [
  { key: 'overview', label: 'Overview', Component: Overview },
  { key: 'bots', label: 'Bots', Component: Bots },
  { key: 'config', label: 'Bot Config', Component: BotConfig },
  { key: 'personas', label: 'Personas', Component: Personas },
  { key: 'servers', label: 'Servers', Component: Servers },
  { key: 'memory', label: 'Memory', Component: Memory },
  { key: 'logs', label: 'Logs & Usage', Component: Logs },
];

export default function App() {
  const [authState, setAuthState] = useState('checking'); // checking | out | in
  const [activeTab, setActiveTab] = useState('overview');
  const [status, setStatus] = useState(null);

  const refreshStatus = useCallback(() => {
    api.status().then(setStatus).catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    api
      .me()
      .then(() => setAuthState('in'))
      .catch(() => setAuthState('out'));
  }, []);

  useEffect(() => {
    if (authState !== 'in') return;
    refreshStatus();
    const interval = setInterval(refreshStatus, 15000);
    return () => clearInterval(interval);
  }, [authState, refreshStatus]);

  if (authState === 'checking') return null;
  if (authState === 'out') return <Login onLoggedIn={() => setAuthState('in')} />;

  const ActiveComponent = TABS.find((t) => t.key === activeTab)?.Component ?? Overview;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-title">Bot Dashboard</div>
        <div className="sidebar-status">
          <span
            className={`status-dot ${status?.bots?.some((b) => b.status === 'online') ? 'online' : ''}`}
          />
          {status?.bots?.length
            ? `${status.bots.filter((b) => b.status === 'online').length}/${status.bots.length} bots online`
            : 'No bots yet'}
        </div>
        <nav style={{ marginTop: 12 }}>
          {TABS.map((tab) => (
            <button
              key={tab.key}
              className={`nav-item ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button
            className="nav-item"
            onClick={() => api.logout().then(() => setAuthState('out'))}
          >
            Log out
          </button>
        </div>
      </aside>
      <main className="main">
        <ActiveComponent status={status} refreshStatus={refreshStatus} />
      </main>
    </div>
  );
}
