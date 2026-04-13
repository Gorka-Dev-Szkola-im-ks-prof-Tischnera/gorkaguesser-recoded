# GórkaGuesser — Battle Pass Design (Sezon 1)

> Replaces the old "Nagrody za poziomy" vertical list.
> Horizontal scrollable track, 100 levels, always free — no premium tier.
> Animated avatar and animated banner are unlocked here, not in the shop.

---

## Design Principles

| Principle | Implementation |
|-----------|---------------|
| **Horizontal track** | Single row of tier nodes, scroll left-right, snap on mobile |
| **Visual hierarchy** | Normal tiers (small, subtle) → Milestone/5 (larger) → Major/10 (glow) → Tier 50/100 (animated) |
| **Instant feedback** | Tier node pulses when claimable; bounces + confetti on claim |
| **Progress anchor** | Current level node always auto-scrolled into view on load |
| **No premium split** | One track — everyone gets everything if they level up |
| **Rarity color coding** | Common (slate) · Uncommon (emerald) · Rare (blue) · Epic (violet) · Legendary (amber) |

---

## UI Layout

```
┌──────────────────────────────────────────────────────────┐
│  Sezon 1  ·  Poziom 42/100  ·  [=========>          ] 67%│
├──────────────────────────────────────────────────────────┤
│  ←scroll                                          scroll→ │
│                                                           │
│  [1]──[2]──[3]──[4]──[★5]──[6]──[7]──[8]──[9]──[★★10]── │
│                         ↑ current level                   │
└──────────────────────────────────────────────────────────┘
```

### Node sizes
- **Normal tier** (1–4, 6–9, 11–14…): 64×64px, rounded-xl, slate-800 bg
- **Milestone tier** (every 5th): 72×72px, rounded-xl, slight ring glow
- **Major milestone** (every 10th): 80×80px, rounded-xl, animated ring + badge
- **Tier 50**: 90×90px, indigo animated glow, "POŁOWA" badge
- **Tier 100**: 96×96px, rainbow animated border, "MAX" crown badge

### Node states
- **Locked** (future): dark bg, item silhouette dimmed, no interaction
- **Claimable** (unlocked, not claimed): pulsing indigo/amber ring, "ODBIERZ" button appears below
- **Claimed** (done): green checkmark overlay, full opacity, no button
- **Current** (next unclaimed): bright border + auto-scroll into view

### Color scheme per reward type
- 🪙 Coins — amber
- 💎 Gems — cyan
- 🖼️ Ramka — blue
- 🎨 Motyw — violet
- 🏷️ Tytuł — varies (rarity color)
- ⚡ Boost — emerald
- 🌀 Animacja — rose (special)

---

## Schema changes needed

### LevelReward model — add fields:
```prisma
rewardItemId  Int?     // FK to ShopItem if rewardType = 'item'
isMilestone   Boolean  @default(false)  // tier % 5 == 0
isMajor       Boolean  @default(false)  // tier % 10 == 0
```

### Claim API change:
When `rewardType = 'item'`:
- Look up ShopItem by `rewardItemId`
- Add directly to `UserInventory` (no purchase, no currency deduction)
- If item is `unlock` type, also set `bannerUnlocked = true`

---

## Full 100-Level Reward Track

> ★ = Milestone (tier % 5) · ★★ = Major Milestone (tier % 10)
> Coins scale up gradually. Gems are rare and precious.
> Items from the shop are granted for free — player does NOT need to buy them.

