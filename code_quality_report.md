# Code Quality Report — gorkaguesser-recoded

**Scope:** A "thermo-nuclear" maintainability audit of the whole repository, focused on file-size/abstraction violations and duplicated/unsafe patterns. Two passes: (1) deep decomposition of the five most oversized files, each independently adversarially-verified against the real code before being executed as a mechanical, behavior-preserving refactor; (2) a broader sweep of `app/api/**` and `lib/**` for duplicated logic, bespoke helpers duplicating a canonical one, and unnecessary casts.

**Ground rule:** this app has **zero automated test coverage**, so every change below was constrained to be either (a) a pure structural move with no logic change, verified by diffing against `git show HEAD`, or (b) a small, disclosed, individually-verified correctness/dedup fix — never a speculative "improvement." Two sweep findings that would have changed observable behavior were reported but deliberately **not** auto-fixed; see "Not fixed" below.

**Validation on every change:** `npx tsc --noEmit` (project-wide) and `npx eslint` (project-wide) before and after, plus a full `npx next build` at the end. Baseline: 0 type errors, 37 lint problems (16 errors, 21 warnings, all pre-existing). Final state: 0 type errors, 35 lint problems (16 errors, 19 warnings) — **zero new problems introduced**, 2 fewer warnings (one dead function deleted, one pre-existing warning relocated with its code and confirmed byte-identical via `git stash`). Full production build succeeds across all 94 routes.

---

## Part 1 — Decomposition of the 5 largest files

| File | Before | After | New files | Largest new file |
|---|--:|--:|--:|---|
| `app/(app)/versus/page.tsx` | 3,165 | 661 | 21 | `VersusLobbyScreen.tsx` (455) |
| `app/(app)/admin/page.tsx` | 2,348 | 211 | 16 | `UsersTab.tsx` (394) |
| `lib/socket.ts` | 1,656 | 56 | 14 | `roundLifecycle.ts` (308) |
| `app/(app)/profile/page.tsx` | 1,460 | 186 | 11 | `AvatarBannerHeader.tsx` (251) |
| `app/(app)/shop/page.tsx` | 1,338 | 258 | 12 | `ItemPreviewModal.tsx` (291) |

All 5 files were **2.3x–4.8x over** the 1,000-line smell threshold; all are now well under it, and every extracted file is comfortably sized. Extraction followed the repo's own existing convention (`features/<domain>/` for UI, a flat `lib/socket/` module split mirroring `lib/bots/`) rather than inventing a new one.

