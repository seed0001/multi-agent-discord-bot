import { REST, Routes } from 'discord.js';
import { env } from '../../config.js';
import { chatCommand } from './chat.js';

async function main() {
  if (!env.discordBotToken || !env.discordClientId) {
    console.error('DISCORD_BOT_TOKEN and DISCORD_CLIENT_ID must be set to register commands.');
    process.exit(1);
  }

  const commands = [chatCommand.data.toJSON()];
  const rest = new REST({ version: '10' }).setToken(env.discordBotToken);

  console.log(`Registering ${commands.length} global slash command(s)...`);
  await rest.put(Routes.applicationCommands(env.discordClientId), { body: commands });
  console.log('Done. Global commands can take up to an hour to propagate.');
}

main().catch((err) => {
  console.error('Failed to register commands:', err);
  process.exit(1);
});
