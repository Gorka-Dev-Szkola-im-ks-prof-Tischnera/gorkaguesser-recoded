# docs/archive

Historical documents. Nothing in this folder describes how the app works today,
and nothing here is kept up to date. They are kept because they explain why some
decisions were made. For current guidance read the main `README.md`,
`AGENTS.md` (rules for migrations, Prisma imports and cosmetics) and the code
itself.

| File | What it was |
|---|---|
| `REWRITE_PLAN.md` | Plan for the rewrite from the original Create React App + Express app to Next.js (2026-05). Explains the server-authoritative scoring and why there is a custom `server.ts`. |
| `MIGRATION-sqlite-classic.md` | How data was copied from the old SQLite database into the rewrite's SQLite database. Obsolete: the app now runs on PostgreSQL. |
| `original-task-prompt.md` | The task list the rewrite started from (it still says Next.js 15). |
| `BATTLEPASS_DESIGN.md` | Season 1 battle-pass design. Partly implemented; the live track is `prisma/seedSummerRewards.ts`. |
| `BATTLEPASS_50_100_PLAN.md` | Plan for battle-pass levels 51 to 100 (Polish). Implemented in `prisma/seedSummerRewards.ts`. |
| `SHOP_ITEMS_PROPOSAL.md` | First list of shop items, written before the seed. `prisma/shopSeed.ts` is the source of truth now. |
| `ROADMAP.md` | Feature clusters planned in 2026-08 (puzzle, explore, bots, chests, streaks). Most have shipped; check the code before picking an item up. |
| `asset-prompts.md` | Image prompts and the die-cut pipeline of the look before January 2027 (`scripts/diecut.mjs` still cuts stickers the way it says). |
| `codex-reference.md`, `codex-reference-board.png`, `codex/` | The style sheet of the same old look, made for an image generator: Gorek the mascot, blobs, chrome. The game has no mascot now. The prompts of the chat stickers are still used by `scripts/intakeArt.mjs`. |
| `code-quality-report-2026-08.md` | Log of a 2026-08 refactor that split the five largest files (versus page, admin page, `lib/socket.ts`, profile, shop). |

Living design documents are in `docs/design/` instead: `design-system.md`
(colours, lettering, components, the two layouts), `3d.md`, `covers.md`,
`maps.md` and `sounds.md`.
