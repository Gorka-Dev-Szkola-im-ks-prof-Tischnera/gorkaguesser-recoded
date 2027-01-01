# Changelog

## [3.2.0] - 2027-01-01

### Added
- **The gym is a building of its own.** The map has the tabs "Szkoła" and "WF" in solo, Versus, the puzzle of the day, Eksploruj, "Dodaj miejsce" and the admin panel. The gym has two floors (WF-1 downstairs, WF-2 the hall), and a panorama goes there like anywhere else: pick "WF", the floor, and drop the pin. A guess in the other building is a wrong floor: no points, however close the pin. The server checks that a floor exists in its building, and an old client that names no building means the school.
- **An account without the school login.** "Pierwszy raz" asks for a nick, an e-mail and a password, and that is all: Cloudflare Turnstile checks the visitor in the background, the username is made out of the nick (a taken one gets a number), and the new player is signed in at once. The code from the mail can wait three days. It is on by default, `CLASSIC_REGISTRATION=off` switches it off, and a production server without the Turnstile keys keeps it off. The school login stands right under it.
- **Signing in with the e-mail address.** The form with a password takes the nick in any letter case or the address. All of them count as one account for the limit of wrong passwords.
- **New link previews.** A link to the site, a room, a player or the puzzle shows the new look on Discord and everywhere else. The picture is named in one place (`SHARE_IMAGE`), and the old address leads to the new file.

### Changed
- **More of a page on a short phone.** An iPhone under Safari's bars leaves 664 of the 844 px the screens were drawn for. There the title, the gap under it and the sun behind GRAJ are smaller, so the podium of the ranking or the first thing in the shop is on the screen without scrolling. On a taller phone nothing changes. The smallest lettering went up from 8 and 9 px to 10.
- **GRAJ in Solo shows the settings first.** With "Zapamiętaj mój wybór" ticked it starts at once with the remembered ones, which are changed under the strip of tape as before. A game left in the middle is gone back to without asking.
- **A profile scrolls as one page.** The cover, the name and the paper slide up together under the bar on top, and the wheel works anywhere over them. Before, the computer's header folded away in a jump and only the middle column scrolled.
- **Your own cover is a photo taped to the wall.** It always hangs in the shape it is cut to (4 : 1, the middle 3 : 1 of it on a phone), whole, instead of being stretched behind the bar and cut at the sides. The cutter shows what a phone leaves out, and "Cały obrazek" keeps a picture of any shape on a blurred copy of itself. New covers are saved up to 2000 px wide.

### Fixed
- After signing in from the sheet "Tylko na koncie" the page stayed a guest's until the green button was pressed, so closing the sheet looked like being signed out. Every page of a guest now comes back as the player's own by itself, also when the sheet or the tab that asked was left before the sign-in was done.
- The GorkaAPI sign-in window closed at once when something went wrong. It now stays open and says why.
- GorkaAPI's own sign-in page shows our logo again (`/gg/assets/logo.png`).
- The library's grey "Loading..." no longer shows over "Runda 1" in Solo.
- The nightly puzzle job ran again every 30 seconds until midnight instead of once.

## [3.1.0] - 2027-01-01

The redesign: every screen drawn again, and the server features it needed. It goes live together with the season "Plan lekcji".

### Added
- **A new look for the whole site.** Stickers on a wall, torn paper, ink outlines and loud lettering, from the sign-in to the admin panel. The phone and the computer are two layouts, not one stretched: a phone gets a dock and big buttons, a computer gets keys (space plays, arrows change the mode, Escape goes back) and a page that never scrolls. The parts are in `components/redesign`, the styles in `styles/redesign`, and `docs/design/design-system.md` says how to use them.
- **One mode at a time.** The play screen shows a single mode with its picture and its rules; swipe or press an arrow for the next one.
- **Chests, boosts and frames in 3D.** Turn a chest and break its lock, drink a boost through a straw, hang a frame on yourself in front of the mirror. A small WebGL engine of our own (`lib/redesign/gg3d.js`), no library.
- **Sounds.** Real CC0 recordings (`public/gg/r/sfx`), listed with their authors in `docs/design/sounds-credits.md`, with a switch and a volume in the settings.
- **The pass after a game.** The summary of a solo game and of a match shows how far the pass moved, and what it unlocked can be collected right there.
- **Past seasons at `/sezony`.** Every season with your place, level, points and the things that came with it.
- **The ranking of the month**, next to the season and the all-time boards, and the best player of every finished month.
- **The GorkaCoin in the shop.** A real 3D-printed coin for 10 000 coins and 1 000 gems. Only what was earned by playing counts (not what came from ads), one per person, with a limited number of pieces. The order asks for a Discord or Instagram name, can be taken back while nobody has handled it, and is managed in the admin panel.
- **Pop-ups of the day.** Up to three a day, chosen and written in the admin panel, shown only to those they fit, and silenced until something new is published.
- **A profile you can shape.** A description in several styles, favourite floor and mode, the place of the cover picture, a sign for a linked school account.
- **Your year.** The first visit after the update shows your numbers of 2026.
- **Floor plans drawn with a ruler**, in the same coordinates as before, plus the two floors of the gym (switched off until it has panoramas).

### Changed
- **A new season starts everybody from zero**: the level, the XP, the pass and the season points. Coins, gems, items, friends, the class and the all-time statistics stay. The final standings of the season before are stored first (`lib/seasonRoll.ts`).
- **The things of a finished season leave the shop.** Whoever owns them keeps and wears them, marked with the season they come from; an admin can keep a single item on sale. This replaces "no exclusives" from 3.0.0.
- **Total points, games and wins are never zeroed.** The season and month boards read their own counters (`PlayerPeriodStat`).
- **The dock** has Sklep, Karnet, GRAJ, Ranking and Znajomi; the profile and the settings open from the avatar.
- **The faces of the interface** are GG Titling and GG Text, made from Paytone One and Saira Semi Condensed (`scripts/fonts/gg-faces.py`) with the metrics the design was drawn for.

- **Mails** (new password, confirmation codes, messages from the team) wear the new look, with our own fonts instead of ones from another server.
- **`npm start` brings the season itself.** `prisma/launchSeason.ts` runs the shop and season seeds when "Plan lekcji" is missing from the database (`SEASON_SEED=off` stops it), so nobody has to do it by hand before midnight.
- **The game can wait behind the countdown.** With `LAUNCH_AT` its server shows the pages of `countdown/` until that moment and then opens by itself (`lib/curtain.ts`), so a launch at midnight needs no deploy at midnight.
- **The brand kit** on `/branding` is packed from the page's own data (`npm run brand:kit`): the crowned logo, the palette and our fonts with their licences. 0.6 MB instead of 10.

