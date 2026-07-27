# Discord OpenRouter Bot + Dashboard

A Discord bot that replies using [OpenRouter](https://openrouter.ai) models, with a password-protected
web dashboard for managing config, per-server/per-channel personas, server toggles, and usage logs.

Single Node process: the Discord client and the Express API + dashboard both run together, so there's
only one service to deploy.

## 1. Create the Discord application

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and create a new application.
2. Under **Bot**, create a bot user, enable the **Message Content Intent**, and copy the bot token.
3. Under **OAuth2 URL Generator**, select the `bot` and `applications.commands` scopes and permissions like
   `Send Messages` / `Read Message History`, then use the generated URL to invite the bot to your server.
4. Copy the **Application ID** (this is `DISCORD_CLIENT_ID`).

## 2. Get an OpenRouter API key

Create a key at [openrouter.ai/keys](https://openrouter.ai/keys). You can paste it in during local setup or
later from the dashboard's Bot Config tab.

## 3. Local development

```bash
cp .env.example .env
# fill in DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID, OPENROUTER_API_KEY, DASHBOARD_PASSWORD, SESSION_SECRET
npm install
npm --prefix dashboard install
npm run register-commands   # registers the /chat slash command (can take up to an hour to propagate globally)
npm run dev                 # runs the API/bot with nodemon + the Vite dev server on :5173 (proxies /api to :3000)
```

Open http://localhost:5173, log in with `DASHBOARD_PASSWORD`, and configure things from there.

In Discord, either @mention the bot or use `/chat <message>` in a server it's in.

## 4. Deploying to Railway

1. Push this repo to GitHub and create a new Railway project from it.
2. Add a **volume** mounted at `/data` (Railway service settings -> Volumes) so the SQLite database
   survives restarts/deploys.
3. Set environment variables on the Railway service: `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`,
   `OPENROUTER_API_KEY` (optional, can be set later from the dashboard), `DASHBOARD_PASSWORD`,
   `SESSION_SECRET`, and `DATA_DIR=/data`. Railway sets `PORT` automatically.
4. Build command: `npm run build` (builds the dashboard). Start command: `npm start`.
5. After the first deploy, run `npm run register-commands` locally (with the same `DISCORD_BOT_TOKEN` /
   `DISCORD_CLIENT_ID`) to register the `/chat` slash command — this only needs to be done once, or again
   if you add more commands.

## Dashboard tabs

- **Overview** — bot online status, server count, uptime, today's request/token counts.
- **Bot Config** — OpenRouter API key, default model, global system prompt.
- **Personas** — per-server or per-channel system prompt + optional model override. Resolution order:
  channel persona -> server default persona -> global config.
- **Servers** — list of joined servers with an enable/disable toggle (disabling stops all AI replies there).
- **Logs & Usage** — recent conversation log and token usage, plus totals by model.

## Notes

- Conversation context per channel is kept in memory (last ~10 turns) and resets on restart; every turn is
  also written to SQLite for the Logs tab regardless of the in-memory window.
- `DISCORD_BOT_TOKEN`/`DISCORD_CLIENT_ID` are env-only by design — the dashboard can't rotate them, since
  the bot needs the token to log in before the dashboard even exists.
