# Górka Guesser — feature roadmap

## Context

The game has run out of its main content lever: **no new panoramas can be
photographed.** Everything below is designed to get more play out of the 88
panorama images and the floor plans already in the repo, rather than waiting on
content that is not coming.

Seven feature clusters were designed against the actual codebase:

| Cluster | Effort | Phase |
|---|---|---|
| Codzienne puzzle — daily jigsaw from an existing panorama | XL | 4 |
| Eksploruj — wayfinding mode + admin area editor | XL | 5 (defer) |
| Boty i drabinka ELO — 10 teacher bots, chess.com-style rating | L | 3 |
| Skrzynki — chests, break-open ceremony, loot flying to your avatar | L | 2 |
| Streak + interaktywna maskotka | L | 2 |
| Ciągłość nawigacji — transitions, persistent versus dock, tips | L | 1 |
| Widoczność boostów + higiena ikon | M | 0 |

The ordering is not the order they were requested in. It is dependency order —
see §1.

---

## Shipped so far

**Phase 0 — foundations.** `lib/dayUtils`, `lib/rng`, `lib/questWindows`,
`lib/grants`; map + scoring constants exported; the full art manifest;
`GGIcon`'s `size` fixed to mean optical width; `AppStateProvider` and
`AppDocks`; boost badge + XP count-up; 24 rotating tips.

**Phase 1 — versus core surgery.** `lib/versusTypes` as one shared wire
contract; `applyGuess` extracted; seat tokens + 45 s reconnect grace +
`rejoin_room`; one `finishGame` rewrite (emits after the awards, carries the
boost split, counts only connected players); the socket lifted out of the page
into `features/versus/versusSocket` so navigating no longer drops your room;
`VersusDock`; route transitions via `app/(app)/template.tsx`.

**Phase 2 — the reward layer.** `lib/streak` + the `StreakDay` ledger across
four touch sites; quest windows materialized on game finish; chests end to end —
`lib/chestRoll`, the two-phase open/collect API, the break-open ceremony with
loot flying into the navbar pills, and a drop-table seed that refuses to write a
coin-positive coin-priced chest. **The daily reward is now the daily chest.**

**Phase 2c — the mascot.** `lib/mascotLines` (13 buckets of Polish copy),
`lib/mascot` (deterministic per-day line choice), `GorekDock` in the dock layer,
the three-state `gg-mascot` preference, and `StreakPill` — because until now the
streak number appeared in exactly one place in the whole app. Mascot poses are
downscaled to 256 px (`npm run art:blobs`); the full-size blobs are ~1 MB each
and a dock renders one on every route.

**Phase 3 — bots and the ELO ladder.** Ten opponents built on the four teacher
portraits (`lib/bots/roster`), a guess generator that *inverts* the scoring curve
rather than jittering coordinates (`lib/bots/botGuess`), standard Elo with a
provisional K (`lib/bots/elo`), `BotMatch` + six `User` columns, the picker
sheet, the in-character taunt bubble, and the rating card on both profiles.
Measured over 4,000 simulated matches the ladder tracks its ratings: 100%
human-win at bekier, 34% at wąchała, 0% at węglarz o 7:00.
**Bot matches never touch `versusWins` or versus quest credit**, and pay capped
currency for the first five per day.
`/queue` — which polled an endpoint that could never see a socket quick-match
room — is now a redirect into the real matchmaker, with a 25 s timeout that
offers a bot instead of dumping you into a solo game.

**Phase 4 — codzienne puzzle.** `lib/panoramaImage` (R2-or-local reads,
mid-latitude cropping, entropy-based crop selection, scrambled sheet builder),
`lib/puzzle` (rules and rewards), `lib/friends` (`getFriendIds`, clamped),
`scripts/generatePuzzle.ts`, four API routes, the swap-in-place `PuzzleBoard`,
and the friends scoreboard. The permutation never leaves the server.

> The first crop metric — mean absolute deviation of luminance — **did not
> work**: it scored a single pipe against a dark wall at 0.47, as highly as a
> real classroom. It was replaced with the geometric mean of histogram entropy
> and tonal spread, which now accepts 10/10 sampled panoramas and rejects the
> flat windows. Re-check that with the probe in `lib/panoramaImage` before
> retuning.

**Phase 5 — eksploruj / lern-map.** `MapArea` (circles, not polygons), the
public `/lern-map` with a guided tour that is an ordering over those rows rather
than a second data model, and an admin editor at `/admin/lern-map` — its own
route, not a ninth tab in the 2,323-line admin component. **It ships empty:** the
~30 Polish area descriptions are a writing task, and the empty state says so.

**Ads.** The CSP did not allow `pagead2.googlesyndication.com`, so the AdSense
loader in `app/layout.tsx` had been blocked by the browser and no ad had ever
served. Fixed, and the placeholder slot strings (`HOME_LEADERBOARD_SLOT`) are now
env-driven numeric IDs that render nothing when unset. Four new placements on
public, content-rich pages; `AdBanner`'s fail-closed policy guard untouched.

