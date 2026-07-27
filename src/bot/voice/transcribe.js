import prism from 'prism-media';
import { EndBehaviorType } from '@discordjs/voice';
import { getConfig } from '../../db.js';
import { pcmToWav } from './wav.js';

const SAMPLE_RATE = 48000;
const CHANNELS = 2;
const BYTES_PER_SAMPLE = 2;
const BYTES_PER_SECOND = SAMPLE_RATE * CHANNELS * BYTES_PER_SAMPLE;
const MIN_CLIP_SECONDS = 0.4;

async function transcribeWavBuffer(wavBuffer) {
  const config = getConfig();
  if (!config.openai_api_key) {
    throw new Error('OpenAI API key is not configured. Set it in the dashboard Bot Config tab.');
  }

  const form = new FormData();
  form.append('file', new Blob([wavBuffer], { type: 'audio/wav' }), 'clip.wav');
  form.append('model', 'whisper-1');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.openai_api_key}` },
    body: form,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Whisper transcription failed (${response.status}): ${text || response.statusText}`);
  }

  const data = await response.json();
  return (data.text || '').trim();
}

/**
 * Subscribes to one speaking user's audio in a voice connection, buffers a
 * single utterance (ended by ~1s of silence), and calls onTranscript with the
 * resulting text once transcribed. Re-subscribes automatically for their next
 * utterance after this one ends.
 */
export function subscribeToSpeaker(connection, userId, onTranscript, onError) {
  const opusStream = connection.receiver.subscribe(userId, {
    end: { behavior: EndBehaviorType.AfterSilence, duration: 1000 },
  });
  const pcmStream = opusStream.pipe(
    new prism.opus.Decoder({ rate: SAMPLE_RATE, channels: CHANNELS, frameSize: 960 })
  );

  const chunks = [];
  pcmStream.on('data', (chunk) => chunks.push(chunk));

  pcmStream.on('end', async () => {
    const pcmBuffer = Buffer.concat(chunks);
    if (pcmBuffer.length < BYTES_PER_SECOND * MIN_CLIP_SECONDS) return; // too short to bother

    try {
      const wavBuffer = pcmToWav(pcmBuffer, { sampleRate: SAMPLE_RATE, channels: CHANNELS });
      const text = await transcribeWavBuffer(wavBuffer);
      if (text) onTranscript(text);
    } catch (err) {
      onError?.(err);
    }
  });

  pcmStream.on('error', (err) => onError?.(err));
  opusStream.on('error', (err) => onError?.(err));
}
