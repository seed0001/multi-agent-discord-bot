import { Router } from 'express';
import { getConfig, updateConfig } from '../../db.js';

export const configRouter = Router();

function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}${'•'.repeat(Math.max(key.length - 8, 4))}${key.slice(-4)}`;
}

function serializeConfig(config) {
  return {
    openrouter_api_key_masked: maskKey(config.openrouter_api_key),
    has_openrouter_api_key: !!config.openrouter_api_key,
    openai_api_key_masked: maskKey(config.openai_api_key),
    has_openai_api_key: !!config.openai_api_key,
    default_model: config.default_model,
    global_system_prompt: config.global_system_prompt,
  };
}

configRouter.get('/', (req, res) => {
  res.json(serializeConfig(getConfig()));
});

configRouter.put('/', (req, res) => {
  const { openrouter_api_key, openai_api_key, default_model, global_system_prompt } = req.body ?? {};

  for (const [field, value] of Object.entries({
    default_model,
    global_system_prompt,
    openrouter_api_key,
    openai_api_key,
  })) {
    if (value !== undefined && typeof value !== 'string') {
      return res.status(400).json({ error: `${field} must be a string` });
    }
  }

  // Empty string for an API key means "leave unchanged" so the masked value
  // round-tripping from the UI doesn't blow away a previously saved key.
  const updated = updateConfig({
    openrouter_api_key: openrouter_api_key || undefined,
    openai_api_key: openai_api_key || undefined,
    default_model,
    global_system_prompt,
  });

  res.json(serializeConfig(updated));
});
