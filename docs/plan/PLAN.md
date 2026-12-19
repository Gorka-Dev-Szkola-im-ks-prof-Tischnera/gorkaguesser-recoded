# Redesign + season "Plan lekcji": implementation spec

Approved by the owner on 2026-12-11. The human-facing plan (Polish) lives in a
Claude doc; this file is the agent-facing version. Evidence for every bug
(file:line) is in `docs/plan/audit-2026-12.json` (three areas: `ui-game`,
`economy-social`, `realtime-gorkaapi`). Read the relevant area before you start.

UI copy is Polish, code and comments English. Never write the character "—"
(em dash) in UI copy, docs or comments you add; use a comma, colon or "·".

## Approved decisions

1. Season "Plan lekcji": starts 2027-01-01, ends 2027-06-25. (Approved as
   2027-01-04; the owner moved the start to 1 January on 2026-12-12.)
2. Pass progress comes from separate pass points (`User.seasonXp`), earned
   alongside XP. Account level is lifetime and is NOT reset by a season roll.
3. Class titles ("Ekipa 2B", "Legenda 2B") stay class-only rewards.
4. Track = 100 levels: 88 new cosmetics + 12 chest/boost levels.
5. New accounts only through GorkaAPI. Old password accounts keep logging in.
   Classic registration stays in code behind `CLASSIC_REGISTRATION=on` (off by default).
6. Power-ups: versus only for now.
7. Friend DMs: not in this release.
8. Test environment: separate Postgres with a copy of prod; `*.up.railway.app` URL.
9. Ads: fix the rewarded flow and placements, but every slot stays env-gated
   (no ad renders unless its slot id is set). Non-personalised only.
10. Brand fonts: Palamecia, Pakenham (Typodermic) and Gwibble were replaced in December 2026 with OFL stand-ins (Paytone One, Saira Semi Condensed, and GG Bazgrol, our own face built from Baloo 2); the redesign picks the final set.

## Ground rules (all phases)

- Hand-written SQL migrations only, new folder sorting after
  `20261203000000_security_hardening`, `IF NOT EXISTS` everywhere. Never
  `prisma migrate dev` / `db push`. After editing `schema.prisma`, run
  `npx prisma generate`.
- Prisma import: `@/lib/generated/prisma/client`; singleton `@/lib/prisma`. Pool max 3: batch queries.
- Next 16.4.6: read `node_modules/next/dist/docs/` before touching routing,
  layouts, metadata, loading/error files or view transitions.
- Motion: CSS classes only for cosmetics; every JS animation must check
  `prefersReducedMotion()` from `lib/reducedMotion.ts` (which also honours
  `html[data-a11y-motion]` after phase 0).
- Containing-block trap: never put transform/filter/perspective/will-change on
  an ancestor of `position: fixed` UI (see `components/AppDocks.tsx`). Animate leaves.
- Do-not-restyle: bought cosmetics must look identical (frame gradients,
  TitleBadge existing effects, profileThemes, `.gg-bg-*`, `.theme-zloty-anim`).
- Cosmetics rule from AGENTS.md: every new frame is its own subject. No orbiting
  dots, glowing balls, or recoloured copies.
