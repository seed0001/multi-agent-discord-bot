import { SlashCommandBuilder } from 'discord.js';
import { generateReply, splitForDiscord } from '../respond.js';

export const chatCommand = {
  data: new SlashCommandBuilder()
    .setName('chat')
    .setDescription('Chat with the AI')
    .addStringOption((option) =>
      option.setName('message').setDescription('What do you want to say?').setRequired(true)
    ),

  async execute(interaction) {
    const userMessage = interaction.options.getString('message', true);
    await interaction.deferReply();

    const result = await generateReply({
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      userId: interaction.user.id,
      userMessage,
    });

    if (!result) {
      await interaction.editReply('The bot is disabled for this server. Ask an admin to re-enable it from the dashboard.');
      return;
    }

    const [first, ...rest] = splitForDiscord(result.content || '(empty response)');
    await interaction.editReply(first);
    for (const chunk of rest) {
      await interaction.followUp(chunk);
    }
  },
};
