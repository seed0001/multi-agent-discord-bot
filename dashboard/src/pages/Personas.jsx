import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useBots } from '../useBots.js';

const emptyForm = { id: null, guild_id: '', channel_id: '', name: '', system_prompt: '', model: '' };

export default function Personas() {
  const { bots, selectedBotId, setSelectedBotId, loaded } = useBots();
  const [personas, setPersonas] = useState([]);
  const [guilds, setGuilds] = useState([]);
  const [channels, setChannels] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState('');

  function load() {
    if (!selectedBotId) return;
    api.getPersonas(selectedBotId).then(setPersonas);
    api.getBotGuilds(selectedBotId).then(setGuilds);
  }

  useEffect(load, [selectedBotId]);

  useEffect(() => {
    if (!form.guild_id || !selectedBotId) {
      setChannels([]);
      return;
    }
    api.getBotGuildChannels(selectedBotId, form.guild_id).then(setChannels).catch(() => setChannels([]));
  }, [form.guild_id, selectedBotId]);

  function guildName(id) {
    return guilds.find((g) => g.id === id)?.name || id;
  }

  function startEdit(persona) {
    setForm({
      id: persona.id,
      guild_id: persona.guild_id,
      channel_id: persona.channel_id || '',
      name: persona.name,
      system_prompt: persona.system_prompt,
      model: persona.model || '',
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        bot_id: selectedBotId,
        guild_id: form.guild_id,
        channel_id: form.channel_id || null,
        name: form.name,
        system_prompt: form.system_prompt,
        model: form.model || null,
      };
      if (form.id) {
        await api.updatePersona(form.id, payload);
      } else {
        await api.createPersona(payload);
      }
      setForm(emptyForm);
      load();
    } catch (err) {
      setError(err.message || 'Failed to save persona');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    await api.deletePersona(id);
    if (form.id === id) setForm(emptyForm);
    load();
  }

  async function handleEnhance() {
    if (!form.system_prompt.trim()) return;
    setEnhancing(true);
    setError('');
    try {
      const result = await api.enhancePersona({
        name: form.name,
        system_prompt: form.system_prompt,
        model: form.model || undefined,
      });
      setForm((f) => ({ ...f, system_prompt: result.system_prompt }));
    } catch (err) {
      setError(err.message || 'Failed to enhance persona');
    } finally {
      setEnhancing(false);
    }
  }

  if (loaded && bots.length === 0) {
    return (
      <div>
        <div className="page-title">Personas</div>
        <div className="empty-state">Create a bot on the Bots tab first, then come back to give it personas.</div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-title">Personas</div>
      <div className="page-subtitle">
        Scope a system prompt (and optionally a model) to a server, or a specific channel within it.
        Channel-specific personas win; otherwise the server default applies; otherwise that bot's own default.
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

      <form className="card" onSubmit={handleSubmit}>
        <h3>{form.id ? 'Edit persona' : 'New persona'}</h3>
        <div className="row">
          <div className="field">
            <label>Server</label>
            <select
              value={form.guild_id}
              onChange={(e) => setForm((f) => ({ ...f, guild_id: e.target.value, channel_id: '' }))}
              required
            >
              <option value="" disabled>
                Select a server...
              </option>
              {guilds.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Channel (optional — leave blank for server default)</label>
            <select
              value={form.channel_id}
              onChange={(e) => setForm((f) => ({ ...f, channel_id: e.target.value }))}
              disabled={!form.guild_id}
            >
              <option value="">Server default (all channels)</option>
              {channels.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label>Persona name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Support bot"
              required
            />
          </div>
          <div className="field">
            <label>Model override (optional)</label>
            <input
              value={form.model}
              onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
              placeholder="Uses this bot's default model if blank"
            />
          </div>
        </div>

        <div className="field">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ marginBottom: 0 }}>System prompt</label>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={handleEnhance}
              disabled={enhancing || !form.system_prompt.trim()}
            >
              {enhancing ? 'Enhancing...' : '✨ Enhance with AI'}
            </button>
          </div>
          <textarea
            value={form.system_prompt}
            onChange={(e) => setForm((f) => ({ ...f, system_prompt: e.target.value }))}
            required
          />
        </div>

        <button className="btn" type="submit" disabled={saving || !selectedBotId}>
          {saving ? 'Saving...' : form.id ? 'Update persona' : 'Create persona'}
        </button>
        {form.id && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginLeft: 8 }}
            onClick={() => setForm(emptyForm)}
          >
            Cancel edit
          </button>
        )}
        {error && <div className="error-text">{error}</div>}
      </form>

      <div className="card">
        <h3>Existing personas</h3>
        {personas.length === 0 ? (
          <div className="empty-state">No personas yet — create one above.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Server</th>
                <th>Scope</th>
                <th>Model</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {personas.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{guildName(p.guild_id)}</td>
                  <td>{p.channel_id ? `#${p.channel_id}` : 'Server default'}</td>
                  <td>{p.model || 'default'}</td>
                  <td>
                    <button className="btn-secondary btn" onClick={() => startEdit(p)}>
                      Edit
                    </button>
                    <button
                      className="btn btn-danger"
                      style={{ marginLeft: 6 }}
                      onClick={() => handleDelete(p.id)}
                    >
                      Delete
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
