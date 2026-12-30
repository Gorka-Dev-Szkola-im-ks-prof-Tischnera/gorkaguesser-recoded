# Sounds

71 moments of the game have a sound. All of them are recordings with the CC0
licence (public domain): a whistle, a school bell, a cash register, a juice
through a straw. Nothing is synthesized and nothing comes from a generator. Keep
it so when you add one (Freesound, Kenney and OpenGameArt have a CC0 filter) and
write it down in [sounds-credits.md](sounds-credits.md).

- Every sound has three takes in `public/gg/r/sfx/a`, `b` and `c`. `a` plays
  unless `TAKE` in `lib/redesign/sfxList.ts` says otherwise. Only the takes that
  play are downloaded: 880 KB for all of `a`, each file when it is first needed.
- To hear them all, open any page of the game and run `sfx.play('<id>')` from a
  button of your own; the ids are in the tables below.
- To change a take, name it in `lib/redesign/sfxList.ts`:

```ts
export const TAKE: Partial<Record<SfxId, 'b' | 'c'>> = { tap: 'b', win: 'c' }
```

## How it is connected

`<SoundRoot />` from `components/redesign/Sound` sits once in `<body>`
(`app/layout.tsx`). It clicks under every button, tab and switch inside `.gg`.
The settings are the group "Dźwięk" (`SoundSettings`); the same switch is
`SoundLink` under a chest, under a juice and in "Opuścić grę?". The 3D stages
play their own sounds through it.

## Play one

```tsx
import { sfx } from '@/lib/redesign/sfx'
import { SFX_GROUPS } from '@/lib/redesign/sfxList'

sfx.play('match')
sfx.play('bad', { at: 1.25 })        // in 1.25 s
sfx.roll(600)                        // under a number that counts up
sfx.warm(SFX_GROUPS.game)            // when a round loads, so that the first sound is not late
```

Prefer an effect on the value that changed to a call in every click handler, so
that a key, a finger, the clock and the server all sound the same:

```tsx
const was = useRef(phase)
useEffect(() => {
  if (was.current !== phase && phase === 'found') sfx.play('match')
  was.current = phase
}, [phase])
```

A handler that plays something in the same tick silences the click under its
button. When the sound comes later (after a request, or after
`navigator.clipboard`), put `data-sfx="none"` on the button, or it sounds twice.
`data-sfx="open"` gives a button another sound.

## Rules

- One change, one sound. When two things happen at once, the bigger one speaks.
- Nothing on page load, on hover or on scroll, no music, and nothing for changes
  the player neither made nor needs to know about.
- Money, points and levels sound; browsing stays quiet.
- A sound never carries information alone: everything it says is also on the screen.
- "Mniej ruchu" does not switch sounds off, only what belongs to a movement that
  no longer happens (`roll`, coins in flight).
- The loudness is already balanced. If something feels too loud, change its file
  or its `gain` in one place, not the volume.
- Browsers allow no sound before the first touch. That is fine: the first touch
  itself already clicks.
- On an iPhone the silent switch wins, and the player's own music keeps playing.
- Pages to read and the admin panel have no sounds of their own.

## All of them

Rows that say "idea" belong to power-ups that are not in the game; nothing plays
them yet.

"Take a" is its length.

### Every screen

| `id` | Name | Plays when | Take a |
|---|---|---|---|
| `tap` | Klik | any button without a sound of its own (`SoundRoot` does this) | 60 ms |
| `press` | Duży przycisk | GRAJ and every coloured button; cream and black ones only `tap` (`SoundRoot`) | 220 ms |
| `tab` | Zmiana strony | a page in the dock or the rail, a tab, a chip, another floor | 340 ms |
| `swipe` | Zmiana trybu | another mode on Graj: arrows, finger, keys | 200 ms |
| `open` | Okno wjeżdża | a sheet, a dialog or a menu comes in | 500 ms |
| `close` | Okno znika | it goes away; also leaving a queue, turning somebody down, taking a thing off | 110 ms |
| `on` | Włącz | a switch turned on; somebody in the lobby is ready | 150 ms |
| `off` | Wyłącz | a switch turned off; no longer ready | 180 ms |
| `nope` | Zablokowane | a padlock, a wrong code, too few coins | 400 ms |
| `toast` | Powiadomienie | a line on black tape, when the action behind it had no sound | 620 ms |
| `copy` | Skopiowane | a link, a code or a picture is in the clipboard; a description is saved | 100 ms |
| `sent` | Wysłane | your chat message, your challenge or your invitation has gone | 50 ms |
| `got` | Ktoś pisze | somebody else writes in the chat | 170 ms |
| `stick` | Naklejka | a chat sticker; a frame, title, nick or theme is put on | 380 ms |

### A round

