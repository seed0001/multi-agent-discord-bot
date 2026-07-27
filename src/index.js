import './db.js'; // ensure schema is created before anything else touches it
import { env } from './config.js';
import * as manager from './bot/manager.js';
import { createServer } from './server/index.js';

async function main() {
  const startedAt = new Date();

  const app = createServer({ manager, startedAt });
  app.listen(env.port, () => {
    console.log(`[server] Dashboard/API listening on port ${env.port}`);
  });

  await manager.startAllEnabledBots();
}

main().catch((err) => {
  console.error('[fatal] Failed to start:', err);
  process.exit(1);
});
