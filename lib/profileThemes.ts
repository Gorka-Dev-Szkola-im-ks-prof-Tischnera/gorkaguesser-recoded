/*
 * The profile themes of the season "Plan lekcji", for its seed (prisma/seedSeasonPlanLekcji.ts).
 *
 * How a theme looks is somewhere else: PROFILE_COVERS in lib/redesign/profileCovers.ts, keyed by the shop
 * item's name. Rename a theme in the shop and everybody who wears it falls back to the plain cover, so rename both together.
 * How to make one: docs/design/covers.md.
 */

export interface SeasonThemeEntry {
  /** ShopItem.name and the key in PROFILE_COVERS */
  name: string
  icon: string
  description: string
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
}

export const SEASON_THEMES: readonly SeasonThemeEntry[] = [
  { name: 'Zeszyt w kratkę', icon: '📓', rarity: 'common', description: 'Kratka, margines i bazgroły długopisem z nudnej lekcji.' },
  { name: 'Tablica kredowa', icon: '🧑‍🏫', rarity: 'common', description: 'Zielona tablica z niedotartymi wzorami. Gąbka właśnie przechodzi.' },
  { name: 'Pracownia chemiczna', icon: '⚗️', rarity: 'uncommon', description: 'Kafelki, cząsteczki na ścianie i bąbelki z kolby.' },
  { name: 'Boisko', icon: '⚽', rarity: 'uncommon', description: 'Świeżo skoszona murawa, linie boiska i reflektory po zmroku.' },
  { name: 'Biblioteka', icon: '📚', rarity: 'rare', description: 'Regały pełne grzbietów i smuga światła z okna. Cisza, proszę.' },
  { name: 'Pracownia komputerowa', icon: '💻', rarity: 'rare', description: 'Kod na monitorze, linie skanowania i odświeżanie ekranu.' },
  { name: 'Mapa świata', icon: '🗺️', rarity: 'rare', description: 'Szkolna mapa z siatką i różą wiatrów. Kontynenty płyną powoli.' },
  { name: 'Korytarz nocą', icon: '🚪', rarity: 'epic', description: 'Szafki, księżyc w oknach i zielone WYJŚCIE. Jarzeniówka mruga.' },
  { name: 'Zimowa Górka', icon: '🛷', rarity: 'epic', description: 'Nocna górka za szkołą, ślady sanek i padający śnieg.' },
  { name: 'Świadectwo', icon: '📜', rarity: 'legendary', description: 'Gilosz, biało-czerwony pasek i złota pieczęć. Z wyróżnieniem.' },
]
