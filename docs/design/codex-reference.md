# Górka Guesser: art reference sheet for Codex

This sheet is written for an image generator. Read sections 1 to 3 once, then
make the images of one batch at a time. The attached picture
`codex-reference-board.png` shows finished art from the game: match it.

Every image in this sheet has a numbered prompt. The heading of each prompt is
the exact file name to save the image under.

---

## 1. Master style block

Górka Guesser is a browser game played by students of a Polish secondary
school: you see a 360 photo taken somewhere in the school and guess where it
was taken. The look is **Y2K x graffiti x "wlepki"** (Polish slang for vinyl
stickers slapped on walls): bold die-cut stickers stuck on a dark grid-paper
wall, spray paint, marker tags, chrome and holographic shine, everything a
little tilted, loud and playful. It is a game, not a corporate website.

**Palette.** Use these colours, flat and saturated. Accents look the same on
light and dark backgrounds.

| Name | Hex | Use |
|---|---|---|
| Górka Pink | `#FF3D9A` | the lead colour, highlights, the main subject accent |
| Marker Yellow | `#FFD02E` | tape, stars, gold-ish highlights |
| Spray Purple | `#7B2FF2` | shadows of colour, violet parts |
| Wlepka Lime | `#8FD41F` | success, "good", fresh |
| Y2K Cyan | `#22C9E0` | info, maps, water, glass |
| Tag Orange | `#FF6B1A` | fire, heat, urgency |
| Ink | `#141118` | every outline, dark details |
| Night Wall | `#0F0A17` | dark scene backgrounds |
| Night Card | `#241B33` | dark surfaces inside scenes |
| Paper | `#F4EFE3` | paper, notebook pages |
| Card Cream | `#FDFBF6` | light paper highlights |

Two material ramps already used in the game, for the families that need them:

- **Gorek's holographic body:** lilac `#D8A8F0`, violet `#C090F0` and pink
  `#F0A8F0`, with mint, lime and cyan iridescent streaks.
- **Game-item gold and plum:** gold `#F0A848` to light gold `#FFD878`, deep
  plum outline and shadow `#300048` / `#481860`, violet panels `#6030A8`.

**Outline.** One continuous ink outline (`#141118`) round the whole subject.
Thickness: about 13 px on a 1024 px render for stickers, mascot and items, and
a bolder 26 to 32 px for the small icons (family C). Thinner ink lines inside
for details. The outer line is never broken.

**Die-cut look, without the rim.** The game shows every sticker with a white
die-cut rim. **Do not draw that white rim:** the pipeline adds it, with the
same thickness on every sticker. Draw the subject up to its ink outline and
stop there.

**Lighting.** Soft key light from the top left. Cel shading in two or three
tones, one glossy white crescent highlight on rounded surfaces. No soft
ambient glow, no fog, no cast shadow, no reflection under the subject.

**Y2K x graffiti cues to borrow:** spray-paint drips and speckle, chunky
graffiti letterforms (only where a prompt asks for letters), chrome and
holographic shine, four-point sparkle stars, halftone dot shading, a slight
tilt of 2 to 6 degrees like a sticker slapped on in a hurry.

**Never:**
- a transparent background, a checkerboard, or "isolated on white with a soft
  shadow";
- a white border, outline or rim round the subject (we add it);
- a ground shadow, reflection, glow halo or vignette;
- photorealism, a glossy 3D-render look, depth of field or blur;
- text, letters, numbers or logos unless the prompt spells them out exactly;
- real people, real brands, real school names or crests;
- the generic filler the game bans: orbiting dots, glowing balls, a plain
  sparkle as the whole subject, or a recolour of another item in this sheet;
- several variants, a sticker sheet, a grid or a mockup in one image;
- hands holding the sticker, a table, a wall photo or any scene around it
  (except the scenes in batches 4 and 5).

---

## 2. Output rules

1. **Background:** plain, flat, pure white `#FFFFFF` from edge to edge. Never
   "transparent", never a checkerboard, never a gradient, texture or vignette
   behind the subject. (Batches 4 and 5 scenes are full-bleed instead: see
   their rules.)
