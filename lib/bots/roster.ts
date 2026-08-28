/**
 * The bot ladder.
 *
 * Ten opponents spanning 100–3000 ELO, built from the four portraits that ship
 * in `public/gg/assets` (`bot-bekier`, `bot-mierzwa`, `bot-wachala`,
 * `bot-weglarz`). The six in between are *tier variants* of those four rather
 * than new characters, because new characters would need six faces that do not
 * exist — and a ladder gated on art nobody has drawn is a ladder that never
 * ships. Each variant is the same person in different circumstances, which is
 * also funnier than six strangers.
 *
 * The four named ratings are fixed by the owner and must not drift:
 *   bekier 100 · mierzwa 500 · wąchała 1500 · węglarz 2500
 *
 * ── Tuning ──────────────────────────────────────────────────────────────────
 * `meanScore` / `sigma` / `wrongFloorChance` are a table, not a formula, on
 * purpose: this is the part that gets adjusted after watching real matches, and
 * a table is legible at a glance where a curve is not.
 *
 *   meanScore        target points per round out of MAX_ROUND_SCORE (500)
 *   sigma            standard deviation — high means streaky, low means metronomic
 *   wrongFloorChance probability of picking the wrong floor outright (scores 0)
 *   thinkMs          how long it waits before guessing, so it does not feel instant
 *
 * `meanScore` is the *placement* target. Realised averages come out lower,
 * because a wrong-floor roll zeroes the round regardless of how close the pin
 * was — at 100 ELO that is a quarter of all rounds.
 *
 * Measured over 4,000 simulated 5-round matches against a decent human
 * (330 ± 90 per round), which is the shape the owner asked for:
 *
 *   bekier              100   realised  70/500   human wins 100%
 *   mierzwa             500   realised 180/500   human wins  99%
 *   wachala-dyzur      1150   realised 293/500   human wins  72%
 *   wachala            1500   realised 351/500   human wins  34%
 *   weglarz            2500   realised 459/500   human wins   1%
 *   weglarz-7          3000   realised 488/500   human wins   0%
 *
 * Re-run that check after any tuning change — the ladder only means something
 * while the win rates track the ratings.
 */

import type { GGBot } from '@/lib/ggAssets'

export interface BotTaunts {
  /** On match start. */
  intro: string[]
  /** After a round the bot scored well in. */
  roundGood: string[]
  /** After a round the bot scored badly in. */
  roundBad: string[]
  /** The bot won the match. */
  win: string[]
  /** The bot lost the match. */
  loss: string[]
}

export interface BotDefinition {
  /** Stable id. Persisted on BotMatch.botKey — never rename one in place. */
  key: string
  /** Shown in the picker and on the podium. */
  name: string
  /** One line of flavour under the name. */
  premise: string
  /** Which of the four portraits to draw. */
  avatar: GGBot
  elo: number
  /** Mean points per round, out of 500. */
  meanScore: number
  /** Spread around the mean. */
  sigma: number
  /** Chance of choosing the wrong floor, which scores 0 regardless of distance. */
  wrongFloorChance: number
  /** Delay before it submits, in ms — [min, max]. */
  thinkMs: [number, number]
  taunts: BotTaunts
}

/* Shared voices. Variants of the same teacher inherit the character and add a
   line or two of their own situation. */

const BEKIER_TAUNTS: BotTaunts = {
  intro: [
    'Ładna ta strona. Sam pisałeś czy… no wiesz.',
    'Zrobiłbym to w HTML-u. Tabelkami. Bez CSS-a.',
    'Macie dwa tygodnie. To akurat na tę rundę.',
    'Wiem, że wszyscy używacie AI. Po prostu wiem.',
  ],
  roundGood: [
    'No proszę. A mówią, że się nie znam.',
    'To było w tabelce. Wszystko jest w tabelce.',
    'Widzisz? Bez frameworka też się da.',
  ],
  roundBad: [
    'To wina CSS-a.',
    'U mnie na komputerze wychodziło lepiej.',
    'Nie zaliczam tej rundy. Sobie.',
  ],
  win: [
    'Wygrałem. Bez jednej linijki JavaScriptu.',
    'Zapisz to sobie. Na papierze.',
  ],
  loss: [
    'Dobra. Ale to na pewno AI.',
    'Poprawka za dwa tygodnie.',
  ],
}