### Removed
- Gorek, the mascot. The logo is the pink one with the crown.
- The light and dark theme: there is one look. "Wysoki kontrast", "Mniej ruchu" and the other accessibility switches stay.
- The old component kits `components/gg` and `components/shell`, and the pictures only they used.

### Fixed
- Two rewards at the same moment can no longer overwrite each other's XP: every payout adds to what the row holds at that moment (`planGrant`).
- Leaving the podium after a match against a bot was saved as a second, lost match.
- Six games that ended at once paid the invitation bonus six times, and an achievement with a duplicate row paid more than once. Both pay once.
- An API path with a dot in it skipped the check for banned accounts, and a player banned in the middle of a match was still paid.
- Several games of one player that ended together overwrote each other's quest progress.
- Broken request bodies answer 400 instead of 500 in the shop, the pass, the ads and the end of a game.
- A quick match keeps searching after the connection drops for a moment, and a shot given into a dead connection is sent again when it is back.
- A reload in the middle of a solo game keeps the game when the server cannot answer for a moment; it used to start over.
- The "×1,5" ad button on the podium of an online match is gone: it could never pay.

### Database
Eight migrations, `20261230100000` to `20261231190000`: counters per season, month and year, the GorkaCoin, the season of every shop item, the archive of a season, pop-ups, profile descriptions, an index and an empty December, because the monthly ranking begins in January. They only add.

## [3.0.0] - 2026-12-12 (wersja testowa)

A test build of the redesign and the season "Plan lekcji", for the test server before it reaches players. It covers phases 0 to 8 of `docs/plan/PLAN.md`: stability, the game shell, the game screen, the season and its shop, online modes and power-ups, the social layer, the school walk, the school-account login and the release pass.

### Added
- **A game, not a website.** A HUD on top (avatar with its frame, a level ring, coins, gems, the streak) and a dock at the bottom (Dziś, Karnet, GRAJ, Sklep, Profil), both clear of the phone's safe areas. `/home` is a full-screen main menu with tilted mode tiles on school art and a "Dziś" strip; guests get the same menu with the account-only modes locked. Pages move with view transitions, every section has its own loading screen with a tip, and a tapped link shows that it is working. The look is Y2K, graffiti and stickers from the first screen to the last.
- **One "Ustawienia" sheet.** Theme (following the system by default), "Mniej ruchu", "Wysoki kontrast", the low-time effect, power-ups in online games, online visibility and who may invite you. "Mniej ruchu" and `prefers-reduced-motion` collapse every CSS animation, and every JS animation reads the same switch through `useReducedMotion()`.
- **Floor plans drawn as SVG.** The five floors are traced into layered SVGs (rooms, walls, doors, stairs, labels) in the same 2000 × 2000 space as the old PNGs, so no stored coordinate moves. One map component serves the guess map, the versus answer map, the explore editor and the location picker: a full-height sheet on a phone, pinch zoom, a draggable pin and 44 px controls. `NEXT_PUBLIC_MAP_SVG=off` brings the PNGs back.
- **A new round screen.** Keyboard shortcuts come from one table (M or Tab for the map, 1 to 5 for the floors, Space or Enter to guess, R to reset the view, Q and E for power-ups, ? for the list), and /dostepnosc prints the same table. When the clock runs low the screen gets a red vignette, a growing shake and a heartbeat for the last three seconds; the window opens at 10 s or a third of the round, whichever is shorter, and the effect has its own switch. A 3-2-1 countdown starts every round and every full lobby. The versus podium is a stadium, and the solo summary grades the game from S to C with a strip of every round.
- **Season "Plan lekcji" and its pass.** It runs from 1 January 2027 (00:00 Warsaw time) to 25 June 2027. A 100-level track with 88 new cosmetics and 12 chest and boost levels (`prisma/seedSeasonPlanLekcji.ts`, `npm run db:seed:season`). The pass runs on its own points (`User.seasonXp`), earned next to every XP award, so a new season resets the pass and never the account level. The live season is read from the `Season` table by date, and `SEASON_PREVIEW=<key>` shows another one on a test server without touching anyone's points.
- **The season's cosmetics.** 16 avatar frames made of school things, each its own drawing (a basketball, a flask, a globe, a pair of compasses, a school bell, a paper plane and more), 11 title tag styles, 16 nickname styles, 8 fonts, 10 school profile themes, 6 guess pins and 12 chat stickers.
- **A new shop.** Fixed shelf slots per category with a three-day dwell, a countdown to the next rotation, "Wraca za ~N dni" on anything off the shelf, a "Stała oferta" that never rotates, a try-on for all seven cosmetic kinds on your own avatar, nick, tag and theme, and seven bundles at 20% off, priced from the items you are still missing.
- **Five new online modes.** Pojedynek (one on one, 1000 HP each, the weaker round costs the point difference with a growing multiplier), Blitz (20-second rounds, a faster shot keeps more of its score), Klasa na klasę (class averages, round by round), Razem na Węglarza (everyone against a roster bot, on three difficulty levels) and Nagła śmierć (a wrong floor or no shot and you are out). With Klasyk, Utrata HP and Najlepszy wynik that makes eight. Quick match queues Klasyk and Blitz separately, and every new mode has its own icon and gem bonus.
- **Power-ups in versus.** +15 s, Podpowiedź piętra, Zawężenie, Tarcza (HP modes) and Czysty obraz (rooms with visual modifiers). One is earned for a 400-point round, two 300-point rounds in a row or two last places in a row; you hold at most two and use one a round, with Q and E or a tap on the tray above the map button. A custom room can switch them off (quick match plays without them, and they never appear in rated bot matches), and "Power-upy w grach online" in Ustawienia turns them off for your account.
- **Presence, duels and party invites.** A signed-in tab keeps one realtime connection and shows its player as online, in a lobby or in a game. "Wyzwij" sends a 30-second challenge that opens a private Pojedynek when accepted, and "Zaproś znajomych" pulls online friends into your custom room. A player who is offline gets a notification instead. "Pokazuj, że jestem online" and "Kto może mnie zapraszać" control both.
- **/znajomi.** Friends, requests, search, suggestions and an invite tab with a QR code and a share button, plus unfriend and block. A block hides the two players from each other everywhere.
- **Profiles and badges.** A profile shows the daily streak, versus results per mode, puzzle stats, the class, a GorkaAPI chip, online status, mutual friends and a "Gablota" of three pinned items. Fourteen badges, each with its own art: streaks of 7, 30 and 100 days, levels 10, 25, 50 and 100, 10, 50 and 100 versus wins against people, GorkaAPI verified, and the granted Oficjalny współtwórca, Moderator and Łowca bugów ("Potwierdź błąd" on a contact thread hands out the last one).
- **A livelier versus chat.** Player chips with cosmetics, timestamps, a view that sticks to the newest line, stickers and five quick reactions, reporting a message to moderation, and the last 30 lines replayed when you join or rejoin.
- **A walk through the school.** Admins and moderators link panoramas in a new "Połączenia" tool (`/admin/lern-map/polaczenia`): tap two to link them, accept generated suggestions that never cross a wall, and drag every arrow into place. Players walk on labelled arrows on the floor, tap checkpoints on the plan, and type a room into "Jak dojść do…" for the shortest route, stairs included. Phones get a mini map and smaller panorama copies.
- **School-account login first.** "Zaloguj szkolnym kontem" (GorkaAPI) leads the login page, with a step-by-step helper for a first sign-in on GorkaAPI's own `/pomoc`; the password form folds under "Mam stare konto". `/register` starts the GorkaAPI sign-up, a referral code survives it, and a banner offers password players a link to their school account. Classic registration stays in the code behind `CLASSIC_REGISTRATION=on`.
- **Contact categories.** `/contact` takes a category (konto, błąd, pomysł, gracz, inne), can be prefilled from a link, and is open to guests behind Turnstile.
- **A public site layer.** One header and footer for public pages, metadata and canonical URLs on each of them, JSON-LD on the landing page, a server-rendered leaderboard, a sitemap and robots rules.
- **Player guides.** `/jak-grac`, `/tryby`, `/faq` and `/o-nas` carry the countdown site's guides over to the running game, with numbers read from the game's own code; the countdown's `/prywatnosc`, `/kontakt`, `/nowosci` and `/o-grze` redirect (307) to the game's pages, and `/privacy` gains a "Reklamy Google (AdSense)" section.
- **"Co nowego w 3.0?" in the game.** The stack on `/home` walks through this release, and the loading-screen tips are rewritten for the eight modes, power-ups, shortcuts, the pass, the shop, friends and the walk.

