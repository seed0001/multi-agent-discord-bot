import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function BotConfig() {
  const [config, setConfig] = useState(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [openaiKeyInput, setOpenaiKeyInput] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [globalPrompt, setGlobalPrompt] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.getConfig().then((c) => {
      setConfig(c);
      setDefaultModel(c.default_model);
      setGlobalPrompt(c.global_system_prompt);
    });
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await api.updateConfig({
        openrouter_api_key: apiKeyInput,
        openai_api_key: openaiKeyInput,
        default_model: defaultModel,
        global_system_prompt: globalPrompt,
      });
      setConfig(updated);
      setApiKeyInput('');
      setOpenaiKeyInput('');
      setMessage('Saved.');
    } catch (err) {
      setError(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  if (!config) return null;

  return (
    <div>
      <div className="page-title">Bot Config</div>
      <div className="page-subtitle">
        Shared connections used by every bot, and the fallback defaults a bot uses if it hasn't set its
        own.
      </div>

      <form className="card" onSubmit={handleSave}>
        <div className="field">
          <label htmlFor="apiKey">OpenRouter API key</label>
          <input
            id="apiKey"
            type="password"
            placeholder={config.has_openrouter_api_key ? config.openrouter_api_key_masked : 'sk-or-...'}
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="openaiKey">OpenAI API key (voice transcription &amp; text-to-speech)</label>
          <input
            id="openaiKey"
            type="password"
            placeholder={config.has_openai_api_key ? config.openai_api_key_masked : 'sk-...'}
            value={openaiKeyInput}
            onChange={(e) => setOpenaiKeyInput(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="model">Fallback default model</label>
          <input
            id="model"
            value={defaultModel}
            onChange={(e) => setDefaultModel(e.target.value)}
            placeholder="openai/gpt-4o-mini"
          />
        </div>

        <div className="field">
          <label htmlFor="prompt">Fallback system prompt</label>
          <textarea
            id="prompt"
            value={globalPrompt}
            onChange={(e) => setGlobalPrompt(e.target.value)}
          />
        </div>

        <button className="btn" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        {message && <span style={{ marginLeft: 12, color: 'var(--success)', fontSize: 13 }}>{message}</span>}
        {error && <div className="error-text">{error}</div>}
      </form>
    </div>
  );
}