const MIERZWA_TAUNTS: BotTaunts = {
  intro: [
    'Ale backend w C++ to to nie ma, co?',
    'Ile z tego napisałeś ty, a ile wiadomo kto?',
    'Ktoś jeszcze z zespołu się do tego dołożył?',
    'Ładny interfejs. Pokaż logikę.',
  ],
  roundGood: [
    'To się nazywa złożoność obliczeniowa.',
    'W C++ byłoby szybciej, ale i tak wygrałem.',
    'Widziałem to na pierwszym roku.',
  ],
  roundBad: [
    'Błąd zaokrąglenia.',
    'To nie mój algorytm, to twoje dane.',
    'Kompiluje się, ale nie działa. Klasyka.',
  ],
  win: [
    'I to wszystko bez frameworka.',
    'Następnym razem napisz to sam.',
  ],
  loss: [
    'Przynajmniej masz typy.',
    'Dobra, uznaję. Ale dokumentacji dalej nie ma.',
  ],
}

const WACHALA_TAUNTS: BotTaunts = {
  intro: [
    'Postawimy to na moich serwerach. Za darmo. Prawie.',
    'Mój komputer by to uciągnął. Bez wentylatora.',
    'Fajne, ale czy to ma ochronę przed DDoS-em?',
    'Nie zostawiłeś klucza API w konsoli, co?',
  ],
  roundGood: [
    'Ping poniżej dziesięciu milisekund.',
    'To jest właśnie przewaga własnej infrastruktury.',
    'Znam ten korytarz. Ciągnąłem tamtędy kabel.',
  ],
  roundBad: [
    'Pakiet się zgubił.',
    'To przez sieć szkolną. Zawsze przez sieć szkolną.',
    'Ktoś mi znowu wyłączył switcha.',
  ],
  win: [
    'Wygrana. I proszę, Radio Górka, nie kradnijcie naszych kluczy API.',
    'Serwery działają. Ja też.',
  ],
  loss: [
    'Zrobię restart i pogadamy.',
    'To był problem z DNS-em. Zawsze jest.',
  ],
}

const WEGLARZ_TAUNTS: BotTaunts = {
  intro: ['Zaczynamy.', 'Siadaj.', 'Nie.'],
  roundGood: ['Tak.', 'Oczywiście.', 'Dalej.'],
  roundBad: ['Hm.', 'Bywa.', '…'],
  win: ['Koniec.', 'Tak myślałem.'],
  loss: ['Dobrze.', 'Zapamiętam.'],
}

