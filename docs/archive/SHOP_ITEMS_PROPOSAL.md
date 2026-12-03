# GórkaGuesser — Shop Items Proposal

> This document lists all proposed shop items before they are seeded into the database.
> Items marked **Admin-given** never appear in the shop — they are granted directly via the admin panel.
> Items marked **isLimitedEdition** must be activated by an admin with a `limitedUntil` date.
> Items marked **⚔️ Battle Pass** are rewarded through the level track — do NOT add them to the shop, they should not be purchasable.

> See **BATTLEPASS_DESIGN.md** for the full 100-level reward track.

---

## Schema reminder

| Field | Values |
|-------|--------|
| `rarity` | common · uncommon · rare · epic · legendary · limited |
| `currency` | coins · gems |
| `titleEffect` | _(none)_ · shiny · glow · rainbow · particles |
| `isPermanent` | always has a slot in daily rotation |
| `isDailyFree` | free daily claim, shown with green ring |
| `isLimitedEdition` | admin activates with countdown timer |
| `requiresItemId` | must own another item first |
| `requiredLevel` | min player level |
| `requiredGamesPlayed` | min completed games |
| `requiredTotalScore` | min cumulative score |
| `requiredDailyStreak` | min current daily streak |
| `totalPlaytimeMs` | tracked on User, incremented per session (future use) |

---

## 🔓 Funkcje & Odblokowania

| Name | Rarity | Price | isPermanent | requiresItemId | Notes |
|------|--------|-------|-------------|----------------|-------|
| Odblokowanie banera | common | 2000 coins | ✅ | — | Unlocks custom banner upload |
| ~~Animowany avatar~~ | — | — | — | — | ⚔️ **Battle Pass tier 50** — not in shop |
| ~~Animowany baner~~ | — | — | — | — | ⚔️ **Battle Pass tier 75** — not in shop |

---

## 🖼️ Ramki avatara

| Name | Rarity | Price | Particles | isPermanent | reqLevel | reqGames | Notes |
|------|--------|-------|-----------|-------------|----------|----------|-------|
| ~~Prosta Ramka~~ | — | — | — | — | — | — | ⚔️ **Battle Pass tier 10** |
| ~~Srebrna Ramka~~ | — | — | — | — | — | — | ⚔️ **Battle Pass tier 30** |
| Szkolna Ramka | uncommon | 3000 coins | #4ade80 green | ✅ | 0 | 0 | Górka-themed, always in shop |
| ~~Złota Ramka~~ | — | — | — | — | — | — | ⚔️ **Battle Pass tier 60** |
| ~~Diamentowa Ramka~~ | — | — | — | — | — | — | ⚔️ **Battle Pass tier 80** |
| Ognista Ramka | rare | 8000 coins | #f97316 orange | — | 8 | 30 | rotating |
| Lodowa Ramka | rare | 8000 coins | #93c5fd blue | — | 8 | 30 | rotating |
| ~~Energetyczna Ramka~~ | — | — | — | — | — | — | ⚔️ **Battle Pass tier 99** |
| Tęczowa Ramka | legendary | 300 gems | — | — | 20 | 100 | shop only |
| Kosmiczna Ramka | legendary | 500 gems | #818cf8 indigo | — | 25 | 100 | rotating |
| Neonowa Ramka | limited | 1000 gems | #4ade80 green | — | 0 | 0 | isLimitedEdition — admin activates |
| Złota Ramka Lidera | legendary | FREE | #fbbf24 gold | — | 0 | 0 | **Admin-given only** — top 3 each season |

---

## 🎨 Motywy profilu

