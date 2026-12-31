# Handoff notes between phases

Written by the coordinator from each phase's agent reports. Read the notes for the areas you touch. Newest phase first.

## 3.1.0 (the redesign of January 2027)

Read `docs/design/design-system.md` first: everything the phases below say about the look (HUD, dock, Gorek, light and dark theme, GG kit, `GG_ART` mascots) is history. Rules that came with it:

- SEASONS: `lib/seasonRoll.ts` starts a season by itself: archive, everybody back to level 1, pass and season points from zero. `prisma/launchSeason.ts` (in `npm start`) seeds "Plan lekcji" when it is missing. A thing with `ShopItem.seasonKey` leaves the shop with its season (`lib/seasonItems.ts`) unless `keepAfterSeason` is set.
- PAYOUTS: XP, coins and gems go through `planGrant` (`lib/grants.ts`), one atomic UPDATE; season, month and year numbers through `periodStatOps` (`lib/periodStats.ts`) in the same transaction. Do not read a level, add to it and write it back.
- SPENDING: `spend()` in `lib/spend.ts` is the only way to take coins and gems: what came from ads leaves first. Only the GorkaCoin uses `spendEarned()`.
- GORKACOIN: `lib/gorkaCoin.ts`. Before an account is deleted by hand, run the SQL in its header, so a waiting coin goes back to its part.
- SCREENS: a page starts with `AppPage`; its styles go to `styles/redesign/app/<area>.css`. Phone and computer are two layouts, and nothing scrolls the page on a computer.
- GUESTS play solo. A Versus room still needs an account: an invite link sends a guest to the sign-in and back to the room.

## Phase 8 (release)

Phase 8 is committed on `claude/friendly-babbage-9cyt5j` on top of phases 0 to 6 ("Phase 8: release"). The Railway test runbook is docs/plan/RAILWAY-TESTING.md; read its sections 3, 9 and 10 before any deploy.

### Legal and consent (8-A)
- REGISTRY: lib/legalRegistry.ts `STORAGE_ENTRIES` lists every cookie, localStorage and sessionStorage key the app writes, with category, lifetime and processor. /cookies, /privacy and /regulamin render from it (app/(public)/_shared/LegalRegistryViews.tsx).
- CHECK: `npm run legal:check` (scripts/checkLegal.ts) fails when the code writes a key the registry does not list, or the pages disagree with it. Rule: new browser storage goes into STORAGE_ENTRIES (import the key from a plain, non-'use client' module), then run legal:check.
- CONSENT API: components/CookieConsent.tsx `useConsent()` (undefined before hydration, null while undecided, else 'accepted' or 'rejected') and `decideConsent(choice)`: stores, notifies every reader, then reconfigures gtag and adsbygoogle inside a try. The banner and the /cookies panel (components/CookiePreferences.tsx) both use it and offer the same two choices.
- PAGES: /cookies, /privacy, /regulamin, /dostepnosc in app/(public)/(site)/. /regulamin's chat mute is real now (see below).

### Copy, art and small fixes (8-T, 8-B, 8-O)
- COPY: em dash sweep of player-facing text, lib/tips.ts for 3.0, CHANGELOG 3.0.0, package.json 3.0.0, PatchNotesModal "Co nowego" 3.0.0, README refresh.
- STEP-UP: lib/adminAuth.ts `verifyStepUp(session, body, phrase)` guards irreversible admin actions. An account with a password types it; a GorkaAPI-only admin must have logged in through GorkaAPI in the last 10 minutes and type the phrase. Phrases are `STEP_UP_PHRASES` in features/admin/stepUpPhrases.ts (seasonReset 'ZAKOŃCZ SEZON', shopReset 'NOWA PÓŁKA'); the client field is features/admin/StepUpField.tsx, which asks GET /api/admin/step-up which method applies and how long a GorkaAPI login still counts.
- PODIUM ACROSS A RELOAD: matchFinish stores `room.lastFinished`; sync_state hands it back as `finished` for `FINISHED_REPLAY_MS` (90 s, lib/versusTypes.ts). A new round clears it.
- SHELL BANDS: `--gg-main-pb` is the dock plus 1.5rem on every page. The one band left is Gorek's on /home: GorekDock sets `html[data-gg-mascot]` ('sm' or 'md') only while the full mascot rests there (see GOREK PEEK TAB), which raises `--gg-main-pb` (components/shell/shell.css) so the page's last row ends above him. The peek tab and the HUD online count need no band, and the old Online chip band is gone with the chip. Rule: a full-height screen sizes with `height: var(--gg-stage-h)`; a sticky bottom bar sits at `bottom: var(--gg-main-pb)`.
- ART: scripts/intakeArt.mjs takes Codex renders from incoming-art/, die-cuts them and copies them to public/ (`--dry`, `--list`, `--check-doc`, `--force`). Prompts in docs/design/codex-reference.md, board in docs/design/codex-reference-board.png. No art has been delivered yet.
- 8-O also fixed: shop header wrap, "Dostajesz power-up!" stamp, TitleBadge sm size, "Fioletowy" contrast, lobby strip wrap, challenge toast over the solo bar, leaderboard podium avatars, /moderate category filter and same-origin on thread writes, Połączenia phone layout, 44 px floor badges and the stats refresh.

