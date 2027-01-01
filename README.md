<p align="center">
  <img src="docs/images/logo.png" width="160" alt="GorkaGuesser logo: pink and white graffiti letters under a crown">
</p>

<h1 align="center">GórkaGuesser</h1>

<p align="center">A GeoGuessr-style browser game about one school: look around a 360° photo and pin where it was taken on the floor plan.</p>

<p align="center">
  <a href="https://gorkaguesser.pl"><img src="https://img.shields.io/website?url=https%3A%2F%2Fgorkaguesser.pl&style=flat-square&label=gorkaguesser.pl" alt="Site status"></a>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js_16-000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16"></a>
  <a href="https://www.postgresql.org"><img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL"></a>
  <a href="https://socket.io"><img src="https://img.shields.io/badge/Socket.io-010101?style=flat-square&logo=socketdotio&logoColor=white" alt="Socket.io"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://gorkaguesser.pl/guest-game"><b>Play as a guest</b></a>
  &nbsp;·&nbsp;
  <a href="https://gorkaguesser.pl">gorkaguesser.pl</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
  &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <img src="docs/images/hero-guess.webp" width="800" alt="A round: a 360° photo of a staircase with blue lockers, the round counter, the clock and the points on top, and the floor plan open beside it with a pin on a corridor and the pink Zgadnij button">
</p>

The game UI is in Polish, because the players are students of one school in
Rabka-Zdrój. This README, the code and the comments are in English.

## How it works

