# Discord OpenRouter Bot Fleet + Dashboard

Runs any number of independent Discord bots — each with its own token, personas, and channel
allow-list — from one password-protected web dashboard. Bots reply using [OpenRouter](https://openrouter.ai)
models; bots in `voice`/`both` mode can also sit in a voice channel, transcribe conversation with
OpenAI Whisper, and reply out loud via OpenAI TTS when they hear their wake word.

Single Node process: the Express API/dashboard and one discord.js `Client` per configured bot all run
together, so there's only one service to deploy regardless of how many bots you add.

## 1. Get your API keys

- **OpenRouter** — create a key at [openrouter.ai/keys](https://openrouter.ai/keys). Powers every bot's
  text replies. Set once in the dashboard's Bot Config tab (shared across all bots).
- **OpenAI** — create a key at [platform.openai.com/api-keys](https://platform.openai.com/api-keys), only
  needed if you're using voice bots (Whisper transcription + TTS). Also set in Bot Config.

## 2. Create a Discord bot

Bots are created and configured entirely from the dashboard's **Bots** tab — no env vars or redeploys
needed to add one:

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and create a new
   application.
2. Under **Bot**, create a bot user, enable the **Message Content Intent** (and **Server Members Intent**
   if you want accurate member counts), and copy the bot token.
3. Under **OAuth2 URL Generator**, select the `bot` and `applications.commands` scopes. Permissions:
   `Send Messages` / `Read Message History` for text bots; also `Connect` / `Speak` for voice bots. Use
   the generated URL to invite it to your server(s).
4. Copy the **Application ID**.
5. In the dashboard's Bots tab, click **New bot**, paste the token + client ID, pick a mode
   (`text` / `voice` / `both`), and create it — it connects immediately.
6. Click **Manage channels** on that bot's row to add the text channels it should reply in (it replies
   nowhere until you add at least one) and, for voice/both bots, the voice channels it should auto-join.

Repeat for as many bots as you want — each is fully independent.

## 3. Local development

```bash
cp .env.example .env
# fill in DASHBOARD_PASSWORD and SESSION_SECRET at minimum
npm install
npm --prefix dashboard install
npm run dev   # runs the API/bots with nodemon + the Vite dev server on :5173 (proxies /api to :3000)
```

Open http://localhost:5173, log in with `DASHBOARD_PASSWORD`, and create your first bot from the Bots
tab. `DISCORD_BOT_TOKEN`/`DISCORD_CLIENT_ID` in `.env` are optional and only used to auto-migrate a
pre-multi-bot setup on first boot — new setups don't need them.

In Discord, either @mention a text bot or use `/chat <message>` in one of its allowed channels. For a
voice bot, join one of its configured voice channels and say its wake word.

## 4. Deploying to Railway

1. Push this repo to GitHub and create a new Railway project from it.
2. Add a **volume** mounted at `/data` (Railway service settings → Volumes) so the SQLite database
   (all bots, personas, channels, logs) survives restarts/deploys.
3. Set environment variables on the Railway service: `DASHBOARD_PASSWORD`, `SESSION_SECRET`, and
   `DATA_DIR=/data`. Railway sets `PORT` automatically.
4. Build command: `npm run build` (builds the dashboard). Start command: `npm start`.
5. Once deployed, create your bots from the dashboard's Bots tab (step 2 above) — no further env vars or
   redeploys needed per bot.

## Dashboard tabs

- **Overview** — every bot's online status and server count, plus today's request/token totals.
- **Bots** — create/edit/delete bots (token, client ID, mode, default persona/model, wake word), see live
  connection status, and manage each bot's text-channel allow-list and voice-channel auto-join list.
- **Bot Config** — the OpenRouter and OpenAI API keys (shared across all bots), plus fallback
  model/prompt defaults for any bot that hasn't set its own.
- **Personas** — per-server or per-channel system prompt + optional model override, scoped to one bot at
  a time (pick the bot at the top). Resolution order: channel persona → that bot's server-default persona
  → that bot's own default → the global fallback.
- **Servers** — per bot, the list of servers it's joined with an enable/disable toggle (disabling stops
  all replies there, text or voice, regardless of channel settings).
- **Memory** — every bot's active per-channel conversation memory, with turn counts and a clear button
  (per channel or all at once).
- **Logs & Usage** — recent conversation log and token usage across all bots, broken out by bot and by
  model.

## How voice bots work

A `voice`/`both` bot joins one of its configured voice channels only when a human is already in it (or
joins), and leaves again once it's empty — it's not connected 24/7. While connected, it transcribes each
person's speech via OpenAI Whisper (each utterance is logged like a normal text message). When a
transcript contains the bot's configured wake word, it builds a reply from the recent conversation using
its persona and OpenRouter, then speaks it into the channel via OpenAI TTS.

## Notes

- Conversation context per bot+channel is kept in memory (last ~10 turns for text, a rolling transcript
  buffer for voice) and resets on restart; every turn is also written to SQLite for the Logs/Memory tabs
  regardless of the in-memory window.
- A bot's Discord token is stored in the database (masked in the dashboard UI, never shown again after
  entry) rather than in env vars, since bots are created/rotated from the dashboard rather than at
  deploy time.
- If you're upgrading from the original single-bot version of this app, your `DISCORD_BOT_TOKEN`/
  `DISCORD_CLIENT_ID` env vars are automatically migrated into the first row of the new multi-bot setup
  on first boot, carrying over existing personas and logs — but you'll need to re-add its channel
  allow-list from the Bots tab, since that's a new requirement this version introduces.