### Release fixer (after the critic)
- SITE_NOINDEX: lib/siteIndexing.ts `siteNoindex()` (true for 1, true, on, yes) and `NOINDEX_HEADER`. With it set, app/robots.ts (force-dynamic) answers `Disallow: /` with no sitemap, app/layout.tsx adds robots noindex metadata, and proxy.ts adds `X-Robots-Tag: noindex, nofollow` to every response (static files included). The header and robots.txt are read at run time; the meta tag on prerendered pages is baked in at build time. Test servers only; never in production.
- REAL 404s: proxy.ts rewrites to `NOT_FOUND_PATH` (status 404) before anything streams: for a guest on a path whose first segment is not in `PAGE_SEGMENTS`, and for `/profile/<name>` when the name is malformed, missing or banned (`missingProfile`). RULE: a new top-level page needs its segment added to `PAGE_SEGMENTS` (the comment above it has the command that regenerates the list), or guests get a 404 there.
- SERVER SHELLS for crawlers: lib/shopListing.ts `buildShopListing(userId | null)` is the GET /api/shop body; app/(app)/shop/layout.tsx renders it for guests into `ShopSeedProvider` (features/shop/ShopSeed.tsx) and useShopData starts from that seed. app/(app)/profile/[username]/layout.tsx loads the head once (`loadProfileHead`, React cache(), shared with generateMetadata) into `ProfileSeedProvider` (features/profile/ProfileSeed.tsx); the page's loading state renders the h1 and the level, points and wins from it. /guest-game has an sr-only h1.
- VERSUS CLOCK: features/versus/serverClock.ts `noteServerNow`, `serverNow`, `serverSecondsUntil`. The server sends `serverNow` with game_started, sync_state and round_timer_updated. RULE: any client countdown against a server timestamp uses `serverSecondsUntil(at)`, never `Date.now()`. (The lobby countdown deliberately counts its `durationMs` on the local clock.)
- HUD AFTER VERSUS: app/(app)/versus/page.tsx calls the AppStateProvider `sync()` on game_finished and again 4 s later (`HUD_RESYNC_LATE_MS`).
- QUICK MATCH: lib/socket/lobbySettingsHandlers.ts refuses change_settings and suggest_settings for `room.kind === 'quick'`; the lobby shows a "Szybki mecz" label instead of the settings button and no power-up toggle.
- MODERATOR MAP TOOLS: components/shell/navItems.ts gives '/admin/lern-map' audience 'staff', features/explore/AdminEditLink.tsx shows "Edytuj mapę" to moderators, and /admin shows them "Plan szkoły · edytor" (not "Puzzle dnia").
- CHAT MUTE: POST /api/moderate/users/[id]/mute `{ minutes: 0 | 60 | 1440 | 10080 | 43200, reason }` (same origin, admin or moderator, canModerateTarget; a reason is required to mute, 0 lifts). Writes User.mutedUntil and notifies the player. Options in lib/chatMute.ts (`CHAT_MUTE_OPTIONS`, `formatMuteUntil`); the UI is "Wycisz czat" in features/moderation/ReportsTab.tsx, and /api/reports returns `reported.mutedUntil` while it is in the future.
- ADS: lib/adSlots.ts `AD_SUPPORT_NOTE`, shown on /earn with "Dlaczego są reklamy?" to /privacy#cookies.
- 11 PX FLOOR: no UI text under 11 px (8, 9 and 10 px labels were raised across 52 files and five globals.css rules). Cosmetic renderers (frames, tags, names, pins, TitleBadge art) keep their own sizes.
- CONTRAST: `--gg-yellow-ink` and `--gg-cyan-ink` in app/globals.css (dark ink in light mode, the bright accent in .dark) for numbers on paper; own /profile uses them when no theme is equipped. Small text on `--gg-pink` uses ink #141118 on /level-rewards (white on that pink is 3.3:1).
- LABEL IN NAME: the HUD avatar, the wallet and the HUD online count aria-labels start with their visible text.
- HUD ONLINE COUNT: the floating bottom-left "Online" chip is gone. components/realtime/OnlineHudButton.tsx draws "● N" (plus "online" from 640 px) right before the bell in components/shell/GameHud.tsx, a 44 px target, aria-label "N online, pokaż kto gra". It renders only for a signed-in tab with the realtime socket connected and a count from the server (per viewer: hidden players and blocks either way are left out server-side), and updates live. It opens the same sheet the chip did: components/realtime/OnlineSheet.tsx (OnlineList in a ShellSheet), rendered by RealtimeProvider under the layout and opened with `openShellSheet('online')` (a new `ShellSheetId`), so a navigation closes it. Below 420 px the HUD row drops its gaps and most of its side padding (`.gg-hud-row` in shell.css) so the row fits 360 px with 99 999 coins and gems, a 365-day streak and 128 online.
- GOREK PEEK TAB: at rest Gorek is a 44 x 52 px tab at the right screen edge (`.gg-gorek-dock[data-peek]` in shell.css): a yellow die-cut tab, 40 px showing, him leaning in from off screen. It stays in AppDocks' bottom-right stack (so it stacks above the versus dock) and reaches the edge with negative margins: 5rem above the stack below 1024 px (clear of sticky bars at `--gg-main-pb`), in the lower third from 1024 px, never over the dock or the HUD. A tap, or keyboard focus (`:focus-visible` only), opens him as before (bubble, line, "Gorek gada / cicho / śpi"); opened by focus he goes back when focus leaves him. It is one button in every state, so focus survives the switch. On /home the full mascot still rests above the dock where he clears the mode tiles (`HOME_FULL_QUERY` in components/mascot/GorekDock.tsx: every width from 1024 px, phones at least 780 px tall, anything at least 900 px tall). A shorter /home (360 x 640, 375 x 667, a landscape phone) shows no Gorek at rest: its mode tiles run from the HUD to the dock, so even the tab would cover one (the greeting's sticker is still him). The tab slides in, he slides out when opened, and the face leans out now and then, all CSS animations that the reduced motion and "mniej ruchu" kill switches collapse. "Gorek śpi" still hides him everywhere.
- TUCK ON SCROLL: components/shell/scrollTuck.ts `useScrollTuck(active)` sets `html[data-gg-tucked]` while the page scrolls down; below 1024 px Gorek (the peek tab, or the full mascot on /home) fades out (CSS opacity and visibility only, so reduced motion collapses it and nothing becomes a containing block). An open Gorek bubble or a focused Gorek stays. GorekDock is the only caller now; the online count lives in the HUD and never tucks.
- COOKIE STICKER: components/site/site.css lifts it above the dock while one shows (`:root:has(.gg-dock:not([hidden]))`). On the landing (`:root:has(.gg-land-play)`) it pins to the top below 768 px, clear of the hero GRAJ. From 768 px it sits at the bottom left (left 16 px, at most 420 px wide), clear of the header nav, both logos and the GRAJ: 768 to 1023 px wide at the bottom edge, under the hero; from 1024 px in the left gutter, never wider than `50vw - 248px` (it clears the hero's 440 px tagline, which is wider than the GRAJ) and with its bottom above the marquee (`max(0px, 100svh - 824px) + 4.5rem`, tied to the hero's 64 px header plus 760 px cap). Checked by bounding boxes on a static copy of the landing at 768x1024, 1024x768, 1280x800, 1366x768, 1440x900 and 1920x1080: no overlap with the nav links, the logos or the GRAJ. A short window 768 to 1023 px wide (under 900 px tall) keeps the top pin, since the bottom left would land on the GRAJ there.
- DOCS: RAILWAY-TESTING.md now has the GorkaAPI test deploy (step 1.8), SITE_NOINDEX and the secrets to delete (section 3), correct smoke strings, guest, consent, contact, referral, linking and ads checks on day 1, the seeding choice (9.5) and a rollback that works with 2.x (section 10).

### Open after phase 8
- Codex art: 52 of 52 assets in the intake inventory are still placeholders. Render them with docs/design/codex-reference.md, drop them in incoming-art/, run `node scripts/intakeArt.mjs`, then follow its wiring steps (GG_ART keys, the sitePageMetadata image, the season header). Stickers flip `delivered: true` on intake.
- No mute indicator for the muted player beyond the notification and the refused send; no list of active mutes in /moderate (only on a report card).
- SEO bodies: /leaderboard, the /shop shelf (guests) and the public profile header now come from the server. Which other public pages render their body text on the server has not been audited page by page.
- Contrast left: axe still flags the rarity chips inside dimmed (opacity 45%) locked cards on /level-rewards, and white text on `--gg-pink` remains in about 100 places in 68 files outside /level-rewards (versus lobby, chat, gifting, notifications), many of them small. Switch them to ink #141118 or `--gg-pink-deep` in one sweep.
- Landing cookie sticker in a short window 768 to 1023 px wide (800 x 600, 1000 x 700): it stays pinned to the top there and covers the nav and the top of the logo, because the hero fills the screen and has no free corner; the bottom left would cover the GRAJ instead.
- The 2.x code cannot run on 3.0 data without the SQL in RAILWAY-TESTING.md section 10, and the 2.x season reset must never run after a rollback.
- Review lib/profanity.ts false positives (open since phase 0).
- The lobby countdown, when joined mid-count from room_updated, uses the server's `countdownEndsAt` on the device clock.
- Not verified here: GorkaAPI /pomoc and first sign-up against a deployed GorkaAPI, live AdSense (slots unset locally), safe-area insets on a notched phone.

