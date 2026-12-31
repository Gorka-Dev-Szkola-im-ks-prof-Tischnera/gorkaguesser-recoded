/**
 * The 3D cover of every profile theme. Keyed by the ShopItem name: rename both together, or everybody who wears it loses it.
 *
 * One theme is made of: `.thb-<id>` the background of the whole profile, `.tm-<id>` the colours of the cards,
 * `.cv-<id>` the cover (one transparent picture), `.cvp-<id>-<n>` the parts of it that move, `.cvf-<front>` what falls in front.
 * All of them are in styles/redesign/covers.css, the pictures in public/gg/r/covers.
 */
export interface ProfileCover {
  id: string
  /** how many parts move on their own */
  parts: number
  /** whether something of the picture stands still */
  still: boolean
  /** petals, snow, bubbles, rain, embers or leaves in front of the cover */
  front?: string
  /** light cards: text on them is ink */
  light?: boolean
}

/** What everybody without a theme gets. It stands on the purple wall. */
export const START_COVER: ProfileCover = { id: 'start', parts: 9, still: true }

export const PROFILE_COVERS: Record<string, ProfileCover> = {
  'Ciemny Motyw': { id: 'ciemny', parts: 6, still: true },
  'Neonowy Motyw': { id: 'neonowy', parts: 3, still: true },
  'Sakura Motyw': { id: 'sakura', parts: 1, still: false, front: 'petals' },
  'Kosmos Motyw': { id: 'kosmos', parts: 8, still: false },
  'Złoty Motyw': { id: 'zloty', parts: 5, still: true },
  'Mroczna Siatka': { id: 'siatka', parts: 5, still: true },
  'Głęboki Szkarłat': { id: 'szkarlat', parts: 0, still: true },
  'Kosmiczna Mgławica': { id: 'mglawica', parts: 5, still: true },
  'Gwiezdny Pył': { id: 'pyl', parts: 6, still: true },
  'Zorza Polarna': { id: 'zorza', parts: 0, still: true, front: 'snow' },
  'Głębia Oceanu': { id: 'ocean', parts: 5, still: true, front: 'bubbles' },
  'Neonowa Siatka': { id: 'neonsiatka', parts: 6, still: true },
  'Wulkaniczna Otchłań': { id: 'wulkan', parts: 4, still: true, front: 'embers' },
  'Cyfrowy Deszcz': { id: 'deszcz', parts: 4, still: true },
  'Burzowy Front': { id: 'burza', parts: 4, still: true, front: 'rain' },
  'Runiczna Komnata': { id: 'runy', parts: 5, still: true },
  'Złoty Świt': { id: 'swit', parts: 1, still: true, light: true },
  'Mityczny Panteon': { id: 'panteon', parts: 5, still: true, front: 'leaves' },
  'Zeszyt w kratkę': { id: 'zeszyt', parts: 2, still: true, light: true },
  'Tablica kredowa': { id: 'tablica', parts: 1, still: true },
  'Pracownia chemiczna': { id: 'chemia', parts: 2, still: true },
  'Boisko': { id: 'boisko', parts: 0, still: true },
  'Biblioteka': { id: 'biblioteka', parts: 0, still: true },
  'Pracownia komputerowa': { id: 'komputerowa', parts: 5, still: true },
  'Mapa świata': { id: 'mapa', parts: 2, still: true },
  'Korytarz nocą': { id: 'korytarz', parts: 0, still: true },
  'Zimowa Górka': { id: 'gorka', parts: 5, still: true, front: 'snow' },
  'Świadectwo': { id: 'swiadectwo', parts: 6, still: true, light: true },
}

export const getProfileCover = (themeName?: string | null): ProfileCover => (themeName && PROFILE_COVERS[themeName]) || START_COVER

/** Classes for the wrapper of a themed profile: `<div className={`gg ${themeClasses(name)}`}>`. */
export const themeClasses = (themeName?: string | null) => {
  const c = getProfileCover(themeName)
  return c === START_COVER ? 'covd' : `themed tm-${c.id}${c.light ? ' tone-light' : ''}`
}