### Changed
- **Lobbies hold together.** A seat survives a reload or a short drop (45 s of grace, 3 minutes for a host alone in a lobby), joining twice does nothing, and a server restart lets running matches finish for up to 60 s and says so on screen. A lobby counts down 15 s once two players are ready and starts at once when everyone is; quick match seats both players as ready and starts after 5 s.
- **HP modes make sense.** Utrata HP starts at 1000 HP and the threshold grows 12% a round. In the elimination modes "rounds" is a cap and survivors rank first. The room form asks for the mode first, shows only that mode's settings with its rule in one line, and sends only what changed. Only the winner's podium card is stamped WIN.
- **No exclusives.** Every cosmetic on the pass is also an ordinary shop item, priced by rarity, that comes and goes with the rotation; the old "limited" rarity is folded into legendary. Class titles stay class rewards.
- **Cosmetics everywhere.** Frames, nickname styles, fonts and tags show on the leaderboard, profiles, the HUD, lobbies, round results, the podium, chat, friends, search, classes, notifications, gifts, referrals and the puzzle board.
- **The solo clock starts when the panorama is on screen**, and the server enforces the limit with 8 s of slack. A round ended by the clock reads "Za późno!".
- **Phones load smaller panoramas** (640, 2048 or 4096 px wide, resized once and cached), and the next round is fetched during the results without starting its clock.
- **Ads only where they belong.** Each slot is switched on by its own `NEXT_PUBLIC_ADSENSE_SLOT_*` variable, ads are always non-personalised, there is at most one per screen, and never one in a round, a lobby, the map or chat.
- **Referrals ask first.** Signing up through a friend's link sends them a friend request instead of making you friends on the spot.
- **The legal pages come from one registry.** `/cookies`, `/privacy`, `/regulamin` and `/dostepnosc` read `lib/legalRegistry.ts`, which `npm run legal:check` compares with the code, and the cookie settings offer the same two choices as the banner.
- **Moderators can use the map tools.** `/admin/lern-map` and the "Połączenia" tool are open to moderators, and they find the editor in the Więcej sheet, on their panel and as "Edytuj mapę" on `/lern-map`; the rest of the admin panel is not.
- **Copy.** Mode, power-up and shortcut texts each come from one source, `/terms` redirects to `/regulamin`, and the long dash is gone from the interface.

### Fixed
- **Versus:** a reload no longer kicks you after 6 seconds; creating a room releases your old seat; private, bot and quick rooms no longer show in the room list; a match never serves the same panorama twice; Precyzja now narrows the scoring circle in versus too.
- **Chat** no longer prints HTML entities instead of quotes and ampersands, and a muted player cannot send.
- **Distances** read the same in solo, guest games and versus.
- **Guests** see no links to pages they cannot open, and `/game` takes them to the guest game.
- **Player search** ignores letter case and looks at display names too.
- **A friend request to someone who already invited you** now accepts their request instead of sending a second one.
- **The profile banner** unlocks only through "Odblokowanie banera", and a level reward that is switched off can no longer be claimed.
- **Title names** lost their Cyrillic look-alike letters, and the landing page no longer promises a sports hall or "25 nagród" that are not in the game.
- **The leaderboard's sticky "your row"** works off the first page.
- **Look-alike frames** are now different objects: frost hangs icicles as "Ramka Sopli", and the gold, storm and prism frames each got their own drawing.
- **One match per account:** a second tab cannot sit in another match, and an accepted duel waits as "Pojedynek czeka" instead of pulling you out of a solo round.
- **Versus clocks** count down against the server's clock, so a phone whose clock is a few seconds off shows the right time left and the low-time effect at the right moment.
- **After a versus match** the HUD's coins, gems, XP and level update at the podium instead of on the next page.
- **Quick match:** the seat that happens to be host can no longer change the room's settings or switch power-ups on.
- **Chat mutes:** staff can block a player's chat for 1 hour to 30 days from "Zgłoszenia" in `/moderate`, the sanction the rules describe.

### Security
- Rewarded ads pay only for an ad that really finished.
- A late solo guess scores 0 on the server, so the time limit cannot be stretched from the browser.
- `POST /api/contact` and `POST /api/auth/register` require a same-origin `Origin` header, and guests on `/contact` pass Turnstile.
- Friend, duel and invite actions validate their input, check that the other player exists and is not banned, and are rate limited (duels: 5 a minute, 20 an hour). Blocks work both ways and never tell the blocked player.
- Power-ups stay secret: what you hold, your hint, your shield and your extra time never leave your own connection; the room only hears "użył power-upa".
- Stickers and showcase items are checked for ownership on the server, bundles are priced on the server, and buying the same thing twice at once returns 409.
- Panorama preloads cannot leak a round: versus uses sealed, expiring tickets, and the solo key answers only once the round is handed out.
- `SEASON_PREVIEW` cannot write live pass points, and the season reset and the shop reset ask for the admin's password again, or, for an admin whose account has no password, for a school-account (GorkaAPI) login under 10 minutes old plus a typed phrase.

