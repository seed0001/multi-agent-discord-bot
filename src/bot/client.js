import { Client, GatewayIntentBits, Partials, Collection } from 'discord.js';
import { env } from '../config.js';
import { registerReadyEvent } from './events/ready.js';
import { registerMessageCreateEvent } from './events/messageCreate.js';
import { chatCommand } from './commands/chat.js';

export function createBotClient() {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel],
  });

  client.commands = new Collection();
  client.commands.set(chatCommand.data.name, chatCommand);

  registerReadyEvent(client);
  registerMessageCreateEvent(client);

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    try {
      await command.execute(interaction);
    } catch (err) {
      console.error(`[bot] Error executing command ${interaction.commandName}:`, err);
      const payload = { content: 'Something went wrong running that command.', ephemeral: true };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload).catch(() => {});
      } else {
        await interaction.reply(payload).catch(() => {});
      }
    }
  });

  return client;
}

export async function startBot() {
  if (!env.discordBotToken) {
    console.warn('[bot] DISCORD_BOT_TOKEN is not set — skipping Discord login.');
    return null;
  }
  const client = createBotClient();
  await client.login(env.discordBotToken);
  return client;
}