2. **One subject per image:** one pose, one object, one sticker.
3. **Centred, with a generous margin:** the subject stays inside the middle
   80 % of the canvas and never touches or crosses an edge.
4. **Closed outline:** the outer ink line goes all the way round, with no gap.
   Pale or white parts of the subject sit inside that line, never on the very
   edge.
5. **Size by kind:**

   | Kind | Render at | Shown in the game |
   |---|---|---|
   | Sticker (family A) | 1024 x 1024 | chat at 88 px, shop shelf at 100 to 140 px |
   | Gorek pose (family B) | 1024 x 1024 | 52 to 140 px |
   | Icon (family C) | 1024 x 1024 | 20 to 48 px, so it must read as a silhouette |
   | Game item (family D) | 1024 x 1024 | 9 to 120 px |
   | Link card (family E) | 1536 x 1024 | cropped to 1200 x 630: the top and bottom 11 % are cut, keep everything important in the middle band |
   | Season banner (family E) | 1536 x 1024 | cropped to 3 : 1: the top and bottom quarters are cut, keep everything in the middle half |

6. **Format:** PNG.
7. **File name:** exactly the name in the prompt heading, for example
   `sticker-gg.png`: lower case, hyphens, no Polish letters, no spaces. One
   file per prompt. If you make a second try, `sticker-gg_2.png` is fine.

---

## 3. The five families

Paste the family line in front of every prompt of a batch that uses it.

**A · Sticker (wlepka).** A bold die-cut vinyl sticker in graffiti style: thick
ink outline, flat saturated palette colours with one or two shading tones,
halftone dots and spray speckle as texture, a slight tilt. Reads instantly at
88 px. Look at the "WIN", "NEW!" and "VS" stickers on the board.

**B · Gorek (mascot).** Gorek is the game's mascot: a chubby, rounded blob,
wider at the bottom, with a glossy holographic body (lilac, violet and pink
with mint, lime and cyan iridescent streaks), two stubby arms, no legs, big
dark glossy eyes with white highlights, one thick dark eyebrow over the right
eye, a small mouth, a 13 px black outline. Always the same character as the
Gorek stickers on the board: same body, same face, same proportions. Gorek is
the only character in the image; props are small and held or right beside
him.

**C · Ink icon.** A hand-inked marker icon like the small icons on the board:
bold black outline (26 to 32 px at 1024), mostly white or off-white fill, at
most one flat palette accent colour, halftone dots for shading, no gradients.
One object, simple silhouette, readable at 24 px.

**D · Game item.** A chunky stylised game item like the chests, coins and
potions on the board: deep plum outline, cel shading with soft inner
gradients, a glossy highlight, violet and warm gold materials, slight 3/4
top-down view.

**E · Scene.** A full-bleed illustration in the same world: a dark grid-paper
wall (Night Wall `#0F0A17`, faint violet grid lines) with sticker-style
objects slapped on it, spray paint, palette accents, the same ink outlines as
the stickers. No text, no logos, no letters.

---

## Batch 1 · Chat stickers (12)

Family A. Players drop these into the game's chat. Each sticker is one bold
idea, readable at 88 px. No captions or words unless the prompt gives them.

### 1. `sticker-gg.png`
"GG", good game. Big bubbly graffiti letters "GG" in Marker Yellow with an ink
outline and a pink inner shadow, bursting out of a hot-pink comic starburst
with twelve points, a few cyan and lime confetti flecks. The only text is two
capital letters G.

### 2. `sticker-szostka.png`
"Szóstka", the top grade (6) in a Polish school. A torn notebook page corner
with pale blue ruled lines and a red margin line, a huge "6+" written in red
teacher's pen and circled twice, three small yellow four-point sparkles. The
only characters are 6 and +.

### 3. `sticker-pala.png`
"Pała", the failing grade (1). A slightly crumpled notebook page with a big
red-pen "1" and a sad wobbly underline, one cyan sweat drop on the page corner.
The only character is 1.

### 4. `sticker-dzwonek.png`
The school bell, end of the lesson. A brass school bell tilted mid-swing,
clapper swung out, chunky curved motion lines on both sides, one small orange
spark. Brass in Marker Yellow with orange shading.

