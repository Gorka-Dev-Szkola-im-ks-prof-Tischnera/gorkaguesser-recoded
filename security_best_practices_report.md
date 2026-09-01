# Security Best Practices Report — gorkaguesser-recoded

**Scope:** Full repository review — `app/api/**` (Route Handlers), `lib/**`, `proxy.ts` (middleware), `auth.config.ts` / `lib/auth.ts` (NextAuth v5 credentials auth), `prisma/schema.prisma`, `server.ts` / `lib/socket.ts` (Socket.io real-time rooms), and the React/Next.js App Router frontend.

**Stack identified:** Next.js 16.2.1 (App Router, TypeScript), React 19.2.4, NextAuth 5.0.0-beta.30 (Credentials provider, JWT sessions), Prisma 7.5 → PostgreSQL, AWS SDK v3 `@aws-sdk/client-s3` (Cloudflare R2), Socket.io 4.8, bcryptjs, zod.

**References applied:** `.claude/skills/security-best-practices/references/javascript-typescript-nextjs-web-server-security.md` (primary — App Router backend) and `javascript-typescript-react-web-frontend-security.md` (frontend). Per the skill's guidance, this review does **not** flag missing TLS, missing HSTS, or `secure`-cookie posture — those are correctly treated as deployment/dev-environment concerns out of scope for this pass.

---

## Executive Summary

The backend is, on the whole, carefully built: server-authoritative game scoring (`game/guess`, `game/finish`, `game/guest/*`), atomic Prisma transactions around every currency-granting action (`shop/buy`, `boost/activate`, `chests/open`, `ads/claim`, `codes/redeem`), consistent `requireAdmin`/`requireAdminOrMod` gating on every admin/moderation route, careful CSRF-safe email-header handling, an open-redirect-safe login flow, and no secrets leaking into the client bundle or git history. This is a strong baseline.

Two gaps stand out as the most exploitable:

1. **The login endpoint has no throttling, lockout, or CAPTCHA of any kind** (Finding 1) — an attacker can attempt unlimited password guesses against any username, including admin/moderator accounts, at whatever rate the network allows.
2. **The redeem-code system can be brute-forced** (Finding 2) — codes are drawn from a ~28.6 million-combination space using `Math.random()` and the redemption endpoint applies no rate limiting, so an attacker can script guesses against real currency-granting codes worth up to 1,000,000 coins/gems each.

Beyond these, the rate limiters that *do* exist are keyed on a client-supplied `X-Forwarded-For` header with no proxy trust boundary, making them trivially bypassable (Finding 3), and the CSP ships `'unsafe-inline' 'unsafe-eval'` in `script-src`, which neutralizes CSP as an XSS defense-in-depth layer (Finding 4). The remaining findings are lower-impact hardening gaps.

**Totals:** 1 Critical, 2 High, 4 Medium, 3 Low.

---

## Critical

### Finding 1 — No rate limiting, lockout, or CAPTCHA on the login endpoint

- **Severity:** Critical
- **Location:** `lib/auth.ts:15-37` (`Credentials.authorize`); reachable via `POST /api/auth/callback/credentials`, which is exempted from the auth check in `proxy.ts:9` (`'/api/auth'` is in `PUBLIC_PATHS`, matched by `startsWith`).
- **Evidence:**
  ```ts
  // lib/auth.ts:15-25
  async authorize(credentials) {
    if (!credentials?.username || !credentials?.password) return null
    const user = await prisma.user.findUnique({ where: { username: credentials.username as string } })
    if (!user) return null
    const valid = await bcrypt.compare(credentials.password as string, user.passwordHash)
    if (!valid) return null
    if (user.isBanned) return null
    ...
  ```
  No call into `lib/rateLimit.ts` exists anywhere in `lib/auth.ts`, `auth.config.ts`, or the login page (`app/(auth)/login/page.tsx`). Contrast this with `forgot-password` (`app/api/auth/forgot-password/route.ts:8-16`), `verify-email` (`app/api/auth/verify-email/route.ts:8-13`), and `profile/email/verify` (`app/api/profile/email/verify/route.ts:7-12`), all of which do call `checkRateLimit`. Registration also requires a Turnstile CAPTCHA (`app/api/auth/register/route.ts:15,40-43`); login requires none.
