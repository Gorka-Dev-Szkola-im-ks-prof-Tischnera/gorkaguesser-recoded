# Changelog

## [1.4.0] — 2026-05-08

### Added
- **Display names (nicknames)** — every account now has a separate public display name and a permanent login tag. The display name appears everywhere (leaderboard, versus, profiles, search, friend list); the tag (`@username`) is only shown on your own profile. Display names can be changed at any time from profile settings; tags are immutable. Existing accounts automatically received their tag as their initial display name.
- **Display name on registration** — the registration form now asks for both a Tag (login credential, permanent) and a Display Name (public nickname, changeable), with clear Polish labels explaining the difference.
- **Search by display name** — user search now matches both the tag and the display name.

### Fixed
- **Bot verification (Cloudflare Turnstile)** — the CAPTCHA widget now renders correctly on the registration and login pages in production. The build argument `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is now properly forwarded to the Docker build step so the widget key is baked into the JS bundle.

## [1.3.1] — 2026-04-27

### Added
- **Email grace period** — unverified users can now log in and play for 3 days; a banner below the navbar shows days remaining with inline options to verify email or change email without leaving the page
- **Inline verification in banner** — clicking "Wyślij kod" sends a 6-digit code and reveals an OTP input row directly in the banner; on success the page refreshes automatically
- **Inline email change in banner** — "Zmień e-mail" enters a new address inline, sends a code to the new address, then confirms it — all without navigating away
- **Soft-lock page `/verify-required`** — after the 3-day grace period expires, users are redirected to a dedicated page where they can only verify email, change email, log out, or contact support
- **`POST /api/auth/send-verify`** — authenticated endpoint for sending a verification code to the logged-in user's email; rate-limited to one send per 58 seconds

### Changed
- Login is no longer blocked for unverified accounts — the verification gate moved to a persistent banner and soft-lock rather than a hard auth block
- Proxy DB query consolidated: `isBanned`, `emailVerified`, and `createdAt` fetched in one round-trip instead of two separate queries

### Fixed
- Registration no longer leaves users stranded at the login page with a code and nowhere to enter it

## [1.3.0] — 2026-04-27

### Added
- **Custom domain** — the game is now served at **gorkaguesser.pl** with transactional emails sent from `noreply@gorkaguesser.pl` via Resend SMTP
- **Email verification on registration** — new accounts must verify their email with a 6-digit code before logging in; code is sent automatically after registration and the user is redirected to a dedicated OTP page with auto-advance inputs, paste support, and a 60-second resend cooldown
- **Login guard for unverified accounts** — login is blocked for unverified users with an actionable error toast linking directly to the verify page
- **Code-based email change** — changing your email in profile settings now sends a 6-digit code to the new address instead of a link; the profile page shows an inline code-entry step without leaving the page
- **Admin email composer** — new *Email* tab in the admin panel with a full compose form: recipient field with live user search (filter by username or email), subject, body (up to 10 000 chars), quick-fill templates (support reply, warning, update announcement), and a branded HTML email using the GórkaGuesser dark theme
- **Admin mass-notify** — *Powiadom wszystkich o weryfikacji e-mail* button in the Users tab sends an in-app notification and email blast to every account, asking users to update fake emails before the next update; shows count of notifications and emails sent
- **Professional email templates** — all transactional emails (password reset, email verification, email change) redesigned with a dark-card layout, coloured accent bar per type, icon badge, prominent CTA, and branded footer; verification emails display the 6-digit code as large individual digit boxes

### Changed
- Password reset email uses an indigo accent; email change confirmation uses cyan; email verification uses indigo; admin mass-notify uses violet — colour distinguishes action type at a glance
- Email change helper text updated from "a link will be sent" to "a 6-digit code will be sent"
- Login error message updated to mention email verification as a possible reason for login failure

### Fixed
- `useSearchParams()` on `/verify-email` page wrapped in `<Suspense>` boundary — fixes Next.js 16 prerender build error

## [1.2.1] — 2026-04-25

### Added
- **Precyzja** modifier — tightens the 500-point perfect-score radius from 30 px to 15 px (+20% XP & coins)
- Map guess margin of error raised to 30 px radius (up from 15 px) — easier to land a perfect 500

### Fixed
- Multi-floor panoramas (e.g. Panorama 49 floor 4/5): guessing a valid alternate floor no longer returns "wrong floor" — `validFloors` data was parsed but never passed to the scoring function

## [1.2.0] — 2026-04-25

### Added
- Redesigned game HUD, round results overlay, and summary screen
- Versus lobby redesigned with 3-column layout; player avatar, frame, and title visible in lobby, HUD, and round results
- Shareable versus lobby links with guest access (no account required to join)
- Auto-redirect logged-in users from invite link directly into the room
- Banner crop modal with blurred background fill; GIF crop support for avatars
- Open Graph meta tags with purple theme-color for Discord embed previews
- Synchronised panorama starting rotation across all Versus players
- Space bar shortcut to submit a guess

### Changed
- Custom domain **gorkaguesser.pl** replaces the Railway URL — the game is now accessible at a proper address
- `/discord` redirects to the Discord server (discord.gg/8ZwGyV73E8)
- Versus HUD layout applied to solo and guest game modes
- Improved Versus results map with clearer distance pins
- Optimised server resource usage to stay within Railway $5/month budget

### Fixed
- Username displayed as "Gracz" on join via invite link — guest nickname system reworked
- Versus: HP display, live leaderboard, last-round results, and panorama desync
- 6 simultaneous bugs: profile pictures, Na Żywo score, mobile modifiers, map pan/zoom/display
- Mobile UX: map thumbnail, hint collapse, panorama desync, result pins
- Mobile UI: map scale bar, guess stress setting
- Duplicate `bannerBlurBg` identifier in `PublicProfile` interface causing build error
- `Buffer` type mismatch from `sharp` `.toBuffer()` in avatar and banner routes
- OG image URL was relative — fixed to absolute so Discord preview renders correctly
- Invite page moved from `(public)` to `(app)` route group to fix routing conflict

## [1.0.0] — 2026-03-25 (Rewrite)

### Added
- Full rewrite from Create React App + Express.js to Next.js 16 (App Router) + TypeScript
- Server-authoritative game engine: scores computed server-side, panorama coordinates never sent to client until after guess is submitted
- Multi-floor floor plan map with graceful fallback when floor image is missing
- Full spherical 360° panorama viewer (`@photo-sphere-viewer/core`) with touch support, replacing the broken Three.js implementation that had vertical rotation locked
- Real-time Versus multiplayer mode via Socket.io with 60-second guess timeout, room code sharing, and in-room chat
- Per-round game storage (`GameRound` model) enabling full score audit trail and per-panorama difficulty stats
- Admin panel with drag-and-drop panorama coordinate picker (click on floor plan to set x/y)
- Shop system with coin/gem purchases and sale pricing
- Level rewards system with claimable milestone rewards
- Leaderboard with four sort modes (level, score, coins, games)
- Profile page with avatar upload, bio, and social links
- HTTP-only session cookies via NextAuth v5 (replacing JWT in localStorage)
- Zod input validation on all API routes
- Prisma 7 + SQLite for type-safe database access with proper migrations
- `turbopack.root` config to silence workspace root warning

### Changed
- Auth: JWT in localStorage → HTTP-only NextAuth session cookie
- Score: client-side `calculateScore()` → `POST /api/game/guess` server computation
- Panorama viewer: custom Three.js sphere (vertical rotation locked) → `@photo-sphere-viewer/core` (full spherical)
- Database: raw SQLite3 callbacks → Prisma ORM with type-safe queries
- Frontend: CRA (deprecated) → Next.js 16 with Turbopack
- Styling: inline style objects → Tailwind CSS v4 + shadcn/ui components
- CORS: wildcard `cors()` → restricted to `NEXT_PUBLIC_APP_URL`
- Game flow: client-picks-panorama → server-picks-panorama (session-scoped)

### Fixed
- CV-1: Client-side score manipulation — scores now computed server-side
- CV-2: CORS wildcard — restricted to configured `NEXT_PUBLIC_APP_URL`
- CV-3: Unauthenticated Socket.io — versus rooms now use NextAuth session username
- CV-4: Password reset token logged — password change route uses bcrypt compare only, no tokens logged
- MA-1: Vertical panorama rotation disabled — replaced viewer entirely
- MA-2: Non-server-authoritative game state — server owns panorama selection and coordinates
- MA-3: No frontend route protection — `proxy.ts` redirects unauthenticated users
- MA-5: No per-round game storage — `GameRound` records every guess with coordinates, distance, score, and timing
- MI-2: Duplicate `experience`/`xp` columns — single `experience` field in new schema
- MI-3: Missing floor plan images — floor tabs hidden gracefully when image fails to load
- MI-5: No error boundaries — `proxy.ts` handles auth at the edge; component-level error handling via Next.js conventions
- MI-10: No loading state for panorama — Photo Sphere Viewer includes built-in loader spinner

### Removed
- `react-scripts` (CRA) — replaced by Next.js
- Raw SQLite3 callback-style queries
- JWT in localStorage
- Client-side score/distance calculation (`calculateScore`, `calculateDistance` in `Game.js`)
- `xp` column (merged with `experience`)
- Inline CSS style objects
