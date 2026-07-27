import { REST, Routes } from 'discord.js';
import { pathToFileURL } from 'node:url';
import { env } from '../../config.js';
import { chatCommand } from './chat.js';

const commands = [chatCommand.data.toJSON()];

/**
 * Registers this app's slash commands for one bot (each bot is a distinct
 * Discord application, so each needs its own registration call). Safe to call
 * on every login — it's an idempotent PUT of the full command set.
 */
export async function registerCommandsForBot(token, clientId) {
  const rest = new REST({ version: '10' }).setToken(token);
  await rest.put(Routes.applicationCommands(clientId), { body: commands });
}

// Also runnable standalone for manual use: `npm run register-commands`
// (uses DISCORD_BOT_TOKEN/DISCORD_CLIENT_ID from the environment).
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  if (!env.discordBotToken || !env.discordClientId) {
    console.error('DISCORD_BOT_TOKEN and DISCORD_CLIENT_ID must be set to register commands.');
    process.exit(1);
  }
  console.log(`Registering ${commands.length} global slash command(s)...`);
  registerCommandsForBot(env.discordBotToken, env.discordClientId)
    .then(() => console.log('Done. Global commands can take up to an hour to propagate.'))
    .catch((err) => {
      console.error('Failed to register commands:', err);
      process.exit(1);
    });
}