### 5. `sticker-kartkowka.png`
"Kartkówka", a surprise quiz, and the panic it brings. A blank test sheet with
a dog-eared corner; the paper itself has a panicked face (two dot eyes, a
wobbly mouth) and a big cyan sweat drop. Nothing written on the sheet.

### 6. `sticker-sciaga.png`
"Ściąga", a crib note. A tiny accordion-folded paper strip covered in
scribbled purple formula squiggles (unreadable, no real letters), half pulled
out of a striped hoodie sleeve cuff.

### 7. `sticker-blisko.png`
"Blisko!", so close. A pink and white bullseye target with a hot-pink map pin
stuck a hair off the centre, a small yellow sparkle in the gap.

### 8. `sticker-pudlo.png`
"Pudło", a miss. A grey metal classroom waste bin with a crumpled paper ball
bouncing off its rim, a curved motion arc and an orange impact star at the rim.

### 9. `sticker-rewanz.png`
"Rewanż?", a rematch. Two chunky circular arrows, one cyan and one hot pink,
chasing each other round a loop, each with a white gloss highlight.

### 10. `sticker-luz.png`
"Luz", chill. A round lime-green face (flat lime, no arms, not Gorek) wearing
black sunglasses with a white glint and a relaxed half smile.

### 11. `sticker-gdzie.png`
"Gdzie to?!", where is this?! A folded paper map of a school floor (simple
room outlines, a cyan corridor path) with a giant hot-pink question mark
popping out of it. The only character is the question mark.

### 12. `sticker-brawo.png`
"Brawo!", well done. A gold medal with an embossed star, hanging from a
hot-pink ribbon, one small white shine.

---

## Batch 2 · Gorek poses (11)

Family B. Same Gorek in every image; only the pose and the small prop change.

### 13. `blob-friends.png`
Gorek giving a big fist bump straight toward the viewer with one stubby arm, a
woven friendship bracelet (pink, cyan and lime threads) on that arm, a wide
grin, eyes squeezed happy. For the friends page.

### 14. `blob-duel.png`
Gorek in a fencing "en garde" stance, holding a hot-pink map pin like a rapier
and pointing it at the viewer, eyebrow raised, a determined grin. For a duel
challenge from a friend.

### 15. `blob-invite.png`
Gorek holding a big golden admission ticket with a star punched through it high
above his head, waving it, small motion lines. For an invite into a game room.

### 16. `blob-arrived.png`
Gorek standing proudly beside a small checkered flag he has just planted next
to a hot-pink map pin, chest puffed out, eyes closed in satisfaction. For the
moment a walk through the school reaches its destination.

### 17. `blob-badge.png`
Gorek polishing a shiny enamel pin badge (a yellow star on a purple shield)
pinned to his own chest, a sparkle on the badge, very proud. For a new badge.

### 18. `blob-levelup.png`
Gorek leaping upward with both arms raised, bursting through a torn paper
strip, three stacked lime up-chevrons under him, a punched season pass card in
one hand. For a season pass level up.

### 19. `blob-empty.png`
Gorek peering into an empty open cardboard box, shrugging with one arm, a
single dust bunny inside and one small moth flying out. For empty lists.

### 20. `blob-loading.png`
Gorek jogging to the right with a small pink and cyan backpack and a folded
school map in one hand, speed lines behind him, a focused face. For loading
screens.

### 21. `blob-wave.png`
Gorek waving one stubby arm, a cheerful open smile, a tiny four-point sparkle
by the waving hand. For the first hello.

### 22. `blob-fire.png`
Gorek grinning with a small orange flame floating above his head like a crown,
warm yellow and orange highlights on his body. For a daily streak milestone.

### 23. `blob-chest.png`
Gorek hugging a small wooden treasure chest with gold trim, his cheek pressed
to the lid, blissful. For after a chest is opened.

---

## Batch 3 · Icons: notifications, power-ups, game modes (12)

Family C. Each icon replaces a generic one the game borrowed, so each needs its
own subject that no other icon here shares.

### 24. `icon-duel.png`
Two map pins crossed like swords, one hot pink and one cyan, a small yellow
spark where they cross. Notification: a friend challenges you to a duel.

