import { Router } from 'express';
import { db } from '../../db.js';

export const personasRouter = Router();

personasRouter.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM personas ORDER BY guild_id, channel_id IS NULL DESC, id DESC').all();
  res.json(rows);
});

personasRouter.post('/', (req, res) => {
  const { guild_id, channel_id, name, system_prompt, model } = req.body ?? {};
  if (!guild_id || !name || !system_prompt) {
    return res.status(400).json({ error: 'guild_id, name, and system_prompt are required' });
  }
  const result = db
    .prepare(
      `INSERT INTO personas (guild_id, channel_id, name, system_prompt, model)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(guild_id, channel_id || null, name, system_prompt, model || null);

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
