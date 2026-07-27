import { db } from '../../db.js';

function upsertGuild(guild) {
  db.prepare(
    `INSERT INTO guild_settings (guild_id, name, enabled)
     VALUES (?, ?, 1)
     ON CONFLICT (guild_id) DO UPDATE SET name = excluded.name`
  ).run(guild.id, guild.name);
}

export function registerReadyEvent(client) {
  client.once('ready', () => {
    console.log(`[bot] Logged in as ${client.user.tag}`);
    for (const guild of client.guilds.cache.values()) {
      upsertGuild(guild);
    }
  });

  client.on('guildCreate', (guild) => upsertGuild(guild));
  client.on('guildUpdate', (_old, guild) => upsertGuild(guild));
}
