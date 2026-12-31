import { sitePageMetadata } from '@/components/site/metadata'
import { ClassesScreen } from '@/features/clans/ClassesScreen'

export const metadata = sitePageMetadata({
  title: 'Klasy',
  description: 'Ranking klas w GórkaGuesser: graj dla swojej klasy i odblokujcie razem 10 nagród.',
  path: '/klasy',
  noindex: true,
})

/** /klasy: the ranking of classes and the player's own. Signed in only (proxy.ts). */
export default function ClassesPage() {
  return <ClassesScreen />
}
