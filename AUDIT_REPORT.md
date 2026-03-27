# GórkaGuesser — Audit Report

**Audited:** Original codebase at `gorkaguesser/` (CRA + Express.js, JS)
**Date:** 2026-03-25
**Auditor:** Claude Code (Anthropic)

---

## Executive Summary

The original GórkaGuesser codebase is a functional prototype with serious security vulnerabilities, significant architectural debt, and broken core features. The most critical flaw — client-side score computation — makes the leaderboard trivially manipulable. Three additional issues (CORS wildcard, unauthenticated Socket.io, no input validation range checks) compound the security posture. The panorama viewer has vertical rotation intentionally disabled, which is a fundamental UX breakage for a 360° viewer. The codebase consists of four files each exceeding 1,000 lines with no modularity.

---

## Critical Vulnerabilities

### CV-1: Client-Side Score Computation
**Severity:** Critical
**File:** `src/pages/Game.js`
**Lines:** `calculateScore()`, `calculateDistance()`

The entire score calculation runs in the browser. The server endpoint `POST /api/user/add-coins` accepts `coins_earned` directly from the client with no server-side verification. Any user can POST an arbitrary score to instantly top the leaderboard.

**Proof of concept:**
```bash
curl -X POST /api/user/add-coins \
  -H "Authorization: Bearer <token>" \
  -d '{"coins_earned": 999999}'
```

**Fix:** Move all score logic to the server. The server must own the correct panorama coordinates and compute the score from raw guess coordinates.

---

### CV-2: CORS Wildcard
**Severity:** Critical
**File:** `backend/server.js`, line 53
**Code:** `app.use(cors())`

No origin restriction allows any website to make credentialed requests to the API.

---

### CV-3: Unauthenticated Socket.io
**Severity:** Critical
**File:** `backend/server.js`

Socket.io middleware was mentioned in `PROJECT_OVERVIEW.md` as added but the versus mode allows any client to join rooms and submit scores with an arbitrary username string. No session binding.

---

### CV-4: Password Reset Token Logged
**Severity:** High
**File:** `backend/server.js`
**Code:** `console.log(resetToken)`

Password reset tokens are written to application logs. On a shared server this exposes password reset capability to anyone with log access.

---

## Major Issues

### MA-1: Vertical Panorama Rotation Disabled
**File:** `src/pages/Game.js`, line 253
**Code:** `// No vertical rotation - locked`

The Three.js sphere viewer deliberately prevents looking up or down. This is a core feature breakage — a 360° photo that only allows 360° horizontal rotation is not spherical.

---

### MA-2: Game State Not Server-Authoritative
The server does not track which panorama a session is currently viewing. After each round, the client fetches a new random panorama independently. Nothing prevents a client from submitting coordinates for a different panorama than the one they were shown.

---

### MA-3: No Frontend Route Protection
`/admin` is accessible without authentication at the React Router level. The backend does check the JWT, but this relies entirely on API-level checks. A user can navigate to `/admin` and see the admin UI.

---

### MA-4: Admin Check Via Client-Provided JWT Payload
The admin flag `user.is_admin` comes from the JWT payload, which is signed but could be forged if `JWT_SECRET` is weak. No secondary database lookup validates admin status server-side on protected routes.

---

### MA-5: No Game Round Storage
The `game_results` table stores only a total score per game with no per-round breakdown. There is no way to audit scores, detect cheating patterns, or build meaningful per-panorama difficulty statistics.

---

## Minor Issues

| ID | Description |
|----|-------------|
| MI-1 | Monolithic files: `server.js` 1,530 lines, `Game.js` 1,029 lines, `Versus.js` 1,045 lines, `Home.js` 788 lines |
| MI-2 | Duplicate `experience`/`xp` columns in users table — same data stored twice |
| MI-3 | Only `floor_1.png` exists in `/public/maps/` but code references up to 4 floors |
| MI-4 | Magic numbers throughout: `5` rounds, `500` px max distance, `100 * 1.5^(level-1)` XP |
| MI-5 | No React error boundaries — any uncaught error crashes the entire page |
| MI-6 | `react-scripts` (CRA) is in maintenance-mode since 2022 |
| MI-7 | Inline styles object at line 451+ — unmaintainable |
| MI-8 | `console.log` used for debugging including sensitive data |
| MI-9 | No `alt` text on any images — WCAG accessibility failure |
| MI-10 | No loading state for panorama texture — shows solid blue sphere for several seconds |
| MI-11 | No touch/pinch support on panorama or floor plan map |
| MI-12 | No error handling for panorama file not found |

---

## Architecture Assessment

| Concern | Rating | Notes |
|---------|--------|-------|
| Security | ⛔ Fail | Client score, CORS wildcard, unauth Socket.io |
| Data integrity | ⛔ Fail | No round-level records, no score verification |
| Modularity | ⚠ Poor | 4 files > 1,000 lines, no separation of concerns |
| Type safety | ⚠ Poor | Pure JavaScript throughout |
| Performance | ⚠ Poor | CRA (slow cold start), no code splitting, no SSR |
| Accessibility | ⚠ Poor | No alt text, no keyboard navigation |
| Mobile UX | ⚠ Poor | No touch support on core game interactions |
| Testability | ⛔ Fail | Zero tests |

---

## Conclusion

The codebase requires a ground-up rewrite rather than incremental patching. The client-side score vulnerability cannot be fixed without restructuring the game flow to be server-authoritative. That structural change cascades through the entire frontend/backend contract. Additionally, the CRA + Express + SQLite3 stack has been superseded by better-integrated alternatives that solve most of the architectural issues by default.
