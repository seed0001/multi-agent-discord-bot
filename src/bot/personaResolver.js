import { db, getConfig } from '../db.js';

/**
 * Resolves the effective system prompt + model for a bot in a given guild/channel using
 * the chain: exact channel persona -> bot's guild-wide default persona -> the bot's own
 * defaults -> global config as a last resort.
 */
export function resolvePersona({ botId, guildId, channelId }) {
  const config = getConfig();
  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(botId);

  const fallback = {
    systemPrompt: bot?.default_system_prompt || config.global_system_prompt,
    model: bot?.default_model || config.default_model,
    source: 'bot-default',
  };

  if (guildId) {
    const channelPersona = channelId
      ? db
          .prepare(
            'SELECT * FROM personas WHERE bot_id = ? AND guild_id = ? AND channel_id = ? ORDER BY id DESC LIMIT 1'
          )
          .get(botId, guildId, channelId)
      : null;

    if (channelPersona) {
      return {
        systemPrompt: channelPersona.system_prompt,
        model: channelPersona.model || fallback.model,
        source: `persona:${channelPersona.name}`,
      };
    }

    const guildPersona = db
      .prepare(
        'SELECT * FROM personas WHERE bot_id = ? AND guild_id = ? AND channel_id IS NULL ORDER BY id DESC LIMIT 1'
      )
      .get(botId, guildId);

    if (guildPersona) {
      return {
        systemPrompt: guildPersona.system_prompt,
        model: guildPersona.model || fallback.model,
        source: `persona:${guildPersona.name}`,
      };
    }
  }

  return fallback;
}

export function isGuildEnabledForBot(botId, guildId) {
  if (!guildId) return true;
  const row = db
    .prepare('SELECT enabled FROM bot_guild_settings WHERE bot_id = ? AND guild_id = ?')
    .get(botId, guildId);
  // Guilds default to enabled until explicitly toggled off from the dashboard.
  return row ? !!row.enabled : true;
}

/**
 * A bot only replies in channels explicitly added to its allow-list — an empty
 * list means the bot replies nowhere yet.
 */
export function isChannelAllowed(botId, channelId) {
  if (!channelId) return false;
  const row = db
    .prepare('SELECT 1 FROM bot_channels WHERE bot_id = ? AND channel_id = ?')
    .get(botId, channelId);
  return !!row;
}
