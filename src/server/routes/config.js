import { Router } from 'express';
import { getConfig, updateConfig } from '../../db.js';

export const configRouter = Router();

function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}${'•'.repeat(Math.max(key.length - 8, 4))}${key.slice(-4)}`;
}

configRouter.get('/', (req, res) => {
  const config = getConfig();
  res.json({
    openrouter_api_key_masked: maskKey(config.openrouter_api_key),
    has_openrouter_api_key: !!config.openrouter_api_key,
    default_model: config.default_model,
    global_system_prompt: config.global_system_prompt,
  });
});

configRouter.put('/', (req, res) => {
  const { openrouter_api_key, default_model, global_system_prompt } = req.body ?? {};

  if (default_model !== undefined && typeof default_model !== 'string') {
    return res.status(400).json({ error: 'default_model must be a string' });
  }
  if (global_system_prompt !== undefined && typeof global_system_prompt !== 'string') {
    return res.status(400).json({ error: 'global_system_prompt must be a string' });
  }
  if (openrouter_api_key !== undefined && typeof openrouter_api_key !== 'string') {
    return res.status(400).json({ error: 'openrouter_api_key must be a string' });
  }

  // Empty string for the API key means "leave unchanged" so the masked value
  // round-tripping from the UI doesn't blow away a previously saved key.
  const updated = updateConfig({
    openrouter_api_key: openrouter_api_key || undefined,
    default_model,
    global_system_prompt,
  });

  res.json({
    openrouter_api_key_masked: maskKey(updated.openrouter_api_key),
    has_openrouter_api_key: !!updated.openrouter_api_key,
    default_model: updated.default_model,
    global_system_prompt: updated.global_system_prompt,
  });
});