### Notes on how it is built
- **Migrations are hand-written and guarded** with `IF NOT EXISTS`, and `prisma migrate deploy` applies them at boot: `season_plan_lekcji`, `no_exclusives`, `power_ups`, `notification_actor`, `presence`, `panorama_links`, `social_badges` and the smaller ones before them. Never `prisma migrate dev`.
- **Presence, duel challenges and chat history live in process memory**, next to the rooms and the queue, so `railway.json` keeps one replica. More than one needs Redis or sticky sessions.
- **A test server stays out of search engines** with `SITE_NOINDEX=1`: an `X-Robots-Tag: noindex` header on every response, a `robots.txt` that disallows everything and a `noindex` robots meta. Never set it in production.
- **The headless test scripts write to the database** and belong on a dev or copy database: `lib/socket/dev/realtimeHeadless.ts`, `chatHeadless.ts`, `powerUpsHeadless.ts` and `lib/socket/modes/dev/headless.ts`.

## [2.3.0] - 2026-10-19

### Added
- **Class clans.** Every player can sign up to their school class at `/klasy`. Solo games, versus matches, paid bot matches and solved daily puzzles all add points to the class: 1 point per 10 score (250 for a perfect solo game), +40 for beating other people in versus, 60 for a puzzle, 30/10 for a bot match. One player can add at most 1 500 a day. Points are pooled per season, so a season reset starts every class from zero.
- **A ten-tier pass for every class.** Each class unlocks its own ten rewards together (2 000 to 160 000 points). Tiers 2 to 9 are drawn in an order seeded by the class, so no two classes share a pass, and one shuffled tier plus tier 10 carry titles with the class's own name ("Ekipa 2B", "Legenda 2B") that cannot be bought in the shop. A member claims a tier once they have given the class at least 150 points that season.
- **The ranking of all classes**, with each class's page showing its pass, its progress to the next tier and who carried it.
- **The no-bots pledge.** Joining a class means ticking "Gram sam i nie używam botów ani skryptów", told plainly that getting caught bans the account and every account linked to it. The server refuses a join without it and records when it was given.
- **Bot detection for solo games.** The server now measures each round itself (`GameRound.serverElapsedMs`) and flags: three or more rounds in a game answered at 90%+ accuracy in under 2.5 s including the image load; a client claiming a round took longer than the server saw (a forged request); 25 rounds in a row timed like a metronome; and 40+ games an hour or 300+ a day. Detection only raises a flag for a moderator. A game that is itself scripted gives the class nothing, and an open serious flag freezes the player's class points until someone looks.
- **Alt detection that never blocks.** HMACs of the IP address and of a new random device cookie (`gg_did`) are kept for 90 days. Moderators see pairs of accounts that played from the same browser or the same private address. Any address or browser shared by many accounts (the school wifi, a lab PC) is ignored as evidence, and nothing happens to anyone until a moderator decides "to ten sam gracz" or "różne osoby".
- **Ban for botting, with the alts.** One button in the new "Anty-bot" moderator tab bans the account and every account a moderator confirmed as the same person, removes their class points for the season and closes their flags. It shows exactly who will be banned before it does it, and never bans staff.
- **Classes in the admin panel.** Admins add classes (the pass is generated on the spot), recolour them and archive old years.

### Changed
- The solo summary says what the game gave your class, or points you to `/klasy` if you have none.
- "Klasy" is in the top bar and in the phone tab bar.
- The cookie list, privacy policy and rules describe the device cookie, the hashed signals and the bot-ban rule.

## [2.2.0] - 2026-10-12

### Added
- **Arrows on the floor of the 360, the way Street View does it.** The walk used to be a row of buttons under the sphere ("Panorama 26 · 7 m"). Every place you can walk to is now a chevron lying on the floor, in perspective, on a ring that turns as you look around, so the arrow that points down the corridor is the one at the top of the ring. Click one, or click the floor in its direction, and the camera turns to it, leans in, and the next photo fades in facing the way you were walking. Hovering an arrow names where it goes and starts loading that photo. Arrows are real buttons: Tab reaches them, Enter walks.
- **The plan follows you.** The 360 you are standing in is drawn on the plan as "you are here", with a view cone that turns live while you look around inside the sphere. On a phone, where the plan is a tab away, a small round plan sits in the corner of the 360 and opens the full one when tapped.
- **Picking a room shows it.** Tapping a room, finding it in the search or reaching it on the tour opens the best 360 for it (the one linked to it, else one taken inside it, else the nearest) already facing the room. A sphere with no direction yet turns to a label with the room's name instead. On a phone the sphere waits for "Zobacz w 360" rather than covering the card that was just asked for.
- **Which way a photo faces, in two clicks (admins).** "Ustaw kierunek" in the sphere: look at something you can find on the plan, click it on the plan, saved. Arrows appear on the floor straight away, and ±2° / ±10° buttons fine-tune it until the chevrons point at the doorways. `Panorama.northYaw` has existed since the 360s were added, but nothing in the interface could set it.
- **Five panoramas around the canteen come calibrated.** 26, 27, 28, 29 and 30, set by a migration that only fills an empty `northYaw`. Panorama 27 comes from a screenshot of it beside the plan (facing plan-up, canteen left, psychologist right), matched to the photo and squared to the walls it shows. The other four were set from things whose place on the plan is known: the glass doors, the Bistro doorway and windows, the exit door.

### Changed
- **The plan reads like a map.** The 360s are small dots instead of 30 px pins that covered the room names and each other. Room names are shown in full and wrap to two lines instead of being cut to "SALA RELIGIJNO…", "ŁAZ…" and "KA…". Each floor opens framed on what is drawn on it rather than on the whole 2000 px square, the floors sit in a column on the plan's edge, and the plan slides to a room or a 360 instead of jumping.
- **The room card lives on the plan.** It used to render under the map, below the fold. On a phone it is a sheet at the foot of the screen. Every room on the floor is also listed by name under the plan.
- **One arrow per direction.** Of two photos that lie the same way, only the nearer one gets an arrow, the way a street gets one arrow per direction. Arrows reach 18 m, or 28 m for a photo that would otherwise have fewer than two ways out, and say which room they lead into when the plan knows.
- **A 360 in a corridor says what it is next to.** "obok: Psycholog, Bistro" under the name, worked out from the rooms drawn around it.