## Phase 4 (realtime, friends, profiles, badges, chat) and phase 6 (school walk)

### Realtime and presence
- MIGRATIONS: 20261211006000_presence (User.showOnline default true, User.invitePolicy 'everyone'|'friends'|'nobody' default 'friends', index on lastActiveAt), 20261211006200_social_badges (UserBadge, profile showcase, Friendship index). Both guarded and re-runnable.
- ONE SOCKET PER TAB: the realtime layer rides the versus socket (path /api/socket). RealtimeProvider is mounted once in app/(app)/layout.tsx for signed-in users only. Guests never open a socket. Outside the (app) layout the client sends realtime:detach, so the player reads offline after the 8 s grace and challenges and invites go to Notifications.
- SERVER: lib/socket/presence.ts and presenceStore.ts (on globalThis, so API routes share it). Status is game > lobby > online, worked out on a 2 s tick. showOnline off reads offline to everyone, friends included. Blocks work both ways, and the online count leaves out players blocked either way.
- FRIENDSHIP WRITES: call `applyRealtimeRelation` (immediate) or `invalidateRealtimeSocial([a, b])` from lib/socket/presenceStore after any Friendship change. Challenge and invite sends re-check the pair in the DB every time.
- DUELS: lib/socket/challenges.ts. 30 s, one pending per pair, 5 a minute and 20 an hour. Accept opens a private seated Pojedynek through lib/socket/seatedRoom.ts. An accepted duel never pulls the challenger out of a solo round: it waits as the "Pojedynek czeka" card.
- PARTY INVITES: lib/socket/invites.ts. The sender must be seated in a custom lobby with a free seat. The inviter hears "X jest już w pokoju" only once the seat really exists. Accepting mid-match is refused ("Najpierw dokończ mecz.").
- ONE MATCH PER ACCOUNT: anything new that seats a player must call `accountInRunningMatch(userId, ownRoom(socket))` from lib/socket/roomState.ts and refuse with IN_OTHER_MATCH_MESSAGE.
- CLIENT API from '@/components/realtime': OnlineList, OnlineHudButton (the HUD's online count, phase 8; it replaced the floating Online chip), InviteFriendsButton, usePresence, useOnlineCount, useOnlineList, sendChallenge, sendInvite. Toasts sit at z-110 and fold into a side tab during any round.
- SETTINGS: "Pokazuj, że jestem online" and "Kto może mnie zapraszać" via GET/PUT /api/presence/settings.
- TESTS: `npx tsx lib/socket/dev/realtimeHeadless.ts` (21 sections) and `lib/socket/dev/chatHeadless.ts`. Both write to the DB: dev or copy DB only.
- SCALE: presence, challenges and chat history live in process memory. More than one replica needs Redis or sticky sessions.

### Friends, profiles, badges, chat
- /znajomi?tab=znajomi|zaproszenia|szukaj|sugestie|zapros. Block hides both ways from friends, search (/api/search and /search too), suggestions, online lists and chat, and never tells the blocked player who blocked them.
- REFERRAL: sign-up through a link now sends a PENDING friend request to the referrer (requestFriendOnReferral), not an automatic friendship. The code is still the username on purpose, so old links keep working.
- BADGES: lib/badges.ts and lib/badgesServer.ts. Derived: longest streak 7/30/100, GorkaAPI verified, level and versus ladders. Granted by admins (Admin, Użytkownicy, Odznaki): contributor, moderator, bug_catcher. "Potwierdź błąd" on a contact thread grants Łowca bugów once. 14 distinct SVG subjects in components/badges/BadgeArt.
- PROFILES: streak, versus per mode (VersusModeStat from matchFinish, older matches not backfilled), puzzle, showcase of 3 (server checks ownership), mutual friends, presence.
- CHAT: lib/socket/chat.ts. Quick lines, 5 reactions, stickers (owner checked on the server), report to /moderate as reason 'chat', last 30 lines replayed on join, rejoin and sync, block filtered for messages, history and reactions. `CHAT_STICKERS_LIVE` is now true, so stickers are back in the shop. When final sticker PNGs arrive set `delivered: true` per entry in lib/chatStickers.ts.

### School walk (phase 6)
- MIGRATION: 20261211006100_panorama_links. One PanoramaLink row per pair; a bidirectional link uses labelBack/yawBack/pitchBack for the way back. Null yaw means auto (northYaw + plan bearing).
- ADMIN TOOL: /admin/lern-map/polaczenia (admins and moderators; proxy.ts allows moderators on /admin/lern-map, /api/admin/lern-map and /api/admin/panorama-links only). Tap-tap to link, Propozycje generator (rejects wall crossings), hotspot editor with drag and Shift+Arrow nudge. A wall crossing needs a forced reason of 3+ characters. The tool warns when two floors have no stored stairs link.
- MOVING A PANORAMA: PUT /api/admin/panoramas/[id] returns brokenLinks, the edit modal offers "Usuń je", and /api/lern-map drops links that no longer hold.
- VIEWER: labelled floor chevrons, mini map with clickable checkpoints, "Jak dojść do..." route (Dijkstra in features/explore/walkGraph.ts, stairs cost 300 px), keyboard Tab/Left/Right/Enter. All motion collapses under reduced motion.
- IMAGES: phones load /api/lern-map/panorama/<id>/image?w=640|2048|4096. When the resize lane is busy they get a smaller cached copy or 503 Retry-After, never the 12k original. server.ts warms the 640 and 2048 copies 20 s after boot. Set PANO_VARIANT_DIR to a volume in production if the cache should survive restarts.
- DATA: the walk only works once panoramas are placed (x/y in /admin/lern-map), active, showInExplore, and linked. Locally every panorama is still a placeholder at (0.5, 0.5); production data decides what players see.

### Open after phase 4 and 6
- Desktop /lern-map in headless Chromium shows a dark band above the 360 panel while the GGGrain backdrop and the sphere are both live. Looks like a headless GL artifact; confirm on a real GPU.
- ~~On phones the Online chip and the Gorek mascot can cover the bottom of the Połączenia plan until you scroll. The admin floor badges are 32 px tall.~~ Fixed in phase 8 (both step aside on /admin/lern-map, floor badges 44 px).
- ~~The Połączenia stats line "0 już połączonych" does not refresh after accepting suggestions.~~ Fixed in phase 8.
- ~~The opened challenge toast from the fold tab covers the solo top bar while open.~~ Fixed in phase 8.
- ~~The lobby strip "ZAPROŚ ZNAJOMYCH I ZARABIAJ WIĘCEJ!" wraps awkwardly on a phone (pre-existing).~~ Fixed in phase 8.
- Native share sheet untested (headless has no navigator.share); the copy fallback works.
- Room-number search needs MapArea names or named rooms in the traced SVG.
- public/panoramas/pano_89.jpg is missing locally (one 404 on /admin).
- A pre-existing em dash around the "brak" placeholder in app/(app)/admin/lern-map/page.tsx:447, for the phase 8 copy pass.

## Phase 3a (season, shop, cosmetics everywhere) and phase 5 (online modes, power-ups)

### Season and battle pass
- MIGRATIONS: 20261211003000_season_plan_lekcji (Season key/name/startsAt/endsAt/rolledAt, LevelReward.season with unique (season, requiredLevel), User seasonXp/seasonKey/equippedNameStyleId, ShopItem nameEffect/stickerId), 20261211003100_no_exclusives (data only), 20261211004000_power_ups (User.powerUpsEnabled), 20261211005000_notification_actor (Notification.actorId). All guarded and re-runnable.
- LIVE SEASON: `currentSeason()` / `currentSeasonSafe()` in lib/season.ts, by date, cached 60 s on globalThis. Never use `season.findFirst({ where: { endedAt: null } })`: "Plan lekcji" is pre-seeded with endedAt null and would win before it starts.
- PASS POINTS: User.seasonXp, earned next to every XP award. New award sites use `planGrant(..., { seasonKey: passPointsKey(season) })` or spread `seasonXpSyncOps(userId, season)` before the increment in the same $transaction. Never pass `season.key` directly. Account level and XP are never reset.
- PASS CURVE (lib/seasonPass.ts, pure): tier L to L+1 costs 600 + 18*(L-1); level 100 = 146,718 points, about 834 a day over the 176 days of "Plan lekcji".
- SEASON_PREVIEW=<key> on a test server is read-only for live pass points (fixed after QA saw it wipe them). Class points under preview are still booked to the preview season's number.
- SEEDS: `npm run db:seed:season` (prisma/seedSeasonPlanLekcji.ts, `--dry` prints the track); 2026-2027 stays in seedSummerRewards.ts. Both use prisma/seasonTrack.ts and are idempotent.
- ROLLOVER 2027-01-01 (00:00 Warsaw, 2026-12-31 23:00 UTC; moved from 2027-01-04 by migration 20261212000000_season_starts_new_year and both seeds): name, pass and shop switch by date alone. The leaderboard does NOT archive itself: on 1 January 2027 an admin opens Admin, Sezon, enters their password and presses "Zakończ sezon teraz" (take the ZIP backup first). The reset keeps levels, XP, inventory and claims.

### Shop
- ROTATION (lib/shopRotation.ts): fixed slots per category (frames 6, titles 6, themes 4, fonts 3, name styles 3, stickers 3, pins 2), oldest-first with a 3-day shelf dwell (SHELF_DWELL_DAYS). lastRotatedAt means "came onto the shelf". A full frame cycle is about 22 days. "Stała oferta" is ShopItem.isPermanent (14 items) and never rotates.
- STICKERS: `CHAT_STICKERS_LIVE` in lib/chatStickers.ts was false until phase 4 wired stickers into chat; it is now true, which restores the shelf slots, tab, gifting, bundles and copy.
- BUNDLES: lib/shopBundles.ts (7 static, 20% off), POST /api/shop/bundle, priced on the server from missing items only, one transaction.
- UI: features/shop (ShopFront, TryOn for all 7 kinds, ItemDetail, ShopSheet on z-250, shop.css). GET /api/shop/wardrobe feeds the try-on. Buy races return 409.

### Cosmetics everywhere
- SERVER: lib/cosmetics.ts loadPlayerCards / loadCosmetics / withCosmetics, one call per request, 20 s cache. Call `invalidateCosmetics(userId)` after any write that changes equipped items, avatar or displayName.
- CLIENT: components/player PlayerChip, PlayerName, PlayerTag. Never set an inline colour on a name that has a nameEffect.
- Used on leaderboard and archive, profile h1, HUD, versus lobby, round results, podium, chat, friends, search, klasy, notifications (actorId on friend request, accept and gift), gifts, referrals, puzzle.

### Online modes (phase 5)
- STRATEGIES: lib/socket/modes/<mode>.ts implement GameMode (scoreRound, applyRoundOutcome, isGameOver, rank, finalOutcome). MODE_RULES in lib/versusModes.ts is the single source for labels, rules, seats, settings and gem bonuses. Do not branch in roundLifecycle.
- MODES: Klasyk, Utrata HP, Najlepszy wynik, Pojedynek, Blitz, Klasa na klasę, Razem na Węglarza, Nagła śmierć. Quick match queues Klasyk and Blitz separately.
- TESTS: `npx tsx lib/socket/modes/dev/parity.ts 3000 1`, `strategies.ts`, `headless.ts` (writes to the DB: dev only).

### Power-ups (phase 5)
- Five: +15 s, Podpowiedź piętra, Zawężenie, Tarcza (HP modes), Czysty obraz (only with visual modifiers). At most 1 earned per round, 2 held, 1 used per round. Q/E on desktop, tap on phone, tray bottom right above the map button.
- SECRECY: held, hint, shield and deadlineAt never leave the owner's socket; the room only sees "użył power-upa".
- RULES for new code: HP loss goes through the engine's damage() callback (or Tarcza is skipped); any "can this seat still guess" check uses canStillGuess(room, p).
- OFF SWITCHES: room toggle (on in custom rooms, off in quick match, forced off in rated bot matches) and the personal "Power-upy w grach online" row in Ustawienia (User.powerUpsEnabled).
- TESTS: `npx tsx lib/socket/dev/powerUps.ts` and `powerUpsHeadless.ts` (writes to the DB: dev only).

### Open after phase 3a and 5
- ~~Admin shop-reset button (features/admin/CosmeticsTab.tsx) posts no password and always gets 400; needs the same field the season reset got. A GorkaAPI-only admin cannot pass the password step-up at all.~~ Fixed in phase 8 (verifyStepUp, STEP_UP_PHRASES).
- ~~Shop header "Sezon 2026/2027 · 24 dni do końca" wraps with a leading dot on a phone. Recheck the "Dostajesz power-up!" stamp at 390 px.~~ Fixed in phase 8.
- ~~"Fioletowy" nick style is low contrast on dark purple surfaces.~~ Fixed in phase 8.
- Nagła śmierć with 2 players ends at the first knock-out; confirm that is intended.
- ~~The versus podium is lost on a reload during the 8 s finish gap (sync_state has no finished payload).~~ Fixed in phase 8 (lastFinished, FINISHED_REPLAY_MS).
- Leaderboard podium avatars render as bare letters; the own row repeats LVL. A bought font is applied to the whole profile page.
- ~~lib/tips.ts still says "Wersus ma trzy tryby"; landing pages list no modes or power-ups (phase 8 copy).~~ Fixed in phase 8.
- ~~TitleBadge "sm" is still 10 px outside PlayerTag.~~ Fixed in phase 8.
- Archived season rows read the player's current look live.

## Phase 2 (maps, game screen) and phase 3b (cosmetic content)

### Floor plans
- FILES: public/maps/svg/gg_floor_{1..5}.svg, traced from the PNGs in the same 2000×2000 space, so stored coordinates do not move. Layers: rooms (id pN-rNN, data-kind, data-name, data-anchor), fixtures, stairs, doors, walls, labels.
- TOOLING: `node scripts/maps/trace-floors.mjs`, then `node scripts/maps/build-floor-data.mjs`, then `node scripts/maps/overlay-check.mjs --kinds` (the gate: exits 1 when a traced room kind disagrees with the PNG colour key). Hand corrections live in scripts/maps/overrides.json (carve, fillWall, addWall, rooms with names, each with a `why`).
- ROOM IDS ARE POSITIONAL and change on a re-trace. Never store them; store coordinates and use roomAt(). Real room names do not exist yet (0 MapArea rows locally). Once production has MapArea rows run `node scripts/maps/names-from-areas.mjs --published`, then re-trace.
- SERVER HELPERS (lib/floorPlans.ts, about 100 KB of data, server or seed code only): roomsOn, roomById, roomAt, pointInRoom, wallSegments, pointInWall, segmentCrossesWall(a, b, floor). Phase 6 (explore) uses segmentCrossesWall to stop links through walls.
- CLIENT META (lib/floorPlanMeta.ts): floorPlanSvgSrc, floorPlanPngSrc, floorPlanImageSrc (SVG when enabled), floorPlanBounds, buildingBounds, LEGEND_LABELS. `NEXT_PUBLIC_MAP_SVG=off` is inlined at build time and switches every map back to the PNG.
- RENDERER: components/map/FloorPlanCanvas.tsx is the one map. FloorPlanMap (guess), AreaMap (explore editor), RoundResultsMap (versus answer) and LocationPicker all sit on it. Props of note: presentation 'inline' or 'sheet' (sheet is fixed at z-[120], stays mounted while closed), floor/onFloorChange, floorChoices, viewCommand {type, seq}, onPressStart for editor gestures, overlay render prop, pin plus onPinDrag. A press becomes a drag only past 4 px.
- CONTAINING BLOCK: the map sheet is position: fixed. No ancestor may carry transform, translate, filter or will-change.

### Game screen
- HOTKEYS: one table in lib/gameHotkeys.ts drives the handler, the ? overlay and /dostepnosc. useGameHotkeys(handlers) in features/game/useGameHotkeys.ts; any visible aria-modal dialog pauses all game keys. Q and E are bound to powerUp1 and powerUp2 and return false today: phase 5 adds handlers in roundHotkeys() (features/game/screen/useRoundMap.ts) and removes the "wkrótce" note in GAME_HOTKEYS.
- LOW TIME: components/gg/GGLowTimeFx.tsx. useLowTime({timeLeft, roundSeconds, running}) respects useLowTimeFx() and reduced motion. Spread lowTimeStageProps(state) on the INNER stage wrapper only.
- COUNTDOWN: components/gg/GGCountdown.tsx, follow mode ({seconds}) or auto mode ({auto, onDone}), portalled at z-[125]. Versus lobby: when every seat is ready the server now runs a PRE_ROUND_MS = 3500 countdown (lib/socket/lobbyStart.ts) so 3-2-1 always plays.
- HUD PIECES: features/game/screen/RoundHud.tsx (RoundTopBar, RoundPlate, RoundTimer, ScorePlate, HudButton, MapLauncher), HotkeyHelp, GameLoadError, gameScreen.css. Import GGCountdown and GGLowTimeFx by path (not in the gg barrel).
- PANORAMA SIZES: GET /api/game/panorama/<token>?w=640|2048|4096 (other values 400). pickPanoramaWidth() returns null (original) on fine-pointer desktops, 4096 or 2048 on phones. Variant cache: PANO_VARIANT_DIR (default tmpdir), PANO_VARIANT_CACHE_MB (default 256). First hit on a 4096 variant costs about 0.5 s of sharp CPU; pre-warming at upload is still open.
- PRELOAD, SOLO: POST /api/game/panorama/preload {sessionId, w} returns sealed bytes and does NOT stamp roundHandedOutAt; the key (GET ?sessionId) answers 409 until /api/game/round hands the round out. claimSoloRound has one 1.5 s budget (CLAIM_BUDGET_MS), then falls back to the normal URL.
- PRELOAD, VERSUS: round_results carries preload {ticket, round} (lib/versusPreload.ts, AES-GCM, 10 min, keyed off AUTH_SECRET). Clients POST {ticket, w} during results; game_started carries preloadKey only for the round actually started. Keep the roundGeneration guard in app/(app)/versus/page.tsx if you touch game_started.
- RESULTS: a round ended by the clock is RoundResult.skipped with guessedFloor -1 and reads "Za późno!". Solo summary has a grade S/A/B/C (features/game/grade.ts) and a per-round strip with 640 px thumbnails.

### Cosmetics (content only, nothing seeded yet)
- The AGENTS.md cosmetics table now lists where each kind lives. Seeds import the plain catalogs, never the 'use client' components.
- FRAMES: 16 school frames in components/frames/{schoolA,schoolB}.tsx, keys and Polish names in components/frames/catalog.ts (SCHOOL_FRAMES). Split pairs: frost hangs icicles and is now "Ramka Sopli" (migration 20261211002300_frame_rename_sople renames the rows; the seed must keep that name), gold_lux is a chain, storm a rain cloud, prism a glass prism.
- TAGS: 11 styles in components/tags/tagStyles.ts (TAG_STYLES; titleEffect = id). TITLE_MAX_CHARS = 12, validateTitleName and clampTitle are grapheme aware.
- NAMES: 16 styles in lib/nameStyles.ts (NAME_STYLES, shopName "Nick: <label>"), drawn by <StyledName styleId>. Needs a new nameEffect field: phase 3a migration.
- FONTS: 8 season fonts in SEASON_FONTS (lib/shopFonts.ts), loaders in lib/shopFontFaces.ts (React only). Permanent Marker has no Polish letters (polish: false).
- THEMES: 10 school themes in lib/profileThemes.ts (SEASON_THEMES), classes gg-bg-zeszyt and friends at the end of app/globals.css. themeInkVars(theme) and the optional nameColor fix ink contrast; older themes are untouched.
- PINS: 6 pins in components/pins/catalog.ts (SEASON_PINS, pinEffect = key).
- STICKERS: 12 in lib/chatStickers.ts with placeholder art. CODEX_STICKER_FILES lists the PNGs Codex should deliver (public/gg/stickers/sticker-<id>.png); set delivered: true on each when it lands. Needs a sticker field on chat messages: phase 4.

### Open after phase 2 and 3b
- Phase 3a: seed all of the above as shop items and battle-pass rewards, add the nameEffect field and its equip path.
- Map trace leftovers: P2 west windows show as white gaps, a few room edges bleed on P1. Fix with overrides, then re-run the gate.
- The answer map's "Mapa wyniku" chip can cover the Cel label near the bottom-left; a two-floor answer map's floor column sits on the plan edge.
- ExploreViewer still loads full panoramas (public and R2 paths have no ?w= route).
- Lint: PanoramaViewer.tsx has 2 pre-existing react-hooks/immutability errors. eslint total is 20 errors, 13 warnings.
- GorkaAPI login E2E passed both ways (popup and full page, invite credit, email_taken, linking). For local runs set GORKAGUESSER_URL=http://localhost:3000 in GorkaAPI's .env, or the /pomoc links point at production.

## Phase 1 (shell, site layer, login)

### Shell
- SHELL MOUNT: app/(app)/layout.tsx renders GameHud, then a BANNER SLOT (directly below the HUD, where VerificationBanner sits; put any account-wide strip there), then <main id="tresc" class="gg-shell-main"> containing template.tsx's ViewTransition and the page, then GameDock, AppDocks, ShellOverlays. Pages never render chrome themselves. Barrel: components/shell/index.ts.
- OPT OUT OF THE DOCK/HUD (game screens): render `<HideShellChrome dock />` or `<HideShellChrome hud dock />` (components/shell/HideShellChrome.tsx) anywhere inside the screen while it is mounted. Imperative form: `const release = hideShellChrome({ dock: true })`. It is ref-counted and mirrored to `<html data-gg-no-hud>` / `data-gg-no-dock`. `useShellChrome()` returns { hud, dock }. The shell already hides the dock automatically while seated in a versus room on /versus. Solo play should add `<HideShellChrome hud dock />` during a round.
- SIZING FULL-SCREEN VIEWS: use the CSS vars from shell.css, `calc(100dvh - var(--gg-hud-h) - var(--gg-dock-h))`. --gg-hud-h is 3.75rem plus the top inset; --gg-dock-h is 4.25rem plus the bottom inset (plus 12px from md); each drops to 0px when hidden. main pads var(--gg-dock-h) + 1.5rem at the bottom. The versus screens (features/versus/*) and /puzzle still use calc(100dvh - 3.5rem) and should switch to these vars.
- SETTINGS STORAGE KEYS: gg-theme (next-themes: 'system'|'light'|'dark'; default now 'system'), gg_a11y (lib/accessibility.ts JSON: reduceMotion, highContrast, etc.), gg-lowtime-fx ('1'|'0'; missing means ON). Read it with `useLowTimeFx()` / `readLowTimeFx()` from components/settings (client), and import the plain-string keys from components/settings/storageKeys.ts in server code. Phase 2's GGLowTimeFx should render nothing when useLowTimeFx() is false. Add gg-lowtime-fx to /cookies and the legal storage registry.
- OPEN SHEETS: `openShellSheet('settings' | 'more')`, `closeShellSheet()`, or `openSettingsSheet()` from components/settings. The 'Power-upy' and 'Widoczność online' rows in components/settings/SettingsSheet.tsx are disabled placeholders: wire them to User.powerUpsEnabled / User.showOnline in phases 5 and 4 by replacing the `soon` Row's disabled Toggle.
- ROUTE TRANSITIONS: put `<Link transitionTypes={['gg-forward'|'gg-back'|'gg-play']}>` on links. Classes are in shell.css, and app/(app)/template.tsx maps the types. Untagged navigations fade and rise. A nested hop inside one segment, or a search-param change, does not animate (update='none'). The HUD and dock are named view-transition participants, so they are not clickable for the ~0.3s a transition runs; keep new transitions short.
- PENDING STATES: put `<LinkPending variant="dock"|"tile" />` inside any <Link> (it uses useLinkStatus, so it must be a descendant of the Link). It shows after 120ms and is CSS-only.
- FLY TARGETS for reward pips (features/rewards/flyToTarget): data-gg-fly-target="coins" | "gems" | "xp" (the level ring). All are on the HUD and visible at every width.
- LOADING SCREENS: `<GGLoadingScreen title status blob pano tipCategory tone ink sticker />` (server component). New (app) segments should add a loading.tsx with it.
- NOT MINE, needs follow-up: components/appDocksLayers.ts GG_CEREMONY_SCRIM_CLASS still uses top-14/bottom-16/lg:bottom-0. It should use top-[var(--gg-hud-h)] and bottom-[var(--gg-dock-h)], since the dock now shows on desktop too. features/notifications/NotificationPanel.tsx hard-codes top-[68px]; shell.css overrides it on phones, and it should use --gg-hud-h itself. CookieConsent and any bottom-fixed UI should sit above var(--gg-dock-h).
- Removed from /home: the homeDashboard AdBanner (home is not in the Phase 1B ad list) and the Footer. components/HomeHero.tsx is now unused. Navbar/MobileNav are shims over GameHud/GameDock, and ThemeToggle/StreakPill are no longer used in the (app) shell. Deleting them is safe once nothing else imports them.
- There is no direct route to the versus bot picker. A `?bots=1` param on /versus would allow a 'Boty' tile on the menu (app/(app)/home/page.tsx, tiles grid, lg:grid-cols-6).
- When adding a new (app) page, add a line to MORE_GROUPS in components/shell/navItems.ts (with an audience) so it is reachable. Guests only see hrefs that proxy.ts lets them open.

### Site layer
- AD MOUNT POINTS (import AdSlot from '@/components/ads/AdSlot'): (1) app/(app)/shop/page.tsx:203: replace <AdBanner …> with <AdSlot placement="shop" hasContent={<catalogue has items>} className="…" />, placed after the rotation block and never inside the try-on preview. (2) features/game/GameSummary.tsx:381: <AdSlot placement="gameSummary" hasContent /> under the reward tiles, on the summary only. (3) app/(app)/profile/[username]/page.tsx:435: <AdSlot placement="publicProfile" hasContent={<profile loaded>} />. (4) app/(app)/home/page.tsx:343 still mounts AdBanner with slot homeDashboard. The spec puts no ad on /home, so agent A should remove it; lib/adSlots.ts keeps 'homeDashboard' only so that page still compiles. AdSlot allows one ad per screen and has no placement for a round, lobby, map or chat.
- New env var: NEXT_PUBLIC_ADSENSE_SLOT_LANDING (landing). The leaderboard keeps NEXT_PUBLIC_ADSENSE_SLOT_LEADERBOARD.
- Consent alignment (not my files): in app/layout.tsx, the boot script should not grant ad_personalization for gdpr_consent='accepted' and should always set adsbygoogle.requestNonPersonalizedAds=1. CookiePreferences ('Zaakceptuj wszystkie', removeNpa) should offer the same two choices as the banner. CookieConsent still exports grantConsent, denyConsent, applyNpa and removeNpa for compatibility; removeNpa no longer has any effect on served ads.
- Update /terms links to /regulamin in app/(auth)/login/LoginForm.tsx:235 and app/(auth)/register/RegisterForm.tsx:267. '/terms' can be dropped from PUBLIC_PATHS in proxy.ts, since next.config redirects run before the proxy.
- Other agents' public pages (shop, search, contact, lern-map, profile) should use sitePageMetadata({ title, description, path }) from components/site/metadata.ts. Next merges openGraph shallowly, so a page that sets only part of it loses the OG image.
- Legal and info pages now live in app/(public)/(site)/; URLs are unchanged. Their header and footer come from (site)/layout.tsx, and #tresc is on that layout's <main>. Pages outside (site) must provide #tresc themselves. The landing (app/page.tsx) renders SiteHeader, main#tresc and Footer itself.
- SiteHeader's GRAJ, the landing's GRAJ, and the Versus and Puzzle tiles all go to /home. This relies on the proxy.ts change agent A already made (guests get /home). /home is in the sitemap and allowed in robots.txt.
- QA checklist: (a) at 390x844, the landing GRAJ is above the fold, the polaroids and mode tiles look right, and the cookie sticker shows exactly 'Tylko niezbędne' and 'Akceptuj' and lets you dismiss it; (b) view-source of /leaderboard contains the top 20 profile links; (c) sorting, paging, past seasons and 'Spróbuj ponownie' work; (d) a signed-in player off page 1 sees the sticky 'your row' (the old bug is fixed); (e) /terms returns 308 to /regulamin and #fragments survive; (f) /robots.txt and /sitemap.xml; (g) the JSON-LD on / passes Google's Rich Results test; (h) with reduced motion on (OS setting or the in-app 'mniej ruchu' switch), the landing pan, the GRAJ nudge and the cookie entrance stop.
- Leaderboard behaviour change: picking a season (or going back to the current one) resets the sort to 'level'. Past-season boards were always sorted by level; before, they could show coin values under a level ranking.
- ThemeToggle now takes size='sm'|'lg'. The default 'sm' (34 px) keeps the Navbar as it was; the site header uses 'lg' (44 px).
- The changelog entry data still contains 18 em dashes that were there before. Whoever owns the content can reword them.

### Login and contact
- QA agent: mount `<LinkGorkaApiBanner />` (import { LinkGorkaApiBanner } from '@/features/auth/LinkGorkaApiBanner') on /home for signed-in players only. With no props it fetches GET /api/profile/gorkaapi once and hides itself on 401 or 503, when already linked, or within the 7-day 'Nie teraz' window. Optional props: linked, enabled, returnTo, onLinked, className.
- To see the GorkaAPI buttons locally, set GORKAAPI_ISSUER, GORKAAPI_CLIENT_ID and GORKAAPI_CLIENT_SECRET in .env.local. The wizard link needs only GORKAAPI_ISSUER. Without them /login opens the password form directly, and /register shows a disabled-school-login banner.
- CLASSIC_REGISTRATION=on brings back password sign-up: a disclosure on /register and the POST /api/auth/register route. Any other value makes the API answer 410 {code:'classic_registration_off'}. Production should leave it off unless the owner wants it.
- POST /api/contact and POST /api/auth/register now require a same-origin Origin header (lib/originCheck.ts: SITE_URL, NEXT_PUBLIC_APP_URL, NEXTAUTH_URL). Scripted tests or curl calls must send a matching Origin.
- Legal registry (/cookies, another agent's file) should list: localStorage 'gg-ref' (referral code, 7 days), localStorage 'gg-link-banner' (banner dismissal timestamp, 7 days), and the httpOnly cookie 'gg_gorkaapi_ref' (referral during GorkaAPI sign-up, 1 h, path /api/auth/gorkaapi).
- ContactThread.category (konto | blad | pomysl | gracz | inne) is ready for /moderate to show and filter. Labels and the parser live in app/(app)/contact/categories.ts, which is pure and import-free, so it is safe to import from server and client code.
- /contact accepts ?kategoria= (slug or alias such as błąd or zgłoszenie-gracza) and ?email=. Other pages can deep-link, for example the /banned appeal could use /contact?kategoria=konto.
- /register and /register/referral/[code] are force-dynamic and make one DB lookup for the referrer name. /contact reads searchParams, so it renders dynamically.
- app/(auth)/auth.css and app/(app)/contact/contact.css are global CSS imported from my layout or component. Every selector is prefixed (gg-auth-*, gg-contact-*, gg-link-banner) so nothing leaks after navigation.
- The changelog page quotes the profile label 'Migruj do GorkaAPI', so I kept that label. If someone renames it, update the changelog too.
- The GorkaAPI side must honour `screen=register` on its authorize endpoint (the gorkaapi repo lists it in extraParams). If it is dropped there, the register button simply opens the login screen, which still works.

### Fixes after the completeness check
- Phase 2: GGLowTimeFx must gate on useLowTimeFx() from components/settings (localStorage gg-lowtime-fx; a missing key means on). Today the switch gates only the pink clock in app/(app)/game/page.tsx and VersusPlayingScreen.tsx. When the vignette and shake land, update the row hint in components/settings/SettingsSheet.tsx. This is also written into docs/plan/PLAN.md under Phase 2.
- Phase 2: in the versus round at 390 px the 'RUNDA n/m' plate and the timer touch (pre-existing). The round screens also do not pad for safe-area-inset-top, which matters now that viewportFit is 'cover'.
- sitePageMetadata({ ..., ownImage: true }) is for segments that ship their own opengraph-image file. Next only injects that file when the metadata does not set `images`.
- A full-screen game screen should render <HideShellChrome hud dock /> rather than only cover the z-50 HUD; VersusPlayingScreen, GamePodium and QuickMatchPanel now do.
- AppStateProvider now has `experience`, and bump({ level, experience }) must send both after a level-up. GameSummary calls app.sync() once per signed-in game; versus has no equivalent sync yet (GamePodium could call it too).
- New browser storage must be added to app/(public)/(site)/cookies/page.tsx, importing the key from a plain (non-'use client') module, as storageKeys.ts and features/auth/linkBannerKey.ts do.
- The ad loader renders only when anyAdSlotConfigured() (NEXT_PUBLIC_ADSENSE_SLOT_* are inlined at build time, so changing them needs a rebuild). Keep AdSense Auto ads off in the dashboard. Site verification is now the google-adsense-account meta tag plus public/ads.txt.
- Release QA (phase 8): a fresh local DB has no active panoramas, so /api/game/start returns 422 and the solo screen sits on 'Ładowanie gry…'. To test, activate a few panoramas temporarily.

### Open after phase 1
- Pre-existing (phase 2): the local DB has 0 active panoramas, so POST /api/game/start returns 422 'Brak dostępnych panoram'. The solo page then sits on 'Ładowanie gry...' indefinitely with no error or way back. Because of this the playing and round-result branches (and their HideShellChrome) were not exercised in the browser.
- GorkaAPI is not configured in .env.local. Not exercised end to end: the 'Zaloguj szkolnym kontem' button, the 'Pierwszy raz? Pokaż krok po kroku' link, screen=register, the referral path (start cookie, callback, applyReferral) and the LinkGorkaApiBanner's visible state. The code was reviewed: callbackUrl and returnTo go through safeReturnTo, the ref is regex-validated, the cookie is set only for same-origin starts, and the referral is applied only to an account the login created.
- Safe-area insets cannot be emulated in headless Chromium. The env(safe-area-inset-*) padding on the HUD, dock, site header and auth layout was verified in the CSS only, not on a notched device.
- Leaderboard with only 2 local players: no podium, so the rank numbers 1 and 2 show in pale yellow on light rows and are nearly invisible. This styling is pre-existing and only affects lists where ranks 1 to 3 are not on the podium. The sticky 'your row' off page 1 and season switching were not exercised.
- On a phone the Gorek mascot (AppDocks bottom-right stack, above the dock) covers part of the second card of the /home 'Dziś' rail at first paint. The rail scrolls sideways, so nothing is unreachable.
- ~~On a first visit on a phone, the cookie sticker covers the landing page's big GRAJ and the two login links until it is dismissed. The header GRAJ stays visible.~~ Fixed in phase 8 (the sticker sits at the top on the landing).
- ~~The /cookies legal storage registry does not yet list localStorage gg-lowtime-fx, gg-ref and gg-link-banner, or the httpOnly cookie gg_gorkaapi_ref.~~ Fixed in phase 8 (STORAGE_ENTRIES, legal:check).
- ~~CookiePreferences still offers 'Zaakceptuj wszystkie' and calls removeNpa. That is harmless now (AdBanner and the boot script force non-personalised ads), but its wording differs from the banner's 'Akceptuj'.~~ Fixed in phase 8 (decideConsent).
- Phase 5: VersusPlayingScreen (fixed z-100) covers the HUD, but the HUD stays in the tab order, and the screen has a hard-coded top: 76px panel. Only the dock auto-hides in a room.
- ~~Phase 7B follow-ups: /moderate does not show or filter ContactThread.category, and POST /api/contact/threads/[id]/messages and the thread PATCH have no requireSameOrigin.~~ Fixed in phase 8.
- Minor and pre-existing: 18 em dashes in the changelog entry data and 4 in the privacy copy; em dashes in CookieConsent comments; the 'homeDashboard' slot in lib/adSlots.ts is now unused; the HUD level ring updates only on the next navigation; 'Power-upy' and 'Widoczność online' in Ustawienia are disabled placeholders.
- For later phases: full-screen (app) views should size with height: var(--gg-stage-h) (defined in /home/user/gorkaguesser-recoded/components/shell/shell.css), not calc(100dvh - var(--gg-hud-h) - var(--gg-dock-h)) as A's notes say. The var also accounts for main's bottom padding, and both drop to 0 when the dock is hidden.
- QA script for re-runs: /tmp/claude-0/s/041050150338/scratchpad/qa/p1.js (sections http, guest, user). Extra screenshots (desktop, dark, more sheet, notifications, loading, versus, game settings) are in /tmp/claude-0/s/041050150338/scratchpad/qa/shots/.

## Phase 0 (stability)

### Realtime
- The wire contract lives in lib/versusTypes.ts. New events must be added to ServerToClientEvents/ClientToServerEvents there; features/versus/versusTypes.ts only aliases it.
- Client socket helpers in features/versus/versusSocket.ts: `whenVersusSettled(maxWaitMs)` (await before any emit that could race the automatic rejoin), `syncVersusState()`, and store fields `restoring`, `seatLostReason` (consume with `consumeSeatLost`), `serverRestarting`. The page reacts to seat loss through `useVersusSession.subscribe`.
- Lobby start rules live in lib/socket/lobbyStart.ts (`evaluateLobbyStart`). Call it after anything that changes who is seated or ready. Quick rooms keep their 5 s countdown even when everyone is ready.
- Phase 'modes as strategies' (lib/socket/modes/*): elimination logic is in roundLifecycle.resolveRound (`eliminate()` sets eliminatedAtRound; best_score eliminates the lowest) and the ranking is `compareStanding` in matchFinish.ts. `roundCap()` in roomView.ts is the single source of the round cap.
- Multi-replica needs a Redis adapter and sticky sessions: rooms, the queue and connectionStateRecovery are all in memory. railway.json pins numReplicas to 1.
- The SIGTERM drain needs `npm run start` to forward the signal to node and the platform's draining window to be at least 60 s. SHUTDOWN_DRAIN_MS overrides the drain length. /api/health is not changed during the drain.
- CreateRoomModal is reusable: `variant='edit'`, `initial`, `lockMode`, `busy`, and `onSubmit(values, changed)`.
- ~~Open items: socket-pushed room list instead of the 5 s DB poll; keep the podium across a reload; server-time offset for round timers; review lib/profanity.ts false positives (owner: whoever owns lib/profanity.ts).~~ Phase 8 fixed the podium and the server-time offset. Still open: the socket-pushed room list and the lib/profanity.ts review.

### Rest
- Solo round flow changed: /api/game/guess no longer returns nextPanorama. The client calls POST /api/game/round {sessionId} when leaving the result screen; that call hands out the image URL and starts the server clock (GameSession.roundHandedOutAt). Phase 2 'preload next panorama' must not call /round early (that would start the clock), or must preload some other way (e.g. a separate non-clock-starting prefetch token). useGameStore.advanceRound is now async and returns Promise<boolean>.
- The time limit is enforced server-side: score 0 when serverElapsed > (timePerRound + 8 s) (lib/gameSettings.ts SOLO_TIME_GRACE_S / soloRoundDeadlineMs). RoundResult.timedOut exists in the store and the guess response.
- New shared helpers: lib/scoreUtils formatDistance/distanceToMeters; lib/turnstile verifyTurnstile (the register route still has its own copy and could switch); lib/unlocks (banner unlock); lib/accountAge; lib/playerSearch; lib/mapCoverage (plural() Polish plural helper plus map coverage copy); lib/seasonPass (SEASON_NAME, SEASON_TRACK_LENGTH, the single source for the seed TRACK_LENGTH and the level-rewards MAX_TIER; AGENTS.md's 'must agree' rule still holds automatically).
- lib/reducedMotion exports useReducedMotion() (subscribes to the html[data-a11y-motion] attribute and the media query). Use it for any new JS animation instead of a one-shot prefersReducedMotion() read.
- rewardedAdsAvailable(slot) in components/ads/RewardedAdModal.tsx is the gate for any new rewarded entry point. Before relying on revenue, the Ad Placement API integration needs a live AdSense test (frequency hint, test mode, non-personalised config).
- Phase 3a: level-reward claims are not yet scoped by season (claim uniqueness is per reward). The season reset clears ClaimedReward; consider LevelReward.season. The claim route now rejects inactive rewards with 410.
- Footer links are neutral (/, /game, /leaderboard, /shop, /lern-map). /game for guests is rewritten by proxy.ts to /guest-game. Guest nav arrays are GUEST_NAV_ITEMS (Navbar) and GUEST_TABS (MobileNav).
- Cookie banner z-index is 130. Keep game overlays below it, or update the z-ladder comment in components/CookieConsent.tsx.
- Pre-existing wrong bannerUnlocked flags were not revoked. A one-off data audit could reset flags for users who do not own 'Odblokowanie banera' (careful: chest and clan grants of the item are legitimate).

### Open after phase 0
- Not tested: a network drop without a reload (connection-state recovery, ReconnectOverlay, the 3-minute lone-lobby hold, connect_error backoff), rejoin after another tab takes the seat, bot matches, and the HP round cap ending with survivors.
- Guest /contact needs TURNSTILE_SECRET_KEY and NEXT_PUBLIC_TURNSTILE_SITE_KEY in production, or guests are refused.
- railway.json drainingSeconds is not checked against Railway's schema. The drain also needs npm start to pass SIGTERM on.
- Rewarded ads: not tested against live AdSense.
- ~~Known gaps the agents listed: the room list still polls every 5 s; the podium is lost on a reload after the match; old wrong bannerUnlocked flags are not revoked.~~ Phase 8 fixed the podium. Still open: the 5 s room-list poll and the old bannerUnlocked flags.
- ~~Minor: the UI allows Start HP from 500 but the server allows 250; the UI allows up to 10 players but the server allows 16; a quick-match host can still change settings, including max players.~~ Phase 8 locked quick-match settings on the server. Still open: the HP and player-count mismatches.
- Already there before this phase: two people who send each other a friend request at the same moment can end up with two rows.
- Local DB: tester2 and test game data remain; the panoramas are back to inactive.
