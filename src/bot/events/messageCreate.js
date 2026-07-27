import { generateReply, splitForDiscord } from '../respond.js';

export function registerMessageCreateEvent(client) {
  client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (!client.user || !message.mentions.has(client.user)) return;

    const cleanContent = message.content
      .replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '')
      .trim();
    if (!cleanContent) return;

    try {
      await message.channel.sendTyping();
      const result = await generateReply({
        guildId: message.guildId,
        channelId: message.channelId,
        userId: message.author.id,
        userMessage: cleanContent,
      });

      if (!result) return; // guild disabled from the dashboard

      for (const chunk of splitForDiscord(result.content || '(empty response)')) {
        await message.reply(chunk);
      }
    } catch (err) {
      console.error('[bot] Failed to generate reply:', err);
      await message.reply('Sorry, I ran into an error generating a response.').catch(() => {});
    }
  });
}