### 25. `icon-party.png`
An open classroom door at a 3/4 angle with confetti and a little pennant
garland spilling out of the doorway. Notification: an invite into a game room.

### 26. `icon-badge.png`
An enamel pin badge shaped like a shield with a yellow star on it and a small
safety-pin clasp at the top. Notification: you got a new badge.

### 27. `pu-extra-time.png`
A chunky stopwatch with a lime round bubble on its side holding a bold "+".
Power-up: 15 more seconds. The only character is +.

### 28. `pu-floor-hint.png`
A cut-away stack of three floor slabs like a tiny building cross-section, the
middle floor glowing cyan, a bold arrow pointing at it. Power-up: shows which
floor the target is on.

### 29. `pu-narrow.png`
A magnifying glass over a scrap of floor plan, a dashed hot-pink circle drawn on
the plan under the lens. Power-up: narrows the search to a circle on the map.

### 30. `pu-shield.png`
A Polish school sleeve badge ("tarcza szkolna"): a stitched fabric shield patch
in lime with a dark embroidered border and a small open-book emblem. Power-up:
blocks the next loss of health. No letters.

### 31. `pu-clear-view.png`
Round glasses: the left lens fogged and smudged, the right lens wiped clean
with a sparkle, a small cleaning cloth hanging off one arm. Power-up: removes
the image effects from your photo.

### 32. `mode-blitz.png`
A sneaker mid-sprint with speed streaks behind it and yellow lightning-bolt
laces. Game mode "Blitz": short, fast rounds.

### 33. `mode-class-teams.png`
Two school backpacks facing each other like rival teams, one hot pink and one
cyan, a small spark between them. Game mode "Klasa na klasę": class against
class. No letters.

### 34. `mode-coop.png`
Three hands stacked in a team huddle, "hands in", with pink, cyan and lime
sleeves. Game mode "Razem na Węglarza": everyone together against the
strictest teacher bot.

### 35. `mode-sudden-death.png`
A heart drawn in white chalk on a small slate, cracked in two by one jagged
line. Game mode "Nagła śmierć": one bad round and you are out.

---

## Batch 4 · Link cards (5)

Family E, 1536 x 1024, full bleed: these are the pictures shown when a link to
the game is pasted into Discord or Messenger. The card is cropped to 1200 x 630
(top and bottom 11 % cut) and the game logo is laid over the **top-left
corner**, so keep that corner calm and dark. No text anywhere.

### 36. `og-home.png`
The main menu: a dark grid-paper wall covered with tilted die-cut stickers that
stand for the game: a hot-pink map pin, a jigsaw piece, a wooden treasure
chest, two clashing colour bursts for versus, a season pass ticket. Gorek waves
from the right third.

### 37. `og-lern-map.png`
A walk through the school: a cut-away school building like a dollhouse, five
floors, the front wall removed so corridors and stairs show, a glowing
hot-pink dotted route running from the front door up a staircase to a
classroom marked with a small checkered flag, chevron arrows on the floors, a
night-blue sky behind.

### 38. `og-leaderboard.png`
A three-step podium on the dark wall under three spotlight cones, a gold, a
silver and a bronze medal hanging above the steps, confetti in the palette, a
crowd of tiny sticker silhouettes along the bottom. No numbers.

### 39. `og-shop.png`
A street-art market stall built from an open school locker. Inside hang the
game's cosmetics: a round avatar frame ring, name-tag stickers, a sheet of
stickers, a map pin, a pile of gold coins with a blank hand-written price tag,
neon tube shapes (no letters).

### 40. `og-guest-game.png`
Play without an account: a glossy glass sphere with a school corridor inside
it like a 360 photo, a big hot-pink map pin stuck into its top, sitting on the
dark wall, an open door to the right with warm light spilling out.

---

## Batch 5 · Season "Plan lekcji" key art (2)

The current season is called "Plan lekcji" (the school timetable). Everything
in it is about school objects.

