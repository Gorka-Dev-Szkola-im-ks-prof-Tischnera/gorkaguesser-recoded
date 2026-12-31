import type { Metadata } from 'next'
import { BtnLink } from '@/components/redesign/ui'
import { DeadEnd, Ways } from '@/features/states/DeadEnd'

export const metadata: Metadata = { title: 'Nie ma takiej strony' }

/** An address nobody lives at (proxy.ts sends guests here with a real 404), and what `notFound()` in any page shows. */
export default function NotFound() {
  return (
    <DeadEnd icon="ic-compass" spin words={['404']} max={[150, 210]} label="404: nie znaleziono strony" tape="Zgubiłeś się na Górce" text="Tej strony nie ma. Może link jest stary albo ktoś zrobił literówkę.">
      <Ways>
        <BtnLink tone="y" href="/home">Wróć do menu</BtnLink>
        <BtnLink tone="c" href="/lern-map">Pokaż mapę szkoły</BtnLink>
      </Ways>
    </DeadEnd>
  )
}
