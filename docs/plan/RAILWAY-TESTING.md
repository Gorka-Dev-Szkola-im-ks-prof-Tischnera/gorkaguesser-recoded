# Railway test runbook: GorkaGuesser 3.0 on a "testing" environment

This runbook puts branch `claude/friendly-babbage-9cyt5j` (phases 0 to 8) on a
separate Railway environment with a scrubbed copy of the production database,
runs a five-day test with real players, and then promotes the same build to
production. Production is never touched until the go or no-go on day 5.

## Since 3.1.0 (the redesign)

The rest of this file was written for 3.0. Three things work differently now:

- **The season seeds run by themselves.** `npm run start` calls
  `prisma/launchSeason.ts` between the migrations and the server. When the
  season "Plan lekcji" is missing, or its pass has fewer than 100 levels, it
  runs `db:seed:shop` and `db:seed:season`; otherwise it only asks two
  questions. The log says `> Season plan-lekcji: ready`. `SEASON_SEED=off`
  leaves the seeds to you. The seeds of sections 4.3 and 9.5 are not needed.
- **The season switch needs nobody.** At the start of a season (for "Plan
  lekcji" 2027-01-01 00:00 in Warsaw) the first request archives the ranking of
  the season before, puts every account back to level 1 with 0 XP and starts
  the pass and the season points from zero (`lib/seasonRoll.ts`). Do not press
  "Zakończ sezon teraz" for it: step 9.7 is history. The button is only for
  ending a season early, and it refuses in the first three days of one. A
  reset cannot be undone, so take the backup of step 9.2 before that night.
- **A late deploy is fine.** If 3.1.0 goes live after midnight, the levels are
  reset about three minutes after the start (the old process may still be paying
  its last matches), and what players earned since midnight stays with them.

Facts this runbook relies on (checked in the repo, December 2026):

- `railway.json`: builder NIXPACKS, `buildCommand: npm run build`,
  `startCommand: npm run start`, healthcheck `/api/health` (300 s timeout),
  `numReplicas: 1`, `drainingSeconds: 75`, restart on failure (3 retries).
- `npm run start` = `prisma migrate resolve --rolled-back 20260325183030_init || true`,
  then `prisma migrate deploy`, then `NODE_ENV=production tsx server.ts`. So
  every boot applies pending migrations before the server listens.
- Node `>=20.19.0` (`package.json` engines).
- Presence (the HUD's online count and list), duel challenges, party invites, lobby
  chat and every versus room live in the memory of the single Node process
  (`lib/socket/*`). One replica only, on test and in production. A restart
  drops presence and chat history and drains running matches (SIGTERM waits up
  to `SHUTDOWN_DRAIN_MS`, default 60 s, inside Railway's 75 s draining window).
- Season "Plan lekcji" (`Season.key = plan-lekcji`) starts 2027-01-01 (stored
  as 2026-12-31 23:00 UTC) and ends 2027-06-25. Before that date only
  `SEASON_PREVIEW=plan-lekcji` shows it.

## 1. Create the environment

1. Railway project, **Settings, Environments, New environment**. Name it
   `testing`. Choose **Duplicate environment** from `production` so the app
   service, its build settings and variable names come along, then review every
   variable in section 3 before the first deploy. (An empty environment works
   too: add the app service from the same GitHub repo.)
2. In `testing`, open the app service, **Settings, Source**, and set the
   branch to `claude/friendly-babbage-9cyt5j`. The branch setting is per
   environment; production stays on its own branch. Turn on automatic deploys
   for `testing` only, so each push to the branch redeploys the test server.
3. **Do not share the production database.** If the duplicated environment
   points `DATABASE_URL` at production's Postgres (a reference such as
   `${{Postgres.DATABASE_URL}}` resolved in another environment, or a pasted
   URL), remove it now. Add a new database inside `testing`:
   **New, Database, PostgreSQL**. Use the same major version as production
   (check with `SELECT version();` on both).
4. Set the app's `DATABASE_URL` in `testing` to the new database through a
   reference variable: `${{Postgres.DATABASE_URL}}` (the private
   `postgres.railway.internal` address). Keep the public URL
   (`DATABASE_PUBLIC_URL`) for the restore in section 2 only.
5. Volume for panorama variants: app service, **Settings, Volumes, Add
   volume**, mount path `/data`. Then set `PANO_VARIANT_DIR=/data/pano-variants`
   (section 3). The variant cache survives redeploys this way; without a volume
   it lives in the container's temp dir and is rebuilt after every deploy (the
   warm-up 20 s after boot recreates the 640 and 2048 copies of every Eksploruj
   panorama).
6. **Settings, Networking, Generate domain** for the app in `testing`, for
   example `gorkaguesser-testing.up.railway.app`. This origin goes into the
   URL variables, GorkaAPI and Turnstile below. Keep it unlisted: do not link
   it from the production site, and set `SITE_NOINDEX=1` (section 3) so search
   engines leave it alone: robots.txt then answers `Disallow: /` with no
   sitemap, every response carries `X-Robots-Tag: noindex, nofollow`, and
   every page has a robots noindex meta tag.
7. Replicas: leave at 1 (from `railway.json`). Never scale this service out;
   section "Why one replica" explains.
8. **GorkaAPI for the test origin.** Players sign in through GorkaAPI, and the
   "Pierwszy raz? Pokaż krok po kroku" link on /login and /register opens
   GorkaAPI's `/pomoc` sign-up wizard, which is new and sends account
   tickets back to GórkaGuesser's `/contact?kategoria=konto`. The wizard lives
   on the GorkaAPI branch, so the test needs a GorkaAPI deploy as well:
   - Repository `gorkaapi` (local checkout `/home/user/gorkaapi`), branch
     `claude/friendly-babbage-9cyt5j`, commit `cd6b6ac` ("Add the /pomoc
     sign-up wizard and Polish mail"). Deploy it to a `testing` environment of
     the GorkaAPI project, made like steps 1 to 4: its own Postgres, never
     production's. Restore a scrubbed copy of GorkaAPI production only if
     testers should log in with their existing school accounts; otherwise
     start empty and let testers sign up through `/pomoc`.
   - Variables on GorkaAPI `testing`: `ISSUER_URL` = its own test origin; a
     new `SESSION_SECRET`; new signing keys (`npm run jwks:generate`, then
     paste the result into `JWKS`); and `GORKAGUESSER_URL` =
     `https://gorkaguesser-testing.up.railway.app` (GorkaAPI `src/env.ts:74`).
     `/pomoc` builds its ticket link and its way back to GórkaGuesser from
     that value (`src/routes/help.ts:64` and `:99`). Left at its default it
     sends testers to production. Never set it to the test origin on GorkaAPI
     production.
   - Mail: the first sign-up mails a code to the school address. Either
     `MAIL_TRANSPORT=resend` with a key of its own (not production's), or
     `MAIL_TRANSPORT=console` and the owner reads the codes from the GorkaAPI
     log and passes them on.
   - A test client, inside the GorkaAPI testing service:
     `npx tsx scripts/seed-test-client.ts gorkaguesser-testing "GórkaGuesser test" https://gorkaguesser-testing.up.railway.app/api/auth/gorkaapi/callback`.
     It prints the client secret once: put the id and the secret into
     `GORKAAPI_CLIENT_ID` and `GORKAAPI_CLIENT_SECRET` (section 3).

## 2. Copy production data (pg_dump, scrub, pg_restore)

Run from a trusted machine with the Postgres client tools of the same major
version as the server. Take both URLs from each environment's Postgres
service, **Variables, DATABASE_PUBLIC_URL**. Never paste them into chat or
commit them.

```bash
export PROD_URL='postgresql://...production public url...'
export TEST_URL='postgresql://...testing public url...'

# 1. Dump production (custom format, no owners or grants).
pg_dump "$PROD_URL" --format=custom --no-owner --no-privileges \
  --file "gg-prod-$(date +%F).dump"

# 2. Restore into the empty testing database.
pg_restore --dbname "$TEST_URL" --no-owner --no-privileges \
  --clean --if-exists --jobs 4 "gg-prod-$(date +%F).dump"

# 3. Scrub personal data on the TEST copy (see the note below).
psql "$TEST_URL" -v ON_ERROR_STOP=1 -f scrub-testing.sql

# 4. Delete the dump file when the restore is verified.
rm "gg-prod-$(date +%F).dump"
```

The dump carries `_prisma_migrations`, so the first boot on `testing` applies
exactly the migrations that production would get (the 3.0 ones from
`20261211000200_phase0_stability` to `20261211006200_social_badges`). That
boot is the dress rehearsal for the production migration: watch its log.

### Scrub note

The test server is played by people who are not the account owners, and it
can send mail. Before anyone logs in, scrub the copy (never production). A
starting `scrub-testing.sql` (keep it outside the repo):

```sql
BEGIN;
-- Mail goes nowhere real, and no reset or verify token survives.
UPDATE "User" SET
  email = 'user' || id || '@test.invalid',
  "pendingEmail" = NULL, "emailChangeToken" = NULL, "emailChangeExpires" = NULL,
  "passwordResetToken" = NULL, "passwordResetExpires" = NULL,
  "emailVerifyCode" = NULL, "emailVerifyExpires" = NULL,
  discord = '';
UPDATE "GorkaApiLink" SET email = 'gorka' || id || '@test.invalid';
UPDATE "ContactThread" SET "guestEmail" = NULL WHERE "guestEmail" IS NOT NULL;
-- One-time login and link tickets, device and IP hashes.
DELETE FROM "GorkaApiLoginTicket";
DELETE FROM "DiscordLinkRequest";
DELETE FROM "AccountSignal";
COMMIT;
```

Also decide, with the owner, whether contact messages (`ContactMessage`),
reports (`Report`) and anti-cheat notes (`BotFlag`, `AltLink`) stay. They are
useful for testing the moderation queue but contain what players wrote to
staff. When in doubt, delete them on the copy and file fresh test reports.

Password hashes stay, so existing players can log in with their own password.
If the test group should not use real accounts, create test accounts instead
and leave the copied ones untouched. Give testers the test origin only.

## 3. Environment variables for `testing`

Set these on the app service in `testing`. Values in angle brackets are
secrets: paste them into Railway's variable editor, never into a file in the
repo. `NEXT_PUBLIC_*` values are read at build time, so changing one needs a
redeploy (Railway rebuilds on deploy).

| Variable | Test value | Notes |
|---|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` | the `testing` database only |
| `AUTH_SECRET` | `<new: openssl rand -base64 48>` | different from production, so production cookies and panorama tokens do not work here |
| `NEXTAUTH_SECRET` | **delete** | the legacy name. Six files read `AUTH_SECRET ?? NEXTAUTH_SECRET` (`app/api/game/panorama/_lib/seal.ts`, `lib/versusPreload.ts`, `lib/panoramaToken.ts`, `lib/socket/auth.ts`, `lib/gorkaapi/flowCookie.ts`, `lib/accountSignals.ts`). A duplicated environment carries production's value; delete it so the only secret on test is the new one |
| `SITE_NOINDEX` | `1` | **only on `testing`**, never in production. robots.txt disallows everything and drops the sitemap, every response gets `X-Robots-Tag: noindex, nofollow`, pages get a noindex meta tag. Accepts `1`, `true`, `on`, `yes`. Set it before the first deploy: the header and robots.txt are read at run time and cover every response, but prerendered pages (the legal pages, /changelog) bake the meta tag in at build time |
| `NEXTAUTH_URL` | `https://gorkaguesser-testing.up.railway.app` | must equal the test origin, or the origin check and Socket.IO CORS refuse the browser |
| `NEXT_PUBLIC_APP_URL` | same origin | |
| `NEXT_PUBLIC_SITE_URL` | same origin | OG images, sitemap and mail links |
| `PORT` | leave unset | Railway injects it |
| `SEASON_PREVIEW` | `plan-lekcji` | **only on `testing`**, never in production. Shows and plays "Plan lekcji" before 2027-01-01. Pass points are read-only to the preview: they are shown, never zeroed. Claims made under the preview stay claimed |
| `GORKAAPI_ISSUER` | the GorkaAPI **testing** origin (step 1.8), no trailing slash | must match that deploy's `ISSUER_URL`. It also builds the "Pierwszy raz?" link to `/pomoc` |
| `GORKAAPI_CLIENT_ID` | the test client from step 1.8 (`gorkaguesser-testing`) | never production's client |
| `GORKAAPI_CLIENT_SECRET` | `<test client secret>` | |
| `GORKAAPI_REDIRECT_URI` | `https://gorkaguesser-testing.up.railway.app/api/auth/gorkaapi/callback` | register exactly this callback on the GorkaAPI test client |
| `CLASSIC_REGISTRATION` | leave empty | since 3.2.0 empty means on, but only with both Turnstile keys; `off` hides the sign-up with a password |
| `TURNSTILE_SECRET_KEY` | `1x0000000000000000000000000000000AA` | Cloudflare's public test secret: always passes |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | `1x00000000000000000000AA` | Cloudflare's public test site key: always passes. Use `2x00000000000000000000AB` for a day to test the "blocked" path |
| `RESEND_API_KEY` | leave unset, or a Resend key restricted to a test domain | unset means verification and reset mails fail by design; with the scrubbed `.invalid` addresses nothing reaches a player anyway |
| `SMTP_PASS` (and any other `SMTP_*` but `SMTP_FROM`) | **delete** | `lib/email.ts:42` uses `SMTP_PASS` as the Resend key when `RESEND_API_KEY` is unset. Copied from production, the test server would send real mail through production's account |
| `SMTP_FROM` | `GorkaGuesser test <no-reply@...>` | only if Resend is set |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_URL` | a separate test bucket, or unset | `R2_BUCKET_NAME` e.g. `panoramas-testing`. Unset means avatar and banner uploads fail, everything else works. Never point test at the production bucket |
| `BOT_API_TOKEN` | leave unset | the bot routes answer `BOT_DISABLED` |
| `PUZZLE_CRON` | leave empty (on) | the test server makes its own daily puzzle |
| `TRUSTED_PROXY_HOPS` | same as production | |
| `NEXT_PUBLIC_MAP_SVG` | leave empty (SVG plans on) | |
| `PANO_VARIANT_DIR` | `/data/pano-variants` | on the volume from step 1.5 |
| `PANO_VARIANT_CACHE_MB` | `512` | default 256, minimum 16; watch the volume size (section 5) |
| `PANO_WARM_EXPLORE` | leave empty (on) | builds the Eksploruj copies 20 s after boot |
| `SHUTDOWN_DRAIN_MS` | **leave unset** | the default is 60000. An empty value reads as 0 and turns the drain off |
| `NEXT_PUBLIC_ADSENSE_SLOT_*` (all six) | **unset** | no ad units, and the AdSense script is not loaded at all |
| `SEED_ADMIN_PASSWORD`, `ADMIN_*` | unset | the copied admins can log in; see section 4 for a test admin |

## 4. Deploy, migrations and seeds

1. Push (or redeploy) `claude/friendly-babbage-9cyt5j` to `testing`. The
   build runs `npm run build`; the start command runs the migrations and
   starts `server.ts`. A good boot log shows, in order: Prisma applying the
   3.0 migrations (or "No pending migrations"), `> Ready on ... [production]`,
   and about 20 s later `> Eksploruj copies: N ready, M skipped`.
2. If a migration fails, the deploy fails its healthcheck and Railway keeps the
   previous deployment (none on a new environment). Fix forward on the branch;
   the migrations are written with `IF NOT EXISTS` and are safe to re-run.
3. Seeds, once per database, after the first successful deploy. Both are
   idempotent: rows are matched by name or by `(season, requiredLevel)` and
   updated in place, claims survive. Run them inside the service so they use
   its private `DATABASE_URL`:

   ```bash
   railway link            # pick the project
   railway environment testing
   railway ssh --service <app service>
   # inside the container:
   npm run db:seed:shop    # shop items changed in 3.0; the season seed looks some up by name
   npm run db:seed:season  # Season "Plan lekcji", its 100-level track and its shop items
   npx tsx prisma/seedSeasonPlanLekcji.ts --dry   # optional: prints the track
   ```

   Alternatively run them from your machine with
   `DATABASE_URL="$TEST_URL" npm run db:seed:shop` and the same for
   `db:seed:season`. Never run any seed with a production URL during the test.
4. Never run `prisma migrate dev` or `prisma db push` against any Railway
   database (AGENTS.md): there is schema drift and the generator would fold
   it into a migration.
5. A test admin: an existing admin logs in with their own password, or create
   one on the copy with `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`
   set for a single run of `npx tsx prisma/createAdmin.ts`, then unset them.
6. Smoke check right after deploy (10 minutes): `/api/health` returns
   `{"status":"ok"}`; `curl -sI <test origin>/` shows
   `X-Robots-Tag: noindex, nofollow` and `/robots.txt` shows `Disallow: /`;
   log in; the HUD shows the label "Sezon „Plan lekcji”" next to the logo
   (only the label: the HUD has no preview badge); `/level-rewards` shows the
   chip "Sezon „Plan lekcji” · 100 poziomów" with a "Podgląd" chip next to it
   (the preview chip lives on that page only); `/shop` shows "Dziś w rotacji"
   with a countdown; one solo round; one versus room with two accounts;
   `/lern-map` opens a 360 with labelled arrows.

## 5. What to watch

There is no metrics endpoint in the app; use Railway's service **Metrics**
and **Logs** (deploy logs and HTTP logs) and the database **Metrics** tab.

| Signal | Where | Healthy | Act when |
|---|---|---|---|
| Memory of the single replica | service Metrics | flat between sessions, back down after rooms close | it climbs session after session without coming down: presence, rooms and chat history are held in memory, so a steady climb is a leak. Note the time and the rooms open |
| CPU | service Metrics | spikes on boot (warm-up) and on round ends | sustained above 80% with fewer than 50 players |
| Socket connections | HTTP logs, filter `/api/socket` (upgrade requests); the HUD's online count and the open rooms on `/versus` | about one connection per open tab | many reconnects per player per minute (look for repeated `GET /api/socket/?EIO=4&transport=websocket` from one IP), or players reporting the HUD's online count flickering |
| 5xx | HTTP logs, filter status 500 to 599 | none outside a deploy | any repeated 5xx on one route: file it with the route and time |
| Slow queries | Postgres Metrics; on the test database enable `pg_stat_statements` and read the top rows by mean time | API routes under 300 ms in HTTP logs | any route over 1 s, or a query with high calls times mean on `User`, `Notification`, `Friendship`, `UserInventory` |
| Panorama variant cache | `du -sh /data/pano-variants` in `railway ssh`; volume usage in the service | stays under `PANO_VARIANT_CACHE_MB` | it grows past the cap (eviction broken), or `[panorama variant] resize failed` appears in logs |
| Boot and drain | deploy logs | `> SIGTERM: draining versus matches for up to 60 s` on redeploy, then a clean exit | `[shutdown] drain failed`, or a match lost on redeploy |
| Warm-up | deploy logs | `> Eksploruj copies: N ready` | `[warm explore] failed` |
| Season | deploy logs | no `[season] SEASON_PREVIEW=... matches no Season.key` | that warning: the season seed did not run |

### Why one replica

Presence, challenges, invites, chat and rooms are in process memory. Two
replicas would split players between two worlds: friends would look offline,
invites would vanish and a reload could land on a replica that does not know
the room. Keep `numReplicas: 1` in test and production until that state moves
out of process.

## 6. Five-day plan

Every tester notes device, browser, account and time on each report. Phones
first (360x640 and 390x844 class screens), then a laptop. Light and dark, and
one pass with "mniej ruchu" (Ustawienia) on.

**Day 1: setup and smoke (owner plus one helper).**
Create the environment, restore, scrub, deploy GorkaAPI `testing` (step 1.8),
deploy, seed (sections 1 to 4). Smoke list from 4.6 on one phone and one
laptop. Read the whole boot log once. Baseline: note memory after boot and
after the warm-up, the variant cache size, and the number of rows in
`_prisma_migrations`. Then, on a phone in a private window:

- *Guests.* `/` (on the landing the cookie sticker sits at the top and does
  not cover the big GRAJ; on a laptop it sits at the bottom left, clear of
  the nav, the logo and the GRAJ), "Tylko niezbędne", then `/cookies`: the panel shows the choice
  and changes it. `/home` as a guest, then `/guest-game`: one full guest game.
  An unknown path such as `/nie-ma` and `/profile/nie-ma-takiego` answer 404.
  `/regulamin`, `/privacy`, `/cookies`, `/dostepnosc` open and link to each
  other.
- *Guest contact.* `/contact` as a guest with Turnstile: send one message
  with the always-pass keys, then (on the day the blocking key
  `2x00000000000000000000AB` is set) see it refused. The message shows up in
  /moderate, Wiadomości.
- *GorkaAPI.* Log in with GorkaAPI (popup, then the redirect fallback on a
  phone that blocks popups). "Pierwszy raz? Pokaż krok po kroku" opens
  `/pomoc` on the GorkaAPI **test** origin; finish one first sign-up there
  with a tester's school address and land back on the test GórkaGuesser.
  The `/pomoc` ticket link opens the test origin's
  `/contact?kategoria=konto`.
- *Referral.* From `/referrals` copy the link (`/register/referral/<code>`),
  open it in another private window, sign up through GorkaAPI: the new
  account counts on the inviter's `/referrals`, and the inviter gets a friend
  request from it (a request, never an automatic friendship).
- *Linking.* An old password account (from the copy) sees the "Połącz z
  GorkaAPI" banner on `/home`; linking works, "Nie teraz" hides it.
- *Ads, all slots unset.* No request to `pagead2.googlesyndication.com` in
  the browser's network tab on `/`, `/leaderboard`, `/shop`, a public
  profile or a game summary, and no empty ad frames. `/earn` explains why
  there are ads ("Dlaczego są reklamy?" opens `/privacy#cookies`).

Go only if the smoke and these pass.

**Day 2: solo, daily and season (3 to 5 testers).**
Solo game with every round count and timer, hotkeys on a laptop (M, floors
1 to 5, Enter, N, ?), the low-time effect and its switch. Puzzle dnia. Karnet: claim
level 1, claim several in a row, the chapter jump. Sklep: rotation countdown,
buy with coins and gems, Przymierzalnia, Zestawy (20% off), equip and
unequip each kind, then check the cosmetic on the HUD, ranking, profile, a
lobby and the chat. Watch: 5xx on `/api/shop*` and `/api/level-rewards`,
slow queries on `UserInventory`.

**Day 3: versus and power-ups (6 to 10 testers at once).**
Szybki mecz in both queues, then all 8 modes with 2 to 4 players: countdown,
rounds, results, podium. In a Szybki mecz room the host sees "Szybki mecz"
instead of the settings button and cannot change or suggest settings; a
custom room still can. Timers agree across two phones even when one phone's
clock is set a minute wrong (the client follows the server's clock). After a
match the HUD shows the new coins, XP and level without a reload. Power-ups: earn (400+ in a round, two rounds at 300+,
or last twice), use with tap and Q, and the "Power-upy" switch off in
Ustawienia. Reload mid-round and at the podium. One redeploy during a running
match to see the drain. Watch: memory during and after the session, socket
reconnects, CPU at round ends.

**Day 4: social and the school walk (whole group, a planned peak).**
/znajomi: search, request, accept, block. HUD online count and list, duel challenge,
party invite, lobby chat with stickers and reactions, notifications. Profiles
with badges and the showcase. Eksploruj: walk with the arrows, checkpoints,
"Jak dojść do…" routes on every floor. Run the peak: everyone online for 30
minutes. Watch: memory at peak and 30 minutes after, socket count against
the number of people, 5xx, the variant cache size after many phones.

**Day 5: admin, moderation, review and decision (owner plus moderators).**
Admin: Sezon tab (export ZIP; do not reset the season on test unless you want
to rehearse it, and then restore the copy afterwards), badge grant and revoke,
shop reset with password, Połączenia. /moderate: Wiadomości with the category
filter, Zgłoszenia, Anty-bot. In Zgłoszenia, "Wycisz czat" on a reported
player (1 godz. to 30 dni, a reason is required): the player gets a
notification and cannot chat until it ends; "Zdejmij blokadę" lifts it. A
moderator (not admin) finds "Plan szkoły · edytor" in the Więcej sheet and
the admin panel, and "Edytuj mapę" on `/lern-map`. Collect all reports, retest the fixed ones, read
five days of logs for repeated warnings, then go or no-go (section 8).

## 7. Bug report template

```
Title: <screen>: <what is wrong, one line>
Severity: blocker | major | minor | cosmetic
Where: <URL path, e.g. /versus, room code if any>
Device: <phone model or laptop>, <browser + version>, <light/dark>, <mniej ruchu on/off>
Account: <test username>   Time: <YYYY-MM-DD HH:MM, Europe/Warsaw>
Steps:
1.
2.
3.
Expected:
Actual:
Screenshot or recording: <link>
Repeats: always | sometimes (x of y) | once
Console or log line (if any):
```

Severity guide: blocker = data loss, coins or items lost, cannot log in, a
match cannot finish, a 5xx on a main path. Major = a feature does not work but
has a workaround. Minor = wrong copy, layout off on one device. Cosmetic =
polish.

## 8. Go or no-go

Go to production only when all of these hold:

- No open blocker; every major has a fix merged and retested, or an owner
  decision to ship with it.
- Migrations applied cleanly on the restored copy at the first boot, and a
  second boot logged "No pending migrations".
- Both seeds ran twice without errors and without duplicate rows (count
  `LevelReward` rows for `plan-lekcji`: exactly 100; no two `ShopItem` rows
  with the same name).
- Memory came back to within 20% of the day 1 baseline after the day 4 peak.
- No 5xx outside deploy windows on days 3 to 5.
- No route with a mean over 1 s in the HTTP logs; no runaway query.
- The variant cache stayed under its cap.
- A redeploy during a match drained it without losing the result.

No-go when any blocker is open, memory keeps growing, or a migration needed a
manual fix on the copy that is not yet in a migration file.

## 9. Promotion to production

1. Freeze: no new commits to the branch after the go.
2. Back up production: Railway Postgres backups (or a `pg_dump` as in
   section 2 with the production URL, kept safe and deleted after the
   rollback window). In the app, Admin, Sezon, "Eksport sezonu (ZIP)".
3. Merge the branch into the production branch (or point production's
   source at the tested commit). Do **not** copy `SEASON_PREVIEW` to
   production, and do **not** copy `SITE_NOINDEX` either. Check production's
   variables against section 3: new in 3.0 are
   `PANO_VARIANT_DIR`, `PANO_VARIANT_CACHE_MB`, `PANO_WARM_EXPLORE`,
   `NEXT_PUBLIC_MAP_SVG` and the GorkaAPI client for the production origin;
   `SHUTDOWN_DRAIN_MS` stays unset. Add a volume for `PANO_VARIANT_DIR` in
   production too.
4. Deploy. The start command applies the migrations. They are additive and
   idempotent (`IF NOT EXISTS`, guarded data updates); `20261211003100_no_exclusives`
   is data only, and so is `20261212000000_season_starts_new_year`, which
   moves the 2026/2027 end and the "Plan lekcji" start from 4 to 1 January
   only where they still hold the old date. Watch the boot log as on day 1.
5. (3.0 only, since 3.1.0 the start does it.) Right after the deploy, run
   `npm run db:seed:shop` inside the production service. Then choose when to run `npm run db:seed:season`, knowing what it
   does the moment it runs, whatever the date:
   - It writes the 88 "Plan lekcji" cosmetics as ordinary, active shop items
     at once. Items that have never rotated are first in line, so the daily
     rotation puts them on the shelf over the next days, and the shop tags
     them "Nowość" (the newest unended season's track items). Players can buy
     Plan lekcji cosmetics before 2027-01-01.
   - It adds the "Plan lekcji" `Season` row and its 100 `LevelReward` rows,
     which the 2.x code cannot handle (section 10). After it has run, a
     rollback needs the SQL in section 10 first.
   The recommended order: run it once the rollback window has closed (a few
   quiet days after promotion), and before 2027-01-01, so the track exists
   on the day the season starts. Running it on promotion day is also fine if
   early sales of the new items are wanted and the section 10 SQL is kept at
   hand.
6. Smoke check from 4.6 on production, without the preview: before
   2027-01-01 the HUD and `/level-rewards` still show "Sezon 2026/2027" and
   there is no "Podgląd" chip. `/robots.txt` lists the sitemap and there is no
   `X-Robots-Tag` header (`SITE_NOINDEX` must be unset in production).
7. (3.0 only, since 3.1.0 it happens by itself, levels included.)
   **2027-01-01, the season switch** (00:00 Warsaw time, 2026-12-31 23:00
   UTC). Name, pass and shop switch by date on their own. The leaderboard does
   not archive itself: on 1 January 2027 an admin takes the ZIP export, then
   opens Admin, Sezon, types their password (or for a GorkaAPI-only admin logs
   in again and types `ZAKOŃCZ SEZON`) and presses "Zakończ sezon teraz". It
   archives the top players, closes 2026/2027 and resets scores, games and
   wins; levels, XP, coins, gems, inventory and claims stay. It cannot be
   undone, so do it once, after the export.

## 10. Rollback

### App only (no data problem)

In Railway, open the production service, Deployments, and redeploy the last
good 2.x deployment. The 3.0 migrations add tables and columns and drop or
rename none, but the 2.x code is **not** safe on the 3.0 data as it stands,
in three places:

1. `LevelReward.season` is `NOT NULL`, and the 2.x pass
   (`/api/level-rewards`) reads `findMany({ where: { isActive: true } })` with
   no season filter. Once `db:seed:season` has run, it shows both tracks
   (two rows on every level) and lets players claim the Plan lekcji rewards.
2. The 2.x season reset (Admin, Sezon) closes the open season and calls
   `season.create({ data: { number } })`. 3.0 made `Season.key` `NOT NULL`
   and unique, and the 2.x client does not know the column, so that insert
   fails after the leaderboard has already been archived and reset.
3. 2.x finds "the open season" with `findFirst({ where: { endedAt: null } })`
   and no order (season reset, season export, bot health, bot leaderboards,
   clans). With the Plan lekcji row present that can be Plan lekcji instead
   of 2026/2027.

So, **before** redeploying 2.x, if `db:seed:season` has run in production,
run this once on production (it is reversible, see below):

```sql
BEGIN;
-- 1. The 2.x pass reads every active row: hide the Plan lekcji track.
UPDATE "LevelReward" SET "isActive" = false WHERE "season" = 'plan-lekcji';
-- 3. Park the Plan lekcji season so 2026/2027 is the only open row.
UPDATE "Season" SET "endedAt" = "startsAt"
WHERE "key" = 'plan-lekcji' AND "endedAt" IS NULL;
COMMIT;
```

Then, while 2.x runs:

- **Never use the 2.x season reset** ("Zakończ sezon" in Admin, Sezon).
  It archives and zeroes the leaderboard, then fails on the season insert
  (point 2) and leaves no open season. If the season must end during a
  rollback, roll forward to 3.0 first.
- Do not run the 2.x seeds: `seedSummerRewards.ts` creates `LevelReward`
  rows without `season` (fails), and `20261211002300_frame_rename_sople`
  renamed "Ramka Lodowa" to "Ramka Sopli", so an old seed that looks it up by
  name would create a duplicate.
- Do not try to reverse migrations by hand.

When 3.0 goes back on, undo the parking before or right after the deploy,
then re-run the season seed, which sets `isActive` row by row and keeps
claims:

```sql
UPDATE "Season" SET "endedAt" = NULL WHERE "key" = 'plan-lekcji';
```

```bash
npm run db:seed:season
```

The simplest way to keep a rollback cheap is the order in 9.5: run
`db:seed:season` in production only after the rollback window has closed.
Until then no Plan lekcji rows exist, points 1 and 3 do not apply, and only
the warning about the 2.x season reset (point 2) stands.

### Data problem (bad seed, broken rows)

Fix forward with a new idempotent migration or a corrected seed run. Restore
the backup from 9.2 only for real data loss, and know that it discards
everything players did since: announce it, stop the service, restore,
redeploy.

### Season reset run by mistake

There is no undo in the app. Restore the backup taken right before it, or
rebuild the archived board from the ZIP export with the owner.

### Testing environment

When the test ends, delete the `testing` Postgres and volume (the scrubbed
copy has no further use), or keep them stopped for the next round and scrub
again before reuse. Do the same for the GorkaAPI `testing` environment, and
delete its test client.
