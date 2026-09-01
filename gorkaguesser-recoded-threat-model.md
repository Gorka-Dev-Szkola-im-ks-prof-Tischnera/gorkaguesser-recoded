# Threat Model — gorkaguesser-recoded

## Executive summary

GórkaGuesser is a Next.js 16 / TypeScript / Prisma-Postgres real-time geo-guessing game for a Polish school community, with credentials-based NextAuth v5 auth, an admin/moderator panel, S3(R2)-backed panorama/avatar uploads, and a Socket.io versus-mode server that runs in the same single process as the HTTP server (`server.ts:1-31`). The rewrite has clearly internalized the prior audit's findings — scoring is now fully server-authoritative for both solo (`app/api/game/guess/route.ts:59-70`) and versus play (`lib/socket.ts:990-1029`, `lib/scoreUtils.ts`), admin status is re-verified against the database rather than trusted from the JWT (`lib/adminAuth.ts:5-15`), and password-reset tokens are hashed, rate-limited, and never logged (`app/api/auth/forgot-password/route.ts`, `lib/email.ts:188-189`).

The highest-risk area that remains is **identity trust in the Socket.io versus layer**: a raw Socket.io client can supply *any* existing, non-banned username as its own identity for `create_room`, `join_room`, `submit_guess`, `bot_match:start`, and chat, because the server never binds a socket to the NextAuth session — it only checks that the claimed username exists and isn't banned (`lib/socket.ts:378-389`, `447-462`, `707-711`, `813-825`). Because `finishGame`/`settleBotMatch` later credit coins, XP, gems, ELO, and win/loss records by looking the claimed username back up in the database (`lib/socket.ts:1310-1312`, `1436-1441`), this is a direct path to economy and rating manipulation and to impersonating another player in chat/lobbies. This sits alongside two authorization/rate-limiting gaps that compound it: the credentials login path has no brute-force protection (`lib/auth.ts:14-23`), and any moderator can ban *any* account — including admins and other moderators — with no role-hierarchy check (`app/api/moderate/users/[id]/ban/route.ts:7-27`). Together these give a realistic path from "compromise one low-value moderator credential" to "impersonate or lock out any player, including admins."

## Scope and assumptions

**In scope:** the whole repository as delivered — `app/` (App Router pages and `app/api/*` route handlers), `lib/` (auth, Prisma singleton, Socket.io server, S3/R2 client, rate limiter, economy/grant logic), `proxy.ts` (Next.js 16 middleware equivalent), `server.ts` (custom HTTP+Socket.io server), `prisma/schema.prisma` and `prisma/migrations/`, `auth.config.ts`, `next.config.ts`.

