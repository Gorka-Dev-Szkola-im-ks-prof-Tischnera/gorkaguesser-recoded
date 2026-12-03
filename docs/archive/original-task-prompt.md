You are a senior full-stack developer working on GórkaGuesser — a GeoGuessr-style Next.js 15 web app where players guess school locations from panoramic photos. Your task is to fully redesign and fix the **Versus page** (multiplayer lobby + game modes). Work through the tasklist below in order. Do not skip items. After finishing each section, briefly confirm what was done before moving on.

---

## TASKLIST

### 1. UI/UX Consistency Fix (CRITICAL BUG)
- [ ] The UI is currently inconsistent between Guest, Solo, and Versus modes — fix all shared layout/component discrepancies so all modes share a unified design system
- [ ] Audit shared components (header, chat, game container, buttons) and normalize them

---

### 2. Responsive / Mobile Redesign
- [ ] Fix **top 3 leaderboard not displaying on mobile** — audit the component for any desktop-only CSS (e.g. `hidden`, fixed widths, overflow issues) and make it fully visible on small screens
- [ ] The Versus page is not usable on mobile — full responsive overhaul required
- [ ] Chat must be hideable: add a toggle button (e.g. chat icon in corner) visible on all screen sizes; on mobile it should default to hidden
- [ ] All interactive elements must be properly sized for touch
- [ ] Research modern game lobby UI patterns for inspiration (e.g. Kahoot, Gartic Phone, skribbl.io style layouts)

---

### 3. Versus Lobby – Settings Panel
- [ ] Replace `select max gracze` with a **slider** component
- [ ] Replace `rundy` with a **slider** (range: 3–10)
- [ ] Replace `czas` with a **slider**
- [ ] Add **SVG icons** next to each game mode option in `tryb gry`
- [ ] Settings should also be accessible mid-lobby via a settings button/icon somewhere in the lobby view
- [ ] Only the **host** can change settings; non-host players see them as read-only but can **suggest** a change (sends a chat-style suggestion notification to host)

---

### 4. Szybka Gra 1v1 – Fix
- [ ] "Szybka Gra 1v1" button does not work and does not add players — fix the logic completely
- [ ] Clicking it should properly matchmake and populate the lobby with the opponent

---

### 5. VS Mode Logic
- [ ] If `max gracze = 2`: show a classic **"VS" layout** (player left vs player right)
- [ ] If `max gracze > 2`: show a **top bar listing all players** with "vs" between them
- [ ] Player boxes must display: avatar/pfp, custom equipped font, background, and tag (same as leaderboard rendering) — fix pfp and cosmetic display bug

---

### 6. Player Box – Context Menu
- [ ] Each player in the lobby has a **3-dot menu** (⋮) in the top-right corner of their box
- [ ] Host-only options: `Wyrzuć`, `Wycisz`, `Ban` (Ban is a host/admin-only feature — regular players cannot ban)
- [ ] All players option: `Wycisz dla siebie`
- [ ] If admin mutes a player, the muted player sees a visible indicator that they've been muted

---

### 7. Chat Improvements
- [ ] Implement **anti-spam** — rate limit messages (e.g. max 3 messages per 3 seconds per user)
- [ ] Chat is hideable (see section 2)
- [ ] Clicking header navigation links while in Versus mode must **not** kick the player from the game — use a confirmation modal or block navigation entirely during active game

---

### 8. Economy – Gems & Coins in Versus
- [ ] Versus is the primary mode for earning **gems** — implement gem rewards on game completion
- [ ] Also award **coins** after each game (smaller amounts)
- [ ] Add a **banner in the lobby** promoting: *"Zaproś znajomych — zarabiaj więcej gemów!"* (invite friends = more rewards)
- [ ] Post-game reward screen should show breakdown: coins earned, gems earned, score

---

### 9. Lobby Ready System & Countdown
- [ ] When the host marks ready, start a **60-second countdown** visible to all players
- [ ] Game starts automatically when countdown hits 0, even if not all players clicked ready
- [ ] Show ready/not-ready status per player in the lobby

---

### 10. Modifiers System
- [ ] Add gameplay modifiers (e.g. `Pikselizacja`, `Skala szarości`, `Mgła`, `Zniekształcenie`, view restrictions)
- [ ] **All modifiers are free** in Solo and Versus modes — no paid/locked modifiers
- [ ] Only the **host** can enable modifiers in Versus
- [ ] Non-host players can **suggest** a modifier (sends suggestion to host, host approves/denies)
- [ ] Fix `Pikselizacja` (pixelation) modifier — currently broken on mobile; ensure the CSS/canvas filter applies correctly on touch/mobile devices