| Tier | Type | Reward | Rarity | Notes |
|------|------|--------|--------|-------|
| 1 | coins | 150 | — | Welcome reward |
| 2 | coins | 200 | — | |
| 3 | gems | 5 | — | First gems |
| 4 | coins | 250 | — | |
| ★ 5 | title | **Rookie** | common | First title unlock |
| 6 | coins | 250 | — | |
| 7 | boost | Coins Boost x1.5 (12h) | common | First boost |
| 8 | coins | 300 | — | |
| 9 | gems | 5 | — | |
| ★★ 10 | frame | **Prosta Ramka** | common | First avatar frame |
| 11 | coins | 300 | — | |
| 12 | coins | 350 | — | |
| 13 | gems | 10 | — | |
| 14 | boost | XP Boost x2 (24h) | uncommon | |
| ★ 15 | title | **Casual** | common | |
| 16 | coins | 350 | — | |
| 17 | coins | 400 | — | |
| 18 | gems | 10 | — | |
| 19 | boost | Coins Boost x1.5 (12h) | common | |
| ★★ 20 | theme | **Szkolny Motyw** | common | First profile theme — Górka colors |
| 21 | coins | 400 | — | |
| 22 | coins | 500 | — | |
| 23 | gems | 15 | — | |
| 24 | boost | XP Boost x2 (24h) | uncommon | |
| ★ 25 | title | **GG EZ** | common | |
| 26 | coins | 500 | — | |
| 27 | coins | 600 | — | |
| 28 | gems | 15 | — | |
| 29 | boost | XP Boost x2 (24h) | uncommon | |
| ★★ 30 | frame | **Srebrna Ramka** | uncommon | |
| 31 | coins | 600 | — | |
| 32 | coins | 700 | — | |
| 33 | gems | 20 | — | |
| 34 | boost | Coins Boost x1.5 (12h) | common | |
| ★ 35 | title | **Wanderer** | uncommon | |
| 36 | coins | 700 | — | |
| 37 | coins | 800 | — | |
| 38 | gems | 20 | — | |
| 39 | boost | XP Boost x3 (1h) | rare | Rare boost first appearance |
| ★★ 40 | theme | **Ciemny Motyw** | common | |
| 41 | coins | 800 | — | |
| 42 | coins | 900 | — | |
| 43 | gems | 25 | — | |
| 44 | boost | XP Boost x2 (24h) | uncommon | |
| ★ 45 | title | **Toxic** | uncommon | |
| 46 | coins | 900 | — | |
| 47 | coins | 1000 | — | |
| 48 | gems | 25 | — | |
| 49 | boost | XP Boost x3 (1h) | rare | |
| ★★★ 50 | unlock | **Animowany avatar** | rare | 🌀 Midpoint special — animate your pfp |
| 51 | coins | 1000 | — | |
| 52 | coins | 1100 | — | |
| 53 | gems | 30 | — | |
| 54 | boost | Coins Boost x2 (6h) | uncommon | |
| ★ 55 | title | **Pro** | uncommon | |
| 56 | coins | 1100 | — | |
| 57 | coins | 1200 | — | |
| 58 | gems | 30 | — | |
| 59 | boost | XP Boost x3 (1h) | rare | |
| ★★ 60 | frame | **Złota Ramka** | rare | |
| 61 | coins | 1200 | — | |
| 62 | coins | 1400 | — | |
| 63 | gems | 35 | — | |
| 64 | boost | Coins Boost x2 (6h) | uncommon | |
| ★ 65 | title | **Górnik** | rare | 🪨 Górka pun title |
| 66 | coins | 1400 | — | |
| 67 | coins | 1600 | — | |
| 68 | gems | 40 | — | |
| 69 | boost | XP Boost x3 (1h) | rare | |
| ★★ 70 | theme | **Sakura Motyw** | uncommon | |
| 71 | coins | 1600 | — | |
| 72 | coins | 1800 | — | |
| 73 | gems | 40 | — | |
| 74 | boost | Coins Boost x2 (6h) | uncommon | |
| ★ 75 | unlock | **Animowany baner** | epic | 🌀 Requires Odblokowanie banera first |
| 76 | coins | 1800 | — | |
| 77 | coins | 2000 | — | |
| 78 | gems | 50 | — | |
| 79 | boost | XP Boost x3 (1h) | rare | |
| ★★ 80 | frame | **Diamentowa Ramka** | epic | First epic frame |
| 81 | coins | 2000 | — | |
| 82 | coins | 2200 | — | |
| 83 | gems | 50 | — | |
| 84 | boost | Coins Boost x2 (6h) | uncommon | |
| ★ 85 | title | **Speedrunner** | rare | |
| 86 | coins | 2200 | — | |
| 87 | coins | 2500 | — | |
| 88 | gems | 60 | — | |
| 89 | boost | XP Boost x3 (1h) | rare | |
| ★★ 90 | theme | **Neonowy Motyw** | rare | |
| 91 | coins | 2500 | — | |
| 92 | coins | 3000 | — | |
| 93 | gems | 60 | — | |
| 94 | boost | Coins Boost x2 (6h) | uncommon | |
| ★ 95 | title | **Elite** | rare | |
| 96 | coins | 3000 | — | |
| 97 | coins | 4000 | — | |
| 98 | gems | 75 | — | |
| 99 | frame | **Energetyczna Ramka** | epic | |
| ★★★ 100 | title | **Champion** | legendary | 🏆 Ultimate reward — rainbow effect |