| `id` | Name | Plays when | Take a |
|---|---|---|---|
| `map` | Rozkładanie planu | the plan unfolds; folded pass levels unfold | 910 ms |
| `pin` | Pinezka | the pin goes into the plan, also when it is moved | 170 ms |
| `guess` | Zgaduję! | Zgaduję: the guess is sent. Not when the clock ran out, then it is `bell` | 320 ms |
| `line` | Kreska do celu | 0.5 s after `guess`: the line from the pin to the real place | 930 ms |
| `great` | Idealnie! | 1.25 s after `guess` for exactly 500 points; puzzle put together; first in a round of Versus | 1.7 s |
| `good` | Blisko | the same moment for 250 to 499 points; also a code that worked, a confirmed e-mail | 900 ms |
| `bad` | Pudło | the same moment under 250 points | 1.4 s |
| `count` | Liczenie | `sfx.roll(600)`: the ticks under points or a purse that counts up or down | 30 ms |
| `tick` | Tykanie | each of the last ten seconds, a bit higher for the last three. `sfx.roll(ms, 'tick')` while Solo draws a place | 150 ms |
| `low` | Bicie serca | each of the last five seconds, from half as loud to full. Goes with the setting "Efekt kończącego się czasu" | 830 ms |
| `bell` | Koniec czasu | time is up | 2.3 s |
| `next` | Następna runda | the next round, the next page of the welcome | 930 ms |
| `photo` | Zdjęcie wyniku | the result card opens to be shared | 770 ms |

### Versus

| `id` | Name | Plays when | Take a |
|---|---|---|---|
| `ping` | Szukanie rywala | every 1.25 s while a player is being looked for | 1.1 s |
| `match` | Rywal znaleziony | a rival is found; a challenge is accepted | 1.2 s |
| `beep` | 3, 2, 1 | 3, 2, 1, each a little higher (`rate: 1.24 - n * 0.08`) | 180 ms |
| `go` | START! | the round starts | 920 ms |
| `rival` | Rywal już zgadł | somebody else in the room has guessed; something moves in a chest that is not locked any more | 440 ms |
| `hit` | Cios | 1.1 s into the round's result, if you lose HP | 290 ms |
| `win` | Wygrana | won match, solved puzzle, a game with an A or better | 2.6 s |
| `lose` | Przegrana | lost match | 4.2 s |
| `up` | ELO w górę | 1.9 s after `win`: the rating goes up | 610 ms |
| `down` | ELO w dół | 3.3 s after `lose`: the rating goes down | 680 ms |
| `gone` | Rywal zniknął | a player leaves the room or loses the connection | 700 ms |
| `ptime` | +15 sekund | power-up +15 s; the season reset winds back | 540 ms |
| `phalf` | Zawężenie | power-up Zawężenie | 490 ms |
| `pshield` | Tarcza | power-up Tarcza, and when it takes a blow | 1.0 s |
| `psteal` | Ściąga | idea: Ściąga | 690 ms |
| `psix` | Szóstka | idea: Szóstka | 1.5 s |
| `pplane` | Samolocik | idea: Samolocik; a frame takes off | 1.0 s |
| `pink` | Kleks | idea: Kleks hits you; quieter and higher for every wipe | 690 ms |
| `pquiz` | Kartkówka | idea: Kartkówka lands on your desk | 350 ms |
| `pbell` | Dzwonek | idea: Dzwonek takes your time | 1.2 s |

### Rewards and the shop

| `id` | Name | Plays when | Take a |
|---|---|---|---|
| `coin` | Moneta | a coin lands. Several: `sfx.coins(n)`; coins in the 3D scenes ring as they bounce | 340 ms |
| `coins` | Garść monet | a handful at once, such as the coin juice. A purse that fills uses `sfx.coins(n)` | 680 ms |
| `gem` | Gem | a gem is added; one for each of up to four | 390 ms |
| `claim` | Odebrane | Odbierz, and a prize that needs no scene | 460 ms |
| `buy` | Kupione | bought, together with `sfx.roll()` of the purse | 1.5 s |
| `gift` | Prezent | a present is packed and sent, a present is opened, the puzzle is shuffled, a carton is crushed | 690 ms |
| `xp` | Pasek XP | the XP bar fills, the XP juice has worked | 1.2 s |
| `level` | Nowy poziom | a new level, all pass rewards taken at once, the reset is done | 1.6 s |
| `streak` | Seria dni | the sticker with the days in a row; the day it grows | 1.2 s |
| `friend` | Nowy znajomy | a new friend, somebody joins the room, a room code that fits, the school account is linked | 910 ms |

### Chests, juice, puzzle, the walk

| `id` | Name | Plays when | Take a |
|---|---|---|---|
| `lock` | Kłódka | a blow to the padlock, each a little higher; the padlock hits the floor | 320 ms |
| `unlock` | Kłódka puszcza | the last blow | 400 ms |
| `lid` | Wieko | the lid goes up | 600 ms |
| `burst` | Wybuch łupu | light and coins burst out | 1.2 s |
| `drop1` | Zwykły łup | a common prize | 560 ms |
| `drop2` | Rzadki łup | a rare prize, a frame is on | 1.2 s |
| `drop3` | Legendarny łup | a legendary prize | 2.8 s |
| `straw` | Słomka | the straw goes through the foil | 190 ms |
| `slurp` | Siorbanie | as long as the juice is held: `sfx.loop` and `sfx.stop` | 1.6 s |
| `empty` | Pusty kartonik | the last drops | 0.9 s |
| `burp` | Beknięcie | 1.3 s after a juice, one time in three | 930 ms |
| `piece` | Puzzel w dłoni | a puzzle piece is picked up; lower and quieter when it is dropped | 160 ms |
| `snap` | Puzzel pasuje | it fits; a little higher each time | 110 ms |
| `step` | Kroki | a step in the walk through the school | 1.0 s |