---

### 10b. Game Mode Difficulty & Economy Scaling
- [ ] Harder game modes (e.g. `Hardcore`, short time limit modes) should grant **increased XP** and **more gems** (still low amounts, not large)
- [ ] Less time per round = more XP + more gems as a multiplier bonus
- [ ] **Versus mode awards XP** — implement XP rewards on game completion in all versus game modes
- [ ] Versus XP has a **player count multiplier**: each additional player beyond 1 adds `+0.1x` XP (e.g. 2 players = 1.1x, 3 players = 1.2x, 4 players = 1.3x, etc.)
- [ ] Display the active bonus multiplier somewhere visible in the lobby/mode select (e.g. `+50% XP`, `+1 gem/round`, `👥 1.3x`)


---

### 10c. Quests Expansion
- [ ] Add more **stałe questy** (permanent/repeatable quests), including modifier-related ones. Examples to implement:
  - *Użyj modyfikatora X w grze* (use a specific modifier)
  - *Zagraj rundę z włączoną Pikselizacją*
  - *Ukończ grę ze wszystkimi modyfikatorami wizualnymi*
  - *Zagraj 3 gry w trybie Versus*
  - *Zaproś znajomego do lobby*
  - *Zgadnij lokalizację w mniej niż 10 sekund*
  - *Zdobądź 5000 punktów w jednej rundzie*
  - *Wygraj grę eliminacyjną (Najlepszy Wynik)*
  - *Ukończ grę solo bez podpowiedzi*
  - *Zagraj X rund z krótkim czasem (czas < Y sekund)*
- [ ] Add more **overall quests** (one-time achievements / milestone quests):
  - *Zagraj swoją pierwszą grę Versus*
  - *Wygraj pierwszą grę Versus*
  - *Przeżyj 5 rund w trybie Utrata HP*
  - *Zaproś 3 znajomych do jednego lobby*
  - *Ukończ 10 / 50 / 100 gier*
  - *Zdobądź łącznie X punktów*
  - *Użyj każdego modyfikatora co najmniej raz*
  - *Zaloguj się X dni z rzędu*
  - *Zdobądź miejsce w top 3 na tablicy wyników*
- [ ] Quest rewards should include XP, coins, and occasionally gems
- [ ] Quest progress should be visible on the quests page with a progress bar per quest
- [ ] After each round, show a **map** with:
  - All players' guess pins
  - A line from each guess to the correct location
  - Each player's round score
- [ ] Animate score addition: score flies in from right → adds to total (e.g. `+1450` slides in)
- [ ] Show overall leaderboard after each round

---

### 12. Game Mode Logic Overhaul

#### Standardowy (Standard)
- Normal scoring per round
- After game: award coins + small gems
- Post-round map screen (see section 11)

#### Utrata HP (HP Loss)
- Each player starts with **2000 HP**
- Scoring threshold: if score ≥ 500 → no HP loss
- If score < 500 → lose HP equal to `500 - score` (e.g. score 450 = lose 50 HP)
- Each round the minimum-score threshold increases by a **0.1x multiplier** per round (e.g. round 2 threshold = 550, round 3 = 605, etc.) — implement the formula correctly
- Player is eliminated when HP reaches 0
- Post-round map screen applies

#### Najlepszy Wynik (Elimination)
- After each round, the player with the **lowest score is eliminated**
- Game continues until **1 player remains** (winner)
- If tie for last place, define a tiebreaker rule (e.g. both eliminated, or sudden death)
- Post-round map screen applies

---

---

### 14. Admin Panel Fixes

#### Panorama Location – "Across Multiple Floors" Checkbox
- [ ] Each panorama location in the admin panel has a checkbox: **"Obowiązuje na wielu piętrach"** (across multiple floors)
- [ ] When enabled, the admin can select **which floors** the single map pin is valid on (e.g. stairs visible from floor 1, 2, and 3 — all three count as correct)
- [ ] Fix the current broken implementation — floor multi-select must correctly mark all selected floors as valid answers for that location
- [ ] UI: checkbox toggles a floor selector (checkboxes or multiselect for floors 1–5); selected floors are saved with the location

#### Admin Panel – Floor Map Loading
- [ ] Fix the admin panel so that the **5th floor map loads correctly** — currently it fails to load
- [ ] All game modes tested end-to-end
- [ ] Mobile layout verified
- [ ] Cosmetics (pfp, font, bg, tag) display correctly in all modes
- [ ] Navigation doesn't eject player from active game
- [ ] Anti-spam works in chat
- [ ] Economy rewards fire correctly
- [ ] Modifier suggestions work for non-host players
- [ ] Host countdown and auto-start work
