# lib/bot: Discord bot API

Server helpers for the `/api/bot/*` routes that the Gorek Discord bot calls
(leaderboards, player cards, linking a Discord account to a game account).
Every route checks the shared `BOT_API_TOKEN` first (`lib/botAuth.ts`).

Not to be confused with `lib/bots/` (plural), which holds the AI opponents in
versus.