- **Impact:** An attacker can run unlimited password-guessing attempts against any known or enumerated username — including admin and moderator accounts, whose only protection against takeover is the password itself — with no lockout, delay, or CAPTCHA challenge at any layer of the stack.
- **Fix:** Add an IP+username-keyed `checkRateLimit` call (or a dedicated login-attempt counter persisted per account) inside `authorize()` before the `bcrypt.compare`, returning `null` once a threshold is exceeded; consider also requiring Turnstile on repeated failures, mirroring the pattern already used for registration.
- **Mitigation (defense in depth):** Even a coarse per-IP limiter (e.g. 10 attempts / 5 minutes) using the existing `lib/rateLimit.ts` store would close the immediate gap while a proper per-account lockout is designed.
- **False positive notes:** If an edge/WAF layer outside the repository (Railway, Cloudflare, etc.) already throttles `/api/auth/*`, this reduces real-world exploitability — but nothing in the repository enforces or documents that, so it must not be assumed.

---

## High

### Finding 2 — Redeem codes are brute-forceable (small keyspace, weak RNG, no rate limit)

- **Severity:** High
- **Location:**
  - Code generation: `app/api/admin/codes/generate/route.ts:6-10`
  - Code redemption: `app/api/codes/redeem/route.ts:1-75` (entire file — no `checkRateLimit` import or call)
- **Evidence:**
  ```ts
  // app/api/admin/codes/generate/route.ts:6-10
  const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'   // 31 characters
  function generateCode() {
    return Array.from({ length: 5 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('')
  }
  ```
  Codes are 5 characters from a 31-character alphabet → 31⁵ ≈ 28.6 million possibilities, generated with `Math.random()` (not a CSPRNG). The redemption schema (`app/api/codes/redeem/route.ts:6-8`) accepts any string up to 16 chars and performs a direct `prisma.redeemCode.findUnique({ where: { code: normalizedCode } })` lookup with **no rate limiting whatsoever** on the endpoint, unlike almost every other sensitive endpoint in the codebase (`forgot-password`, `verify-email`, `profile/email/verify`, `contact`, `game/guest/start` all rate-limit).
  Codes can be worth up to 1,000,000 coins and 1,000,000 gems each (`admin/codes/generate/route.ts:13-15`, `z.number().int().min(0).max(1_000_000)`).
- **Impact:** A script issuing a few million unthrottled requests can enumerate the entire code space and redeem any live one-time or permanent code before its intended recipient, directly stealing in-game currency and undermining any promotional/creator-code program built on this feature.
- **Fix:** Add per-IP and per-account rate limiting to `POST /api/codes/redeem` (the same `lib/rateLimit.ts` helper used elsewhere), and generate codes with a CSPRNG (`crypto.randomInt`/`crypto.randomBytes`) at a longer length (8+ chars) to make brute-forcing computationally infeasible even without the rate limit.
- **Mitigation:** Adding rate limiting alone (e.g. 5 attempts / 10 minutes per user, matching the pattern in `verify-email`) closes the practical exploit window even before the code-generation algorithm is hardened.
- **False positive notes:** If redeem codes are only ever distributed to a handful of trusted people and never intended as a public promo mechanism, actual risk is lower — but the admin UI (`count: 1-100` per batch) suggests broader distribution is expected.

### Finding 3 — Rate limiting is keyed on a client-supplied, unvalidated `X-Forwarded-For` header

