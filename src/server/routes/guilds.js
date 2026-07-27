import { Router } from 'express';
import { ChannelType } from 'discord.js';
import { db } from '../../db.js';

/**
 * @param {() => import('discord.js').Client | null} getClient
 */
export function createGuildsRouter(getClient) {
  const router = Router();

  router.get('/', (req, res) => {
    const client = getClient();
    const settingsByGuild = new Map(
      db.prepare('SELECT * FROM guild_settings').all().map((row) => [row.guild_id, row])
    );

    if (!client || !client.isReady()) {
      // Bot not connected (e.g. no token configured locally) — fall back to whatever we've cached.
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

  router.get('/:id/channels', (req, res) => {
    const client = getClient();
    if (!client || !client.isReady()) return res.json([]);
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) return res.status(404).json({ error: 'Guild not found' });

    const channels = guild.channels.cache
      .filter((c) => c.type === ChannelType.GuildText)
      .map((c) => ({ id: c.id, name: c.name }));

    res.json(channels);
  });

  router.put('/:id', (req, res) => {
    const { enabled, name } = req.body ?? {};
    const existing = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(req.params.id);

    db.prepare(
      `INSERT INTO guild_settings (guild_id, name, enabled)
       VALUES (?, ?, ?)
       ON CONFLICT (guild_id) DO UPDATE SET
         name = excluded.name,
         enabled = excluded.enabled`
    ).run(
      req.params.id,
      name ?? existing?.name ?? '',
      (enabled ?? (existing ? !!existing.enabled : true)) ? 1 : 0
    );

    res.json(db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(req.params.id));
  });

  return router;
}
