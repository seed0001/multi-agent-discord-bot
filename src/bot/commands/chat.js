import { SlashCommandBuilder } from 'discord.js';
import { generateReply, splitForDiscord } from '../respond.js';
import { isChannelAllowed } from '../personaResolver.js';

export const chatCommand = {
  data: new SlashCommandBuilder()
    .setName('chat')
    .setDescription('Chat with the AI')
    .addStringOption((option) =>
      option.setName('message').setDescription('What do you want to say?').setRequired(true)
    ),

  async execute(interaction, botId) {
    if (!isChannelAllowed(botId, interaction.channelId)) {
      await interaction.reply({
        content: "This bot isn't enabled in this channel. Ask an admin to add it from the dashboard.",
        ephemeral: true,
      });
      return;
    }

    const userMessage = interaction.options.getString('message', true);
    await interaction.deferReply();

    const result = await generateReply({
      botId,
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