- Verification baseline: `npx tsc --noEmit` is clean (0 errors);
  `npx eslint .` has 39 pre-existing errors (react-hooks/*). Do not add new
  lint errors; fixing old ones in files you touch is welcome.
- Local stack: Postgres 16 on localhost:5432 (`postgres`/`postgres`), DBs
  `gorkaguesser` and `gorkaapi`, already migrated and seeded. `.env.local` and
  `.env` exist in gorkaguesser-recoded. Load env with `set -a; . ./.env.local; set +a`.
  Admin login: `admin` / `admin-local-pass-123`. Run the app with
  `npm run dev` (custom server, port 3000) or build + `npx tsx server.ts`.
  Playwright + Chromium are preinstalled (`require('playwright')`).
- Do not commit; the coordinator commits after each phase.

## Phase 0 · Stability (`stabilnosc`)

Agent A, realtime (owns `lib/socket/**`, `features/versus/**` except the two
distance lines below, `app/(app)/versus/**`, `components/versus/**`,
`app/api/versus/**`, `server.ts`, `railway.json`, `lib/versusTypes.ts`):
- Every bug in audit area `realtime-gorkaapi`: seat restore on reload/dock
  (`sync_state` ack returning room + current round), remove the 6 s client kick,
  idempotent `join_room` + strip `?join`, `create_room` releases an old seat or
  errors, abandon only when no seat connected or in grace (lone-host lobby grace
  3 min), `hostUserId` restore, `connect_error` retry with backoff,
  `connectionStateRecovery` 45 s, cancel countdown under 2 players, lobby
  countdown 15 s once 2+ ready and immediate when all ready, quick match seats
  both ready and auto-starts after 5 s, re-check capacity/duplicates after
  awaits, quick-match live-socket check, private/bot/quick rooms hidden from the
  list, clamp `timePerRound` to [10,300] or 0, exclude used panoramas,
  `tighter_guess` passed to scoring, change_settings race.
- HP: default `startHp` 1000 (new `RoomSettings.startHp`), threshold
  `250 * 1.12^(r-1)`, `rounds` is a hard cap in elimination modes (most HP / best
  survivor wins at the cap). Ranking: survivors first, then later
  `eliminatedAtRound`, then HP, then score. `game_started` sends the cap (or
  null) and `gapMs`; client shows "Runda N" without a total when uncapped;
  `showHp` derives only from `room.settings.gamemode`.
- Settings UI: `CreateRoomModal` takes `initial` from room settings and sends
  only changed fields; mode picked first, the form shows only that mode's
  settings ("Rundy" vs "Limit rund" + "Start HP"), one-line explanation per mode.
- Chat: stop HTML-entity escaping server-side (strip control chars, keep React
  text nodes), enforce `User.mutedUntil` at handshake/send, mask profanity with
  `lib/profanity.ts`, colour by hash(username), show displayName.
- GamePodium: WIN stamp only for rank 1, LOSE stamp otherwise.
- Ops: SIGTERM handler in `server.ts` emits `server_restarting`, refuses new
  rooms, lets matches finish (max 60 s). `railway.json`: healthcheckPath
  `/api/health`, numReplicas 1.

Agent B, everything else:
- Solo timer starts when the panorama is ready and the intro curtain is up;
  `/api/game/guess` scores 0 when `serverElapsedMs > (timePerRound + 8) * 1000`.
- One distance formatter in `lib/scoreUtils.ts` (metres = px / MAP_PIXELS_PER_METER),
  used in solo, guest and `VersusRoundResultsScreen.tsx` lines ~92 and ~160.
- `lib/reducedMotion.ts` honours `html[data-a11y-motion]`; the hook subscribes
  via MutationObserver; GGGrain, podium reveal, XPCountUp, flyToTarget, GGMatchIntro use it.
- PSV `keyboard: noMove ? false : 'always'`.
- `/contact` + POST `/api/contact` public (Turnstile for guests, existing rate limit).
- Banner upload checks `bannerUnlocked`; only the item "Odblokowanie banera" sets it.
- Guest nav: no links to auth-only routes; proxy rewrites `/game` to `/guest-game` for guests.
- `app/(app)/error.tsx` and `app/global-error.tsx` in GG style.
- Cookie banner above game layers.
- Friends API: zod, target exists and not banned, reverse pending auto-accepts,
  rate limit; migration index on `Friendship(addresseeId, status)`.
- `/search` case-insensitive over username and displayName.
- Shop: P2002-safe daily state, account-age check on buy, level reward claim
  rejects `!isActive`, season snapshot stores displayName.
- Rewarded ads: no reward unless the ad really completed (remove the
  "reward anyway" fallback outside development).
- `prisma/seedTitles.ts` Cyrillic letters fixed.
- Landing and earn copy derived from constants (no "hala WF", no "25 nagród").

## Phase 1 · Game shell (`szkielet`)

Agent A, shell: `components/shell/GameHud.tsx` (avatar+frame, level ring,
coins, gems, streak), `GameDock.tsx` (Dziś · Karnet · GRAJ · Sklep · Profil,
safe-area), `/home` as a full-screen main menu (tilted mode tiles on school art,
stickers, marquee, "Dziś" strip from `/previewtest` `_ui.tsx`), public `/home`
guest variant (locks on account-only modes, "Zaloguj szkolnym kontem"),
`<ViewTransition>` page transitions replacing `template.tsx` (a11y collapse),
`loading.tsx` per segment with `components/gg/GGLoadingScreen.tsx`,
`useLinkStatus` pending states, one "Ustawienia" sheet (theme, mniej ruchu,
kontrast, low-time effect toggle, placeholders for power-ups and online
visibility wired later), theme default `system`, dynamic `theme-color`,
`viewportFit: 'cover'`, 11 px minimum labels, 44 px targets. Delete
`/previewtest` once its ideas are in. Does not touch `app/(auth)/**`.

Agent B, site layer: shared `SiteHeader`/`Footer` for public pages (same for
guests and signed-in), ThemeToggle there, metadata + canonical on every public
page, `/terms` merged into `/regulamin` (permanent redirect, server
components), JSON-LD (WebSite, VideoGame, FAQPage) on `/`, leaderboard top 20
server-rendered, sitemap with fixed lastModified, robots additions, cookie
banner restyled as a sticker with "Tylko niezbędne" / "Akceptuj", ad slots placed
in the new layout (landing, leaderboard, shop, game summary, public profile;
never during a round, lobby, map or chat; max 1 per screen).

## Phase 7 · GorkaAPI (`gorkaapi`), parallel with phase 1

Agent A, `/home/user/gorkaapi`: wizard at `/pomoc` (+ step routes), EJS +
CSS-only animations (CSP is `script-src 'none'`), honours
`prefers-reduced-motion`. Steps: start card "Masz swój szkolny mail? Pamiętasz
hasło?" (note card slides onto a desk), first + last name -> suggested
`nazwisko.imie@<domain>` to confirm/edit, "Masz innego?" branches (Nie znam
swojego -> ask the IT teacher or wychowawca; Mam szkolny, ale inny -> ticket;
Chcę dodać swój -> explanation + ticket link), "Nie pamiętam hasła do poczty" ->
ask the IT teacher, open webmail (generic illustration, no Microsoft
lookalike), send code (prefilled POST to existing `/register/email`), enter
code (existing step), profile. Also: `?email=` and name prefill, `screen=register`
extraParam, Polish verification mail, "Pomoc" links on login/register,
send rate limit counted per email with a higher per-IP cap for the school NAT,
tests in `tests/`. Tickets link to `https://gorkaguesser.pl/contact?kategoria=konto&email=…`.

Agent B, gorkaguesser `app/(auth)/**`, `features/auth/**`, contact:
GorkaAPI button first ("Zaloguj szkolnym kontem"), "Pierwszy raz? Pokaż krok
po kroku" (to gorkaapi `/pomoc`), password form under "Mam stare konto
GórkaGuesser", guest button; `/register` becomes an intro that starts the
GorkaAPI flow (`screen=register`) and links the wizard; classic registration
behind `CLASSIC_REGISTRATION=on` (page and API); "Połącz z GorkaAPI" banner for
unlinked password users; clear `email_taken` message; referral code carried
through GorkaAPI sign-up (cookie set before redirect, read on account create);
contact categories (migration `ContactThread.category`), prefill from query;
auth pages restyled to the game look.

## Phase 2 · Game screen (`gra`)

Agent A: shared game screen pieces for solo, guest and versus (HUD, timer,
map drawer, hotkeys), `components/gg/GGLowTimeFx.tsx` (threshold
min(10 s, 1/3 of round), red vignette + shake via `translate` on the inner
panorama/HUD wrapper, heartbeat last 3 s, aria-live once, toggle from settings),
`lib/gameHotkeys.ts` + `useGameHotkeys` (M/Tab map with focus guard,
Space/Enter guess, 1-5 floor, +/-/0 zoom, arrows/WASD rotate, R reset, N next,
Q/E power-ups reserved, Esc, ? help overlay), `GGCountdown` (3-2-1-START) for
lobby end and round starts, stadium podium (bg-versus, crowd band, spotlights,
plinths, medal art), solo grade S/A/B/C + per-round strip, preload next
panorama during results, resized panorama variants served by the panorama
endpoint (`?w=` via sharp, cached) for phones.
GGLowTimeFx must gate on `useLowTimeFx()` from `components/settings` (the
Ustawienia switch, localStorage `gg-lowtime-fx`, missing = on). Until then
the switch gates the pink low-time clock in `app/(app)/game/page.tsx` and
`VersusPlayingScreen.tsx`; when the effect lands, update the row's hint in
`components/settings/SettingsSheet.tsx` ("Zegar robi się różowy…") to
describe the vignette and shake.

Agent B: SVG floor plans `public/maps/svg/gg_floor_{1..5}.svg` (named like
the PNG sheets they are traced from) in the exact 2000×2000 space (layers walls, doors, rooms with id+name, stairs, labels;
semi-automated trace of the black-wall channel, then cleanup), `lib/floorPlans.ts`
(room polygons, wall segments, `segmentCrossesWall()`), one
`components/map/FloorPlanCanvas.tsx` used by `FloorPlanMap` and `AreaMap`
(crop to the building, theme colours, HTML legend chips, pan/zoom/pinch,
phone full-height sheet, thumb floor buttons, draggable pin, bottom confirm),
PNG fallback behind `NEXT_PUBLIC_MAP_SVG=off`. Coordinates must not move.

## Phase 3b · Season content (`sezon-tresc`)

Agent A, frames: 16 object frames (koszykowka, kolba, globus, cyrkiel,
mikroskop, klawiatura, sluchawki, paleta, dzwonek, samolocik, olowek, magnes,
tablica, zegar, plecak, swiadectwo) each with its own `DecorKind`, sparse
variant under 52 px, `gg-fx-*` keyframes; plus split the 4 duplicate pairs
(ice/frost, gold/gold_lux, energy/storm, rainbow/prism) with new DecorKinds for
one of each, and rename the colliding "Ramka Lodowa". Visual check of every
frame at 28, 48, 96 and 160 px via Playwright screenshots.

Agent B, the rest: tag styles in TitleBadge (taśma, neon, dvd, fala, naklejka,
pieczątka, chrom, glitch, marker, kreda, pixel) CSS-only, nowrap + truncate +
`title` attr, MAX 12 chars helper; `lib/nameStyles.ts` (16: 6 colours, 5
gradients, 5 animated) with `gg-name-*` classes legible on light, dark and high
contrast; 8 fonts in `lib/shopFonts.ts` (Press Start 2P, Permanent Marker,
Bungee, Caveat, Silkscreen, Rubik Mono One, Monoton, VT323) with `preload:false`;
10 themes in `lib/profileThemes.ts` + matching `gg-bg-*` (Zeszyt w kratkę,
Tablica kredowa, Pracownia chemiczna, Boisko, Biblioteka, Pracownia
komputerowa, Mapa świata, Korytarz nocą, Zimowa Górka, Świadectwo); 6 guess
pins (kreda, cyrkiel, kolba, koszykowka, samolocik, szostka); 12 chat sticker
definitions `lib/chatStickers.ts` (art keys, placeholders until Codex art).

## Phase 3a · Season plumbing and shop (`sezon`)

Agent A: migration (LevelReward.season, Season.name, Season.endsAt,
User.seasonXp, ShopItem.nameEffect, ShopItem.titleEffectKey if needed,
User.equippedNameStyleId, sticker category support), `lib/season.ts`
currentSeason(), pass progress from seasonXp (XP awards add seasonXp), season
reset keeps claims and levels, new seed `prisma/seedSeasonPlanLekcji.ts` (100
levels; seed matches (season, requiredLevel); creates shop items), no
exclusives (data migration clears isLimitedEdition/limitedUntil on season items
and Neonowa, rarity limited -> legendary; class titles untouched), rotation
rewrite (fixed slots per category picked oldest-first, "Stała oferta", "Wraca
za ~N dni"), shop UX (type tabs, rotation strip with countdown, try-on preview
with own avatar+nick+tag+theme, owned/equipped filter, sort, Nowość, bundles),
season name/dates from DB everywhere (29 hardcoded "2026/2027").

Agent B: `lib/cosmetics.ts` `loadCosmetics(userIds)` and `<PlayerChip>` /
`<PlayerName>`; swap into leaderboard, versus lobby/results/podium/chat payload,
friends, search, klasy, notifications (migration `Notification.actorId`),
gifts, referrals, puzzle board, season archive, HUD, profile (font + style on
the h1).

## Phase 5 · Online modes (`tryby`), sequential agents

Agent A: modes as strategies in `lib/socket/modes/*` (scoreRound,
applyRoundOutcome, isGameOver, rank), then Pojedynek, Blitz, Klasa na klasę,
Razem na Węglarza, Nagła śmierć, each with GAMEMODE_META, icon, gem bonus.
Agent B: power-ups (versus only): +15 s personal deadline, Podpowiedź piętra,
Zawężenie, Tarcza, Czysty obraz; earning rules; max 2 held, 1 per round;
`PowerUpTray` bottom-right above the map button, keys Q/E; room toggle
(off by default in quick match and rated bot matches); personal opt-out
`User.powerUpsEnabled` (migration) in settings.

## Phase 4 · Social (`spolecznosc`)

Agent A: global realtime socket for signed-in users (`RealtimeProvider` in the
app layout), `user:<id>` rooms, presence map (online / w lobby / w grze),
`User.showOnline` (migration), lastActiveAt heartbeat fallback, online list,
duel challenge (30 s toast, server creates the room on accept), party invite
from lobby, offline -> Notification, rate limits.
Agent B: `/znajomi` page, accept/decline in notifications, unfriend/block,
suggestions, referral QR + share + friend request to the referrer (consent, not auto-friend); profiles (badges row, streak
card, versus/puzzle stats, class, GorkaAPI chip, online, mutual friends,
showcase `User.showcase`); badges (`lib/badges.ts` derived + `UserBadge`
table + admin grant UI + bug-catcher button on contact threads); chat
(PlayerChip rows, timestamps, stick-to-bottom, stickers and quick reactions,
report message, last 30 messages on rejoin).

## Phase 6 · Explore (`spacer`), sequential agents

Agent A: `PanoramaLink` model + migration, admin CRUD API, suggestion
generator (old neighbours minus wall crossings via `lib/floorPlans.ts`, stairs
between floors), "Połączenia" tool in `/admin/lern-map`, hotspot edit UI.
Agent B: viewer: ground chevrons each with an always-visible label, clickable
checkpoints on the plan, "Jak dojść do sali…" route (shortest path), mini-map
on phones; fallback to auto arrows for unlinked panoramas.

## Phase 8 · Release (`wydanie`)

Agent A: `lib/legalRegistry.ts` + `scripts/checkLegal.ts`, `/cookies`,
`/privacy`, `/regulamin`, `/dostepnosc` (hotkeys table from `lib/gameHotkeys.ts`),
ads and sponsor text, CHANGELOG 3.0.0, README screenshots refresh. Sweep the
older UI copy for the em dash character (about 120 lines in .tsx files under
app, features and components, e.g. the lobby hint for the host before
"zmień ustawienia") and replace each with a comma, colon or "·".
Agent B: wire Codex art when delivered (`incoming-art/` -> diecut -> ggAssets).
Agent C: full QA (Playwright, 360×640, 390×844, 1280×800, light and dark,
guest and signed-in), fix what breaks, write `docs/plan/RAILWAY-TESTING.md`.