- **Severity:** High
- **Location:**
  - `app/api/auth/forgot-password/route.ts:14` — `req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip') ?? 'unknown'`
  - `app/api/game/guest/start/route.ts:15` — `request.headers.get('x-forwarded-for') ?? 'unknown'` (no split at all — the *entire* raw header value becomes the rate-limit key)
  - `app/api/contact/route.ts:33` — `request.headers.get('x-forwarded-for') ?? 'unknown'` (same pattern, used for the guest contact-form limiter)
- **Evidence:** None of these routes validate that `x-forwarded-for` was actually set by a trusted reverse proxy rather than the client itself. Since `X-Forwarded-For` is an ordinary request header, any caller can set it directly (`curl -H "X-Forwarded-For: 1.2.3.4"`) or vary it per request to mint a fresh rate-limit bucket every time. `contact/route.ts:33` and `game/guest/start/route.ts:15` additionally use the *raw, unsplit* header value as the key, so even appending one extra byte (e.g. a trailing comma) is enough to dodge the limiter without any real IP rotation.
- **Impact:** Every throttle in the app that is meant to slow down abuse — password-reset request spam, guest game-session creation, and the guest contact form — can be bypassed by simply sending a different (or slightly mutated) `X-Forwarded-For` value on each request, defeating the intended protection at negligible attacker cost.
- **Fix:** Derive the rate-limit key from a value the platform itself controls and appends last (Railway/most PaaS platforms document a trusted-hop convention — typically the *last* entry in `X-Forwarded-For`, or a dedicated header like `X-Real-IP`/`Fly-Client-IP` set only at the edge), and normalize/parse it consistently everywhere `checkRateLimit` is used. If the deployment platform does not guarantee such a header, fall back to a per-session/per-account key instead of an IP-derived one.
- **Mitigation:** At minimum, apply the same `.split(',')[0]?.trim()` normalization used in `forgot-password/route.ts:14` consistently in `contact/route.ts` and `game/guest/start/route.ts`, and combine the IP key with a secondary signal (e.g. a short-lived cookie) so the header alone cannot mint unlimited buckets.
- **False positive notes:** If the hosting platform is configured to strip any client-sent `X-Forwarded-For` and always inject its own single trusted value before requests reach this app, the bypass is not exploitable in practice — but nothing in the repository (no `next.config.ts` proxy config, no platform config file) confirms that guarantee, so it should be verified against the actual Railway/deployment configuration (`railway.json`).

---

## Medium

### Finding 4 — Content-Security-Policy allows `'unsafe-inline'` and `'unsafe-eval'` in `script-src`