**Out of scope:** `node_modules/`, build output, the standalone documentation/design files at the repo root (`ROADMAP.md`, `ASSET_PROMPTS.md`, `BATTLEPASS_DESIGN.md`, etc. — read only for context), CI/deploy pipeline internals beyond `Dockerfile`/`railway.json` (no CI workflow files were found in the repo), and the legacy pre-rewrite codebase described in `AUDIT_REPORT.md` (used only as historical baseline evidence of what has/hasn't been fixed).

### Assumptions (repo-inferred; no live user was available to confirm — see "Open questions")

- **Service owner / environment**: a hobby/community project for a Polish secondary school ("GórkaGuesser" targets a specific school building, per `README.md`), not a commercial multi-tenant SaaS. Inferred from Polish-language UI strings throughout `app/api/*` error messages and the `README.md` description.
- **Scale**: small — single Railway container, V8 heap capped at 256 MB specifically "before RAM billing spikes past $5/month budget" (`Dockerfile:24`), and the rate limiter and Socket.io room state are explicitly documented as in-memory, single-instance-only (`lib/rateLimit.ts:1-9`, `lib/socket.ts` global `rooms`/`quickMatchQueue` Maps). This implies at most low hundreds of concurrent users, not internet-scale traffic.
- **Deployment model**: one process serving both Next.js and Socket.io (`server.ts`), one Postgres database, migrations applied at boot via `prisma migrate deploy` (`package.json:8`, `AGENTS.md`). No evidence of a CDN/WAF layer, load balancer, or multiple replicas in the repo itself (Railway may add some of this at the platform level, but nothing in-repo depends on it).
- **AuthN/AuthZ**: username+password via NextAuth v5 Credentials provider, JWT session strategy, HTTP-only cookies (`lib/auth.ts`, `auth.config.ts`). Three tiers: regular user, moderator (`isModerator`), admin (`isAdmin`). No SSO/OAuth, no MFA found.
- **Internet exposure**: fully public-facing — registration is open (gated only by Cloudflare Turnstile CAPTCHA, `app/api/auth/register/route.ts:18-28`), and a `/guest-game` mode with no account is explicitly supported (`proxy.ts:6-8`, `app/api/game/guest/*`).
- **Data sensitivity**: low-to-moderate. No payment data, no government ID; the main sensitive assets are account credentials (password hashes), email addresses, and an in-game virtual economy (coins/gems/XP/levels/cosmetics) that has real value to the userbase even though it isn't real currency.
- **Multi-tenancy**: none — single shared game/community, not tenant-isolated.

### Open questions that would materially change risk ranking

1. Is there a WAF, CDN, or platform-level rate limiter (e.g., Railway/Cloudflare in front of the app) that already mitigates login brute force and Socket.io connection floods, or is `lib/rateLimit.ts`'s in-process limiter the *only* control? This materially changes the likelihood of TM-003 and TM-005.
2. How trusted are moderator accounts in practice (school staff only, or student volunteers)? This changes the realistic likelihood of TM-002 (moderator-to-admin escalation) from "requires a rare account compromise" to "an existing, only-partially-trusted insider."
3. Is `TURNSTILE_SECRET_KEY` guaranteed to be set in the production environment? The code explicitly no-ops CAPTCHA verification when it's unset (`app/api/auth/register/route.ts:19-20`), which would silently remove the only anti-automation control on registration if misconfigured.

Where these remain unresolved, the affected threats below are marked and ranked using the conservative (higher-risk) assumption.

## System model

### Primary components

- **Next.js 16 App Router server** — renders pages under `app/(public)`, `app/(auth)`, `app/(app)`, and serves all API route handlers under `app/api/**`. Runs inside a custom Node HTTP server (`server.ts`).
- **`proxy.ts` middleware** — Next.js 16's middleware equivalent; the single choke point for route-level auth, ban, email-verification-grace, and admin/moderator gating (`proxy.ts:38-101`).
- **NextAuth v5 (Credentials provider)** — `lib/auth.ts`, `auth.config.ts`; issues JWT-backed sessions in HTTP-only cookies; `authorize()` does a bcrypt compare and blocks banned users.
- **Socket.io server** — `lib/socket.ts`, mounted on the same HTTP server at `/api/socket` (`server.ts:20`, `lib/socket.ts:342-354`). Owns all real-time versus-mode state (rooms, players, guesses, chat, quick-match queue, bot matches) **in-process memory**, mirrored partially to Postgres (`Room` model) for lobby browsing.
- **Prisma 7 client (`lib/generated/prisma`) + Postgres** — the system of record for users, panoramas, economy, shop, quests, moderation, and versus room shells. Accessed through the shared singleton `lib/prisma.ts` per `AGENTS.md`.
- **S3-compatible object storage (Cloudflare R2)** — `lib/s3.ts`; stores panorama images and avatars/banners, credentials via `R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`.
- **Outbound email (Resend/SMTP)** — `lib/email.ts`; verification codes and password-reset links.
- **Admin/moderation panel** — `app/(app)/admin`, `app/(app)/moderate`, and `app/api/admin/**`, `app/api/moderate/**`; gated by `lib/adminAuth.ts`'s DB-verified `requireAdmin`/`requireAdminOrMod`.
- **Bot/AI opponents** — `lib/bots/*`; server-simulated versus opponents, deterministic per `matchRef`, not an external AI service call.
- **Cloudflare Turnstile** — third-party CAPTCHA used only at registration (`app/api/auth/register/route.ts`).

### Data flows and trust boundaries

- Internet (unauthenticated browser) → `proxy.ts` middleware → Next.js pages / API routes. Channel: HTTPS. Guarantee: allow-listed public paths are exact/prefix-matched carefully (see the code's own comments on why `/shop` must be exact-match while `/profile/` must be prefix-match, `proxy.ts:11-24`); everything else requires a valid NextAuth session, re-validated against the DB for ban/verification state on every request (`proxy.ts:66-80`).
- Browser (credentials form) → `NextAuth Credentials.authorize()` → Postgres `User` table. Data: username + password. Channel: HTTPS POST to `/api/auth/callback/credentials`. Guarantee: bcrypt hash compare, banned-user rejection; **no rate limiting or lockout observed** at this boundary (see TM-003).
- Browser (versus UI) → Socket.io (`/api/socket`) → in-memory room state → Postgres (`Room`, `User`, `Panorama`, `BotMatch`). Data: player-claimed username, guesses (x/y/floor), chat text, room settings. Channel: WebSocket, CORS restricted to `NEXT_PUBLIC_APP_URL` (`lib/socket.ts:348-351`). Guarantee: **no session/identity binding at the transport or event level** — identity is a client-supplied string checked only for existence + non-ban in the DB (see TM-001). Guess coordinates are numerically bounds-checked (`isValidCoord`, `lib/socket.ts:260-262`) and floor-range-checked; scoring itself happens server-side from DB-held panorama coordinates that are never sent to the client until after resolution (`lib/socket.ts:1159-1229`).
- Authenticated browser → `app/api/profile/avatar`, `app/api/locations/submit`, `app/api/admin/panoramas` → Sharp (image decode/validate) → R2 (`lib/s3.ts`). Data: image bytes, multipart metadata. Channel: HTTPS multipart POST. Guarantee: size cap, MIME allow-list, `sharp(buffer).metadata()` used as a real-decode check for avatars (`app/api/profile/avatar/route.ts:39-44`); admin panorama upload additionally derives the storage-key extension from the **client-supplied filename** rather than a fixed MIME→extension map (`app/api/admin/panoramas/route.ts:37`) — lower risk because it is admin-only, but inconsistent with the equivalent, safer pattern used in `app/api/locations/submit/route.ts:40-47` and `app/api/profile/avatar/route.ts:67-73`.
- Admin/moderator browser → `app/api/admin/**`, `app/api/moderate/**` → Postgres / child-process seed scripts. Guarantee: `requireAdmin`/`requireAdminOrMod` re-check the role from the DB on every call (`lib/adminAuth.ts`). One route (`app/api/admin/seed/route.ts`) shells out via `execFile('npx', ['tsx', TARGETS[target]])`, but `target` is a Zod enum and `TARGETS` maps only to four hardcoded literal script paths (`app/api/admin/seed/route.ts:11-16, 26-33`), so client input never reaches the command line — not injectable as built, but it is an admin-triggered arbitrary-script-execution surface worth keeping tightly admin-gated.
- Moderator browser → `app/api/moderate/users/[id]/ban` → Postgres `User.isBanned`. Guarantee: role check only confirms *the caller* is admin-or-moderator; it does **not** check the *target's* role (see TM-002).
- Server → Cloudflare Turnstile siteverify endpoint (registration only) and → Resend/SMTP (verification/reset emails). Outbound HTTPS, secrets (`TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, SMTP creds) read from process env.

#### Diagram

```mermaid
flowchart TD
    subgraph Internet
        Browser["Player Browser"]
        Guest["Guest Browser"]
    end
    subgraph AppServer["Next.js and Socket.io process"]
        Proxy["proxy.ts middleware"]
        API["API route handlers"]
        Auth["NextAuth credentials"]
        Sock["Socket.io versus server"]
        AdminAPI["Admin and moderate routes"]
    end
    subgraph Data
        DB["Postgres via Prisma"]
        Store["Object storage R2"]
    end
    subgraph ThirdParty["Third party services"]
        Turnstile["Cloudflare Turnstile"]
        Mail["Resend or SMTP"]
    end

    Browser -->|HTTPS session cookie| Proxy
    Guest -->|HTTPS no cookie| Proxy
    Proxy -->|allowed request| API
    Proxy -->|admin path check| AdminAPI
    API --> Auth
    Auth -->|credential check| DB
    Browser -->|WebSocket claimed username| Sock
    Sock -->|existence and ban check| DB
    Sock -->|round and match results| DB
    API -->|CRUD| DB
    API -->|upload| Store
    AdminAPI -->|role recheck| DB
    API -->|verify token| Turnstile
    API -->|send email| Mail
```

## Assets and security objectives

| Asset | Why it matters | Security objective (C/I/A) |
|---|---|---|
| Credentials (bcrypt hashes, session JWTs) | Account takeover of any user, including admins | C, I |
| Virtual economy (coins, gems, XP, levels, cosmetics, redeem codes) | Real value to the community; server-authoritativeness is the app's core stated security property (`README.md` "Security Notes") | I |
| Versus-mode match integrity (scores, ELO, win/loss, bot ratings) | Drives leaderboards and the bot matchmaking rating system (`lib/bots/elo.ts`); spoofable identity undermines fairness | I |
| Admin/moderator role state (`isAdmin`, `isModerator`, `isBanned`) | Controls who can ban, upload/approve panoramas, run seed scripts, manage users | I, A |
| Panorama coordinates (`Panorama.x/y/floor`) | The "answer key" of the game; must never reach the client pre-guess | C |
| User PII (email, username, bio, avatar/banner images) | Privacy; email also used for password reset | C |
| Uploaded media (panoramas, avatars, banners) in R2 | Integrity of game content and user-facing images; storage cost/availability | I, A |
| Password-reset / email-verification tokens | Account-takeover if guessable or intercepted | C, I |
| Availability of the single app instance (in-memory room state, DB connections) | Sole instance — no redundancy; a DoS ends the game for everyone at once | A |

## Attacker model

### Capabilities
- Can create unlimited free accounts (subject only to Turnstile CAPTCHA, no email-domain restriction, no per-IP registration limit observed).
- Can open arbitrary raw Socket.io connections to `/api/socket` from any client (not just the game's own React app), and send any event payload shape it likes — the server is the only enforcement point.
- Can attempt unlimited password-guess requests against the credentials login endpoint (no rate limit observed in-repo).
- Can attempt unlimited redeem-code guesses against `/api/codes/redeem` while authenticated (no rate limit observed).
- Can upload files through any authenticated upload endpoint up to the stated size/MIME limits.
- Can read all client-side JavaScript, CSP headers, and public API responses (standard web attacker).

### Non-capabilities
- Cannot read the Postgres database or R2 bucket directly (no evidence of exposed DB ports or public bucket listing; `R2_PUBLIC_URL` serves objects but the bucket itself isn't shown as browsable).
- Cannot forge a valid NextAuth session JWT without the server's `NEXTAUTH_SECRET` (not found in the repo; assumed to be a securely generated secret per `README.md`'s setup instructions).
- Cannot bypass `requireAdmin`/`requireAdminOrMod` by manipulating a client-held JWT alone, since both re-query the DB for the current role on every call (`lib/adminAuth.ts`) — this closes the original codebase's MA-4 finding.
- Is not assumed to have access to the Railway deployment console, environment variables, or CI/CD credentials — that is a different, higher-privilege attacker not modeled here.
- Cannot inject the S3 client's Content-Type/region wiring or reach non-listed S3 operations; `lib/s3.ts` exposes only `PutObject`/`DeleteObject` through fixed helper functions.

## Entry points and attack surfaces

| Surface | How reached | Trust boundary | Notes | Evidence |
|---|---|---|---|---|
| Credentials login | `POST /api/auth/callback/credentials` | Internet → NextAuth | No observed rate limit/lockout on repeated failed attempts | `lib/auth.ts:14-23` |
| Registration | `POST /api/auth/register` | Internet → API | Turnstile CAPTCHA gated but no per-IP rate limit; CAPTCHA silently skipped if secret unset | `app/api/auth/register/route.ts:18-28` |
| Password reset request/confirm | `POST /api/auth/forgot-password`, `/api/auth/reset-password` | Internet → API | Rate limited (3/10min/IP), hashed single-use tokens, no enumeration leak | `app/api/auth/forgot-password/route.ts:8-16`, `app/api/auth/reset-password/route.ts` |
| Socket.io versus server | WebSocket `/api/socket` | Internet → in-process game state | Identity is a client-supplied, DB-existence-checked-only username; no session binding | `lib/socket.ts:342-354, 378-389, 447-462, 707-736, 813-825` |
| Solo game guess submission | `POST /api/game/guess` | Authenticated session → API | Server-authoritative scoring; session-owned `GameSession` verified per request | `app/api/game/guess/route.ts:18-38` |
| Redeem code | `POST /api/codes/redeem` | Authenticated session → API | 5-char, 31-symbol alphabet codes (~28.6M keyspace); no rate limit | `app/api/admin/codes/generate/route.ts:6-10`, `app/api/codes/redeem/route.ts` |
| Shop purchase | `POST /api/shop/buy` | Authenticated session → API | Atomic `updateMany` balance-guard transactions prevent double-spend races | `app/api/shop/buy/route.ts:91-114` |
| Avatar/banner/panorama upload | `POST /api/profile/avatar`, `/api/profile/banner`, `/api/locations/submit` | Authenticated session → API → R2 | Size/MIME checks + `sharp` decode validation; MIME→extension map used (safe) | `app/api/profile/avatar/route.ts:16-20, 39-44, 67-74` |
| Admin panorama upload | `POST /api/admin/panoramas` | Admin session → API → R2 | Extension derived from client filename, not a fixed map | `app/api/admin/panoramas/route.ts:34-37` |
| Admin seed runner | `POST /api/admin/seed` | Admin session → API → child process | `execFile` target restricted to 4 hardcoded script paths via Zod enum; not attacker-controllable as written | `app/api/admin/seed/route.ts:11-33` |
| Ban/unban/warn a user | `POST /api/moderate/users/[id]/ban` etc. | Admin-or-moderator session → API | Checks caller's role, not target's role/rank | `app/api/moderate/users/[id]/ban/route.ts:8-27` |
| Promote/demote moderator | `PUT /api/admin/users/[id]` | Admin session → API | Admin-only (correctly excludes moderators) | `app/api/admin/users/[id]/route.ts:9-13` |
| Guest play | `POST /api/game/guest/start`, `/guess` | Unauthenticated → API | No account; presumably lower economy impact (no persistent user record to credit) | `proxy.ts:6`, `app/api/game/guest/*` |
| Route-level authorization | Every request | Internet → App | Central `proxy.ts` gate; public/admin path lists carefully commented against prefix/exact-match bugs | `proxy.ts:11-101` |

## Top abuse paths

1. **Versus-economy theft via identity spoofing**
   Attacker goal: credit coins/XP/gems/ELO to an account they don't own, or ruin another player's rating.
   1. Attacker writes a minimal Socket.io client (bypassing the game's React UI entirely).
   2. Connects to `/api/socket` and emits `bot_match:start` (or `create_room`) with `username` set to a real, non-banned victim username (`lib/socket.ts:813-825`).
   3. Server only checks that the username exists and isn't banned (`lib/socket.ts:821-825`), then creates a rated bot match under that identity.
   4. Attacker submits guesses via `submit_guess`; `applyGuess`/`resolveRound` compute a real, valid score (scoring itself can't be forged) but the identity it's attributed to can.
   5. `settleBotMatch` looks the victim up by username and writes ELO/coins/XP to their real account (`lib/socket.ts:1310-1312`, `1330-1369`).
   Impact: unauthorized modification of another player's economy balance and competitive rating; repeated abuse could also let the attacker "grind" bot-match currency under many stolen identities to bypass the per-day payout cap that is keyed per victim account.

2. **Chat/lobby impersonation**
   1. Attacker joins an existing room with `username` set to a real player's name (`join_room`, `lib/socket.ts:447-462`, only existence+ban checked).
   2. Sends chat via `send_chat`; messages are broadcast as if from that player (`lib/socket.ts:551-570`).
   Impact: reputational/social-engineering harm to the impersonated player and to whoever they're impersonated in front of (e.g., a fake apology, fake trash-talk, or fake "give me your redeem code" style message inside an authenticated-feeling game lobby).

3. **Moderator-to-admin denial of service**
   1. Attacker credential-stuffs or phishes a single moderator account (no login rate limit anywhere in the credentials path, `lib/auth.ts:14-23`).
   2. Using the moderator session, calls `POST /api/moderate/users/[id]/ban` against every known admin user ID (`app/api/moderate/users/[id]/ban/route.ts`), which only checks that the *caller* is admin-or-moderator, not the target's rank.
   3. Banned admins fail `authorize()` (`lib/auth.ts:20`) and are redirected to `/banned` by `proxy.ts` even with a live session (`proxy.ts:66-70`), locking them out.
   4. Because unban also only requires admin-or-mod (`app/api/moderate/users/[id]/unban/route.ts` — same gate), the attacker (still holding the moderator session) can keep re-banning as fast as any surviving admin unbans, until all admin accounts are neutralized or someone intervenes at the database level.
   Impact: full loss of administrative control of the platform from a single moderator-tier compromise.

4. **Redeem-code currency theft by brute force**
   1. Attacker registers/uses an ordinary account.
   2. Scripts repeated `POST /api/codes/redeem` calls with random 5-character codes drawn from the 31-symbol alphabet used by `generateCode()` (`app/api/admin/codes/generate/route.ts:6-9`), ~28.6M possible codes.
   3. No rate limit exists on this route (absent from the grep of all `checkRateLimit` call sites).
   4. Any outstanding valid one-time or permanent code (created in batches of up to 100 at a time, worth up to 1,000,000 coins/gems each per `app/api/admin/codes/generate/route.ts:13-15`) is eventually found and redeemed by the attacker instead of its intended recipient.
   Impact: economy inflation/theft; scales with how many codes are outstanding and how long they remain valid (`expiresAt` is optional).

5. **Single-instance resource exhaustion via Socket.io event flooding**
   1. Attacker opens many Socket.io connections (or reuses one) and repeatedly emits `create_room` / `bot_match:start`, each of which triggers a `prisma.$queryRaw` random-panorama selection and a `prisma.room.create` (`lib/socket.ts:387-389, 421-436, 839-843, 897-912`).
   2. The process is memory-capped at 256 MB (`Dockerfile:24`) and is the sole instance handling both HTTP and WebSocket traffic (`server.ts`).
   3. Sustained flooding degrades or crashes the one shared process, taking down the game (and, being the same process, all HTTP traffic) for every concurrent player.
   Impact: full-service denial of service for the whole (small) user community from a single unauthenticated or lightly-authenticated attacker.

## Threat model table

| Threat ID | Threat source | Prerequisites | Threat action | Impact | Impacted assets | Existing controls (evidence) | Gaps | Recommended mitigations | Detection ideas | Likelihood | Impact severity | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TM-001 | Any internet client (need not use the game's own UI) | Knows or guesses one real, non-banned username; can speak the Socket.io protocol | Claim an arbitrary username on `create_room`/`join_room`/`submit_guess`/`bot_match:start`/`send_chat` and act as that player | Economy/ELO manipulation on victim accounts, chat impersonation, unfair match outcomes | Versus match integrity, virtual economy, user reputation | Existence + `isBanned` check on the claimed username (`lib/socket.ts:383-384, 461-462, 821-825`); message HTML-escaping (`sanitizeChat`, `lib/socket.ts:34-36`) | No binding between the Socket.io connection and the caller's NextAuth session/JWT at handshake or per-event | Authenticate the socket handshake with the session cookie/JWT (e.g., `io.use` middleware parsing the NextAuth session server-side) and derive `username` from that session, never from the client payload | Log/alert when the same username is used from >1 concurrent socket without a shared session, or when `bot_match:start`/`finishGame` credit a user who has no recent authenticated HTTP activity | High | High | Critical |
| TM-002 | A compromised or malicious moderator account | Valid moderator session (via legitimate access, phishing, or credential stuffing) | Call ban/unban endpoints against admin or other moderator accounts | Admins locked out of the platform; loss of administrative control; possible persistence via re-banning | Admin/moderator role state, platform availability | Caller-role check via DB (`lib/adminAuth.ts:12-15`) | Target's role/rank is never checked — a moderator can ban an admin | Add a rank check in `app/api/moderate/users/[id]/ban/route.ts` (and `unban`/`warn`) so a moderator cannot action an admin or another moderator; reserve that to `requireAdmin` | Alert on any ban action where the target has `isAdmin` or `isModerator` true | Medium (requires a moderator compromise first) | High | High |
| TM-003 | Any internet client | Knows or guesses a target username | Repeated password guesses against the credentials login endpoint | Account takeover of any tier, including admin/moderator; feeds TM-002 | Credentials, all downstream assets | bcrypt hashing (cost 12, `app/api/auth/register/route.ts:73`) slows single guesses only | No observed per-account or per-IP rate limit/lockout on login attempts | Add `checkRateLimit`-style throttling (or NextAuth `events`/callback hook) keyed on IP+username in the credentials `authorize()` path; consider generic error messages (already present) plus exponential backoff | Alert on high failed-login counts per IP/username in a short window | Medium | High | High |
| TM-004 | Any authenticated account | Knows the code alphabet/length (public via client-side or reverse engineering) | Brute-force `/api/codes/redeem` with random 5-char codes | Theft of promotional coins/gems intended for other recipients | Virtual economy | One-time codes atomically deactivate on first use (`app/api/codes/redeem/route.ts:41-50`); per-user redemption uniqueness enforced | No rate limit on the redeem endpoint; 28.6M keyspace is brute-forceable at scale given enough outstanding codes/time | Add rate limiting (per-user and per-IP) to `/api/codes/redeem`; consider lengthening codes or shortening `expiresAt` defaults | Alert on high redeem-attempt failure rates per user/IP | Low–Medium (depends on how many codes are outstanding at once) | Medium | Medium |
| TM-005 | Any internet client | Ability to open Socket.io connections | Flood `create_room`/`bot_match:start`/`join_room` to drive DB queries and room-state growth on the single shared process | Service-wide denial of service (single instance handles all HTTP + WebSocket traffic) | Availability of the whole app | Per-room capacity caps, a 60s janitor sweep for abandoned rooms (`lib/socket.ts:359-373`), quick-match queue timeout (`lib/socket.ts:148-149`) | No per-socket/per-IP rate limit on room-creation or match-start events | Rate-limit expensive Socket.io events per connection/IP (reuse `lib/rateLimit.ts`'s pattern, already used for chat at `lib/socket.ts:561-565`); cap concurrent rooms per authenticated user | Track room-creation rate and DB query volume from `$queryRaw` panorama selection; alert on sustained spikes | Medium | Medium | Medium |
| TM-006 | Any internet client with a foothold for injecting script (e.g., a future dependency XSS) | An actual script-injection primitive elsewhere (none confirmed in this review) | Exploit permissive `script-src 'unsafe-inline' 'unsafe-eval'` CSP to run arbitrary JS if any injection point is ever found | Session/token theft, full account takeover of the victim's browser session | Session cookies (though HTTP-only limits direct theft), any in-page secrets | CSP present with several other strong directives (`frame-ancestors 'none'`, `object-src 'none'`) (`next.config.ts:29-45`) | `unsafe-inline`/`unsafe-eval` in `script-src` remove most of CSP's XSS mitigation value | If feasible, move the third-party ad/consent inline script to a nonce- or hash-based CSP entry instead of blanket `unsafe-inline`/`unsafe-eval`; audit whether Turnstile/AdSense truly require `unsafe-eval` | N/A (defense-in-depth gap, not independently exploitable without another bug) | Low (no confirmed injection sink; React auto-escapes rendered content, no `dangerouslySetInnerHTML` found on user content) | Medium | Low |
| TM-007 | Admin account holder (already privileged) | Access to `/admin` panorama upload UI | Upload a panorama whose filename has no dot or contains unexpected characters, influencing the R2 object key suffix | Minor: unpredictable/collidable object keys within the bucket (S3 key namespaces don't support path traversal outside the bucket) | Uploaded media integrity | 50MB size cap, MIME allow-list (`app/api/admin/panoramas/route.ts:33, 36`) | Extension taken from `file.name.split('.').pop()` instead of a MIME→extension map (contrast with `app/api/locations/submit/route.ts:40-47`) | Use the same fixed `MIME_TO_EXT` map already used in `app/api/locations/submit/route.ts` and `app/api/profile/avatar/route.ts` | N/A | Low (requires an already-admin actor) | Low | Low |

## Criticality calibration

For this repo — a small, single-instance, community game with a virtual (non-monetary) economy and Polish-school user base — the bar is set as follows:

- **Critical**: pre-auth remote code execution; a bypass that lets an unauthenticated party read/write arbitrary user credentials or arbitrary DB rows; a flaw that lets any anonymous party impersonate *any* authenticated user server-wide with no prerequisite (this repo's actual TM-001 is scored Critical because the only prerequisite is knowing a public username, which the public leaderboard freely provides via `PUBLIC_EXACT`-listed `/leaderboard`, `/api/leaderboard`).
- **High**: account takeover requiring some prerequisite (e.g., TM-003's need to guess a password, or TM-002's need to first compromise a moderator); admin/moderator privilege misuse that can disable other admins (TM-002); a single scripted client that can degrade the whole game for every player (TM-005 is Medium here specifically because existing janitor/timeout/capacity controls partially blunt it — a variant without those controls would be High).
- **Medium**: abuse paths that require sustained automation or a real-world precondition outside the attacker's control to pay off (TM-004 depends on codes actually being outstanding); defense-in-depth gaps that widen the blast radius of a *different*, not-yet-found bug (TM-006).
- **Low**: issues that already require a privileged actor to exploit (TM-007 requires an admin account) or have negligible realistic impact given the app's non-monetary, single-community context.

## Focus paths for security review

| Path | Why it matters | Related Threat IDs |
|---|---|---|
| `lib/socket.ts` | Entire real-time trust boundary; identity, economy payout, and room lifecycle logic all live here with no session-authenticated handshake | TM-001, TM-005 |
| `lib/auth.ts`, `auth.config.ts` | Sole credentials authentication path; where login throttling would need to be added | TM-003 |
| `app/api/moderate/users/[id]/*` | Moderator-privileged actions with no target-rank check | TM-002 |
| `lib/adminAuth.ts` | The only privilege gate for all admin/moderator routes — any regression here is systemic | TM-002 |
| `app/api/codes/redeem/route.ts`, `app/api/admin/codes/generate/route.ts` | Low-entropy code space plus no rate limit on redemption | TM-004 |
| `proxy.ts` | Central authorization chokepoint; the code's own comments show prior near-misses with prefix/exact-match route rules — any future edit here needs the same care | All entry points gated by it |
| `lib/rateLimit.ts` and its call sites | In-memory, single-instance limiter; confirm every state-changing/economy/auth-sensitive route that should use it does | TM-003, TM-004, TM-005 |
| `next.config.ts` (CSP block) | Defines the app's only browser-side injection defense-in-depth layer | TM-006 |
| `app/api/admin/panoramas/route.ts`, `app/api/admin/seed/route.ts` | Admin-only but high-consequence surfaces (arbitrary script execution target list, filename-derived storage keys) | TM-007 |
| `lib/s3.ts` | All object-storage write/delete paths funnel through here; any future new caller should be checked against this file's fixed-key patterns | TM-007 |

## Quality check

- All entry points discovered during review (login, registration, password reset, Socket.io versus server, solo game guess, shop buy, redeem code, avatar/banner/panorama upload, admin seed runner, moderation ban/unban, guest play, central middleware) are represented in the Entry points table.
- Each trust boundary identified in the System Model section (Internet↔middleware, browser↔credentials auth, browser↔Socket.io, authenticated browser↔upload/storage, admin/moderator↔privileged routes, server↔third-party services) is referenced by at least one threat in the Threat Model table.
- Runtime (`app/`, `lib/`, `server.ts`, `proxy.ts`) was kept distinct from dev/build tooling (`Dockerfile`, `railway.json`, `package.json` scripts, `prisma/seed*.ts`) and from documentation-only files (`ROADMAP.md`, `ASSET_PROMPTS.md`, etc.), which were not treated as evidence of runtime behavior.
- This run had no live user available to confirm assumptions (automated pipeline execution); all assumptions are stated explicitly above under "Assumptions" with the specific repo evidence that grounds each one, and the three open questions that would most change the ranking are called out.
- Assumptions most influencing the ranking are flagged inline: TM-001's Critical rating depends on usernames being discoverable via the public leaderboard (confirmed: `proxy.ts:11` lists `/leaderboard`/`/api/leaderboard` as `PUBLIC_EXACT`); TM-002/TM-003's severity depends on how trusted moderator accounts are assumed to be (open question #2).