### 41. `season-plan-lekcji-emblem.png`
Family A, 1024 x 1024 on white. The season emblem: a round sticker badge with a
school timetable card (a 5 by 6 grid of palette-coloured cells) tilted inside
it, a yellow pencil across the card, a small brass school bell on top, and a
hot-pink ribbon banner across the bottom with the words **PLAN LEKCJI** in bold
graffiti capitals. Spell it exactly P L A N, then L E K C J I. No other text.

### 42. `season-plan-lekcji-banner.png`
Family E, 1536 x 1024, full bleed. The wide header of the season pass: a dark
grid-paper wall with a huge lesson timetable grid sprayed across it in
graffiti strokes, school objects slapped on like stickers along the band (a
compass, a globe, a pencil, a ruler, a school bell, an exercise book). Only
the middle half of the height is used, so keep every object inside it; the
left 40 % stays calmer and darker because text sits there. No letters or
numbers.

---

## Batch 6 · Puzzle and bot ladder (10)

Mixed families, given per prompt. These replace stand-ins in the daily puzzle
and on the bot opponent card.

### 43. `puzzle-solved-stamp.png`
Family A. A round rubber-stamp badge in lime ink: a bold check mark in the
middle and a laurel sprig curving round it, worn ink edges like a real stamp,
slight tilt. No text. For a solved daily puzzle.

### 44. `puzzle-failed-stamp.png`
Family A. The same round rubber stamp in faded grey-violet ink with a cracked
jigsaw piece and a small X in the middle. No text. For a failed daily puzzle.

### 45. `puzzle-perfect.png`
Family D. A completed 3 by 3 jigsaw square in violet, golden light beaming out
of every seam, small four-point sparkles round it. For a first-try solve.

### 46. `puzzle-attempt-pip.png`
Family D. One small hexagonal token, violet with a gold rim and a glowing lime
dot in the centre. One token only. One guess left.

### 47. `puzzle-attempt-pip-spent.png`
Family D. The same hexagonal token at the same size and angle as
`puzzle-attempt-pip.png`, but dark and dull, cracked across, the dot gone grey.
One guess used.

### 48. `elo-chevron-1.png`
Family D. A military rank insignia of one chevron bar in worn bronze. Shown 9
to 16 px wide, so very bold and simple. The five chevron images must share
angle, size and outline weight.

### 49. `elo-chevron-2.png`
Family D. The same insignia with two stacked chevron bars in brushed silver.

### 50. `elo-chevron-3.png`
Family D. The same insignia with three stacked chevron bars in polished gold.

### 51. `elo-chevron-4.png`
Family D. The same insignia with four stacked chevron bars in violet enamel
with gold rims.

### 52. `elo-chevron-5.png`
Family D. The same insignia with five stacked chevron bars in black enamel with
gold rims and one small gold star on top.

---

## Before you save each image

- Flat pure white background (batches 4 and 5: full-bleed scene).
- No white rim, no shadow, no text the prompt did not ask for.
- The subject is whole, centred, away from every edge.
- Saved as the exact file name of its heading.

---

## Appendix: inventory (for the developers, not a prompt)

Everything below is for the people taking the art in. The intake is
`node scripts/intakeArt.mjs` (see `incoming-art/README.md`);
`node scripts/intakeArt.mjs --list` prints the same inventory with what is
already delivered, and `--check-doc` checks that every id above has exactly one
prompt. Line numbers are as of 12 grudnia 2026 and drift; the quoted code finds
the spot.

**Output by kind** (what the intake writes from a 1024 or 1536 render): sticker
512 x 512 PNG with a white rim; Gorek pose 768 x 768 PNG with a white rim plus a
256 px `-sm` copy; icon 256 x 256 PNG with a white rim; game item 512 px wide
PNG (pips 256, chevrons 128), no rim; emblem 1024 x 1024 PNG with a white rim;
link card 1200 x 630 JPEG with the logo; season banner 1536 x 512 JPEG.