- **Severity:** Medium
- **Location:** `next.config.ts:31` (and the composed `CSP` constant, `next.config.ts:29-42`)
- **Evidence:**
  ```ts
  // next.config.ts:29-31
  const CSP = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com ${GOOGLE_ADS_SCRIPT}`,
    ...
  ```
- **Impact:** `'unsafe-inline'` and `'unsafe-eval'` are exactly the two directives the reference guidance calls out as "loosening CSP as a fix" (NEXT-CSP-001). With both present, CSP provides essentially no defense-in-depth against script injection — any successful HTML/attribute injection can execute inline `<script>` or use `eval`, which the policy would otherwise block. The one `dangerouslySetInnerHTML` in the codebase (`app/layout.tsx:142`, the GTM/consent bootstrap) is a static, hard-coded template string with no user data interpolated, so it is not itself exploitable — but the CSP as configured would not contain an XSS elsewhere in the app either.
- **Fix:** Move to a nonce-based CSP (Next.js's documented pattern: generate a per-request nonce in `proxy.ts`, thread it through `<script nonce>` tags, and set `script-src 'self' 'nonce-<value>' <ad/captcha hosts>` instead of `'unsafe-inline' 'unsafe-eval'`). This requires inventorying any code that currently relies on inline scripts or `eval`-like APIs (check third-party ad/analytics snippets first).
- **Mitigation:** If a full nonce migration is not immediately feasible, at least drop `'unsafe-eval'` (rarely needed unless a library actually calls `eval`/`new Function`) as a low-risk first step.
- **False positive notes:** Some third-party ad-tech scripts (Google/AdSense, loaded per `GOOGLE_ADS_SCRIPT`, `next.config.ts:13-19`) are known to require `unsafe-inline` in certain integration modes — verify whether the currently-loaded ad snippets actually need it before removing it, or scope it with hashes/nonces instead of a blanket allowance.

### Finding 5 — `POST /api/auth/reset-password` has no rate limiting

- **Severity:** Medium
- **Location:** `app/api/auth/reset-password/route.ts:1-44` (entire file — no `checkRateLimit` import, unlike its sibling `forgot-password/route.ts`)
- **Evidence:** The route accepts `{ token, password }` and performs `prisma.user.findFirst({ where: { passwordResetToken: tokenHash, passwordResetExpires: { gt: new Date() } } })` (`reset-password/route.ts:16-22`) with no throttle on attempts.
- **Impact:** Practical exploitability is low today because the token is 256 bits of `randomBytes(32)` (`forgot-password/route.ts:31`) and hashed with SHA-256 before storage, so online brute-forcing 2²⁵⁶ possibilities is not currently feasible. This is nonetheless a real gap in defense-in-depth and an inconsistency with the rest of the auth surface (every other token/code verification endpoint in the app — `verify-email`, `profile/email/verify` — does rate-limit), and it removes a safety net if the token generation is ever weakened in the future.
- **Fix:** Add the same `createRateLimitStore`/`checkRateLimit` pattern already used in `forgot-password/route.ts:8-16` to this route, keyed by IP and/or token prefix.
- **Mitigation:** None needed beyond the fix; the risk is already low.
- **False positive notes:** None — this is a straightforward consistency/defense-in-depth gap, not a currently-exploitable path.

### Finding 6 — Ad-reward currency is granted purely on client request, with no server-side proof an ad was shown

- **Severity:** Medium
- **Location:** `app/api/ads/claim/route.ts:21-84`
- **Evidence:** The handler validates session, ban status, daily tier ordering (`tiersClaimed`), and a 10-minute cooldown between tiers (lines 44-55), but never calls out to an ad-network SDK or verifies any server-side ad-completion callback/token before crediting `coins`/`gems` (lines 57-65). Any authenticated, non-banned user can call this endpoint directly (e.g. via `curl`/devtools) three times per UTC day without ever loading an ad.
- **Impact:** Bounded but real economy inflation — up to 200 coins + 20 gems per account per day (`COIN_REWARDS`/`GEM_REWARDS`, lines 6-7) can be minted with zero ad impressions, and the abuse scales with the number of accounts an attacker controls (compounding with account-creation abuse if registration/CAPTCHA is ever bypassed).
- **Fix:** Verify ad completion server-side — either via the ad network's server-to-server reward callback/verification API (most rewarded-ad SDKs, including AdSense's, offer one), or via a signed, short-lived, single-use token minted by the ad SDK's client callback and validated here.
- **Mitigation:** If a full server-side verification integration isn't immediately available, at minimum add a per-IP rate limit alongside the existing per-user cooldown, and monitor `AdReward` creation rates for anomalies.
- **False positive notes:** If the ad SDK enforces reward-eligibility entirely client-side by design and the daily caps are considered an acceptable ceiling on abuse, this may be an accepted business-risk trade-off rather than a bug — worth confirming intent with product/game-design ownership.

### Finding 7 — Admin re-authentication endpoints do not rate-limit password attempts

- **Severity:** Medium
- **Location:** `app/api/admin/shop-reset/route.ts:6-21`, `app/api/admin/season-reset/route.ts:7-29`
- **Evidence:**
  ```ts
  // app/api/admin/shop-reset/route.ts:15-21
  const adminUser = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { passwordHash: true } })
  if (!adminUser || !(await bcrypt.compare(body.password, adminUser.passwordHash))) {
    return NextResponse.json({ error: 'Nieprawidłowe hasło' }, { status: 403 })
  }
  ```
  Both destructive admin actions correctly require the admin to re-enter their own password as a step-up check — a good pattern — but neither call site is rate-limited, so the check can be probed at whatever rate `bcrypt.compare` throughput allows.
- **Impact:** This requires an attacker to already hold a valid admin session (cookie theft, XSS, or a shared/leaked session), so it is not independently exploitable — but once that precondition is met, the lack of throttling turns a step-up re-auth control into a brute-forceable one, weakening what is meant to be a second factor of protection for the most destructive actions in the app (season reset, shop reset).
- **Fix:** Apply `checkRateLimit` (keyed by admin user id) to both routes, matching the pattern used elsewhere for sensitive verification codes.
- **Mitigation:** Short session lifetimes and prompt session invalidation on suspected compromise reduce the exposure window in the meantime.
- **False positive notes:** Low real-world exploitability given the session-compromise precondition; included because it directly undermines a step-up-auth control that exists specifically to gate irreversible actions.

---

## Low

### Finding 8 — `next-auth` is pinned to a pre-release beta version

- **Severity:** Low
- **Location:** `package.json:41` — `"next-auth": "^5.0.0-beta.30"`
- **Evidence:** The auth library underpinning session management, JWT handling, and the Credentials provider is a beta release, not a stable/GA version.
- **Impact:** Beta releases can carry unpatched bugs (including security-relevant ones) and may receive security fixes on a less predictable cadence than a stable major release line.
- **Fix:** Track NextAuth's (Auth.js) v5 stable release and upgrade once available; in the meantime, monitor the project's advisories/changelog closely for this dependency specifically.
- **False positive notes:** NextAuth v5 has been in beta for an extended period and is widely deployed in production by other projects; this is a hygiene note rather than a known active vulnerability.

### Finding 9 — Admin script-generation routes shell out to `npx` (defense-in-depth note, not currently exploitable)

- **Severity:** Low
- **Location:** `app/api/admin/seed/route.ts:45-49`, `app/api/admin/puzzle/route.ts:49-53`
- **Evidence:**
  ```ts
  // app/api/admin/seed/route.ts:45-49
  const { stdout, stderr } = await exec('npx', ['tsx', TARGETS[target]], {
    env: process.env, cwd: process.cwd(), maxBuffer: 8 * 1024 * 1024,
  })
  ```
  Both routes are `requireAdmin()`-gated (`seed/route.ts:27`, `puzzle/route.ts:34`) and their arguments come from zod-validated, closed inputs (`z.enum([...])` for the seed target; a `\d{4}-\d{2}-\d{2}` date regex, a bounded integer, and a boolean for the puzzle generator) — `execFile`/`promisify(execFile)` also does not invoke a shell, so there is no realistic command-injection path today.
- **Impact:** None currently, given the admin gate and the constrained argument set. Flagged only because shelling out to an external interpreter from a request handler is a pattern worth keeping under review — a future edit that adds a free-form string into `args` (e.g. an admin-supplied filename or script name) would reintroduce OS command injection risk (NEXT-INJECT-002).
- **Fix:** No change required now. If these routes are extended, keep arguments passed as array elements (never string-concatenated into a single command), keep `shell` unset/false, and keep validating every argument with zod before it reaches `execFile`.
- **False positive notes:** This is a forward-looking hardening note, not an active finding.

### Finding 10 — No account lockout / step-up challenge after repeated failed logins (compounds Finding 1)

- **Severity:** Low (tracked separately from Finding 1's core rate-limiting gap)
- **Location:** `lib/auth.ts:15-37`
- **Evidence:** Beyond the missing rate limit itself (Finding 1), there is also no account-level lockout counter, no email notification on repeated failures, and no adaptive CAPTCHA challenge after N failures — so even a future basic IP rate limit would not, by itself, stop a slow, distributed brute-force attempt.
- **Impact:** Compounds Finding 1: closing the rate-limit gap alone still leaves accounts open to low-and-slow credential stuffing from many source IPs.
- **Fix:** Once basic rate limiting is added (Finding 1), layer in a per-account failed-attempt counter (e.g. temporarily lock or CAPTCHA-gate an account after 10 consecutive failures within a window, resetting on success), independent of the caller's IP.
- **False positive notes:** None — this is a natural follow-on to Finding 1, listed separately because it requires a different mechanism (per-account state, not per-IP).

---

## Notable Positive Observations

Documented here for completeness, since they were the most likely places to find issues and did not:

- **Server-authoritative game scoring:** `app/api/game/guess/route.ts`, `app/api/game/finish/route.ts`, and the socket-based versus flow (`lib/socket.ts` `applyGuess`/`resolveRound`) never trust client-submitted scores or coordinates for reward calculation — only the panorama's true coordinates (fetched server-side) and validated guess coordinates (`isValidCoord`, `lib/socket.ts:260-262`) feed `calculateRoundScore`.
- **Idempotent, transactional currency grants:** every currency-mutating route reviewed (`shop/buy`, `boost/activate`, `chests/open`, `ads/claim`, `codes/redeem`, `game/finish`, `lib/socket.ts` `settleBotMatch`/`finishGame`) wraps balance changes in `prisma.$transaction`, several using `updateMany` with a `{ gte: price }` guard to prevent race-condition overdrafts (e.g. `shop/buy/route.ts:93-97`).
- **Consistent admin/moderator authorization:** every route under `app/api/admin/**` and `app/api/moderate/**` calls `requireAdmin()`/`requireAdminOrMod()` (or, in `admin/migrate-levels/route.ts:8-11`, an equivalent direct `session.user.isAdmin` check) before doing anything — no route was found missing this gate.
- **Safe email templating:** `lib/email.ts` and `app/api/admin/send-email/route.ts:27-33` HTML-escape user-supplied body text and strip CR/LF from the subject line before handing it to the mail API, preventing header injection.
- **Open-redirect–safe login flow:** `app/(auth)/login/page.tsx:70-73` explicitly rejects protocol-relative (`//`) and non-relative `callbackUrl` values before redirecting.
- **No secrets in the client bundle:** the only `NEXT_PUBLIC_*` variables found (`lib/adSlots.ts:39-44`, `lib/siteUrl.ts:24`) are non-sensitive (ad slot IDs, public site origin); `.env*` is correctly git-ignored (`.gitignore`) and no `.env` files are tracked in the repository.
- **Server/client boundary respected:** no server-only modules (Prisma client, `lib/s3.ts`, `lib/auth.ts`) were found imported from a `"use client"` file.
- **Parameterized data access throughout:** no string-concatenated SQL was found; the few `prisma.$queryRaw` uses (e.g. `lib/socket.ts:387-389`, random panorama selection) use tagged-template parameter interpolation, and all other access goes through the Prisma client API.

---

## Finding Index

| ID | Severity | Title |
|----|----------|-------|
| 1 | Critical | No rate limiting/lockout/CAPTCHA on login |
| 2 | High | Redeem codes brute-forceable (weak RNG + no rate limit) |
| 3 | High | Rate limiting keyed on spoofable `X-Forwarded-For` |
| 4 | Medium | CSP allows `unsafe-inline`/`unsafe-eval` in `script-src` |
| 5 | Medium | No rate limiting on `reset-password` |
| 6 | Medium | Ad rewards granted with no server-side ad verification |
| 7 | Medium | Admin re-auth password checks not rate-limited |
| 8 | Low | `next-auth` pinned to a beta release |
| 9 | Low | Admin routes shell out to `npx` (currently safe; keep constrained) |
| 10 | Low | No account-level lockout after repeated failed logins |
