import { Router } from 'express';
import { listHistories, clearHistory, clearAllHistory } from '../../bot/history.js';

/**
 * @param {() => import('discord.js').Client | null} getClient
 */
export function createMemoryRouter(getClient) {
  const router = Router();

  router.get('/', (req, res) => {
    const client = getClient();

    const histories = listHistories().map((h) => {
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

  router.delete('/:channelId', (req, res) => {
    clearHistory(req.params.channelId);
    res.json({ ok: true });
  });

  router.delete('/', (req, res) => {
    clearAllHistory();
    res.json({ ok: true });
  });

  return router;
}