### Notes on how it is built
- **The arrows are a stylised ring, not true 3D.** A ring at the foot of the view tipped back with a CSS perspective, the way Street View draws them. True placement on the floor would need the tripod height of every photo. The ring follows the camera by writing two CSS variables on every `position-updated`, so a drag costs a style recalculation, not a React render.
- **Walking no longer rebuilds the viewer.** `PanoramaViewer` gained `swapTransitionMs`: a new path is faded in on the live viewer with `setPanorama`, so there is no loading wall between two steps. The game does not set it and still gets a fresh viewer per round. Arrows and labels for the next sphere wait until its photo is on screen.
- **The cone listens to a tiny external store** (`features/explore/cameraStore.ts`) through `useSyncExternalStore`, so a drag inside the sphere re-renders one SVG on the plan and nothing else.
- **Arrows are laid out on the page**, from the panoramas and rooms it already holds, so a step starts loading the next photo at once. `/api/lern-map/panorama/[id]` now returns the panorama and its labels only.
- **Motion respects both switches.** The turn, the lean and the fade come from JS, so they read `prefers-reduced-motion` and the in-app "mniej ruchu" switch directly and jump instead. The plan's slide and the "you are here" pulse are CSS and stop on their own.

## [2.1.0] - 2026-09-07

### Added
- **The Karnet runs to level 100.** The track was designed for a hundred levels and shipped stopping at fifty, which put the last frame in September's reach and left the rest of the school year with nothing to climb towards. Levels 51–100 are the escalating half: eight more frames, six more profile themes, the two animation unlocks, the gold chests and the season's legendary titles. Nothing about levelling changed, `handleLevelUp` already ran to 10 000 and `LevelReward` never had a cap; the track was short because the seed was short.
- **Eight avatar frames for the back half.** Przypływu, Burzy, Kwitnąca, Magmowa, Runiczna, Kwantowa, Feniksa, and Mityczna at level 100. Each is paired with a profile theme of the same element further along the track, so finishing the run leaves you with sets rather than a pile of unrelated cosmetics.
- **Six profile themes**: Wulkaniczna Otchłań, Cyfrowy Deszcz, Burzowy Front, Runiczna Komnata, Złoty Świt and Mityczny Panteon, each with its own animated background class.
- **Eight season titles on the track**: Kartograf, Bywalec, Tropiciel, Weteran Sezonu, Nawigator, Łowca Poziomów, Arcymistrz and Legenda Sezonu, plus three shop fonts and two chests, so the second half is not fifty levels of currency.
- **Chapter markers and a jump bar on the track.** A hundred cards is roughly eight screens of horizontal scroll; the decade buttons above the track scroll straight to a chapter, and the progress bar gained ticks every ten levels with the halfway post picked out. Level 50 keeps a plate of its own now that it is the midpoint rather than the end.

### Changed
- **Every frame effect draws its own subject.** The frames were one object in twenty hues: a spinning gradient ring, plus a scatter of identical round white dots on four of them, so the solar frame and the void frame were the same picture twice. They are now twenty-three distinct decorations: the sun throws tapered rays under a counter-rotating corona, frost grows faceted crystal shards, the void pulls tendrils inward past an event horizon, a prism fans coloured beams, a phoenix beats wings, magma glows through cracks in a cooled crust, and the starfield finally uses the four-point star its dots were pretending to be.
- **`components/avatarFrames.tsx` is the one place a frame is defined.** Ring paint, glow, spin or pulse, band weight and decor all come from one `FRAMES` record; `UserAvatar` only assembles them. Adding a frame used to mean editing four hand-kept `Set`s and two colour maps spread across that component.
- **Battle-pass tiers draw the real item.** The tier card now renders `<ItemArt>` for anything that is not a frame, theme or currency, so a font reward shows its letterforms and a title shows its badge instead of a placeholder emoji. `/api/level-rewards` returns the granted item's own name and art for it, a reward row called "Font Cinzel" points at an item called "Cinzel", and rendering the reward's name in that typeface would print the wrong word.

### Notes on how it is built
- **Frame decor is SVG on a fixed 150×150 viewBox**, with the avatar as the circle at (75, 75) r = 50. One set of numbers works at 28 px in a leaderboard row and at 160 px on a profile, where the old particles recomputed pixel offsets per size. Below 52 px a sparser variant is drawn, the extra elements are noise at that scale and there can be twenty avatars in a leaderboard.
- **The motion is CSS and only CSS.** `prefers-reduced-motion` and the in-app "mniej ruchu" switch both work by collapsing CSS animations, so an effect driven from a rAF loop would silently ignore both. Neither has to learn a single effect's name.
- **Gradient ids come from `useId`.** Several avatars on one page each carry their own `<defs>`; a fixed id would mean every frost frame on the leaderboard picked up the first fire frame's amber gradient.
- **The seed is still idempotent and still matches rows by `requiredLevel`.** Extending the track to 100 is a seed change and nothing else, no migration, and rows that drop off it are deactivated by `retireReward` rather than deleted, so no `ClaimedReward` is ever orphaned.

## [2.0.5] - 2026-09-07

### Fixed
- **Signing in with GorkaAPI on a phone never came back.** There are no popups on a phone: `window.open` makes a tab, the tab that opened it goes to the background, and a backgrounded tab is frozen and often discarded, so the message carrying the verdict was delivered to nobody. The player returned from GorkaAPI to a page still saying "czekam na GorkaAPI" and nothing ever happened. A device that reports itself as mobile (or, failing that, one driven by a coarse pointer) now gives the whole tab to the flow and comes back through a redirect, which is the path that already covered a blocked popup. No second window, nothing to deliver.
- **A popup verdict is now read as well as heard.** The done page leaves its result in `localStorage` with a timestamp instead of clearing it a line later, and the opener re-reads it whenever that tab is looked at again. A `storage` event or a channel message only reaches a tab that was awake for it, and the opener spends the whole flow in the background. The value is consumed on read and anything older than one attempt is dropped, so a result can never outlive the run it belongs to.

