import { Router } from 'express';
import { ChannelType } from 'discord.js';
import { db } from '../../db.js';

function maskToken(token) {
  if (!token) return '';
  if (token.length <= 8) return '••••••••';
  return `${token.slice(0, 4)}${'•'.repeat(Math.max(token.length - 8, 4))}${token.slice(-4)}`;
}

function serializeBot(bot, manager) {
  const client = manager.getClient(bot.id);
  return {
    id: bot.id,
    name: bot.name,
    discord_client_id: bot.discord_client_id,
    discord_bot_token_masked: maskToken(bot.discord_bot_token),
    mode: bot.mode,
    enabled: !!bot.enabled,
    default_system_prompt: bot.default_system_prompt,
    default_model: bot.default_model,
    wake_word: bot.wake_word,
    created_at: bot.created_at,
    status: manager.getBotStatus(bot.id),
    tag: client?.isReady() ? client.user.tag : null,
    guildCount: client?.isReady() ? client.guilds.cache.size : 0,
  };
}

/**
 * @param {typeof import('../../bot/manager.js')} manager
 */
export function createBotsRouter(manager) {
  const router = Router();

  router.get('/', (req, res) => {
    const bots = db.prepare('SELECT * FROM bots ORDER BY id').all();
    res.json(bots.map((b) => serializeBot(b, manager)));
  });

  router.post('/', async (req, res) => {
    const {
      name,
      discord_bot_token,
      discord_client_id,
      mode,
      default_system_prompt,
      default_model,
      wake_word,
    } = req.body ?? {};

    if (!name || !discord_bot_token || !discord_client_id) {
      return res.status(400).json({ error: 'name, discord_bot_token, and discord_client_id are required' });
    }
    if (mode && !['text', 'voice', 'both'].includes(mode)) {
      return res.status(400).json({ error: 'mode must be text, voice, or both' });
    }

    const result = db
      .prepare(
        `INSERT INTO bots (name, discord_bot_token, discord_client_id, mode, enabled, default_system_prompt, default_model, wake_word)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)`
      )
      .run(
        name,
        discord_bot_token,
        discord_client_id,
        mode || 'text',
        default_system_prompt || 'You are a helpful, friendly assistant in a Discord server.',
        default_model || '',
        wake_word || null
      );

    const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(result.lastInsertRowid);

    try {
      await manager.startBot(bot);
    } catch (err) {
      return res.status(201).json({ ...serializeBot(bot, manager), startError: err.message });
    }

    res.status(201).json(serializeBot(bot, manager));
  });

  router.put('/:id', async (req, res) => {
    const existing = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Bot not found' });

    const {
      name,
      discord_bot_token,
      discord_client_id,
      mode,
      enabled,
      default_system_prompt,
      default_model,
      wake_word,
    } = req.body ?? {};

    if (mode && !['text', 'voice', 'both'].includes(mode)) {
      return res.status(400).json({ error: 'mode must be text, voice, or both' });
    }

    db.prepare(
      `UPDATE bots SET name = ?, discord_bot_token = ?, discord_client_id = ?, mode = ?, enabled = ?,
       default_system_prompt = ?, default_model = ?, wake_word = ? WHERE id = ?`
    ).run(
      name ?? existing.name,
      discord_bot_token || existing.discord_bot_token,
      discord_client_id ?? existing.discord_client_id,
      mode ?? existing.mode,
      enabled !== undefined ? (enabled ? 1 : 0) : existing.enabled,
      default_system_prompt ?? existing.default_system_prompt,
      default_model ?? existing.default_model,
      wake_word !== undefined ? wake_word || null : existing.wake_word,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.id);

    try {
      if (updated.enabled) {
        await manager.restartBot(updated.id);
      } else {
        await manager.stopBot(updated.id);
      }
    } catch (err) {
      return res.json({ ...serializeBot(updated, manager), startError: err.message });
    }

    res.json(serializeBot(updated, manager));
  });

  router.delete('/:id', async (req, res) => {
    const existing = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Bot not found' });

    await manager.stopBot(existing.id);
    db.prepare('DELETE FROM bots WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Text channel allow-list ---

  router.get('/:id/channels', (req, res) => {
    const rows = db.prepare('SELECT * FROM bot_channels WHERE bot_id = ? ORDER BY id').all(req.params.id);
    const client = manager.getClient(req.params.id);
    res.json(
      rows.map((row) => {
        const channel = client?.isReady() ? client.channels.cache.get(row.channel_id) : null;
        return { ...row, channelName: channel?.name ?? null, guildName: channel?.guild?.name ?? null };
      })
    );
  });

  router.post('/:id/channels', (req, res) => {
    const { guild_id, channel_id } = req.body ?? {};
    if (!guild_id || !channel_id) return res.status(400).json({ error: 'guild_id and channel_id are required' });
    db.prepare(
      `INSERT OR IGNORE INTO bot_channels (bot_id, guild_id, channel_id) VALUES (?, ?, ?)`
    ).run(req.params.id, guild_id, channel_id);
    res.status(201).json({ ok: true });
  });

  router.delete('/:id/channels/:channelId', (req, res) => {
    db.prepare('DELETE FROM bot_channels WHERE bot_id = ? AND channel_id = ?').run(
      req.params.id,
      req.params.channelId
    );
    res.json({ ok: true });
  });

  // --- Voice channel auto-join list ---

  router.get('/:id/voice-channels', (req, res) => {
    const rows = db.prepare('SELECT * FROM bot_voice_channels WHERE bot_id = ? ORDER BY id').all(req.params.id);
    const client = manager.getClient(req.params.id);
    res.json(
      rows.map((row) => {
        const channel = client?.isReady() ? client.channels.cache.get(row.channel_id) : null;
        return { ...row, channelName: channel?.name ?? null, guildName: channel?.guild?.name ?? null };
      })
    );
  });

  router.post('/:id/voice-channels', (req, res) => {
    const { guild_id, channel_id } = req.body ?? {};
    if (!guild_id || !channel_id) return res.status(400).json({ error: 'guild_id and channel_id are required' });
    db.prepare(
      `INSERT OR IGNORE INTO bot_voice_channels (bot_id, guild_id, channel_id) VALUES (?, ?, ?)`
    ).run(req.params.id, guild_id, channel_id);
    res.status(201).json({ ok: true });
  });

  router.delete('/:id/voice-channels/:channelId', (req, res) => {
    db.prepare('DELETE FROM bot_voice_channels WHERE bot_id = ? AND channel_id = ?').run(
      req.params.id,
      req.params.channelId
    );
    res.json({ ok: true });
  });

  // --- Guilds/channels live from this bot's own Discord client ---

  router.get('/:id/guilds', (req, res) => {
    const client = manager.getClient(req.params.id);
    const settingsByGuild = new Map(
      db.prepare('SELECT * FROM bot_guild_settings WHERE bot_id = ?').all(req.params.id).map((row) => [row.guild_id, row])
    );

    if (!client || !client.isReady()) {
      return res.json(
        Array.from(settingsByGuild.values()).map((row) => ({
          id: row.guild_id,
          name: row.name,
          enabled: !!row.enabled,
          memberCount: null,
          channelCount: null,
        }))
      );
    }

    const guilds = client.guilds.cache.map((guild) => {
      const settings = settingsByGuild.get(guild.id);
      return {
        id: guild.id,
        name: guild.name,
        enabled: settings ? !!settings.enabled : true,
        memberCount: guild.memberCount ?? null,
        channelCount: guild.channels.cache.size,
      };
    });

    res.json(guilds);
  });

  router.put('/:id/guilds/:guildId', (req, res) => {
    const { enabled, name } = req.body ?? {};
    const existing = db
      .prepare('SELECT * FROM bot_guild_settings WHERE bot_id = ? AND guild_id = ?')
      .get(req.params.id, req.params.guildId);

    db.prepare(
      `INSERT INTO bot_guild_settings (bot_id, guild_id, name, enabled)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (bot_id, guild_id) DO UPDATE SET
         name = excluded.name,
         enabled = excluded.enabled`
    ).run(
      req.params.id,
      req.params.guildId,
      name ?? existing?.name ?? '',
      (enabled ?? (existing ? !!existing.enabled : true)) ? 1 : 0
    );

    res.json(
      db.prepare('SELECT * FROM bot_guild_settings WHERE bot_id = ? AND guild_id = ?').get(req.params.id, req.params.guildId)
    );
  });

  router.get('/:id/guilds/:guildId/channels', (req, res) => {
    const client = manager.getClient(req.params.id);
    if (!client || !client.isReady()) return res.json([]);
    const guild = client.guilds.cache.get(req.params.guildId);
    if (!guild) return res.status(404).json({ error: 'Guild not found' });

    const channels = guild.channels.cache
      .filter((c) => c.type === ChannelType.GuildText)
      .map((c) => ({ id: c.id, name: c.name }));

    res.json(channels);
  });

  router.get('/:id/guilds/:guildId/voice-channels', (req, res) => {
    const client = manager.getClient(req.params.id);
    if (!client || !client.isReady()) return res.json([]);
    const guild = client.guilds.cache.get(req.params.guildId);
    if (!guild) return res.status(404).json({ error: 'Guild not found' });

    const channels = guild.channels.cache
      .filter((c) => c.type === ChannelType.GuildVoice)
      .map((c) => ({ id: c.id, name: c.name }));

    res.json(channels);
  });

  return router;
}