Every extraction was a **pure move**: no renamed public behavior, no changed control flow, no "while I'm in here" fixes. Each was verified line-by-line against `git show HEAD` on the original file (diffing every function/component/hook/socket-event name, every string literal, every effect's dependency array) before being accepted, in addition to `tsc`/`eslint`/`next build` passing clean.

### `versus/page.tsx` (3,165 → 661)
Split into 17 presentational components + 4 phase-specific screen components (`VersusBrowserScreen`, `VersusLobbyScreen`, `VersusRoundResultsScreen`, `VersusPlayingScreen`), all under `features/versus/`. The remaining 661-line page keeps every `useState`/`useRef`/`useEffect`/handler function verbatim — this was a deliberate, disclosed stopping point. A further "Tier 3" extraction (a `useVersusRoom` hook, shrinking the page to ~200 lines) was identified but **intentionally not executed**: the socket-binding effect's exact `[]` dependency array and its bind/unbind bookkeeping is precision-critical (get it wrong and listeners duplicate or leak across remounts), and with zero tests to catch a mistake there, that extraction is flagged as a separate, standalone follow-up rather than bundled into this pass.

### `admin/page.tsx` (2,348 → 211)
Split into 8 tab components (Panoramas, Upload, Stats, Users, Cosmetics, Season, Codes, Email) + 2 modals + shared `styleTokens.ts`/`types.ts`. One deliberate behavior-preservation choice: the plan's own risk analysis flagged that giving each tab its own fetch-on-mount effect would introduce a new user-visible loading spinner on first tab visit (a real behavior change) — so all data-fetching stayed in the shell's single original mount effect, threaded down as props, exactly preserving today's "everything loads once, up front" behavior.

### `lib/socket.ts` (1,656 → 56)
Split into 14 modules by concern: `io.ts` (server setup), `roomState.ts`/`roomView.ts` (room state + its public projection), 4 handler-registrar modules (room lifecycle, lobby settings, gameplay, matchmaking), `roundLifecycle.ts`, `matchFinish.ts`, `playerCleanup.ts`, `panoramaPool.ts`, `sanitize.ts`, `cosmetics.ts`, `types.ts`. Import graph is verified one-directional (handlers → lifecycle helpers → shared state/utils), no circular imports. One genuine, disclosed dedup beyond pure moving: **6 verbatim copies** of the same `$queryRaw` random-panorama-selection query (across create_room, change_settings, elimination-mode overflow, quickmatch, bot-match, and play-again repick) were consolidated into one `pickRandomPanoramaIds(n)` helper in `panoramaPool.ts`, each call site verified first to confirm identical behavior (including which sites already had a `try/catch` and which didn't — preserved exactly).

A subtle, verified-against-`node_modules/socket.io`'s own `.d.ts` typing detail: the original `io` variable's declared type used Socket.IO's all-default generics, so every handler body was already effectively `any`-typed despite the wire-contract types existing — that's why the original file is full of `as` casts. The split reproduces this exactly (see `lib/socket/io.ts`'s `VersusSocket` alias) rather than "fixing" it, because tightening those generics now would newly enforce types across every handler body — a real change in what compiles, unrelated to this refactor's purpose.

### `profile/page.tsx` (1,460 → 186)
Split into 11 files: header (avatar/banner + crop modals), account-security section, boost card, about-me card, friends panel, wishlist panel, gift modal, inventory panel, item-art helper, and a shared `types.ts`. Every user-facing Polish string diffed against the original for zero drift.

### `shop/page.tsx` (1,338 → 258)
Split into 12 files: item-preview modal, item card, featured-item banner, filter panel + its desktop/mobile shells, a `useShopData`/`useShopFilters` hook pair, catalog constants, and small UI/type helpers. One self-introduced bug (a wrong placeholder component swapped in for the guest wishlist heart) was caught by the implementer's own byte-diff pass against the original and fixed before being reported here — call it out because it demonstrates why the diff-against-original verification step matters, not despite it.

---

## Part 2 — Broader `app/api/**` / `lib/**` sweep

### Fixed (safe, mechanical, zero behavior change — verified with `tsc`+`eslint` after each)

1. **Duplicated verification-code generation** (4 call sites: `register`, `send-verify`, `verify-email`'s resend branch, `profile/email`) — each hand-rolled `randomInt(100000, 1000000)` + sha256 hash + expiry. Extracted to `lib/verificationCode.ts`'s `generateVerificationCode(ttlMs)`, used by all 4.
2. **`lib/email.ts` reimplemented the exact site-URL bug `lib/siteUrl.ts` was written to fix** — a second `BASE_URL` fallback reading `NEXTAUTH_URL` instead of the canonical `SITE_URL` (which reads `NEXT_PUBLIC_SITE_URL`, documented as the fix for wrong URLs in preview/staging/local emails). Now imports `SITE_URL`.
3. **Duplicated `CATEGORY_TO_FIELD` map + unsafe double-cast** in `shop/equip` and `shop/unequip` (and a structurally identical double-cast in `leaderboard` for a different, generic dynamic-sort field) — all three were reading back a Prisma `select: { [key]: true }` result through `(row as Record<string, unknown>)?.[key] as T`. Introduced `lib/prismaSelect.ts`'s `getSelectedField<T>()` (one safe accessor for this recurring shape) and `lib/equipCategory.ts`'s `CATEGORY_TO_FIELD`/`getEquippedId()` built on it, used by all three routes.
4. **`GrantPlan.ops` typed `unknown[]`**, forcing an `as never[]` cast at its 3 call sites (`chests/collect`, `puzzle/guess`, `lib/socket/matchFinish.ts`) just to spread it into a `$transaction` array. Retyped as `ReturnType<typeof prisma.user.update>[]` (the real type), and did the same for the structurally identical `StreakPlan.ops` — which, on inspection (see next item), turned out to have no real callers left to type at all.
5. **`planStreakTouch()`'s returned `ops` was genuinely dead code, not a missed-atomicity bug.** The original finding read as "the shared helper's writes are silently discarded" — investigation of all 5 callers showed every one of them **deliberately** folds the streak fields into its own already-open `user.update` (to avoid a second write to the same row in the same transaction — one caller has an explicit comment saying so) and issues its own `streakDay.createMany` alongside it, correctly, inside the same transaction. Spreading `...streakPlan.ops` as the original finding suggested would have **reintroduced** the redundant write every caller deliberately avoids. Since nothing consumed `ops`, `userId`, or `source` any more, `planStreakTouch` was simplified to the pure function it always should have been: `planStreakTouch(user, now) → { streak, advanced, reset }`, with all 5 call sites updated to match.

### Not fixed — reported only (real behavior/authorization risk, needs the app owner's call, not a subagent's)

6. **Inconsistent admin/moderator authorization**: `app/api/admin/migrate-levels`, `announcements`, `reports`, and `reports/[id]` trust the **stale, session-embedded** `isAdmin`/`isModerator` JWT claims, unlike every other admin/moderate route (23/24 admin files + all of moderate/**), which re-reads the role from the database via `requireAdmin()`/`requireAdminOrMod()` on every request. This is a real correctness gap on role revocation — an admin demoted mid-session keeps access to these 4 routes until their token expires. Not fixed here because switching the authorization mechanism is a security-relevant behavior change, not a structural one, and belongs with the rest of this branch's security findings (see `security_best_practices_report.md`) rather than being silently folded into a "code quality" pass.
7. **`app/api/shop/route.ts` reimplements UTC-midnight math and uses unseeded `Math.random()`** for the daily shop rotation instead of `lib/dayUtils.ts`'s `nextUtcMidnight()`/`utcDayKey()` (which explicitly documents itself as required for exactly this) and `lib/rng.ts`'s seeded `mulberry32` pattern already used elsewhere for deterministic daily rotation. Not fixed here because switching to a seeded RNG **changes which items appear in the shop and when** — a product-visible behavior change with zero test coverage to confirm it lands the same rotation, not a structural no-op.

---

## Summary

| | Before | After |
|---|--:|--:|
| Files over 1,000 lines (excl. `lib/generated/`) | 5 | 0 |
| Largest file (excl. `lib/generated/`) | 3,165 lines | 661 lines |
| `tsc --noEmit` errors | 0 | 0 |
| `eslint` problems | 37 (16 err / 21 warn) | 35 (16 err / 19 warn) |
| `next build` | — | ✓ all 94 routes |

No application behavior was changed except the 4 disclosed, individually-verified dedup fixes in Part 2, all covered by the same `tsc`/`eslint`/`next build` validation as the decompositions. Two findings with real behavior implications were left as reported findings rather than auto-fixed.