---

## Reward Summary

| Category | Count | Notable |
|----------|-------|---------|
| Coins rewards | 66 | ~88,000 coins total across all 100 tiers |
| Gem rewards | 18 | ~570 gems total |
| Boosts | 14 | Mix of XP and Coins boosts |
| Titles | 9 | Rookie · Casual · GG EZ · Wanderer · Toxic · Pro · Górnik · Speedrunner · Elite · Champion |
| Avatar frames | 4 | Prosta · Srebrna · Złota · Diamentowa · Energetyczna |
| Profile themes | 4 | Szkolny · Ciemny · Sakura · Neonowy |
| Unlocks | 2 | Animowany avatar (50) · Animowany baner (75) |

---

## Items removed from shop (now battle pass exclusive)

These items should be removed from `SHOP_ITEMS_PROPOSAL.md` or marked **Battle Pass only**:
- Animowany avatar (ID 10) — now tier 50 battle pass reward
- Animowany baner (ID 11) — now tier 75 battle pass reward
- Rookie, Casual, GG EZ, Wanderer, Toxic, Pro, Górnik, Speedrunner, Elite, Champion — now battle pass rewards (remove from shop)
- Prosta Ramka, Srebrna Ramka, Złota Ramka, Diamentowa Ramka, Energetyczna Ramka — now battle pass rewards
- Szkolny Motyw, Ciemny Motyw, Sakura Motyw, Neonowy Motyw — now battle pass rewards

> **Shop keeps**: Tęczowa/Ognista/Lodowa/Kosmiczna/Neonowa Ramka · Kosmos/Złoty Motyw · Toxic/Grinder/Master/MVP/Legend/Nauczyciel/Odkrywca/Conqueror titles · all functional unlocks · all boosts

---

## Season progression pacing

Based on 5 rounds per game session = ~2–3 min per round = ~15 min per session:

| XP per session | Games needed per level | Days to reach level 100 (1 session/day) |
|----------------|----------------------|------------------------------------------|
| ~200 XP/session (approx) | ~5 sessions per level | ~500 sessions / ~500 days |

> The school year is ~200 school days. Season 1 should be calibrated so a daily player reaches level 100 by end of year.
> **Recommendation**: Tune `xpFromCoins()` so ~1 game session = ~0.5–1 battle pass level.

---

## Implementation notes

1. **Schema**: Add `rewardItemId Int?`, `isMilestone Boolean`, `isMajor Boolean` to `LevelReward`
2. **Claim API**: When `rewardType = 'item'`, upsert `UserInventory`; if unlock type, also set `bannerUnlocked = true`
3. **Page**: Replace vertical timeline with horizontal scrollable track using `overflow-x-auto` + `scroll-snap-type: x mandatory`
4. **Auto-scroll**: On load, `scrollIntoView()` on the first unclaimed claimable node
5. **Animations**: Use framer-motion for node pulse (claimable), scale bounce (on claim), checkmark appear
6. **Mobile**: Nodes shrink slightly on mobile; track still scrolls horizontally