### Changed
- **"Czy na pewno chcesz się zalogować" now happens on GorkaAPI, not here.** The button used to open a modal of ours before starting the flow, which proves nothing: an app vouching for itself is still the app, and an app that skips the question breaks no rule. GorkaAPI shows its own screen now, naming the app and the account it would sign in with, and nothing is handed over until the player presses the button on that page. One click here starts the flow, and the decision is made where the account lives.
- **The leaderboard only lists players who have played this season.** A season reset puts every account back to level 1 with no games and no score, so accounts nobody has touched since season one were indistinguishable from ones registered this morning, and there were enough of them to fill page after page. One game is what puts a player on the board, which is the rule the bot's ELO ladder has always applied to its own matches. The website board, the bot's global board, the rank on a player card and the end-of-season snapshot all draw the line in the same place, so none of them can disagree. A signed-in player who is not on the board yet is told why, with the way onto it.

## [2.0.4] - 2026-09-06

### Added
- **"Zaloguj przez GorkaAPI" on the login screen.** A second way in, under the existing "albo" rule: the school's own OpenID Connect provider. It opens in a popup, the student signs in on GorkaAPI, and the popup closes itself. Nothing changes for a player who never touches it, and the button is simply absent when `GORKAAPI_ISSUER`, `GORKAAPI_CLIENT_ID` and `GORKAAPI_CLIENT_SECRET` are unset, which is also how every existing deploy behaves until those are filled in.
- **A GorkaAPI sign-in with no linked account creates one.** The username, display name, class and address come from the verified claims, so the first sign-in is also the registration. The generated username is sanitised, checked for profanity and walked past collisions with both `User.username` and `User.referralCode`, since register sets the second from the first and it carries its own unique index. The account is created with `hasPassword = false` and a random bcrypt hash, so the column stays NOT NULL and nothing downstream has to learn about a nullable password.
- **"Migruj do GorkaAPI" in the profile.** The deliberate, signed-in half of the link, for a player who already has a password account. It has to be deliberate: a matching e-mail address is not proof. GorkaAPI can prove somebody controls their school address today, but the GorkaGuesser account registered under that address years ago was typed into our own form by whoever was at the keyboard. So a GorkaAPI sign-in whose address already belongs to an unlinked local account is refused with a message telling the player to sign in with their password and link the two on purpose. Auto-merging on an e-mail claim is how an OIDC integration turns into account takeover, and it is the one thing this feature will not do.
- **`GorkaApiLink` and `GorkaApiLoginTicket`, and `User.hasPassword`.** The link stores `sub` behind a unique index, because `sub` is the identity and the address is only a snapshot. The snapshot columns (username, class, role, graduated) are refreshed on every sign-in, so a change of form room reaches the profile without anybody re-linking, and the player's own local username is never touched.

### Fixed
- **An open redirect on the login screen.** `?callbackUrl=` was checked with `startsWith('/') && !startsWith('//')`, which lets `/\evil.example` through: a browser resolves a leading slash-backslash to another origin exactly as it resolves a double slash, so a crafted link plus a genuine, successful login sent the player off the site. The check now lives in one place, `lib/gorkaapi/returnTo.ts`, and the login form, the done page and both routes all call it. That module is deliberately free of node imports so the browser can have the same copy the server uses, because two hand-written copies of a rule like this are how they come to disagree.

### Changed
- **An account with no usable password cannot lock itself out.** Password sign-in refuses a passwordless account with the same generic failure as a wrong password, so nothing is enumerable. "Zmień hasło" becomes "Ustaw hasło" and drops the current-password field for those accounts, and both it and the reset-password link flip `hasPassword` back to true. "Odłącz" stays disabled, with the reason on screen, until there is a password to fall back on.
- **The login page is now a server component wrapping the form.** It reads whether GorkaAPI is configured on the server and passes it down, so no `NEXT_PUBLIC_` variable exists for a value that is not a secret but is also nobody's business, and the client bundle carries no provider configuration at all.
- **`/api/profile` reports `hasPassword` and `gorkaApi`**, which is where the profile learns whether to offer the link, the unlink or the set-password path.

### Notes on how it is built
- **The popup talks to its opener over a BroadcastChannel, not `window.opener`.** GorkaAPI sends `Cross-Origin-Opener-Policy: same-origin`, so the moment the popup navigates there the browsing context group is swapped: `opener` becomes null inside the popup and the opener's own handle reports `closed === true` while the window is very much open. Polling `popup.closed` would report a close that never happened. A channel between two pages of our own origin needs no opener and no origin check, and a `localStorage` write covers anything without it.
- **The callback never hands the browser a token.** It finishes the exchange server side and writes a single-use, two-minute, hashed ticket bound to one user id, then spends it immediately through a second Credentials provider so NextAuth mints the session. Nothing but an opaque status code reaches the URL bar.
- **Every failure ends on a page, never on JSON.** The start and callback routes are opened as a popup, so a 503 with a JSON body would leave a window showing raw text with nothing to close it. Both redirect to `/gorkaapi/done` with an error code that the opener turns into one line of Polish, and the flow cookie is cleared on every exit.

## [2.0.3] - 2026-09-03

