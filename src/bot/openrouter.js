import { getConfig } from '../db.js';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * @param {{messages: {role: string, content: string}[], model?: string}} params
 * @returns {Promise<{content: string, model: string, promptTokens: number, completionTokens: number}>}
 */
export async function chatCompletion({ messages, model }) {
  const config = getConfig();
  const apiKey = config.openrouter_api_key;
  if (!apiKey) {
    throw new Error('OpenRouter API key is not configured. Set it in the dashboard Bot Config tab.');
  }
  const resolvedModel = model || config.default_model;

  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://github.com/',
      'X-Title': 'Discord OpenRouter Bot',
    },
    body: JSON.stringify({
      model: resolvedModel,
      messages,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`OpenRouter request failed (${response.status}): ${text || response.statusText}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  const content = choice?.message?.content ?? '';
  const usage = data.usage ?? {};

  return {
    content,
    model: data.model || resolvedModel,
    promptTokens: usage.prompt_tokens ?? 0,
    completionTokens: usage.completion_tokens ?? 0,
  };
}