1. Open [gorkaguesser.pl](https://gorkaguesser.pl) and press **GRAJ**. Guests play straight away; with a school account you sign in through **Zaloguj szkolnym kontem**.
2. You get a 360° panorama from somewhere in the school. Drag to look around and zoom in on door numbers, posters and radiators.
3. Open the map (**Mapa**, or **M** / **Tab**), pick a floor (**P1** to **P5**, or keys **1** to **5**) and tap the plan to drop your pin.
4. Press **Zgadnij** (or **Space**). The server scores the guess: wrong floor gives 0, otherwise up to 500 points depending on distance. When the clock runs low the screen turns red.
5. After 5 rounds you see the summary with a grade from S to C. Signed-in players also get XP, coins and points for the season pass (**Karnet**), and what they unlocked on it can be collected right there.

Online there are eight modes, power-ups, duels with friends and a daily puzzle; **Eksploruj** is a walk through the school without a clock.

## Screenshots

<table>
  <tr>
    <td><img src="docs/images/screen-home.webp" width="400" alt="The main menu: a sticker wall with the big SOLO lettering in the middle, Eksploruj and Versus at the sides, coins, gems and the profile on top, and the dock with the pink GRAJ button"></td>
    <td><img src="docs/images/screen-battle-pass.webp" width="400" alt="Karnet page: a ruler with the levels of the season, a strip of paper for every reward with an Odbierz button on the ones that are ready, and a notebook page with the tasks of the day"></td>
  </tr>
  <tr>
    <td align="center">Home (<code>/home</code>)</td>
    <td align="center">Season pass (<code>/level-rewards</code>)</td>
  </tr>
  <tr>
    <td><img src="docs/images/screen-shop.webp" width="400" alt="Shop page: categories as torn labels, the GorkaCoin offer, today's rotation below it, and the fitting room at the side that shows a nickname font being tried on"></td>
    <td><img src="docs/images/screen-leaderboard.webp" width="400" alt="Ranking page: a podium for places 1 to 3, your own place under it, and the list of demo players with level, score, coins and games"></td>
  </tr>
  <tr>
    <td align="center">Daily shop (<code>/shop</code>)</td>
    <td align="center">Leaderboard (<code>/leaderboard</code>)</td>
  </tr>
  <tr>
    <td><img src="docs/images/screen-friends.webp" width="400" alt="Znajomi page: the crew as cards with frame, title, class and level, tabs for invitations and search, and a note with a QR code and a link that invites a friend"></td>
    <td><img src="docs/images/screen-walk.webp" width="400" alt="Eksploruj: a 360° photo of a corridor with arrows to the next places, a pink arrow that shows the way to the library, the step counter on top and the plan with the route in the corner"></td>
  </tr>
  <tr>
    <td align="center">Friends (<code>/znajomi</code>)</td>
    <td align="center">A walk through the school (<code>/lern-map</code>)</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/screen-phones.webp" width="800" alt="Four phone screens: the main menu with the dock at the bottom, a round with the floor plan open, the shop with the GorkaCoin offer, and the season pass with its ruler of levels"></td>
  </tr>
  <tr>
    <td colspan="2" align="center">The same game on a phone, with a layout of its own</td>
  </tr>
</table>

Screenshots come from a local copy with seeded demo accounts, not from the live site.

## Features

Gameplay

- Solo games of 5 rounds over 360° panoramas (Photo Sphere Viewer), 5 floors of the main building and 2 of the gym, drawn as SVG floor plans.
- Guest games at `/guest-game`, no account needed.
- Two layouts, not one stretched: a phone gets big buttons and a dock at the bottom, a computer gets keys (space plays, arrows change the mode, Escape goes back) and a page that never scrolls.
- Keyboard shortcuts from one table (`lib/gameHotkeys.ts`, press **?** in a round), a red low-time effect, a 3-2-1 countdown and a graded summary.
- Versus: live rooms with a 6-character code, up to 16 players, in eight modes: Klasyk, Utrata HP, Najlepszy wynik, Pojedynek, Blitz, Klasa na klasę, Razem na Węglarza and Nagła śmierć (`lib/versusModes.ts`, strategies in `lib/socket/modes/`). Also **Szybki mecz** (quick match, Klasyk and Blitz queues) and bot matches with an ELO rating (`lib/bots/`).
- Power-ups in versus (+15 s, Podpowiedź piętra, Zawężenie, Tarcza, Czysty obraz), earned in the match and used with **Q** / **E** or a tap (`lib/versusPowerUps.ts`).
- Daily jigsaw puzzle cut from a panorama (`/puzzle`), generated by a scheduler inside `server.ts`.
- Explore mode (`/lern-map`): walk the school on labelled arrows on the floor, tap checkpoints on the plan, and find a room with **Jak dojść do…**. Needs panorama positions and links (the **Połączenia** tool) that are not in this repo.
- Class clans (`/klasy`): players join their school class, pool points and share a ten-tier class pass.

Friends and profiles

- Presence (online, in a lobby, in a game), duel challenges and party invites between friends over one realtime socket per tab (`components/realtime/`, `lib/socket/presence.ts`).
- `/znajomi`: friends, requests, search, suggestions, block, and an invite link with a QR code.
- Profiles with the streak, versus stats per mode, badges (`lib/badges.ts`) and a showcase of three items.
- Versus chat with player chips, stickers, quick reactions and message reports.

Economy and progression

- XP and levels that start over with every season, coins and gems, daily streaks, a daily chest, and daily and weekly quests. Coins, gems, items, friends, the class and the all-time statistics stay.
- A 100-level season pass per season, driven by pass points (`User.seasonXp`) earned next to every XP award. The live season is read from the `Season` table by date, and `/sezony` keeps the finished ones. The current track is "Plan lekcji" (`prisma/seedSeasonPlanLekcji.ts`); the previous one stays in `prisma/seedSummerRewards.ts`.
- A shop with a daily rotation (fixed slots per category, `lib/shopRotation.ts`), a permanent "Stała oferta", a try-on, bundles, gifting to friends, a wishlist, chests and boosts. Seven cosmetic kinds: avatar frames, profile themes, titles with tag styles, fonts, nickname styles, guess pins and chat stickers. What is on the pass is sold in the shop while its season runs, then it leaves; owners keep and wear it (`lib/seasonItems.ts`).
- Chests, boosts and frames in 3D (`components/redesign/3d`, WebGL, no library): turn a chest and break its lock, drink a boost through a straw, try a frame on.
- GorkaCoin: a real coin that can be bought with coins and gems earned by playing (`lib/gorkaCoin.ts`), with the orders in the admin panel.
- Rankings of the season and of the month (`lib/periodStats.ts`, `lib/monthly.ts`).
- Referral links, redeem codes (`/api/codes`) and rewarded ads (`/earn`).

Accessibility

- One **Ustawienia** tab on the profile with sound, **Mniej ruchu**, **Wysoki kontrast** and the low-time effect, plus more options on `/dostepnosc`. Every animation stops under "Mniej ruchu" and `prefers-reduced-motion`.

Moderation and admin

- Admin panel (`/admin`): upload panoramas and place them on the plan, link them for the walk (`/admin/lern-map/polaczenia`), manage users, badges, cosmetics, class clans, redeem codes, seasons, the pop-ups of the day and the GorkaCoin, and see stats.
- Moderator panel (`/moderate`): reports (chat messages included), player-submitted locations, announcements, messages, and an anti-cheat tab with bot flags, linked accounts and bans.
- Two ways to an account: a nick, an e-mail and a password, checked by Cloudflare Turnstile and confirmed with a code from the mail within three days, or the school's GorkaAPI login ([docs/gorkaapi.md](docs/gorkaapi.md)). The two can be joined in the settings.
- Legal pages built from one registry (`lib/legalRegistry.ts`), checked against the code by `npm run legal:check`.
- A token-protected API for a Discord bot (`/api/bot/*`, `lib/bot/`).

The server computes every score. Panorama coordinates are never sent to the
browser before the guess is in.

## Tech stack

| Concern | Technology |
|---|---|
| Framework | Next.js 16 (App Router) behind a custom `server.ts` |
| Language | TypeScript 5, strict |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Auth | NextAuth v5: GorkaAPI (school OIDC) first, credentials for older accounts, HTTP-only cookies |
| Real-time | Socket.io 4 |
| Panoramas | `@photo-sphere-viewer/core` 5, resized copies for phones with `sharp` |
| Styling | Own design system: `components/redesign/` and `styles/redesign/` ([docs/design/design-system.md](docs/design/design-system.md)), Tailwind CSS 4 |
| Validation | Zod 4 |
| Client state | Zustand |
| Uploads | Cloudflare R2 (S3 API) |
| Email | Resend |
| Hosting | Railway (`railway.json`; `npm start` applies migrations and adds a missing season) |

## Run it locally

You need Node.js 20.19 or newer (`.node-version` pins 24, the Dockerfile uses
22) and a PostgreSQL database you can write to (development uses PostgreSQL 16).

```bash
git clone https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkaguesser-recoded.git
cd gorkaguesser-recoded
npm install                # postinstall runs `prisma generate`
cp .env.example .env.local # then edit it, see Configuration
cp .env.local .env         # Prisma CLI reads .env, `npm run dev` reads .env.local
```

On Debian or Ubuntu, `service postgresql start` starts a local server; create
an empty database and point `DATABASE_URL` at it.

The seed scripts do not load any env file, so export the variables in your
shell before running them:

```bash
set -a; . ./.env.local; set +a

npx prisma migrate deploy   # hand-written SQL migrations
npm run db:seed             # admin account, shop, both season tracks, quests
npm run db:seed:panoramas   # one row per file in public/panoramas (inactive)
npm run db:seed:chests
npx tsx prisma/seedTitles.ts

npm run dev                 # custom server: Next.js + Socket.io
```

`npm run db:seed` already runs the season seed. To re-run only the current
track, use `npm run db:seed:season` (add `-- --dry` to print the track without
writing). Every seed is idempotent and updates rows in place, so a re-run never
duplicates items or drops claim history.

The server prints `> Ready on http://localhost:3000` (or the `PORT` you set).
Log in as `admin` with the password from `SEED_ADMIN_PASSWORD`. If you left it
empty, the seed printed a random one.

### Migrations are written by hand

Never run `prisma migrate dev` or `prisma db push` in this repo. The schema and
the live database have drifted, and those commands would fold the drift into a
migration. Write the SQL yourself in a new folder under `prisma/migrations/`
that sorts after the last one, guard every statement (`IF NOT EXISTS`) so it
is a no-op where the change already landed, then run `npx prisma generate`.
`npm start` applies pending migrations with `prisma migrate deploy`. See
[AGENTS.md](AGENTS.md).

### No answers in a fresh database

The real panorama positions live only in the production database. After
`db:seed:panoramas` every panorama is inactive with placeholder coordinates.
Before you can play, open `/admin`, activate some panoramas and place each one
on the plan. For screenshots or a quick test you can fake it with SQL:

```sql
UPDATE "Panorama" SET "isActive" = true,
  floor = 1 + floor(random() * 5)::int,
  x = 300 + random() * 1400, y = 300 + random() * 1400;
```

### Checks before a pull request

There is no CI yet. Run these:

```bash
npx tsc --noEmit
npm run lint         # has pre-existing warnings and errors; do not add new ones
npm run legal:check  # every cookie and storage key in the code is on /cookies
npm run build
```

### Dev test scripts

Headless scripts for the realtime and versus code. The ones marked "DB" start
an in-process socket server against your local database and write to it
(test users, rooms, payouts), so run them on a dev or copy database only,
never on production data:

```bash
set -a; . ./.env.local; set +a

npx tsx lib/socket/modes/dev/strategies.ts    # every mode's rules, no server, no DB
npx tsx lib/socket/modes/dev/parity.ts        # new strategies vs the old engine, no DB
npx tsx lib/socket/dev/powerUps.ts            # power-up rules, no server, no DB
npx tsx lib/socket/modes/dev/headless.ts      # DB: every versus mode over real sockets
npx tsx lib/socket/dev/powerUpsHeadless.ts    # DB: power-ups over real sockets
npx tsx lib/socket/dev/realtimeHeadless.ts    # DB: presence, duels, invites, blocks
npx tsx lib/socket/dev/chatHeadless.ts        # DB: chat history, stickers, reactions, reports
```

The floor plans have their own pipeline in `scripts/maps/`:
`trace-floors.mjs`, then `straighten-floors.mjs`, then `build-floor-data.mjs`,
then `overlay-check.mjs --kinds` as the gate.

### Production

```bash
npm run build
npm start        # applies pending migrations, adds the season when it is missing, then starts
                 # server.ts with NODE_ENV=production
```

The app needs a long-running Node process: Socket.io and the daily puzzle
scheduler live in `server.ts`. Serverless hosts such as Vercel will not work.
Production runs on Railway through `railway.json` (Nixpacks). The `Dockerfile`
is an alternative build for other hosts.

## Configuration

`.env.example` lists every variable the code reads, with comments. The
important ones:

| Variable | Needed | What it does |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `AUTH_SECRET` | yes | Session secret, also signs panorama tokens. `openssl rand -base64 48`. `NEXTAUTH_SECRET` is the older name |
| `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL` | yes | Public origin. Must match the port, or the origin check (`lib/originCheck.ts`) and Socket.io CORS reject the browser |
| `NEXT_PUBLIC_SITE_URL` | locally | Origin for OG images, sitemap and email links. Falls back to `https://gorkaguesser.pl` |
| `PORT` | no | Port for `server.ts`, default 3000 |
| `SEED_ADMIN_PASSWORD` | no | Password for the seeded `admin` account |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | production | Cloudflare Turnstile for signing up with a password and for guests on `/contact`. Skipped in development; in production without the keys that sign-up is off and guest messages are refused |
| `RESEND_API_KEY`, `SMTP_FROM` | no | Verification and password reset emails |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | no | Uploads (panoramas, avatars, banners). Without them uploads fail and everything else works |
| `GORKAAPI_ISSUER`, `GORKAAPI_CLIENT_ID`, `GORKAAPI_CLIENT_SECRET`, `GORKAAPI_REDIRECT_URI` | production | School login. Without them `/login` opens the password form directly and `/register` has no school button. See [docs/gorkaapi.md](docs/gorkaapi.md) |
| `CLASSIC_REGISTRATION` | no | `off` switches off sign-up with a nick, an e-mail and a password on `/register` (the API answers 410). It is off as well in production without the two Turnstile keys |
| `SEASON_PREVIEW` | no | A `Season.key` to show instead of the live season, for a test server. Read-only for players' pass points |
| `SEASON_SEED` | no | `off` stops `npm start` from running the shop and season seeds when the season "Plan lekcji" is missing from the database |
| `SITE_NOINDEX` | no | `1` on a test server: robots.txt disallows everything, every response gets `X-Robots-Tag: noindex, nofollow`. Never in production |
| `BOT_API_TOKEN` | no | Bearer token for the Discord bot API |
| `PUZZLE_CRON` | no | `off` stops this process from generating daily puzzles |
| `NEXT_PUBLIC_MAP_SVG` | no | `off` switches every floor plan back to the PNGs. Inlined at build time |
| `PANO_VARIANT_DIR`, `PANO_VARIANT_CACHE_MB` | no | Where resized panorama copies for phones are cached (default: the temp dir) and how big the cache may grow (default 256 MB). Point the dir at a volume to keep it across deploys |
| `PANO_WARM_EXPLORE` | no | `off` skips building the phone copies of every Eksploruj panorama 20 s after boot |
| `SHUTDOWN_DRAIN_MS` | no | How long a SIGTERM lets running matches finish, in ms, default 60000. Leave it unset rather than empty: an empty value reads as 0 |
| `TRUSTED_PROXY_HOPS` | no | Proxies in front of the app, for client IPs. Default 1 |
| `NEXT_PUBLIC_ADSENSE_SLOT_*` | no | AdSense unit ids, one per placement: `LANDING`, `LEADERBOARD`, `SHOP`, `SUMMARY`, `PROFILE`, `REWARDED`. No ad renders unless its slot is set, and ads are always non-personalised. Inlined at build time |

## Project structure

```
server.ts            custom HTTP server: Next.js + Socket.io + daily puzzle scheduler
proxy.ts             route protection (Next.js 16 middleware)
app/
  (public)/          no login: guest game, legal pages, branding, changelog
  (auth)/            login, register, password reset, GorkaAPI return page
  (app)/             logged in: home, game, versus, shop, profile, admin, moderate, ...
  lern-map/          explore mode
  api/               route handlers, one folder per feature
components/redesign/ design system: lettering, buttons, sheets, the island, the dock,
                     3D stages; app/ joins it to the game (page shell, toasts, keys, guests)
styles/redesign/     its style sheets, one per group of screens in app/
components/map/      FloorPlanCanvas, the one floor plan renderer
components/realtime/ presence, online list, duel and invite toasts
components/frames/   season avatar frames (older ones in components/avatarFrames.tsx)
features/            UI and client state per feature (game, versus, shop, admin, ...)
lib/                 server logic: scoring, levels, economy, season (lib/season.ts),
                     socket handlers and versus modes (lib/socket/, lib/socket/modes/),
                     AI opponents (lib/bots/), Discord bot API (lib/bot/)
prisma/              schema.prisma, hand-written SQL migrations, seed scripts
scripts/             puzzle generator, legal check, floor plan tracing (scripts/maps/), art pipeline
maintenance/         separate static "site closed" page (see maintenance/README.md)
countdown/           separate static countdown site for the season break: start, drop, basic pages (see countdown/README.md)
mail-forwarder/      separate always-on Node service: forwards mail for kontakt@ from Resend to the owner (see mail-forwarder/README.md)
public/              panoramas, floor plans (public/maps/clean/), art, icons, sounds and fonts (public/gg/)
docs/                design docs, GorkaAPI notes, archived planning notes
```

## Game rules in code

Scoring (`lib/scoreUtils.ts`):

```
wrong floor (not in the panorama's accepted floors) -> 0
otherwise:
  distance = max(0, pixels between guess and answer - 30)   (15 with the "tighter guess" modifier)
  score    = round(max(0, 1 - distance / 500) * 500)         0 to 500 per round
```

A panorama can accept more than one floor (`validFloors`). A 5-round game tops
out at 2,500 points.

Floor plans are `public/maps/clean/gg_floor_1.svg` to `gg_floor_5.svg`, drawn
in one 2000×2000 px space at 25 px per metre, and panorama coordinates are
stored in those pixels ([docs/design/maps.md](docs/design/maps.md)). Room ids in the SVG are positional and change on a re-trace,
so store coordinates, never room ids. The gym is a second building (`WF-2` in the
code, `wf2_floor_1.svg` and `wf2_floor_2.svg`) in the same pixels: a guess in the
wrong building scores 0. `DISABLED_BUILDINGS` in `lib/constants.ts` switches a
building off everywhere.

To add a panorama, set the `R2_*` variables, open `/admin` as an admin or
moderator, use the **Dodaj panoramę** tab, upload an equirectangular image,
choose the building and the floor, click its place on the plan and save.

To add a cosmetic (frame, theme, title, tag style, font, nickname style, pin
or sticker), read the cosmetics section of [AGENTS.md](AGENTS.md) first: every
new effect needs its own shape, and its table says where each kind lives. To
put one on the battle pass, use the helpers in `prisma/seasonTrack.ts`.

## Known limitations

- No CI yet; the dev test scripts above are run by hand.
- A fresh clone has no real panorama answers (see above), and explore mode has no map data or panorama links.
- Presence, duel challenges, chat history and versus rooms live in process memory, so the app runs as one replica (`railway.json`). More would need Redis or sticky sessions.
- `npm run lint` reports existing problems.

## Project status

Active, December 2026. Maintained by [Górka Dev](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera),
students of Szkoła im. ks. prof. Tischnera in Rabka-Zdrój. First version by
[ReimaginedPixel](https://github.com/ReimaginedPixel).

The project belongs to the school, not to one person. If you are leaving
school, hand over access to the hosting, the database and the secrets to the
next person in Górka Dev and add their name below. Where things live (domain,
Railway project, R2 bucket, API keys) is kept in Górka Dev's private notes,
never in this repository.

Maintainers: [ReimaginedPixel](https://github.com/ReimaginedPixel) (since 2026)

## Contributing

1. Report a bug or suggest an idea in [Issues](../../issues).
2. Fork, create a branch such as `fix/short-description`, and open a pull request to `master`.
3. Describe the change in the PR and add a screenshot for anything visible.

[CONTRIBUTING.md](CONTRIBUTING.md) has the setup, the rules for migrations and
cosmetics, and the PR checklist. Report security problems privately as
described in [SECURITY.md](SECURITY.md), not in an issue.

Want to join Górka Dev? Open an issue titled "Dołączam" or ask a maintainer.

More reading: [AGENTS.md](AGENTS.md) (rules for migrations, Prisma imports and
cosmetics), [CHANGELOG.md](CHANGELOG.md), `docs/design/` (the look: components,
3D, covers, floor plans, sounds) and `docs/archive/` (old planning notes, not
kept up to date).

## License

Code: MIT, see [LICENSE](LICENSE). Logos and other brand art follow
[public/branding/LICENSE.txt](public/branding/LICENSE.txt).

Fonts: Zupiter is CC0. GG Titling and GG Text are made from Paytone One and
Saira Semi Condensed by `scripts/fonts/gg-faces.py` and, like them, are under the
SIL Open Font License 1.1. GG Bazgrol, the handwritten face, is our own: it is
generated from Baloo 2 by `scripts/fonts/gg-bazgrol.py` and is under the SIL OFL
1.1 too. The licence texts sit next to the files in `public/gg/fonts/`,
`countdown/fonts/` and `maintenance/fonts/`. These faces stand in for commercial
fonts that could not be published with the code.

Sounds: recordings under CC0, listed one by one with their authors in
[docs/design/sounds-credits.md](docs/design/sounds-credits.md).

The bot portraits are drawn after real teachers, so they are not in the
repository. Set `NEXT_PUBLIC_BOT_PORTRAITS_URL` to a folder that holds
`bot-<key>.png` (for example in the R2 bucket) to show them; without it the
bots use the default avatars.
