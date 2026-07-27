import { Readable } from 'node:stream';
import { createAudioResource, StreamType } from '@discordjs/voice';
import { getConfig } from '../../db.js';

/**
 * Synthesizes speech for the given text via OpenAI's TTS endpoint and returns
 * an @discordjs/voice AudioResource ready to be played (mp3 is transcoded to
 * Opus internally via prism-media + ffmpeg-static).
 */
export async function synthesizeSpeech(text) {
  const config = getConfig();
  if (!config.openai_api_key) {
    throw new Error('OpenAI API key is not configured. Set it in the dashboard Bot Config tab.');
  }

  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.openai_api_key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini-tts',
      voice: 'alloy',
      input: text,
      response_format: 'mp3',
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`OpenAI TTS request failed (${response.status}): ${errText || response.statusText}`);
  }

  const mp3Buffer = Buffer.from(await response.arrayBuffer());
  return createAudioResource(Readable.from(mp3Buffer), { inputType: StreamType.Arbitrary });
}
