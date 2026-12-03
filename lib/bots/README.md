# lib/bots: AI opponents in versus

The bot ladder you can play against from the versus page: the roster and its
difficulty table (`roster.ts`), how a bot picks where to guess
(`botGuess.ts`) and the player's ELO against bots (`elo.ts`). The match
itself runs in `lib/socket/` like any other room.

Not to be confused with `lib/bot/` (singular), which serves the Discord bot.