/** The ladder, ascending. Order here is the order the picker shows. */
export const BOT_ROSTER: BotDefinition[] = [
  {
    key: 'bekier',
    name: 'bekier',
    premise: 'Wolałby zwykły HTML. Bez CSS.',
    avatar: 'bekier',
    elo: 100,
    meanScore: 90,
    sigma: 70,
    wrongFloorChance: 0.25,
    thinkMs: [4000, 11000],
    taunts: BEKIER_TAUNTS,
  },
  {
    key: 'bekier-mac',
    name: 'bekier na macu',
    premise: 'Ten sam człowiek, lepszy sprzęt.',
    avatar: 'bekier',
    elo: 250,
    meanScore: 140,
    sigma: 75,
    wrongFloorChance: 0.2,
    thinkMs: [4000, 10000],
    taunts: {
      ...BEKIER_TAUNTS,
      intro: ['Dostałem maca. Teraz jestem groźny.', ...BEKIER_TAUNTS.intro],
    },
  },
  {
    key: 'mierzwa',
    name: 'mierzwa',
    premise: '„A ma to backend w C++?”',
    avatar: 'mierzwa',
    elo: 500,
    meanScore: 210,
    sigma: 80,
    wrongFloorChance: 0.14,
    thinkMs: [3500, 9000],
    taunts: MIERZWA_TAUNTS,
  },
  {
    key: 'mierzwa-kawa',
    name: 'mierzwa po kawie',
    premise: 'Druga kawa. Więcej pytań.',
    avatar: 'mierzwa',
    elo: 800,
    meanScore: 270,
    sigma: 75,
    wrongFloorChance: 0.1,
    thinkMs: [3000, 8000],
    taunts: {
      ...MIERZWA_TAUNTS,
      intro: ['Wypiłem kawę. Teraz mam pytania.', ...MIERZWA_TAUNTS.intro],
    },
  },
  {
    key: 'wachala-dyzur',
    name: 'wąchała na dyżurze',
    premise: 'Gra jednym okiem, drugim pilnuje korytarza.',
    avatar: 'wachala',
    elo: 1150,
    meanScore: 320,
    sigma: 70,
    wrongFloorChance: 0.08,
    thinkMs: [3000, 8000],
    taunts: {
      ...WACHALA_TAUNTS,
      intro: ['Mam dyżur, więc gram jednym okiem.', ...WACHALA_TAUNTS.intro],
    },
  },
  {
    key: 'wachala',
    name: 'wąchała',
    premise: '„Postawimy to na moich serwerach?”',
    avatar: 'wachala',
    elo: 1500,
    meanScore: 370,
    sigma: 62,
    wrongFloorChance: 0.05,
    thinkMs: [2500, 7000],
    taunts: WACHALA_TAUNTS,
  },
  {
    key: 'wachala-serwerownia',
    name: 'wąchała z serwerowni',
    premise: 'Wrócił z serwerowni. Zły.',
    avatar: 'wachala',
    elo: 1850,
    meanScore: 410,
    sigma: 52,
    wrongFloorChance: 0.035,
    thinkMs: [2500, 6500],
    taunts: {
      ...WACHALA_TAUNTS,
      intro: ['Wróciłem z serwerowni. Nie pytaj.', ...WACHALA_TAUNTS.intro],
    },
  },
  {
    key: 'weglarz-zastepstwo',
    name: 'węglarz na zastępstwie',
    premise: 'Zastępstwo. Nadal wygrywa.',
    avatar: 'weglarz',
    elo: 2150,
    meanScore: 440,
    sigma: 42,
    wrongFloorChance: 0.02,
    thinkMs: [2000, 6000],
    taunts: {
      ...WEGLARZ_TAUNTS,
      intro: ['Zastępstwo.', ...WEGLARZ_TAUNTS.intro],
    },
  },
  {
    key: 'weglarz',
    name: 'węglarz',
    premise: 'Mówi mało.',
    avatar: 'weglarz',
    elo: 2500,
    meanScore: 466,
    sigma: 30,
    wrongFloorChance: 0.01,
    thinkMs: [2000, 5500],
    taunts: WEGLARZ_TAUNTS,
  },
  {
    key: 'weglarz-7',
    name: 'węglarz o 7:00',
    premise: 'Lekcja o siódmej. Nie przegrywa.',
    avatar: 'weglarz',
    elo: 3000,
    meanScore: 492,
    sigma: 14,
    wrongFloorChance: 0.002,
    thinkMs: [1800, 4500],
    taunts: {
      ...WEGLARZ_TAUNTS,
      intro: ['7:00.', 'Spóźniłeś się.', 'Nie.'],
      win: ['Jak zwykle.', 'Do jutra. Też o siódmej.'],
      loss: ['To się nie powtórzy.'],
    },
  },
]

const BY_KEY = new Map(BOT_ROSTER.map((b) => [b.key, b]))

export function getBot(key: string): BotDefinition | null {
  return BY_KEY.get(key) ?? null
}

/**
 * The bot closest to a player's rating, for "randomize" and for the fallback
 * when quick match finds nobody. Ties go to the lower-rated bot, which makes a
 * surprise match forgiving rather than punishing.
 */
export function closestBot(elo: number): BotDefinition {
  return BOT_ROSTER.reduce((best, bot) =>
    Math.abs(bot.elo - elo) < Math.abs(best.elo - elo) ? bot : best,
  )
}

/** Difficulty label for the picker, derived from the rating rather than stored. */
export function botTier(elo: number): string {
  if (elo < 300) return 'Bardzo łatwy'
  if (elo < 700) return 'Łatwy'
  if (elo < 1300) return 'Średni'
  if (elo < 2000) return 'Trudny'
  if (elo < 2700) return 'Bardzo trudny'
  return 'Koszmar'
}