**Sharing.** `/versus/<code>` was auth-gated, so every Discord unfurl of an
invite link previewed `/login`. Opened via `PUBLIC_PREFIX`, plus three generated
OpenGraph cards through `next/og` (invite, public profile, "Zobacz moje
puzzle!"), `robots.ts`, `sitemap.ts`, and an env-driven site URL.

---

## Fixed along the way

| # | Bug | Where it was |
|---|---|---|
| 1 | CSP blocked AdSense — no ad had ever served | `next.config.ts` |
| 2 | Invite links unfurled as the login page | `proxy.ts` + `versus/[code]` |
| 3 | Quick match structurally could not match anyone | `quickplay` vs `socket.ts` |
| 4 | A free ×1.5 potion silently downgraded a running ×2 | `boost/activate` |
| 5 | Level-reward boost claim granted nothing if you owned one | `level-rewards` |
| 6 | Solo summary invented or lost the boost bonus | `useGameStore` |
| 7 | Versus podium discarded the `xpFromBoost` it was sent | `versus/page.tsx` |
| 8 | Podium showed an XP multiplier the server never paid | `versus/page.tsx` |
| 9 | A lapsed streak still passed shop gates | `layout.tsx`, `shop` |
| 10 | Guest versus join could never succeed — dead code, removed | `socket.ts` |
| 11 | Admin re-seed `all` silently skipped chest tiers | `admin/seed` |
| 12 | `npm run db:migrate` ran the forbidden `prisma migrate dev` | `package.json` |

---

## Still open

- **Content, not code.** ~30 Polish area descriptions for `/lern-map`; a
  `PuzzleCrop` allowlist so the daily jigsaw stops relying on a heuristic.
- **Ad slot IDs.** `NEXT_PUBLIC_ADSENSE_SLOT_*` — the units render nothing until
  the numeric IDs from the AdSense dashboard are set.
- **Font licensing.** Palamecia Titling and Pakenham Rg ship Typodermic desktop
  EULAs. Fallbacks are wired; the OG cards deliberately use Zupiter only.
- **Nothing behind auth has been runtime-verified** — there is no local database.
  Types, lint, build, and pure-function simulation only.

---

## Already done (this pass)

**72 new assets cut and committed.** The white-background drop was keyed out,
trimmed and written to `public/gg/assets/`: 12 chest states, locks and a key,
6 streak flames, 4 puzzle pieces, 10 explore/tour markers, 10 currency icons,
6 boosts, 4 bot avatars, 3 medals, 5 frames, 9 UI pieces. Frames, medals, locks
and the energy ring got their enclosed holes cleared; blank signs and progress
bars kept their white faces.

**`scripts/diecut.mjs`** — reusable background removal, hole clearing, trimming
and auditing. It keys off the *sampled* backdrop colour rather than assuming
white, because several renders came back on cream (249,249,241) and a hardcoded
white test missed them by one channel. See `ASSET_PROMPTS.md` for the pipeline,
the manifest options and prompts for the next batch.

**Six over-padded icons re-trimmed.** `coin-gg`, `coin-stack`, `gem-premium`,
`xp-orb`, `vs`, `crosshair` were 44–61% fill with 7–14% dead margin — which is
exactly why they looked like specks at their rendered size. All are now 99–100%
fill, and the six together dropped from 2.9 MB to 0.6 MB.

> The remaining offenders are `frame-*` and `pin-*`, and they must **not** be
> trimmed: a frame's padding is the geometry that rings the avatar, and a pin is
> anchored by its bounding box, so trimming asymmetric padding moves where the
> pin points.

---

## Three live bugs found while planning

These are not part of any feature. They are in the code now, and I verified each
one directly rather than taking the analysis on trust.

### 1. `Panorama.validFloors` exists in the schema but in no migration

`prisma/schema.prisma:104` declares it. `app/api/game/guess/route.ts:60` reads it
on **every guess**. The admin panel writes it. And:

```
$ grep -rn "validFloors" prisma/migrations/     → no matches
```

`20260414000000_init_postgresql` creates `Panorama` without the column and no
later migration adds it. Production presumably has it from a `prisma db push`,
which is why nothing has broken — but a database built from the migration
history alone has no such column, and scoring would throw on the first guess.

It also actively sabotages future work: anyone running `prisma migrate dev` to
author a new migration gets this drift folded into an unrelated feature.

**Fix:** one migration, containing one line, before anything else.
```sql
ALTER TABLE "Panorama" ADD COLUMN IF NOT EXISTS "validFloors" TEXT NOT NULL DEFAULT '[]';
```

### 2. Re-seeding level rewards wipes every player's claim history

`prisma/seedSummerRewards.ts:116` runs `prisma.claimedReward.deleteMany({})`
before recreating levels 1–50. There is an admin endpoint that triggers re-seeds
(`POST /api/admin/seed`). Pressing it does not just refresh the reward table — it
erases the record of what every player has already claimed, letting the whole
playerbase re-claim all fifty tiers.

**Fix:** drop the `deleteMany`, upsert by `requiredLevel`. Until then, treat that
seed script as destructive and do not expose it behind a convenience button.

### 3. `/queue` matchmaking can never match anyone

`app/(app)/queue/page.tsx` polls `/api/game/quickplay`, which filters
`isPrivate: false`. The socket's quick-match creates its rooms with
`isPrivate: true` **and** `currentPlayers: 2` (`lib/socket.ts:696`). The poll is
structurally incapable of finding one — it is filtered out twice over.

This is convenient: the bot-matchmaking feature you want replaces a matchmaker
that does not work, so there is no regression risk in gutting it. Phase 3 folds
the queue page into `router.replace('/versus?quick=1')` plus a 25 s timeout that
opens the bot picker.

---

## A note on the two "give me prompts" asks

Both are in **`ASSET_PROMPTS.md`**, not here:

- a house style block to prepend to every generation prompt so new art matches
  the 72 already delivered;
- the rules that keep a render die-cuttable (flat white background, no ground
  shadow, generous margin, no white subject touching the edge);
- prompts for the next batch — puzzle UI, room-type markers for the explore map,
  six more bot faces plus ELO insignia, the remaining chest states, streak
  milestones, extra mascot poses, share badges.

---

# Roadmap

## 1. Dependency analysis

### 1.1 The hard blocker everyone tripped over

Four of the seven clusters independently propose to fix the same thing: `Panorama.validFloors` exists in `prisma/schema.prisma:104` and in four production code paths, but **no migration ever creates it**. Each cluster planned to smuggle the fix into its own migration.

**Do it once, in its own migration folder, before anything else.** If two clusters each ship `ADD COLUMN IF NOT EXISTS "validFloors"` the second is a no-op and harmless — but the real hazard is that whoever runs `prisma migrate dev` to author *any* new migration gets the phantom column folded into an unrelated feature's history.

### 1.2 Shared foundations, by consumer

| Foundation | Consumed by | Currently |
|---|---|---|
| UTC day-key helper | Puzzle, Streak, Chests | 5 copy-pasted idioms, no module. Each cluster proposed a 6th/7th. |
| Seeded PRNG | Puzzle (sha256 of date), Chests (`mulberry32`) | None exists. Both `fisherYates` copies use `Math.random()`. |
| Quest-window materialization | Puzzle, Chests, Streak | Lives only inside `GET /api/quests`. Pre-existing bug: a player who never opens `/level-rewards` earns no daily quest progress *from solo games either*. |
| `QuestEvent` extension | Puzzle (`solve_puzzle`), Chests (`open_chests`), Bots (`won` gating) | One file, `lib/questProgress.ts`, three separate proposed edits. |
| Reward-grant + choreography | Chests (fly-to-avatar), Puzzle (settle payout), Streak (daily payout) | 11 hand-written `user.update({coins:{increment}})` sites, no helper. |
| Live client balance/state | Chests (fly target), Boosts (badge + glow), Streak (pill), Nav dock | `app/(app)/layout.tsx` runs the query but never re-runs on client nav. All four clusters proposed their own provider. |
| One client dock slot in `(app)` layout | Mascot, Versus dock, Chest ceremony, Boost edge glow | Four clusters each mount a `fixed` sibling with a hand-picked z-index. |
| Map constants + scoring radius exports | Bots (`MAP_SIZE_PX`, `PERFECT_RADIUS_PX`), Explore (`MAP_PIXELS_PER_METER`, `AVAILABLE_BUILDINGS`), Puzzle (coord clamp) | All module-local and unexported. |
| Panorama byte reader + mid-latitude crop | Puzzle (jigsaw sprite), Explore (area thumbs) | None. `panoramaPath` is heterogeneous (local `/panoramas/*` vs absolute R2 URL). |
| `lib/socket.ts` surgery | Bots, Navigation dock, Boost visibility | **Three clusters rewrite `finishGame`, `getRoomState` and `cleanupPlayer`.** |

### 1.3 The socket contention — the single most important ordering fact

Three clusters touch the same four functions in `lib/socket.ts`:

- **Boosts** — reorder the `game_finished` emit to fire *after* the award `Promise.allSettled` (fixing a live bug: boosted players are currently shown unboosted XP on the podium), and add `xpFromBoost`/`coinsFromBoost` to `PlayerFinalResult`.
- **Bots** — extract `applyGuess()` out of the `submit_guess` closure; gate `xpMultiplierForPlayers` and `wins`/`versusWins` on `!isBotMatch`; add `settleBotMatch` before the emit.
- **Navigation dock** — add `seatToken` to `PlayerState` (and *omit it from `getRoomState`'s destructure*), add a 45 s reconnect grace to `cleanupPlayer`, teach `connectedPlayerCount` about in-grace players, and count only connected players in `xpMultiplierForPlayers`.

These cannot be built on parallel branches. They must run as **one sequenced lane**, in this order: types extraction → `applyGuess` extraction → seat tokens + grace → `finishGame` rewrite (boost split + human count + bot gating in one pass) → client store lift.

### 1.4 Ordering constraints (hard)

```
validFloors migration        →  every other migration
lib/dayUtils.ts              →  Streak, Chests, Puzzle
Streak (rewards/daily rework) →  Chests (rewards/daily payout swap)   [same file, clean seam]
lib/versusTypes.ts           →  applyGuess  →  Bots
seat tokens + grace          →  client socket lift  →  VersusDock  →  app/(app)/template.tsx
                                                        ^ template.tsx BEFORE the socket lift
                                                          disconnects every player on every nav
Chests (grant choreography)  →  Puzzle (reuses the ceremony)
questWindows extraction      →  Puzzle quest wiring, Chests quest wiring
Boosts finishGame reorder    →  merge into the Bots/Dock finishGame pass, not a separate edit
```

### 1.5 Independent — schedule anywhere

`lib/tips.ts` + `TipRotator`, the `ggAssets` manifest sweep, the icon audit/retrim, and `GGArt`'s `size`-means-optical-width fix touch nothing anyone else touches.

---

## 2. Phased plan

### Phase 0 — Foundations & felt wins
**Size: M (~5–7 days) · No feature ships, but the owner sees three visible changes on day one.**

| Ships | Why here |
|---|---|
| Migration `…_fix_validfloors_drift` — that column, alone, nothing else | Unblocks every other migration. Do not bundle. |
| `lib/dayUtils.ts` (`utcDayKey`, `utcDayStart`, `nextUtcMidnight`, `daysBetweenUtcDays`) + repoint `app/api/rewards/daily/route.ts` at it | Stops the idiom count going from 5 to 8. Do *not* sweep the other four call sites yet. |
| `lib/rng.ts` — `mulberry32(seed)`, `dayHash(dateKey, counter)` byte-cursor RNG, `pickWeighted` | Puzzle and Chests both need it; neither should own it. |
| `lib/constants.ts` — export `MAP_SIZE_PX = 2000`, `MAP_PIXELS_PER_METER = 25`, `AVAILABLE_BUILDINGS`. `lib/scoreUtils.ts` — export `PERFECT_RADIUS_PX = 30` / `PERFECT_RADIUS_TIGHT_PX = 15` and consume them in `calculateRoundScore` | Three clusters need them; all are module-private today. Behaviour-identical refactor. |
| `lib/ggAssets.ts` manifest sweep — register the ~40 already-on-disk assets (boost-*, chest-*, streak-*, puzzle-*, medal-*, lock-*, share-card, podium, stopwatch, hourglass) | **Zero new art.** `ggArt('confetti')` is a type error today. Every later cluster assumes these keys exist. |
| `GGArt.tsx`: `size` means optical **width** (`height: 'auto'`) in `GGIcon`/`GGCurrencyIcon`/`GGRankMedal`/`GGBadgeArt`; XP glyph `ggIcon('ui','lightning-bolt')` → `ggArt('xpOrb')` | The single largest visible polish win in the repo, and it is two lines. The lightning bolt renders ~44% less optical ink than the coin beside it. |
| `scripts/diecut.mjs --recurse` + `scripts/art-check.mjs` + committed baseline | `--audit` is a flat `readdirSync` — pointing it at `public/gg` returns zero rows and reads as a clean bill of health. Fix before anyone "runs the audit". |
| Icon retrim: `icons/ui`, `icons/fun`, `av-01…av-04` (with `--square` finish). **Hard-skip `frame-*`, `pin-*`, `bar-*`** | Real defects: ui group at 74–78% fill, avatars at 58–79% behind a circular `object-cover` crop. |
| `features/app-state/AppStateProvider.tsx` — one client context holding `{ coins, gems, xpBoost, coinsBoost, streak }`, seeded from the **existing** `prisma.user.findUnique` in `app/(app)/layout.tsx` (just widen the `select`) | Four clusters proposed four providers. Zero extra queries. Guest-safe: never fetches when `!isAuthenticated`. |
| `components/AppDocks.tsx` — the single client child mounted after `<MobileNav/>`, owning the z-index ladder | Prevents four `fixed` overlays fighting each other and re-anchoring the sticky navbar. |
| `GET /api/boost/status` + `BoostBadge` in navbar & profile + `boost` block on the solo `/api/game/finish` response + `XPCountUp` on `GameSummary` | Boost visibility is M and mostly foundation-shaped. The badge is the first thing the owner will *feel*. |
| `lib/tips.ts` + `features/tips/TipRotator.tsx`, mounted at the five wait points | S, zero dependencies, and it fills the dead 5–8 s the versus round-results screen already has. |

**Deliberately NOT in Phase 0:** the `lib/socket.ts` `finishGame` emit reorder. It belongs in the single socket lane (Phase 1), not bolted onto a polish PR. Ship the badge and the *solo* count-up now; the versus podium breakout lands with Phase 1.

> Note: shipping `BoostBadge` before the versus emit reorder means a boosted player sees "BOOST AKTYWNY" and then an unboosted podium number. That is already today's behaviour, so it is not a regression — but Phase 1 must not slip far.

---

### Phase 1 — Versus core surgery
**Size: L (~8–10 days) · One sequenced lane, one developer, no parallel branches.**

Order is not negotiable:

1. **`lib/versusTypes.ts`** — move `ServerToClientEvents` / `ClientToServerEvents` / `RoomState` / `PlayerFinalResult` out of `lib/socket.ts:36-90`, *and correct them*: `restriction`, `guessStress`, `guessStressPercent` are smuggled through `as` casts on both ends today. Add the new events now (`seat_token`, `seat_taken`, `rejoin_room`, `bot_taunt`, `bot_match:*`, `quickMatch:noOpponent`) so no one adds a seventh cast later. Keep server-only `PlayerState` (with `seatToken`, `disconnectedAt`, `isBot`) private to `socket.ts`.
2. **`applyGuess()` extraction** — its own commit, verified with a 2-human 5-round match before anything else lands. This is surgery on the live game path; a mistake here breaks every versus match, not just the new ones.
3. **Seat tokens + reconnect grace + `rejoin_room`.** The one line that must not be missed: `getRoomState` currently does `map(({ guess, ...p }) => p)` — it **must** become `map(({ guess, seatToken, ...p }) => p)`, or every broadcast hands every player everyone else's seat token, and `finishGame` pays by username.
4. **One `finishGame` rewrite** covering all three clusters' needs at once: emit *after* awards (with a 1500 ms `Promise.race` fallback), carry `xpFromBoost`/`coinsFromBoost` on the wire, and change `xpMultiplierForPlayers(room.players.size)` → **connected, non-bot humans only**. Also fix `kick_player` to call `destroyRoom` instead of its raw `rooms.delete` + `deleteMany`.
5. **Client socket singleton + zustand store + `app/(app)/versus/page.tsx` rewire.** The 2960-line mechanical step. Keep pure view state (`showMap`, `showChat`, modals, `availableRooms`) page-local on purpose.
6. **`components/versus/VersusDock.tsx`** into `AppDocks`.
7. **`app/(app)/template.tsx`** — CSS-only `gg-page-in` enter animation + `NavPending` (`useLinkStatus`) + fix `pathname === href` → `startsWith` in both navs. **Strictly after step 5**, or every navigation destroys the player's room.

**Why this phase is second:** it is the prerequisite for Bots, it fixes a live economy/UX bug, and "I can go to the shop mid-lobby without dropping" is the most immediately-felt structural change in the app.

---

### Phase 2 — The reward layer: Streak → Chests
**Size: L (~8–10 days). Sequential, same file seam.**

**2a. Streak (S–M).** `lib/streak.ts` + `StreakDay` ledger + the three new `User` columns. Reuse `User.dailyStreak` as *the* counter — that is what keeps `requiredDailyStreak` shop gates and `DailyRewardCard` working untouched. Move the streak math out of `app/api/rewards/daily/route.ts` into `planStreakTouch()`, which returns un-awaited Prisma ops in the same contract as `buildQuestProgressUpdates`. Four touch sites: solo finish, versus `finishGame`, daily claim, quest claim. **Not** page views, **not** `lastActiveAt`.

Also here: `lib/questWindows.ts` extraction (`ensureQuestWindows(userId, now)`) called from `app/api/game/finish/route.ts` — this fixes the pre-existing bug where a player who never opens `/level-rewards` earns no daily quest progress at all.

**2b. Chests (M–L).** `ChestTier` / `ChestDropEntry` / `ChestOpening`, `lib/chestRoll.ts`, the two-phase `open` → `collect` routes, and the ceremony (`ChestProvider` into `AppDocks`, `useFlyToAvatar` targeting the `data-gg-fly-target` attributes on the navbar pills). Then swap the daily reward's **payout only** to mint a chest — streak bookkeeping is already elsewhere by then, which is why 2a goes first.

**2c. Mascot (S), behind the toggle.** `lib/mascot.ts` + `lib/mascotLines.ts` + `GorekDock` into `AppDocks`. Ships with streak because that is where its best lines live. The three-state `gg-mascot` preference in localStorage is not optional and not a stretch goal.

**Why this phase:** it builds the grant + celebration choreography that Puzzle then reuses instead of inventing, and it turns the flattest surface in the app (a `+50 coins` toast) into the thing players open the app for.

---

### Phase 3 — Boty i drabinka ELO
**Size: L (~7–9 days engineering + ~0.5 day writing, parallelisable).**

Depends entirely on Phase 1 (`applyGuess`, `versusTypes`, the `finishGame` shape). Everything else is additive: `lib/bots/roster.ts`, `botGuess.ts`, `elo.ts`, `botRunner.ts`, the `bot_match:start` handler, `BotMatch` + six `User` columns, the picker sheet, the taunt bubble, and the ELO surfaces on profile/leaderboard.

Start the **350 lines of Polish taunt copy on day one of Phase 0** — it is a writing task, it is not on the critical path, and it is the thing most likely to hold the phase hostage at the end. Ship with the four named teachers written in full and three lines per bucket for the six variants.

Ship `standard` gamemode only at v1. `best_score` is degenerate at 1v1 (it eliminates the lower scorer every round → match ends after round one).

Also folded in here: kill `app/(app)/queue/page.tsx`'s duplicate matchmaker (it polls an endpoint that can *never* see socket quick-match rooms, because those are created `isPrivate: true`) and replace it with `router.replace('/versus?quick=1')`, plus a 25 s queue timeout emitting `quickMatch:noOpponent` → the bot sheet.

---

### Phase 4 — Codzienne puzzle
**Size: XL (~10–14 days).**

Last of the big builds because it consumes the most Phase 0–2 output: `dayUtils`, `rng`, `questWindows`, the reward choreography, `lib/friends.ts`, and `lib/panoramaImage.ts`. Sub-phase it:

- **4a (most of the value):** generation pipeline + sprite route + attempt lifecycle + 3-guess settle + own stats. The `PuzzleBoard` swap-in-place interaction (pointer capture, rAF transforms, tap fallback, keyboard, reduced motion) is a solid day on its own; the sharp crop + content-guard loop is another.
- **4b:** quest wiring + friends scoreboard.
- **4c:** entry points, admin regenerate block (inside the existing season tab — do **not** add a ninth admin tab), pre-generation script.

---

### Phase 5 — Eksploruj
**Size: XL. Recommendation: defer, and cut it in half first. See §6.**

---

## 3. Consolidated Prisma schema changes

Five migration folders, all hand-written defensive SQL (`CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`), each sorting after the last. **Never run `prisma migrate dev` in this repo.** Client output is `lib/generated/prisma` — every import is `from '@/lib/generated/prisma/client'`.

### M0 — `2026…_fix_validfloors_drift` (Phase 0)
```sql
ALTER TABLE "Panorama" ADD COLUMN IF NOT EXISTS "validFloors" TEXT NOT NULL DEFAULT '[]';
```
Nothing else. This is the whole file.

### M1 — `2026…_add_versus_identity` (Phase 1)
No schema change. Seat tokens, `disconnectedAt` and `isBot` live on the in-memory `PlayerState` — correct, because `getSocketIO` already runs `prisma.room.deleteMany({ where: { status: { in: ['waiting','playing'] } } })` at boot. Rooms do not survive a restart; seat state must not either.

### M2 — `2026…_add_streak_and_chests` (Phase 2)

**`User` — additive**
```prisma
streakLastDay   String?                  // "YYYY-MM-DD" UTC
streakBest      Int      @default(0)
streakFreezes   Int      @default(0)     // capped at 3 in code
streakDays      StreakDay[]
chestOpenings   ChestOpening[]
```
`User.dailyStreak` is **reused** as the counter. No new counter column.

Backfill in the same file:
```sql
UPDATE "User"
   SET "streakLastDay" = to_char("lastDailyClaimedAt" AT TIME ZONE 'UTC','YYYY-MM-DD'),
       "streakBest"    = "dailyStreak"
 WHERE "lastDailyClaimedAt" IS NOT NULL;
```

**`ShopItem` — additive**
```prisma
chestTierKey String?                                   // no FK; resolved by key lookup
chestDrops   ChestDropEntry[] @relation("ChestDropItem")
```

**New models**
```prisma
model StreakDay {
  id        Int      @id @default(autoincrement())
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  day       String   // "YYYY-MM-DD" UTC
  source    String   // game | versus | daily_reward | quest_claim | puzzle | freeze | admin
  frozen    Boolean  @default(false)
  createdAt DateTime @default(now())
  @@unique([userId, day])
}

model ChestTier {
  id         Int      @id @default(autoincrement())
  key        String   @unique   // wood | silver | gold
  name       String
  rank       Int      @default(1)
  hitsToOpen Int      @default(3)
  rollCount  Int      @default(3)
  isActive   Boolean  @default(true)
  createdAt  DateTime @default(now())
  entries    ChestDropEntry[]
  openings   ChestOpening[]
}

model ChestDropEntry {
  id           Int       @id @default(autoincrement())
  tierId       Int
  tier         ChestTier @relation(fields: [tierId], references: [id])
  kind         String    // coins | gems | xp | item
  rarity       String    @default("common")
  weight       Int       @default(100)
  minAmount    Int       @default(0)
  maxAmount    Int       @default(0)
  itemId       Int?
  item         ShopItem? @relation("ChestDropItem", fields: [itemId], references: [id])
  label        String?
  isGuaranteed Boolean   @default(false)
  isActive     Boolean   @default(true)
  @@index([tierId, isActive])
}

model ChestOpening {
  id          Int       @id @default(autoincrement())
  userId      Int
  user        User      @relation(fields: [userId], references: [id])
  tierId      Int
  tier        ChestTier @relation(fields: [tierId], references: [id])
  source      String    // daily | shop | admin
  dayKey      String?   // set ONLY when source = "daily"
  loot        String    // JSON array of resolved drops
  seed        String    // 8 hex, drives the client's debris scatter
  rolledAt    DateTime  @default(now())
  collectedAt DateTime?
  @@unique([userId, source, dayKey])   // Postgres NULLs are distinct → shop opens unlimited
  @@index([userId, collectedAt])
}
```

### M3 — `2026…_add_bot_elo` (Phase 3)

**`User` — additive**
```prisma
botElo            Int      @default(1000)
botPeakElo        Int      @default(1000)
botMatchesPlayed  Int      @default(0)
botMatchesWon     Int      @default(0)
botLastPlayedAt   DateTime?
botMatches        BotMatch[]
@@index([botElo])
```

```prisma
model BotMatch {
  id          Int      @id @default(autoincrement())
  matchRef    String   @unique   // minted in startRound round 1 — THE idempotency key
  userId      Int
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  botKey      String              // roster key; bots are code, not rows
  botElo      Int                 // denormalised so re-tuning never rewrites history
  roomCode    String
  rounds      Int
  playerScore Int
  botScore    Int
  result      String              // win | loss | draw | forfeit
  eloBefore   Int
  eloAfter    Int
  eloDelta    Int
  gamemode    String   @default("standard")
  restriction String   @default("none")
  modifiers   String   @default("[]")   // JSON string, house convention
  createdAt   DateTime @default(now())
  @@index([userId, createdAt])
  @@index([botKey])
}
```

### M4 — `2026…_add_daily_puzzle` (Phase 4)

**`User` — additive (de-duplicated, see note)**
```prisma
puzzlesSolved  Int @default(0)
puzzleAttempts PuzzleAttempt[]
```

> **De-duplication decision:** the Puzzle cluster proposed `puzzleStreak`, `puzzleBestStreak` and `lastPuzzleSolvedOn`. **Drop all three.** With `StreakDay` shipping in Phase 2, a solved puzzle is just `source: "puzzle"` on the unified streak. Keeping a second streak system means two numbers that drift and two calendars that disagree. Only the lifetime counter survives, and only because it keeps the "total solved" tab off a table scan.

```prisma
model DailyPuzzle {
  id          Int      @id @default(autoincrement())
  date        String   @unique   // "YYYY-MM-DD" UTC, DailyShopState convention
  panoramaId  Int
  panorama    Panorama @relation(fields: [panoramaId], references: [id])
  cropLeft    Int
  cropTop     Int
  cropSize    Int
  cols        Int
  rows        Int
  sheetSize   Int      @default(1008)
  permutation String   @default("[]")   // JSON int[]
  imageBytes  Bytes?                    // scrambled JPEG, null until materialized
  generatedAt DateTime?
  createdAt   DateTime @default(now())
  attempts    PuzzleAttempt[]
}

model PuzzleAttempt {
  id          Int         @id @default(autoincrement())
  userId      Int
  user        User        @relation(fields: [userId], references: [id])
  puzzleId    Int
  puzzle      DailyPuzzle @relation(fields: [puzzleId], references: [id])
  startedAt   DateTime    @default(now())
  assembledAt DateTime?
  settledAt   DateTime?
  assembleMs  Int?
  totalMs     Int?
  moveCount   Int         @default(0)   // display only, never gates a reward
  guessesUsed Int         @default(0)
  bestScore   Int         @default(0)
  solved      Boolean     @default(false)
  guesses     String      @default("[]")
  coinsEarned Int         @default(0)
  gemsEarned  Int         @default(0)
  xpEarned    Int         @default(0)
  @@unique([userId, puzzleId])
  @@index([puzzleId, solved, totalMs])
  @@index([userId, settledAt])
}
```
`Panorama` gains the back-relation `dailyPuzzles DailyPuzzle[]` only.

### M5 — `2026…_add_map_areas` (Phase 5, if it ships)
`MapArea` as specified in the Explore cluster. **`Tour` and `TourStop` are cut** — see §6.

### Season-reset decisions (record these as comments in `app/api/admin/season-reset/route.ts`)

That transaction resets `level, experience, totalScore, gamesPlayed, wins` for all users and runs `claimedReward.deleteMany({})`.

| State | Reset? | Why |
|---|---|---|
| `dailyStreak`, `streakBest`, `streakFreezes`, `StreakDay` | **No** | Habit stats, like coins. |
| `botElo`, `botPeakElo`, `BotMatch` | **No** | Chess ratings persist. Product decision — get it agreed, or it gets "fixed" at the first rollover. |
| `ChestOpening` | **No** | It is a ledger, like `AdReward`, which that transaction already ignores. |
| `puzzlesSolved`, `PuzzleAttempt` | **No** | Lifetime habit stats. |
| `MapArea` | **No** | Authored content. |

---

## 4. Shared primitives — build once

| Primitive | Lives at | Consumed by | Notes |
|---|---|---|---|
| `utcDayKey` / `utcDayStart` / `nextUtcMidnight` / `daysBetweenUtcDays` | `lib/dayUtils.ts` | Streak, Chests, Puzzle | Identical semantics to `rewards/daily`'s locals so everything rolls over at the same instant. Repoint that one route; leave the other four idioms for a later sweep. |
| `mulberry32` / `dayHash(dateKey, counter)` / `pickWeighted` | `lib/rng.ts` | Chests (loot), Puzzle (day selection + scramble) | The repo's first seeded PRNG. |
| `ensureQuestWindows(userId, now)` + `getDailyExpiresAt` / `getWeeklyExpiresAt` / `sample` | `lib/questWindows.ts` | Puzzle, Chests, Streak, **and `app/api/game/finish`** | Pure extraction from `app/api/quests/route.ts` (zero behaviour change), then called from the finish route — which fixes a pre-existing silent bug for solo games. |
| `applyGrant(tx, userId, { coins, gems, xp })` → un-awaited ops, XP through `handleLevelUp` | `lib/grants.ts` | Chests collect, Puzzle settle, Streak/daily, quest claim | Use for **new** grant sites; retro-fit the 11 existing ones opportunistically, never as a big-bang refactor. Explicit contract: chest/puzzle/streak payouts are **unboosted**, matching 9 of 11 existing grant routes. |
| `AppStateProvider` — `{ coins, gems, xpBoost, coinsBoost, streak, bump(), sync() }` | `features/app-state/AppStateProvider.tsx` | Boosts (badge + glow), Chests (fly target), Streak (pill), Nav | Seeded from the layout's **existing** query — just widen the `select`. Guest-safe: never fetches when unauthenticated (`/shop` and `/leaderboard` are public and render this layout). |
| `AppDocks` + the z-index ladder | `components/AppDocks.tsx`, mounted after `<MobileNav/>` | Mascot, VersusDock, ChestProvider, BoostEdgeGlow | Navbar and MobileNav are `z-50`. Docks sit at `z-40`, ceremony scrim at `z-45` (inset to `top-14 bottom-16`), flight layer at `z-60 pointer-events-none`. **No transform/filter/will-change on any ancestor of the navs, ever.** |
| `MAP_SIZE_PX`, `MAP_PIXELS_PER_METER`, `AVAILABLE_BUILDINGS` | `lib/constants.ts` | Bots, Explore, Puzzle | Replaces `FloorPlanMap`'s private `PIXELS_PER_METER` and `DISABLED_BUILDINGS`. |
| `PERFECT_RADIUS_PX` / `PERFECT_RADIUS_TIGHT_PX` | `lib/scoreUtils.ts` | Bots (inverts the scoring curve) | If the bot's constant drifts from the scorer's, bots silently mis-score. |
| `readPanoramaBytes(panoramaPath)` + `midLatitudeCrop(buf, rng)` | `lib/panoramaImage.ts` | Puzzle generator, Explore thumbs | Handles the relative-vs-R2 split and the equirectangular pole-distortion band in one place. Must **never** run on a request path — `server.ts` sets `sharp.cache(false)` / `sharp.concurrency(1)` on purpose. |
| Versus wire contract | `lib/versusTypes.ts` | Bots, VersusDock, versus page | Corrected on extraction; kills the existing `as` casts on both ends. |
| `applyGuess(room, code, player, x, y, floor)` | `lib/socket.ts` | Bots, and any future programmatic guess | Owns validation, the guess write, the early-resolve trigger and the guessStress squeeze. |
| `getFriendIds(userId)` (clamped to 200) | `lib/friends.ts` | Puzzle scoreboard | The schema puts no cap on friend count; an unbounded `IN` against a 3-connection pool is a real hazard. |
| Admin style vocabulary (14 consts) | `app/(app)/admin/adminStyles.ts` | Explore's tab, any future tab | Mechanical lift out of a 2,323-line client component. Own commit, or the diff is unreviewable. |

---

## 5. Risk register

### R1 — `lib/socket.ts` is a single-writer file, and three clusters want it
**Likelihood: certain. Blast radius: every versus match.**

The failure mode is quiet, not loud: a missed `seatToken` in `getRoomState`'s destructure broadcasts everyone's seat token to everyone (one-click theft of a scoring player, since `finishGame` pays by username); a missed `disconnectedAt` filter in the early-resolve trigger drags every round to full timeout when one phone sleeps; a missed `!isBot` on `xpMultiplierForPlayers` is literal currency inflation.

**Mitigation:** one lane, one developer, Phase 1 in the stated order. `applyGuess` extraction ships as its own commit with a 2-human 5-round regression run before any bot or seat code exists. Before merging the `finishGame` rewrite, walk the eight grace-affected call sites explicitly: `connectedPlayerCount`, the janitor, host promotion, the early-resolve trigger, the `maxPlayers` join gate, `resolveRound`'s scoring set, `prisma.room.currentPlayers`, `xpMultiplierForPlayers`.

### R2 — Economy leaks are retroactive and unrecoverable
**Likelihood: high without a gate. Blast radius: every account, permanently.**

Four distinct leaks across the plan: bots paying `+10%` XP per fake player and granting `wins`/`versusWins`; a coin-priced chest with positive coin EV; in-grace ghost players inflating the multiplier; boost multipliers accidentally applied to a chest or puzzle payout (which would also enable stockpile-then-open-under-a-boost).

**Mitigation:** a written EV/multiplier checklist that must be signed off before each of Phases 2, 3 and 4 merges. Concretely: coin-priced chests must have coin EV *strictly below* price; only the gem-priced gold chest may be coin-positive; the EV table lives as a comment in `lib/chestRoll.ts` and someone other than the author checks the arithmetic. All new grant sites are unboosted, by rule, in `lib/grants.ts`.

### R3 — Content debt, not code, is what stalls the XL clusters
**Likelihood: high. Blast radius: a beautiful empty feature.**

Explore needs ~30 hand-written Polish area descriptions and ~30 hand-dragged pins (the 88 panoramas are all seeded as "Panorama 01" with placeholder `x=0.5, y=0.5`). Bots need ~350 lines of in-character taunts. Puzzle needs a human to look at generated crops, because nothing in the DB says which part of a panorama is interesting and a hash-picked window will land on a blank corridor wall.

**Mitigation:** start all three writing tasks in Phase 0, off the critical path. For Explore specifically: **10 real descriptions written is the go/no-go gate** — no descriptions, no build. For Puzzle: budget for the admin regenerate button being pressed regularly in week one, and plan for an owner-curated allowlist of `(panoramaId, cropLeft, cropTop)` windows as the real fix — it beats any heuristic and needs no new photographs.

### R4 — The `(app)` layout is the highest-blast-radius file in the repo
**Likelihood: medium. Blast radius: every route, including anonymous ones.**

Four clusters want to mount a `fixed` overlay there, one wants a `template.tsx`, and all of them are one careless `transform` away from re-anchoring the sticky Navbar and every `position: fixed` modal rendered from inside a page (`GGModal`, the admin panorama modal, the versus map drawer). Additionally: `/shop`, `/leaderboard` and `/profile/*` are public and render this layout for logged-out visitors — any provider that fetches unconditionally fires a 401 that still costs `proxy.ts` an `auth()` plus a Prisma round-trip on every anonymous page view.

**Mitigation:** `AppDocks` is the only new child; the z-index ladder is written down in Phase 0 and enforced by review. The page-transition wrapper's keyframe must end on `transform: none`. Verify by navigating with the admin panorama modal open, not by trusting the CSS.

### R5 — `prisma migrate dev` will silently corrupt migration history
**Likelihood: medium (it only takes one person). Blast radius: a broken boot.**

All 11 existing migrations are hand-written and run at boot via the `start` script. `validFloors` drift means the generator will fold an unrelated column into whatever is being authored.

**Mitigation:** M0 in Phase 0, plus a line in `AGENTS.md`: *migrations in this repo are hand-authored; `migrate dev` is not used.*

---

## 6. Cut and defer — opinionated

### Cut outright

| What | Why |
|---|---|
| **Explore's `Tour` + `TourStop`** and the tour player | A browsable map of named areas delivers most of the "learn the layout" value. The guided walk is a second page, a second data model, and a second content-writing job. Cutting it takes Explore from XL to L. |
| **Explore's polygon drawing mode** | `radius` on `MapArea` exists precisely so this costs nothing to cut. Circles are also *better* on a phone, which is where an admin will actually be standing when they map a room. Polygon-on-touch is the single most over-promisable item in all seven plans. |
| **`puzzleStreak` / `puzzleBestStreak` / `lastPuzzleSolvedOn`** | Duplicates the Phase 2 streak system. Puzzle solving becomes `StreakDay.source = "puzzle"`. |
| **Chest shards** | No shard currency, no shard sink, no spend surface. An inert token that costs a schema decision and a navbar slot. If the art is wanted, model it as a `ShopItem` with `category: 'shard'` stacking in `UserInventory.quantity` and say out loud that it does nothing yet. |
| **Chests: admin drop-table CRUD tab** | Easily a third of that cluster's budget against a 2,323-line client component with module-private styles and an uncontrolled `Tabs` root. `prisma/chestSeed.ts` registered in the `/api/admin/seed` `TARGETS` map gives a re-seed button for almost nothing. |
| **Boost activation history table** | Nothing reads it. The item name is already available at activation time — echo it in the POST response. |
| **`/api/mascot`** | Nothing there is worth currency, so there is no trust boundary to defend and a round trip buys latency only. |
| **The cross-fade / exit half of page transitions** | React 19.2.4 has no `ViewTransition`; `document.startViewTransition` needs router patching to know the outgoing page — a maintenance trap on a custom Node server. Enter-only, CSS-only, done. |
| **A `loading.tsx` for the `(app)` group** | Nearly every page there is `'use client'`, so the RSC payload streams instantly and a boundary only adds a flash. |
| **Chest tiers on the `LevelReward` track** | `seedSummerRewards.ts` calls `claimedReward.deleteMany({})` before recreating levels 1–50 — any re-seed wipes every player's claims — and `rewardMap` is keyed by `requiredLevel`, so a chest on an occupied level silently vanishes. |
| **A sixth `MobileNav` tab** (Puzzle *or* Explore) | Five tabs are already ~72 px each at 360 px. Surface both from `HomeHero` cards instead. |
| **A nav "puzzle available" dot** | A third per-request Prisma query in the `(app)` layout against a pool capped at `max: 3`, for a cosmetic dot. |
| **Boosts applied to chest / puzzle / streak payouts** | Would be a third verbatim copy of the boost block for a ~50-coin payout, and 9 of 11 existing grant routes are unboosted anyway. |

### Defer

| What | Until | Why |
|---|---|---|
| **Explore, entire cluster** | After Phase 4, and only if 10 real descriptions exist | It is XL, it is the only cluster with zero dependency on anything else, and it is 100% gated on content the owner has not written. Everything else in this roadmap makes the *existing* game better; Explore builds a second app beside it. |
| **Full versus reattach (durable identity + state replay)** | Post-Phase 3 | The Phase 1 seat token + 45 s grace + `rejoin_room` covers refresh, tab switch and wifi blips. Full reattach also requires changing `join_room`'s hard `'Gra już trwa'` rejection, and it belongs to whoever next owns human-vs-human versus. Grace-then-forfeit is the chess.com behaviour anyway. |
| **Per-day generated OG images** (`opengraph-image.tsx`) | After sharing actually takes off | `next/og` needs no new dependency, but it is a whole second render pipeline. Ship the static `/gg/assets/puzzle-og.jpg` and measure. |
| **Bot `health_loss` / `best_score` modes** | After the ladder is calibrated | `best_score` is degenerate at 1v1 — it ends after round one. |
| **The other four `utcDay` idiom call sites** (ads, shop, quests, layout) | Its own small sweep | Phase 0 stops the count growing; unifying all five is a separate, reviewable change that touches four unrelated features. |
| **Retro-fitting `lib/grants.ts` across all 11 existing grant routes** | Opportunistically | Use it for new sites; a big-bang refactor of every currency path is exactly the kind of change that produces a silent economy bug. |
| **`socket.io` handshake authentication** | Its own scoped security project | Seat tokens close the *new* hole `rejoin_room` opens; they do not close the existing one (identity is still a client-supplied username). The correct fix is an `io.use()` middleware verifying the next-auth cookie off `socket.handshake.headers.cookie`. **Do not describe Phase 1 as having made versus secure.** |

### One thing worth adding that no cluster owned

Stale Navbar currency after any purchase is the loudest remaining "these are separate pages" symptom, and four clusters each proposed half a fix. `AppStateProvider` in Phase 0 solves it once, for everyone — treat it as a Phase 0 deliverable in its own right, not as chest-ceremony scaffolding.
