import './db.js'; // ensure schema is created before anything else touches it
import { env } from './config.js';
import { startBot } from './bot/client.js';
import { createServer } from './server/index.js';

async function main() {
  const startedAt = new Date();
  let client = null;

  const app = createServer({ getClient: () => client, startedAt });
  app.listen(env.port, () => {
    console.log(`[server] Dashboard/API listening on port ${env.port}`);
  });

  client = await startBot();
}

main().catch((err) => {
  console.error('[fatal] Failed to start:', err);
  process.exit(1);
});
