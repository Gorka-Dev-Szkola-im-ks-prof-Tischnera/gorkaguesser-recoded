/*
 * Nickname styles: the paint on a player's name wherever it is shown
 * (leaderboard rows, the profile h1, versus lobby and chat, friends).
 *
 * Plain data on purpose: no React and no CSS import, so a tsx seed, an API
 * route or the socket server can import it. The look lives in
 * components/names/names.css as `gg-name-*` classes; anything that renders a
 * styled name must load that stylesheet once, either by rendering
 * `<StyledName>` from components/names/StyledName.tsx or with
 * `import '@/components/names/names.css'`.
 *
 * Every style is a bright fill with a thin ink outline (a CSS drop-shadow
 * ring, not a text stroke: a stroke on gradient text eats the glyph). The
 * fill carries the name on dark surfaces, the outline carries it on light
 * ones, and high contrast mode thickens the outline. Animated styles only
 * move their gradient; under reduced motion they stop on the still gradient,
 * which is the same picture as `swatch`.
 *
 * The id is what gets stored (ShopItem.nameEffect / User.equippedNameStyleId),
 * so never rename one: add a new id instead.
 */

export const NAME_STYLE_IDS = [
  // 6 solid colours
  'rozowy',
  'zolty',
  'limonkowy',
  'cyjan',
  'pomaranczowy',
  'fioletowy',
  // 5 gradients
  'zachod',
  'laguna',
  'jagoda',
  'cukierek',
  'blekit',
  // 5 animated
  'tecza',
  'holo',
  'zloto',
  'zorza',
  'disko',
] as const

export type NameStyleId = (typeof NAME_STYLE_IDS)[number]
export type NameStyleKind = 'solid' | 'gradient' | 'animated'

export interface NameStyle {
  id: NameStyleId
  /** Polish label, short: "Różowy", "Zachód słońca". */
  label: string
  /** Suggested ShopItem.name; unique in the shop because of the prefix. */
  shopName: string
  kind: NameStyleKind
  /** The full class list to put on the element that holds the name. */
  className: string
  /** A CSS `background` that paints the still look, for a shop chip or picker dot. */
  swatch: string
  /** One Polish line for the shop card. */
  blurb: string
  /** Suggested rarity, for the seed. */
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
}

const s = (
  id: NameStyleId,
  label: string,
  kind: NameStyleKind,
  swatch: string,
  blurb: string,
  rarity: NameStyle['rarity'],
): NameStyle => ({
  id,
  label,
  shopName: `Nick: ${label}`,
  kind,
  className: `gg-name gg-name-${id}`,
  swatch,
  blurb,
  rarity,
})

export const NAME_STYLES: readonly NameStyle[] = [
  s('rozowy', 'Różowy', 'solid', '#ff3d9a', 'Różowy jak flamaster na marginesie.', 'common'),
  s('zolty', 'Żółty', 'solid', '#ffd02e', 'Żółty jak zakreślacz na ściądze.', 'common'),
  s('limonkowy', 'Limonkowy', 'solid', '#8fd41f', 'Limonka prosto z boiska.', 'common'),
  s('cyjan', 'Cyjan', 'solid', '#22c9e0', 'Chłodny cyjan, czytelny na każdym tle.', 'common'),
  s('pomaranczowy', 'Pomarańczowy', 'solid', '#ff6b1a', 'Pomarańcz jak kamizelka na wycieczce.', 'common'),
  s('fioletowy', 'Fioletowy', 'solid', '#b07cff', 'Fiolet z długopisu żelowego.', 'common'),

  s('zachod', 'Zachód słońca', 'gradient', 'linear-gradient(90deg, #ff3d9a, #ff6b1a 55%, #ffd02e)', 'Róż, pomarańcz i żółć jak niebo po ostatniej lekcji.', 'uncommon'),
  s('laguna', 'Laguna', 'gradient', 'linear-gradient(90deg, #22c9e0, #8fd41f)', 'Od turkusu do limonki.', 'uncommon'),
  s('jagoda', 'Jagoda', 'gradient', 'linear-gradient(90deg, #b07cff, #ff3d9a)', 'Fiolet przechodzący w róż.', 'uncommon'),
  s('cukierek', 'Cukierek', 'gradient', 'linear-gradient(90deg, #ff9fd0, #fff1a8 50%, #9fe8ff)', 'Pastelowy jak wata cukrowa.', 'rare'),
  s('blekit', 'Błękit', 'gradient', 'linear-gradient(90deg, #6f9bff, #9ff0ff)', 'Od granatu długopisu do nieba.', 'rare'),

  s('tecza', 'Tęcza', 'animated', 'linear-gradient(90deg, #ff3d9a, #ff6b1a, #ffd02e, #8fd41f, #22c9e0, #b07cff, #ff3d9a)', 'Tęcza, która płynie przez całego nicka.', 'epic'),
  s('holo', 'Hologram', 'animated', 'linear-gradient(115deg, #ffb3e6, #b8f3ff 30%, #fff6b0 50%, #c9b8ff 70%, #ffb3e6)', 'Mieni się jak naklejka hologramowa.', 'epic'),
  s('zloto', 'Złoto', 'animated', 'linear-gradient(90deg, #ffb21a, #ffe27a 45%, #fffbe6 50%, #ffe27a 55%, #ffb21a)', 'Złote litery z błyskiem, który po nich przebiega.', 'legendary'),
  s('zorza', 'Zorza', 'animated', 'linear-gradient(90deg, #5cf2a8, #22c9e0 35%, #b07cff 70%, #5cf2a8)', 'Zielono-fioletowa zorza, która faluje.', 'legendary'),
  s('disko', 'Disko', 'animated', 'linear-gradient(90deg, #ff3d9a 0 25%, #ffd02e 0 50%, #22c9e0 0 75%, #8fd41f 0)', 'Kolorowe pasy przeskakują jak światła na dyskotece.', 'legendary'),
]

const BY_ID = new Map<string, NameStyle>(NAME_STYLES.map((n) => [n.id, n]))

export function isNameStyleId(id: unknown): id is NameStyleId {
  return typeof id === 'string' && BY_ID.has(id)
}

/** The style for a stored id, or null for none / an unknown id. */
export function getNameStyle(id?: string | null): NameStyle | null {
  if (!id) return null
  return BY_ID.get(id) ?? null
}

/**
 * The classes to put on the element holding the name, or undefined when the
 * player has no style (so it can go straight into `className`).
 */
export function nameStyleClass(id?: string | null): string | undefined {
  return getNameStyle(id)?.className
}
