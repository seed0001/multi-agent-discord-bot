import { db, getConfig } from '../db.js';

/**
 * Resolves the effective system prompt + model for a given guild/channel using
 * the chain: exact channel persona -> guild-wide default persona -> global config.
 */
export function resolvePersona({ guildId, channelId }) {
  const config = getConfig();

  if (guildId) {
    const channelPersona = channelId
      ? db
          .prepare(
            'SELECT * FROM personas WHERE guild_id = ? AND channel_id = ? ORDER BY id DESC LIMIT 1'
          )
          .get(guildId, channelId)
      : null;

    if (channelPersona) {
      return {
        systemPrompt: channelPersona.system_prompt,
        model: channelPersona.model || config.default_model,
        source: `persona:${channelPersona.name}`,
      };
    }

    const guildPersona = db
      .prepare(
        'SELECT * FROM personas WHERE guild_id = ? AND channel_id IS NULL ORDER BY id DESC LIMIT 1'
      )
      .get(guildId);

    if (guildPersona) {
      return {
        systemPrompt: guildPersona.system_prompt,
        model: guildPersona.model || config.default_model,
        source: `persona:${guildPersona.name}`,
      };
    }
  }

  return {
    systemPrompt: config.global_system_prompt,
    model: config.default_model,
    source: 'global',
  };
}

export function isGuildEnabled(guildId) {
  if (!guildId) return true;
  const row = db.prepare('SELECT enabled FROM guild_settings WHERE guild_id = ?').get(guildId);
  // Guilds default to enabled until explicitly toggled off from the dashboard.
  return row ? !!row.enabled : true;
}
