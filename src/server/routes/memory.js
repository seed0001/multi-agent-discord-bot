import { Router } from 'express';
import { listHistories, clearHistory, clearAllHistory } from '../../bot/history.js';

/**
 * @param {typeof import('../../bot/manager.js')} manager
 */
export function createMemoryRouter(manager) {
  const router = Router();

  router.get('/', (req, res) => {
    const { bot_id } = req.query;
    const botId = bot_id ? Number(bot_id) : null;

    const histories = listHistories(botId).map((h) => {
      const client = manager.getClient(h.botId);
      const channel = client?.isReady() ? client.channels.cache.get(h.channelId) : null;
      return {
        ...h,
        channelName: channel?.name ?? null,
        guildId: channel?.guildId ?? null,
        guildName: channel?.guild?.name ?? null,
      };
    });

    histories.sort((a, b) => b.updatedAt - a.updatedAt);
    res.json(histories);
  });

  router.delete('/:botId/:channelId', (req, res) => {
    clearHistory(Number(req.params.botId), req.params.channelId);
    res.json({ ok: true });
  });

  router.delete('/', (req, res) => {
    const { bot_id } = req.query;
    clearAllHistory(bot_id ? Number(bot_id) : null);
    res.json({ ok: true });
  });

  return router;
}