| Name | Rarity | Price | isPermanent | reqLevel | Notes |
|------|--------|-------|-------------|----------|-------|
| ~~Szkolny Motyw~~ | — | — | — | — | ⚔️ **Battle Pass tier 20** |
| ~~Ciemny Motyw~~ | — | — | — | — | ⚔️ **Battle Pass tier 40** |
| Biało-Czerwony | uncommon | 2500 coins | — | 0 | Polish flag colors — shop only |
| ~~Sakura Motyw~~ | — | — | — | — | ⚔️ **Battle Pass tier 70** |
| ~~Neonowy Motyw~~ | — | — | — | — | ⚔️ **Battle Pass tier 90** |
| Kosmos Motyw | epic | 150 gems | — | 15 | rotating — shop only |
| Złoty Motyw | legendary | 200 gems | — | 20 | rotating — shop only |

---

## 🏷️ Tytuły

| Name | Rarity | Price | Effect | requiredLevel | requiredGamesPlayed | requiredTotalScore | requiredDailyStreak | Notes |
|------|--------|-------|--------|---------------|--------------------|--------------------|---------------------|-------|
| ~~Rookie~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 5** |
| Noob | common | 500 coins | — | 0 | 0 | 0 | 0 | shop only |
| ~~Casual~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 15** |
| ~~GG EZ~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 25** |
| ~~Wanderer~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 35** |
| ~~Toxic~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 45** |
| ~~Pro~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 55** |
| Grinder | rare | 6000 coins | shiny | 10 | 50 | 0 | 7 | shop only — 7-day streak |
| ~~Speedrunner~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 85** |
| ~~Górnik~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 65** |
| ~~Elite~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 95** |
| Detektyw | rare | 120 gems | glow | 15 | 40 | 0 | 0 | shop only 🔍 |
| Master | epic | 250 gems | glow | 20 | 100 | 50000 | 0 | shop only |
| MVP | epic | 400 gems | particles | 20 | 75 | 75000 | 0 | shop only |
| Odkrywca | epic | 350 gems | particles | 20 | 60 | 0 | 0 | shop only |
| Nauczyciel | epic | 300 gems | glow | 25 | 100 | 100000 | 14 | shop only — 14-day streak 🍎 |
| Legend | legendary | 300 gems | rainbow | 25 | 150 | 150000 | 0 | shop only |
| ~~Champion~~ | — | — | — | — | — | — | — | ⚔️ **Battle Pass tier 100** — ultimate reward |
| Conqueror | legendary | 600 gems | particles | 30 | 250 | 300000 | 30 | shop only — 30-day streak |
| **Weteran** | rare | **FREE** | shiny | 0 | 0 | 0 | 0 | **isLimitedEdition** — free first 10 days of launch, gone forever |
| **Założyciel** | legendary | **FREE** | rainbow | 0 | 0 | 0 | 0 | **Admin-given only** — never in shop |

---

## ⚡ Konsumable & Boosty

| Name | Rarity | Price | isPermanent | isDailyFree | Notes |
|------|--------|-------|-------------|-------------|-------|
| Darmowy XP Boost | common | FREE | ✅ | ✅ | Every day, green ring |
| Coins Boost x1.5 (12h) | common | 30 gems | ✅ | — | |
| XP Boost x2 (24h) | uncommon | 50 gems | ✅ | — | |
| XP Boost x3 (1h) | rare | 40 gems | — | — | rotating — big boost, short window |
| Coins Boost x2 (6h) | uncommon | 35 gems | — | — | rotating |
| Podpowiedź | common | 10 gems | — | — | Reveals building/floor hint mid-round |
| Skip Rundy | uncommon | 20 gems | — | — | Skip current round without score penalty |

---

## 🌟 Launch checklist

When launching the app:

1. **Seed all items** from this document via admin panel or updated `shopSeed.ts`
2. **Weteran title** — go to admin → shop → add item → set `isLimitedEdition = true`, `limitedUntil = [launch date + 10 days]`, price = 0 coins. Players can claim it free for 10 days.
3. **Założyciel title** — do NOT add to shop. Grant directly via admin panel to each founder/tester's inventory.
4. **Złota Ramka Lidera** — hold until first season ends, then grant to top 3 players.
5. Add `requiredLevel` field to schema (`npx prisma migrate dev --name add_required_level`) and enforce it in `POST /api/shop/buy`.
