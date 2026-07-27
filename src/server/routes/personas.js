import { Router } from 'express';
import { db } from '../../db.js';
import { chatCompletion } from '../../bot/openrouter.js';

export const personasRouter = Router();

personasRouter.get('/', (req, res) => {
  const { bot_id } = req.query;
  const rows = bot_id
    ? db
        .prepare('SELECT * FROM personas WHERE bot_id = ? ORDER BY guild_id, channel_id IS NULL DESC, id DESC')
        .all(bot_id)
    : db.prepare('SELECT * FROM personas ORDER BY bot_id, guild_id, channel_id IS NULL DESC, id DESC').all();
  res.json(rows);
});

personasRouter.post('/enhance', async (req, res) => {
  const { name, system_prompt, model } = req.body ?? {};
  if (!system_prompt || !system_prompt.trim()) {
    return res.status(400).json({ error: 'system_prompt is required' });
  }

  try {
    const result = await chatCompletion({
      model: model || undefined,
      messages: [
        {
          role: 'system',
          content:
            'You are a prompt engineering assistant. Rewrite the Discord bot persona system prompt the ' +
            'user gives you so it is clearer, more specific, and more effective at guiding an AI\'s tone ' +
            'and behavior, while preserving its original intent. Respond with ONLY the rewritten system ' +
            'prompt text — no preamble, no quotes, no markdown code fences.',
        },
        {
          role: 'user',
          content: name ? `Persona name: ${name}\n\nCurrent system prompt:\n${system_prompt}` : `Current system prompt:\n${system_prompt}`,
        },
      ],
    });
    res.json({ system_prompt: result.content.trim() });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Failed to enhance persona' });
  }
});

personasRouter.post('/', (req, res) => {
  const { bot_id, guild_id, channel_id, name, system_prompt, model } = req.body ?? {};
  if (!bot_id || !guild_id || !name || !system_prompt) {
    return res.status(400).json({ error: 'bot_id, guild_id, name, and system_prompt are required' });
  }
  const result = db
    .prepare(
      `INSERT INTO personas (bot_id, guild_id, channel_id, name, system_prompt, model)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(bot_id, guild_id, channel_id || null, name, system_prompt, model || null);

  const persona = db.prepare('SELECT * FROM personas WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(persona);
});

personasRouter.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM personas WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Persona not found' });

  const { guild_id, channel_id, name, system_prompt, model } = req.body ?? {};
  db.prepare(
    `UPDATE personas SET guild_id = ?, channel_id = ?, name = ?, system_prompt = ?, model = ? WHERE id = ?`
  ).run(
    guild_id ?? existing.guild_id,
    channel_id !== undefined ? channel_id || null : existing.channel_id,
    name ?? existing.name,
    system_prompt ?? existing.system_prompt,
    model !== undefined ? model || null : existing.model,
    req.params.id
  );

  res.json(db.prepare('SELECT * FROM personas WHERE id = ?').get(req.params.id));
});

personasRouter.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM personas WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Persona not found' });
  res.json({ ok: true });
});
