import { Client, GatewayIntentBits, Partials, Collection } from 'discord.js';
import { registerReadyEvent } from './events/ready.js';
import { registerMessageCreateEvent } from './events/messageCreate.js';
import { chatCommand } from './commands/chat.js';

/**
 * Builds a discord.js Client bound to a specific bot row's id. Multiple of
 * these can exist concurrently in the same process, one per configured bot.
 */
export function createBotClient(botId) {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildVoiceStates,
    ],
    partials: [Partials.Channel],
  });

  client.botId = botId;
  client.commands = new Collection();
  client.commands.set(chatCommand.data.name, chatCommand);

  registerReadyEvent(client);
  registerMessageCreateEvent(client);

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    try {
      await command.execute(interaction, client.botId);
    } catch (err) {
      console.error(`[bot ${botId}] Error executing command ${interaction.commandName}:`, err);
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
