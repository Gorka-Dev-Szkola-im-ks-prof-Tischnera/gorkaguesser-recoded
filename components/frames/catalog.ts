/* ───────────────────────────────────────────────────────────────────────────
   The school-object frames of season "Plan lekcji", as data.

   `key` is the value for ShopItem.frameEffect and a key of FRAMES in
   components/avatarFrames.tsx. `name` and `icon` are the suggested shop and
   battle-pass labels; `blurb` is a one-line Polish description for the shop
   card or try-on preview.

   Plain data, no React and no CSS, so a seed script running under tsx can
   import it: `import { SCHOOL_FRAMES } from '../components/frames/catalog'`.
   ─────────────────────────────────────────────────────────────────────────── */

export interface SchoolFrame {
  key: SchoolFrameKey
  name: string
  icon: string
  blurb: string
}

export const SCHOOL_FRAME_KEYS = [
  'koszykowka', 'kolba', 'globus', 'cyrkiel', 'mikroskop', 'klawiatura', 'sluchawki', 'paleta',
  'dzwonek', 'samolocik', 'olowek', 'magnes', 'tablica', 'zegar', 'plecak', 'swiadectwo',
] as const

export type SchoolFrameKey = (typeof SCHOOL_FRAME_KEYS)[number]

export const SCHOOL_FRAMES: readonly SchoolFrame[] = [
  { key: 'koszykowka', name: 'Ramka Koszykarska', icon: '🏀', blurb: 'Awatar wpada do kosza, a siatka robi swish.' },
  { key: 'kolba', name: 'Ramka Chemiczna', icon: '🧪', blurb: 'Kolba z bulgoczącym, limonkowym odczynnikiem.' },
  { key: 'globus', name: 'Ramka Globusa', icon: '🌍', blurb: 'Globus na stojaku, kontynenty kręcą się wokół awatara.' },
  { key: 'cyrkiel', name: 'Ramka Cyrkla', icon: '📐', blurb: 'Cyrkiel obchodzi awatar i rysuje równe koło.' },
  { key: 'mikroskop', name: 'Ramka Mikroskopu', icon: '🔬', blurb: 'Mikroskop ustawia ostrość na Twoim awatarze.' },
  { key: 'klawiatura', name: 'Ramka Klawiatury', icon: '⌨️', blurb: 'Klawisze WASD i GG wciskają się po kolei.' },
  { key: 'sluchawki', name: 'Ramka Słuchawek', icon: '🎧', blurb: 'Słuchawki pulsują w rytm, nutki lecą w górę.' },
  { key: 'paleta', name: 'Ramka Malarska', icon: '🎨', blurb: 'Drewniana paleta z farbami i pędzlem w akcji.' },
  { key: 'dzwonek', name: 'Ramka Dzwonka', icon: '🔔', blurb: 'Dzwonek na przerwę dzwoni nad Twoją głową.' },
  { key: 'samolocik', name: 'Ramka Samolocika', icon: '✈️', blurb: 'Papierowy samolocik robi pętle wokół awatara.' },
  { key: 'olowek', name: 'Ramka Ołówka', icon: '✏️', blurb: 'Zgięty ołówek domyka koło grafitową kreską.' },
  { key: 'magnes', name: 'Ramka Magnesu', icon: '🧲', blurb: 'Magnes podkowa z liniami pola i spinaczami.' },
  { key: 'tablica', name: 'Ramka Tablicy', icon: '🟩', blurb: 'Zielona tablica, kreda i rachunki w rogach.' },
  { key: 'zegar', name: 'Ramka Zegara', icon: '🕙', blurb: 'Szkolny zegar, sekundnik tyka, lekcja leci.' },
  { key: 'plecak', name: 'Ramka Plecaka', icon: '🎒', blurb: 'Plecak z zamkiem, rączką i naszywkami.' },
  { key: 'swiadectwo', name: 'Ramka Świadectwa', icon: '📜', blurb: 'Świadectwo z czerwonym paskiem i pieczątką.' },
]

/**
 * The season frame that used to be called "Ramka Lodowa", a name it shared
 * (word for word, flipped) with the shop's "Lodowa Ramka". It now hangs
 * icicles rather than growing crystals, and is named for that. Migration
 * 20261211002300_frame_rename_sople renames the existing ShopItem and
 * LevelReward rows; seeds must use NEW.
 */
export const FROST_FRAME_RENAME = { key: 'frost', old: 'Ramka Lodowa', new: 'Ramka Sopli' } as const