### Added
- **Pins on the school map.** `MapArea.shape` gains `pin`: a single point drawn with the same answer pin the puzzle reveal drops on the plan, with the name hanging under it, for a door, a locker row, or anything that has a spot rather than a footprint. No migration: the column is a bare `TEXT` and the vocabulary in `lib/mapAreas.ts` is what validates it.
- **Marking rooms by drawing them.** The editor has a toolbar: Wskaż, Pinezka, Prostokąt, Koło. A box is dragged out over the classroom rather than dialled in with two sliders; the selected marker can be dragged to move it, and its corner handles (or the circle's edge handle) resize it. The draft is drawn on the plan in place of the saved marker, so what you see while dragging is what "Zapisz" writes. New markers are visible by default; the checkbox still hides one.

### Fixed
- **Nothing on the Eksploruj plan could be clicked with a mouse.** The map called `setPointerCapture` on its container at every pointerdown. Capture retargets every later event for that pointer at the capturing element, so the `pointerup` a room's button was listening for never reached it. The zoom buttons used the same event and had the same problem, and in the editor a press on one silently placed a new area under it. The container now takes the capture only once a press has moved past a drag threshold; a clean click reaches the element that was clicked and the markers are ordinary buttons with `onClick`.
- **The plan was cropped on a wide screen.** The view was fitted to the container's width and pinned to its top-left corner, so a wide desktop container showed the top half of the plan and the reset button put it back that way. It is now fitted to the smaller side and centred, and stays centred through resizes.
- **The wheel scrolled the page as well as zooming the plan.** React's `onWheel` is passive; the zoom is now a native non-passive listener that prevents the default.
- **Searching for a room or opening a 360 now scrolls the plan to it**, rather than highlighting something that may be off the edge of the view.

## [2.0.2] - 2026-09-01

### Added
- **The daily puzzle reveals its panorama.** A settled attempt now opens the whole 360 the crop came from, aimed at the window the pieces were cut out of and with that window outlined on the sphere, next to a floor plan carrying your pin and the answer. Both ways into the result state carry it, the guess that settles the run and a later reload of a day already played, so closing the tab no longer costs you the answer. The sphere still arrives as an opaque `/api/game/panorama/<token>` URL: a real path would name a pin in Eksploruj.
- **`DailyPuzzle.recipe`.** The generator rebuilds a stored day whose recipe is older than `PUZZLE_RECIPE`, so a change to how puzzles are cut reaches the week `lib/puzzleScheduler.ts` has already built ahead instead of waiting seven days. A day somebody has already opened is never rebuilt: swapping the atlas under a live attempt would strand every piece the player has placed. The admin list marks the days still on an old recipe.

### Changed
- **The puzzle crop is three times wider.** It was a fixed 900px window out of an 11904px panorama, 27 degrees, which is one locker door and no way to tell which corridor it is in. It is now the widest square that still clears the stretched poles, about 81 degrees, so the pieces show a place rather than a texture.
- **The whiteboard takes the shape of the screen.** The generator lays the scatter out on a fixed landscape board; fitting that into a portrait phone was decided entirely by the width and spent a third of the viewport on nothing, which is why the photo read as tiny. The board now takes the viewport's aspect and keeps its area, and the panels lost their 440px ceiling, on a 390px phone the solved picture goes from about 169px across to about 226px, and a desktop gains about as much.
- **Eksploruj works on a phone.** The plan has pinch-to-zoom, and every zoom (pinch, wheel or button) keeps what is under the pointer under the pointer instead of walking it off screen. With a 360 open, the plan and the sphere are one at a time below `lg` with a tab between them, rather than two half-height panels with the second one under the fold. The page sits outside the app shell and so has no navbar: it now carries its own link back.
- **Bigger controls where they are used with a thumb.** 40px zoom and reset buttons on both maps and the puzzle board, taller tabs, taller walk arrows, and the floor switcher as one scrolling row rather than three wrapped lines.

## [2.0.1] - 2026-09-01

### Added
- **Eksploruj shows the 360s**: every active, placed panorama now appears on the floor plan as a pin. Tapping one opens the sphere beside the map; arrows along its foot walk to the nearest panoramas on that floor, each labelled with its name and distance in metres. Neighbours are computed from map distance rather than an admin-authored graph, so the walk needs no content work.
- **Labels inside a 360**: an admin can look at a door, tap "+ Etykieta" and describe what is behind it. Stored as a direction (`yaw`/`pitch`) on the new `PanoramaHotspot` table, not as a position: an area is a footprint on a plan, a hotspot is a direction from one viewpoint.
- **Room search**: one box over both areas and panoramas, matching names and descriptions. Client-side, because everything the map draws is already in memory.
- **Rectangular map areas**: `MapArea.shape` is now `circle` or `rect`. A classroom is a rectangle; a circle over one either spills into the corridor or misses the corners. An area can also link to a panorama, so its card opens the sphere.
- **Scattered jigsaw**: the daily puzzle is a crop cut into ragged pieces (`lib/jigsawCut.ts`) and thrown across a whiteboard with drag, pan and pinch. A clock runs at the top.
- **The guess is open from the first second**: assembling is no longer a gate on it, and pays 20% instead (`PUZZLE_ASSEMBLED_BONUS`).
- **"Obróć kamerę"**: once per run, swaps to a second pre-generated crop of the same panorama aimed a quarter to three-quarters of a turn away, for the days the crop heuristic lands on blank wall. The clock keeps running.
- **A second puzzle scoreboard**: friends, and the whole field who played today.
- **A crate for finishing the daily puzzle**: its own `ChestOpening` source keyed to the day, so it is capped independently of the daily chest by the existing unique index.
- **Automatic daily generation**: `lib/puzzleScheduler.ts` builds a week ahead shortly before UTC midnight, and catches up on boot if today is missing. Spawned as a child process, because `server.ts` pins libvips to a single worker.

### Changed
- **A game round no longer names its panorama.** It used to send `{ id, panoramaPath }`, so a player could read `/panoramas/pano_42.jpg` from the network tab, find the Eksploruj pin serving that file, and read the answer off the map. Rounds now carry an opaque `/api/game/panorama/<token>` URL whose payload is AES-256-GCM ciphertext. Covers solo, guest and versus.
- **The puzzle atlas bakes in the alpha.** A JPEG of bare bounding boxes plus a client-side clip path would put slivers of each neighbour inside every cell, which is an adjacency oracle; masking before packing means the atlas is shuffled cells of disjoint cut-outs.
- **Currency art**: `coin` and `gem` resolve to the coin-stack and crystal-cluster art, which reskins the header, home, shop and reward rows at once.
- **The legal pages' back button** is a link to the main screen rather than `history.back()`.
- **The generator sweeps image bytes** off puzzles older than 30 days; only today's is ever served.

### Fixed
- **"Zaakceptuj wszystkie" did not dismiss the cookie banner.** `removeNpa()` deletes a property from the live `window.adsbygoogle` object, and deleting a non-configurable property throws in strict mode, which aborted the handler before `setVisible(false)`. "Tylko niezbędne" worked only because its counterpart is a plain assignment. Both paths now dismiss first and talk to gtag last, inside a `try`. The privacy page had the same latent bug in its "✓ Zapisano" path.
- **The app icon had a black background.** The art was exported flattened onto black, so every icon was fully opaque with pure black over ~73% of its pixels. `scripts/stripIconBackground.mjs` recovers the alpha exactly rather than guessing.
- **The floor plan opened blank inside a hidden tab.** `FloorPlanMap` retried its fit once on the next frame, which covers a container mid-layout but not one that is `display: none` and measures 0×0 for as long as it stays hidden.
- **Removed the confetti sheet composited over an opened crate.** The open-chest art carries its own burst.

## [2.0.0] - 2026-09-01

### Changed
- **Complete visual redesign.** Hard ink outlines, tape labels, paper cards and handwriting in place of smooth cards and gradients; a pink/purple/lime/cyan palette applied consistently; separate typefaces for headings, numbers, body and margin notes; hand-drawn icons and stickers instead of an emoji set; the Blob mascot across results, empty states and errors; light and dark each tuned on their own rather than one derived from the other. Every screen, home, game, results, shop, profile, leaderboard, battle pass, admin and the legal pages, moved onto it.

## [1.4.0] - 2026-05-08

### Added
- **Display names (nicknames)**: every account now has a separate public display name and a permanent login tag. The display name appears everywhere (leaderboard, versus, profiles, search, friend list); the tag (`@username`) is only shown on your own profile. Display names can be changed at any time from profile settings; tags are immutable. Existing accounts automatically received their tag as their initial display name.
- **Display name on registration**: the registration form now asks for both a Tag (login credential, permanent) and a Display Name (public nickname, changeable), with clear Polish labels explaining the difference.
- **Search by display name**: user search now matches both the tag and the display name.

### Fixed
- **Bot verification (Cloudflare Turnstile)**: the CAPTCHA widget now renders correctly on the registration and login pages in production. The build argument `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is now properly forwarded to the Docker build step so the widget key is baked into the JS bundle.

## [1.3.1] - 2026-04-27

### Added
- **Email grace period**: unverified users can now log in and play for 3 days; a banner below the navbar shows days remaining with inline options to verify email or change email without leaving the page
- **Inline verification in banner**: clicking "Wyślij kod" sends a 6-digit code and reveals an OTP input row directly in the banner; on success the page refreshes automatically
- **Inline email change in banner**: "Zmień e-mail" enters a new address inline, sends a code to the new address, then confirms it, all without navigating away
- **Soft-lock page `/verify-required`**: after the 3-day grace period expires, users are redirected to a dedicated page where they can only verify email, change email, log out, or contact support
- **`POST /api/auth/send-verify`**: authenticated endpoint for sending a verification code to the logged-in user's email; rate-limited to one send per 58 seconds

### Changed
- Login is no longer blocked for unverified accounts, the verification gate moved to a persistent banner and soft-lock rather than a hard auth block
- Proxy DB query consolidated: `isBanned`, `emailVerified`, and `createdAt` fetched in one round-trip instead of two separate queries

### Fixed
- Registration no longer leaves users stranded at the login page with a code and nowhere to enter it

## [1.3.0] - 2026-04-27

### Added
- **Custom domain**: the game is now served at **gorkaguesser.pl** with transactional emails sent from `noreply@gorkaguesser.pl` via Resend SMTP
- **Email verification on registration**: new accounts must verify their email with a 6-digit code before logging in; code is sent automatically after registration and the user is redirected to a dedicated OTP page with auto-advance inputs, paste support, and a 60-second resend cooldown
- **Login guard for unverified accounts**: login is blocked for unverified users with an actionable error toast linking directly to the verify page
- **Code-based email change**: changing your email in profile settings now sends a 6-digit code to the new address instead of a link; the profile page shows an inline code-entry step without leaving the page
- **Admin email composer**: new *Email* tab in the admin panel with a full compose form: recipient field with live user search (filter by username or email), subject, body (up to 10 000 chars), quick-fill templates (support reply, warning, update announcement), and a branded HTML email using the GórkaGuesser dark theme
- **Admin mass-notify**: *Powiadom wszystkich o weryfikacji e-mail* button in the Users tab sends an in-app notification and email blast to every account, asking users to update fake emails before the next update; shows count of notifications and emails sent
- **Professional email templates**: all transactional emails (password reset, email verification, email change) redesigned with a dark-card layout, coloured accent bar per type, icon badge, prominent CTA, and branded footer; verification emails display the 6-digit code as large individual digit boxes

### Changed
- Password reset email uses an indigo accent; email change confirmation uses cyan; email verification uses indigo; admin mass-notify uses violet, colour distinguishes action type at a glance
- Email change helper text updated from "a link will be sent" to "a 6-digit code will be sent"
- Login error message updated to mention email verification as a possible reason for login failure

### Fixed
- `useSearchParams()` on `/verify-email` page wrapped in `<Suspense>` boundary, fixes Next.js 16 prerender build error

## [1.2.1] - 2026-04-25

### Added
- **Precyzja** modifier, tightens the 500-point perfect-score radius from 30 px to 15 px (+20% XP & coins)
- Map guess margin of error raised to 30 px radius (up from 15 px), easier to land a perfect 500

### Fixed
- Multi-floor panoramas (e.g. Panorama 49 floor 4/5): guessing a valid alternate floor no longer returns "wrong floor", `validFloors` data was parsed but never passed to the scoring function

## [1.2.0] - 2026-04-25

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
- Custom domain **gorkaguesser.pl** replaces the Railway URL, the game is now accessible at a proper address
- `/discord` redirects to the Discord server (discord.gg/8ZwGyV73E8)
- Versus HUD layout applied to solo and guest game modes
- Improved Versus results map with clearer distance pins
- Optimised server resource usage to stay within Railway $5/month budget

### Fixed
- Username displayed as "Gracz" on join via invite link, guest nickname system reworked
- Versus: HP display, live leaderboard, last-round results, and panorama desync
- 6 simultaneous bugs: profile pictures, Na Żywo score, mobile modifiers, map pan/zoom/display
- Mobile UX: map thumbnail, hint collapse, panorama desync, result pins
- Mobile UI: map scale bar, guess stress setting
- Duplicate `bannerBlurBg` identifier in `PublicProfile` interface causing build error
- `Buffer` type mismatch from `sharp` `.toBuffer()` in avatar and banner routes
- OG image URL was relative, fixed to absolute so Discord preview renders correctly
- Invite page moved from `(public)` to `(app)` route group to fix routing conflict

## [1.0.0] - 2026-03-25 (Rewrite)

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
- CV-1: Client-side score manipulation · scores now computed server-side
- CV-2: CORS wildcard · restricted to configured `NEXT_PUBLIC_APP_URL`
- CV-3: Unauthenticated Socket.io · versus rooms now use NextAuth session username
- CV-4: Password reset token logged · password change route uses bcrypt compare only, no tokens logged
- MA-1: Vertical panorama rotation disabled · replaced viewer entirely
- MA-2: Non-server-authoritative game state · server owns panorama selection and coordinates
- MA-3: No frontend route protection · `proxy.ts` redirects unauthenticated users
- MA-5: No per-round game storage · `GameRound` records every guess with coordinates, distance, score, and timing
- MI-2: Duplicate `experience`/`xp` columns · single `experience` field in new schema
- MI-3: Missing floor plan images · floor tabs hidden gracefully when image fails to load
- MI-5: No error boundaries · `proxy.ts` handles auth at the edge; component-level error handling via Next.js conventions
- MI-10: No loading state for panorama · Photo Sphere Viewer includes built-in loader spinner

### Removed
- `react-scripts` (CRA), replaced by Next.js
- Raw SQLite3 callback-style queries
- JWT in localStorage
- Client-side score/distance calculation (`calculateScore`, `calculateDistance` in `Game.js`)
- `xp` column (merged with `experience`)
- Inline CSS style objects