| # | id | Target | Where it is used today (stand-in) |
|---|---|---|---|
| 1 to 12 | `sticker-<id>` | `public/gg/stickers/sticker-<id>.png` | `lib/chatStickers.ts` `chatStickerSrc()` draws the placeholder SVG while `delivered` is false; seen in `features/versus/ChatPanel.tsx:531` (88 px), `:671` picker, `:473`, `features/shop/ShopItemArt.tsx:98`, `features/shop/TryOn.tsx:80`, `components/ItemArt.tsx:126`, `app/(app)/level-rewards/page.tsx:352`. Live as soon as the intake flips the flag. |
| 13 | `blob-friends` | `public/gg/assets/blob-friends.png` (+ `-sm`) | `app/(app)/znajomi/FriendsHub.tsx:279` banner and `app/(app)/znajomi/loading.tsx:8` (`blobLaughingSm`) |
| 14 | `blob-duel` | `public/gg/assets/blob-duel.png` (+ `-sm`) | `components/realtime/ToastStack.tsx:162` "Wyzwanie na pojedynek" and `:235` "Pojedynek czeka" (no mascot) |
| 15 | `blob-invite` | `public/gg/assets/blob-invite.png` (+ `-sm`) | `components/realtime/ToastStack.tsx:203` "Zaproszenie do gry" (no mascot) |
| 16 | `blob-arrived` | `public/gg/assets/blob-arrived.png` (+ `-sm`) | `features/explore/RouteBanner.tsx:49` arrived state (no art) |
| 17 | `blob-badge` | `public/gg/assets/blob-badge.png` (+ `-sm`) | `components/badges/BadgeShelf.tsx`, badge announcements (no mascot) |
| 18 | `blob-levelup` | `public/gg/assets/blob-levelup.png` (+ `-sm`) | `app/(app)/level-rewards/page.tsx:782` pass banner (`blobMoney`), `features/game/GameSummary.tsx:313` level-up strip (`ggIcon('fun', 'rocket')`) |
| 19 | `blob-empty` | `public/gg/assets/blob-empty.png` (+ `-sm`) | `app/(app)/level-rewards/page.tsx:1031` "pusto tu" and `features/game/GameSummary.tsx:406` (emoji ghost), `app/(app)/znajomi/FriendsHub.tsx:344` empty list (fist-bump) |
| 20 | `blob-loading` | `public/gg/assets/blob-loading.png` (+ `-sm`) | `app/(app)/loading.tsx:10` and every segment `loading.tsx` (`GGLoadingScreen blob=...`) |
| 21 | `blob-wave` | `public/gg/assets/blob-wave.png` (+ `-sm`) | `lib/mascot.ts:78` `firstVisit: 'blobIdleSm'` |
| 22 | `blob-fire` | `public/gg/assets/blob-fire.png` (+ `-sm`) | `lib/mascot.ts:80` `streakMilestone: 'blobCelebrateSm'` |
| 23 | `blob-chest` | `public/gg/assets/blob-chest.png` (+ `-sm`) | `lib/mascot.ts:83` `postChest: 'blobMoneySm'` |
| 24 | `icon-duel` | `public/gg/assets/icon-duel.png` | `features/notifications/NotificationPanel.tsx:33` duel_challenge and `components/realtime/ToastStack.tsx:162, 235, 406` (`ggIcon('fun', 'target')`, which is also the standard mode and the narrow power-up) |
| 25 | `icon-party` | `public/gg/assets/icon-party.png` | `features/notifications/NotificationPanel.tsx:34` party_invite (`fun balloon`), `components/realtime/ToastStack.tsx:203, 406` (`fun flag`) |
| 26 | `icon-badge` | `public/gg/assets/icon-badge.png` | `features/notifications/NotificationPanel.tsx:35` badge_granted (`fun trophy`, also the leaderboard and a mode) |
| 27 | `pu-extra-time` | `public/gg/assets/pu-extra-time.png` | `lib/versusPowerUps.ts:69` (`fun hourglass`) |
| 28 | `pu-floor-hint` | `public/gg/assets/pu-floor-hint.png` | `lib/versusPowerUps.ts:78` (`ui arrow-up`) |
| 29 | `pu-narrow` | `public/gg/assets/pu-narrow.png` | `lib/versusPowerUps.ts:87` (`fun target`) |
| 30 | `pu-shield` | `public/gg/assets/pu-shield.png` | `lib/versusPowerUps.ts:96` (`ui shield`) |
| 31 | `pu-clear-view` | `public/gg/assets/pu-clear-view.png` | `lib/versusPowerUps.ts:105` (`nature sun`) |
| 32 | `mode-blitz` | `public/gg/assets/mode-blitz.png` | `features/versus/versusMeta.tsx:58` (`nature lightning`, also quick match) |
| 33 | `mode-class-teams` | `public/gg/assets/mode-class-teams.png` | `features/versus/versusMeta.tsx:59` (`fun flag`) |
| 34 | `mode-coop` | `public/gg/assets/mode-coop.png` | `features/versus/versusMeta.tsx:60` (`emoji fist-bump`, also friends) |
| 35 | `mode-sudden-death` | `public/gg/assets/mode-sudden-death.png` | `features/versus/versusMeta.tsx:61` (`emoji skull`, also the ban notification) |
| 36 | `og-home` | `public/opengraph/og-home.jpg` | `app/(app)/home/page.tsx:22`; every public page shares `gg-og.jpg` from `components/site/metadata.ts:19` |
| 37 | `og-lern-map` | `public/opengraph/og-lern-map.jpg` | `app/lern-map/layout.tsx:22` |
| 38 | `og-leaderboard` | `public/opengraph/og-leaderboard.jpg` | `app/(app)/leaderboard/page.tsx:6` |
| 39 | `og-shop` | `public/opengraph/og-shop.jpg` | `app/(app)/shop/layout.tsx:6` |
| 40 | `og-guest-game` | `public/opengraph/og-guest-game.jpg` | `app/(public)/guest-game/layout.tsx:6` |
| 41 | `season-plan-lekcji-emblem` | `public/gg/assets/season-plan-lekcji-emblem.png` | `app/(app)/level-rewards/page.tsx:782` pass banner (`blobMoney`), `features/shop/ShopFront.tsx:60` season line (text only) |
| 42 | `season-plan-lekcji-banner` | `public/gg/assets/season-plan-lekcji-banner.jpg` | `app/(app)/level-rewards/page.tsx:778` pass banner background (GGGrain shader and chrome video, no art) |
| 43 | `puzzle-solved-stamp` | `public/gg/assets/puzzle-solved-stamp.png` | `app/(app)/puzzle/page.tsx:410` (`puzzleGrid`) |
| 44 | `puzzle-failed-stamp` | `public/gg/assets/puzzle-failed-stamp.png` | `app/(app)/puzzle/page.tsx:410` (`blobThinking`) |
| 45 | `puzzle-perfect` | `public/gg/assets/puzzle-perfect.png` | `app/(app)/puzzle/page.tsx:410` (`puzzleGrid`) |
| 46 | `puzzle-attempt-pip` | `public/gg/assets/puzzle-attempt-pip.png` | `app/(app)/puzzle/page.tsx:339` "Strzały: N" (text only) |
| 47 | `puzzle-attempt-pip-spent` | `public/gg/assets/puzzle-attempt-pip-spent.png` | `app/(app)/puzzle/page.tsx:339` |
| 48 to 52 | `elo-chevron-1` to `-5` | `public/gg/assets/elo-chevron-<n>.png` | `features/versus/BotEloCard.tsx:57` (`sparkleStar` repeated 1 to 5 times) |

**Wiring after the intake.** Stickers need nothing. Everything else lands in
`public/` with nothing pointing at it yet: add a `GG_ART` line in
`lib/ggAssets.ts` (key = camelCase id, plus a `...Sm` key for each Gorek pose)
and swap the stand-in at the place above. The link cards need an image option
on `sitePageMetadata` in `components/site/metadata.ts`. The intake prints the
exact step for every file it writes.

**Left out on purpose.**
- Six more bot faces (`asset-prompts.md` section 4.3): the bots are caricatures
  of real teachers, so new faces need the owner, not a generator. The ladder
  works on the four delivered faces.
- Room-type markers (section 4.2): `roomTypeArt()` in `lib/mapAreas.ts` has no
  caller any more; rooms are drawn as colour chips.
- The rest of `asset-prompts.md` section 4 (chest states, streak shields,
  share plaques, puzzle hint, timer and daily tile, explore markers): nothing in
  the app waits for them today.
