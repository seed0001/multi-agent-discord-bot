import { useEffect, useState } from 'react';
import { api } from '../api.js';

const emptyForm = {
  id: null,
  name: '',
  discord_bot_token: '',
  discord_client_id: '',
  mode: 'text',
  default_system_prompt: 'You are a helpful, friendly assistant in a Discord server.',
  default_model: '',
  wake_word: '',
};

const STATUS_LABEL = {
  online: 'Online',
  starting: 'Starting…',
  error: 'Error',
  offline: 'Offline',
};

function ChannelManager({ bot, onChanged }) {
  const [guilds, setGuilds] = useState([]);
  const [guildId, setGuildId] = useState('');
  const [textChannels, setTextChannels] = useState([]);
  const [voiceChannels, setVoiceChannels] = useState([]);
  const [pickedTextChannel, setPickedTextChannel] = useState('');
  const [pickedVoiceChannel, setPickedVoiceChannel] = useState('');
  const [allowedChannels, setAllowedChannels] = useState([]);
  const [allowedVoiceChannels, setAllowedVoiceChannels] = useState([]);

  const isVoice = bot.mode === 'voice' || bot.mode === 'both';

  function load() {
    api.getBotGuilds(bot.id).then(setGuilds);
    api.getBotChannels(bot.id).then(setAllowedChannels);
    if (isVoice) api.getBotVoiceChannels(bot.id).then(setAllowedVoiceChannels);
  }

  useEffect(load, [bot.id]);

  useEffect(() => {
    if (!guildId) {
      setTextChannels([]);
      setVoiceChannels([]);
      return;
    }
    api.getBotGuildChannels(bot.id, guildId).then(setTextChannels);
    if (isVoice) api.getBotGuildVoiceChannels(bot.id, guildId).then(setVoiceChannels);
  }, [guildId, bot.id, isVoice]);

  async function addTextChannel() {
    if (!guildId || !pickedTextChannel) return;
    await api.addBotChannel(bot.id, { guild_id: guildId, channel_id: pickedTextChannel });
    setPickedTextChannel('');
    load();
    onChanged?.();
  }

  async function removeTextChannel(channelId) {
    await api.removeBotChannel(bot.id, channelId);
    load();
    onChanged?.();
  }

  async function addVoiceChannel() {
    if (!guildId || !pickedVoiceChannel) return;
    await api.addBotVoiceChannel(bot.id, { guild_id: guildId, channel_id: pickedVoiceChannel });
    setPickedVoiceChannel('');
    load();
    onChanged?.();
  }

  async function removeVoiceChannel(channelId) {
    await api.removeBotVoiceChannel(bot.id, channelId);
    load();
    onChanged?.();
  }

  return (
    <div className="card" style={{ background: 'var(--bg-elevated)' }}>
      <h3>Channels for {bot.name}</h3>
      {guilds.length === 0 ? (
        <div className="empty-state">
          This bot hasn't been invited to any server yet, or hasn't finished connecting.
        </div>
      ) : (
        <>
          <div className="field">
            <label>Server</label>
            <select value={guildId} onChange={(e) => setGuildId(e.target.value)}>
              <option value="">Select a server...</option>
              {guilds.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="row">
            <div className="field">
              <label>Add a text channel this bot should reply in</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <select
                  value={pickedTextChannel}
                  onChange={(e) => setPickedTextChannel(e.target.value)}
                  disabled={!guildId}
                >
                  <option value="">Select a channel...</option>
                  {textChannels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-secondary" onClick={addTextChannel} disabled={!pickedTextChannel}>
                  Add
                </button>
              </div>
            </div>

            {isVoice && (
              <div className="field">
                <label>Add a voice channel this bot should auto-join</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    value={pickedVoiceChannel}
                    onChange={(e) => setPickedVoiceChannel(e.target.value)}
                    disabled={!guildId}
                  >
                    <option value="">Select a channel...</option>
                    {voiceChannels.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-secondary" onClick={addVoiceChannel} disabled={!pickedVoiceChannel}>
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <div style={{ marginTop: 16 }}>
        <strong style={{ fontSize: 13 }}>Text channels (reply allow-list)</strong>
        {allowedChannels.length === 0 ? (
          <div className="empty-state">No channels yet — this bot won't reply anywhere until you add one.</div>
        ) : (
          <table>
            <tbody>
              {allowedChannels.map((c) => (
                <tr key={c.id}>
                  <td>{c.guildName || c.guild_id}</td>
                  <td>{c.channelName ? `#${c.channelName}` : c.channel_id}</td>
                  <td>
                    <button className="btn btn-danger" onClick={() => removeTextChannel(c.channel_id)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {isVoice && (
        <div style={{ marginTop: 16 }}>
          <strong style={{ fontSize: 13 }}>Voice channels (auto-join on demand)</strong>
          {allowedVoiceChannels.length === 0 ? (
            <div className="empty-state">No voice channels configured yet.</div>
          ) : (
            <table>
              <tbody>
                {allowedVoiceChannels.map((c) => (
                  <tr key={c.id}>
                    <td>{c.guildName || c.guild_id}</td>
                    <td>{c.channelName || c.channel_id}</td>
                    <td>
                      <button className="btn btn-danger" onClick={() => removeVoiceChannel(c.channel_id)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export default function Bots() {
  const [bots, setBots] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState('');
  const [expandedBotId, setExpandedBotId] = useState(null);

  function load() {
    api.getBots().then(setBots);
  }

  useEffect(load, []);

  function startEdit(bot) {
    setForm({
      id: bot.id,
      name: bot.name,
      discord_bot_token: '',
      discord_client_id: bot.discord_client_id,
      mode: bot.mode,
      default_system_prompt: bot.default_system_prompt,
      default_model: bot.default_model,
      wake_word: bot.wake_word || '',
    });
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name,
        discord_client_id: form.discord_client_id,
        mode: form.mode,
        default_system_prompt: form.default_system_prompt,
        default_model: form.default_model || null,
        wake_word: form.mode === 'text' ? null : form.wake_word || null,
      };
      if (form.discord_bot_token) payload.discord_bot_token = form.discord_bot_token;

      if (form.id) {
        await api.updateBot(form.id, payload);
      } else {
        if (!form.discord_bot_token) {
          setError('discord_bot_token is required for a new bot');
          setSaving(false);
          return;
        }
        await api.createBot(payload);
      }
      setForm(emptyForm);
      load();
    } catch (err) {
      setError(err.message || 'Failed to save bot');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    await api.deleteBot(id);
    if (form.id === id) setForm(emptyForm);
    if (expandedBotId === id) setExpandedBotId(null);
    load();
  }

  async function handleEnhance() {
    if (!form.default_system_prompt.trim()) return;
    setEnhancing(true);
    setError('');
    try {
      const result = await api.enhancePersona({
        name: form.name,
        system_prompt: form.default_system_prompt,
        model: form.default_model || undefined,
      });
      setForm((f) => ({ ...f, default_system_prompt: result.system_prompt }));
    } catch (err) {
      setError(err.message || 'Failed to enhance prompt');
    } finally {
      setEnhancing(false);
    }
  }

  return (
    <div>
      <div className="page-title">Bots</div>
      <div className="page-subtitle">
        Create and manage individual Discord bots, each with its own token, mode, and channel allow-list.
      </div>

      <form className="card" onSubmit={handleSubmit}>
        <h3>{form.id ? `Edit ${form.name}` : 'New bot'}</h3>
        <div className="row">
          <div className="field">
            <label>Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Support bot"
              required
            />
          </div>
          <div className="field">
            <label>Mode</label>
            <select value={form.mode} onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value }))}>
              <option value="text">Text only</option>
              <option value="voice">Voice only</option>
              <option value="both">Text + voice</option>
            </select>
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label>Discord bot token{form.id ? ' (leave blank to keep current)' : ''}</label>
            <input
              type="password"
              value={form.discord_bot_token}
              onChange={(e) => setForm((f) => ({ ...f, discord_bot_token: e.target.value }))}
              placeholder={form.id ? '••••••••' : 'From the Discord Developer Portal'}
            />
          </div>
          <div className="field">
            <label>Discord client ID</label>
            <input
              value={form.discord_client_id}
              onChange={(e) => setForm((f) => ({ ...f, discord_client_id: e.target.value }))}
              required
            />
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label>Default model (optional)</label>
            <input
              value={form.default_model}
              onChange={(e) => setForm((f) => ({ ...f, default_model: e.target.value }))}
              placeholder="Uses the global default if blank"
            />
          </div>
          {form.mode !== 'text' && (
            <div className="field">
              <label>Wake word</label>
              <input
                value={form.wake_word}
                onChange={(e) => setForm((f) => ({ ...f, wake_word: e.target.value }))}
                placeholder="e.g. hey bot"
              />
            </div>
          )}
        </div>

        <div className="field">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ marginBottom: 0 }}>Default system prompt</label>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={handleEnhance}
              disabled={enhancing || !form.default_system_prompt.trim()}
            >
              {enhancing ? 'Enhancing...' : '✨ Enhance with AI'}
            </button>
          </div>
          <textarea
            value={form.default_system_prompt}
            onChange={(e) => setForm((f) => ({ ...f, default_system_prompt: e.target.value }))}
            required
          />
        </div>

        <button className="btn" type="submit" disabled={saving}>
          {saving ? 'Saving...' : form.id ? 'Update bot' : 'Create bot'}
        </button>
        {form.id && (
          <button type="button" className="btn btn-secondary" style={{ marginLeft: 8 }} onClick={() => setForm(emptyForm)}>
            Cancel edit
          </button>
        )}
        {error && <div className="error-text">{error}</div>}
      </form>

      <div className="card">
        <h3>Existing bots</h3>
        {bots.length === 0 ? (
          <div className="empty-state">No bots yet — create one above.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Mode</th>
                <th>Status</th>
                <th></th>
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
                  <td>
                    <button className="btn btn-secondary" onClick={() => setExpandedBotId(expandedBotId === b.id ? null : b.id)}>
                      {expandedBotId === b.id ? 'Hide channels' : 'Manage channels'}
                    </button>
                    <button className="btn btn-secondary" style={{ marginLeft: 6 }} onClick={() => startEdit(b)}>
                      Edit
                    </button>
                    <button className="btn btn-danger" style={{ marginLeft: 6 }} onClick={() => handleDelete(b.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {expandedBotId && bots.find((b) => b.id === expandedBotId) && (
        <ChannelManager bot={bots.find((b) => b.id === expandedBotId)} onChanged={load} />
      )}
    </div>
  );
}
