# GórkaGuesser — Rewrite Plan

## Motivation

The original codebase had a critical security flaw (client-side score computation), broken core UX (vertical panorama rotation disabled), and architectural debt that made incremental fixes impractical. A ground-up rewrite was chosen.

---

## Tech Stack Decisions

### Next.js 16 (App Router) — not Vercel-hosted

Socket.io requires persistent TCP connections. Vercel serverless functions don't support long-lived connections without workarounds. We keep the VPS (nginx + PM2/Node) deployment and run a custom HTTP server (`server.ts`) that boots Next.js and attaches Socket.io.

### Prisma 7 + SQLite

Same database file format as original — no migration friction. Prisma's type-safe query layer replaces raw SQLite3 callbacks. Prisma 7 uses a WASM-based query compiler with explicit database adapters (`@prisma/adapter-better-sqlite3`).

### NextAuth v5 (Auth.js)

Replaces hand-rolled JWT in localStorage. Session stored in HTTP-only cookie. Credentials provider with bcrypt password verification.

### @photo-sphere-viewer/core v5

Replaces the broken Three.js custom equirectangular viewer. Supports full spherical navigation (horizontal + vertical), pinch-zoom on mobile, built-in loading spinner, ARIA keyboard navigation. Reduces viewer code from ~200 lines to ~20 lines.

### Zod v4

Input validation on every API route before any database operation. Shared schema definitions for related endpoints.

---

## Architecture: Server-Authoritative Game Flow

The core security fix changes the game flow from:

```
OLD (insecure):
client → picks random panorama → shows to user → user guesses
→ client computes score → POSTs score to server
```

to:

```
NEW (secure):
POST /api/game/start → server picks panoramas, stores session
→ returns panoramaPath only (no coordinates)
→ user guesses → POST /api/game/guess (x, y, floor)
→ server fetches correct coords from DB → computes score
→ returns {score, distance, correctX, correctY, correctFloor}
```

Panorama coordinates are never in the browser until after the guess is submitted.

---

## Key Breaking Changes Encountered

During implementation, several dependencies had breaking changes vs. their documented APIs:

| Package | Version | Breaking Change |
|---------|---------|----------------|
| Next.js | 16.2.1 | `middleware.ts` → `proxy.ts`, exported as `proxy()` |
| Next.js | 16.2.1 | `cookies()`, `headers()`, `params`, `searchParams` fully async |
| Prisma | 7.5.0 | `url` removed from `schema.prisma` datasource; goes in `prisma.config.ts` |
| Prisma | 7.5.0 | Requires explicit DB adapter at runtime (WASM query compiler) |
| Zod | 4.x | `.error.errors[]` → `.error.issues[]` |
| next-auth | 5.0.0-beta.30 | JWT augmentation via `@auth/core/jwt` (nested dep, not directly resolvable) |
| @prisma/adapter-better-sqlite3 | 7.5.0 | Takes `{url: string}` config, not a Database instance |

---

## File Map

```
server.ts                          Custom server: Next.js + Socket.io
proxy.ts                           Route protection (renamed from middleware.ts)
prisma/schema.prisma               8-model schema
prisma/seed.ts                     Admin + panoramas + shop + rewards
lib/prisma.ts                      Prisma singleton with better-sqlite3 adapter
lib/auth.ts                        NextAuth credentials provider
lib/socket.ts                      Socket.io server (rooms, scoring, chat)
lib/scoreUtils.ts                  calculateRoundScore() — server only
lib/levelUtils.ts                  xpForLevel(), xpProgress(), handleLevelUp()
lib/constants.ts                   ROUNDS_PER_GAME, MAX_ROUND_SCORE, FLOORS[]
app/api/game/start/route.ts        Create session, pick panoramas server-side
app/api/game/guess/route.ts        Accept guess, compute score server-side
app/api/game/finish/route.ts       Award coins/XP, handle level-up
app/api/leaderboard/route.ts       Paginated leaderboard + caller's rank
app/api/profile/route.ts           GET/PUT profile
app/api/profile/avatar/route.ts    Multipart avatar upload
app/api/profile/password/route.ts  Password change
app/api/shop/route.ts              Shop items list
app/api/shop/buy/route.ts          Purchase with coin/gem check
app/api/level-rewards/route.ts     GET rewards + POST claim
app/api/admin/panoramas/route.ts   GET list + POST upload
app/api/admin/panoramas/[id]/route.ts  PUT update + DELETE (soft)
app/api/admin/stats/route.ts       Aggregate stats
features/game/PanoramaViewer.tsx   react-photo-sphere-viewer wrapper
features/game/FloorPlanMap.tsx     Multi-floor pan/zoom/click map
features/game/useGameStore.ts      Zustand game state machine
```

---

## Scope Preserved from Original

All original features survived into the rewrite:
- Solo game (5 rounds, panorama + map)
- Versus multiplayer (rooms, ready system, real-time)
- Economy (coins, gems, level, XP)
- Shop (cosmetics, boosts)
- Level rewards
- Leaderboard
- Admin panel (panorama management)
- Profile (bio, socials, avatar)
