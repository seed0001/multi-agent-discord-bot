import { db } from '../../db.js';

function upsertGuild(botId, guild) {
  db.prepare(
    `INSERT INTO bot_guild_settings (bot_id, guild_id, name, enabled)
     VALUES (?, ?, ?, 1)
     ON CONFLICT (bot_id, guild_id) DO UPDATE SET name = excluded.name`
  ).run(botId, guild.id, guild.name);
}

export function registerReadyEvent(client) {
  client.once('clientReady', () => {
    console.log(`[bot ${client.botId}] Logged in as ${client.user.tag}`);
    for (const guild of client.guilds.cache.values()) {
      upsertGuild(client.botId, guild);
    }
  });

  client.on('guildCreate', (guild) => upsertGuild(client.botId, guild));
  client.on('guildUpdate', (_old, guild) => upsertGuild(client.botId, guild));
}
