import { ExploreScreen } from '@/features/explore/ExploreScreen'

/**
 * Eksploruj: the plan of the school with its 360s, for people who do not know the school yet, so it needs no account. The metadata lives in
 * layout.tsx; the line below is in the HTML a crawler gets first.
 */
export default function LernMapPage() {
  return (
    <>
      <section aria-label="O spacerze po szkole" className="sr-only"><p>Znajdź salę, sekretariat albo bibliotekę, zobacz je w 360 i przejdź do nich korytarzami krok po kroku.</p></section>
      <ExploreScreen />
    </>
  )
}
