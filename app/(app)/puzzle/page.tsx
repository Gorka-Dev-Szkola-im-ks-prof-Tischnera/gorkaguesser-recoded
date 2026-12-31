import { sitePageMetadata } from '@/components/site/metadata'
import { PuzzleScreen } from '@/features/puzzle/PuzzleScreen'
import { clanPoints } from '@/lib/clans'

export const metadata = sitePageMetadata({
  title: 'Puzzle dnia',
  description: 'Ułóż zdjęcie z korytarza i zgadnij, gdzie je zrobiono. Nowe każdego dnia.',
  path: '/puzzle',
  ownImage: true,
})

export default function PuzzlePage() {
  return <PuzzleScreen classPoints={clanPoints.puzzle} />
}
