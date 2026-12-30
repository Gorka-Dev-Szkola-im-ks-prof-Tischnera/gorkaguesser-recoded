import { sitePageMetadata } from '@/components/site/metadata'
import { Fold } from '@/components/site/parts'
import { ReadPage } from '@/components/site/ReadPage'
import { PlaceForm } from './PlaceForm'

export const metadata = sitePageMetadata({
  title: 'Dodaj miejsce',
  description: 'Wgraj własne zdjęcie 360° ze szkoły i zaznacz na planie, gdzie powstało. Gdy sprawdzi je moderator, trafi do gry.',
  path: '/submit-location',
  noindex: true,
})

const STEPS = [
  { name: 'Pobierz Polycam', text: 'Darmowa aplikacja na iOS i Androida. To najłatwiejszy sposób na zdjęcie 360°.' },
  { name: 'Wybierz tryb 360°', text: 'Stań na środku i powoli obróć się dookoła. Telefon trzymaj poziomo.' },
  { name: 'Wyeksportuj zdjęcie', text: 'W szczegółach projektu wybierz „Eksportuj”, a potem JPEG albo PNG w układzie equirectangular. Zapisz plik na telefonie.' },
  { name: 'Wgraj je tutaj', text: 'Zaznacz miejsce na planie, nazwij je i wyślij. Zajrzy do niego moderator.' },
]

function Steps() {
  return (
    <ol className="gmis wp12-steps">
      {STEPS.map((s, i) => (
        <li key={s.name}>
          <em aria-hidden>{i + 1}</em>
          <p><span className="t">{s.name}</span> {s.text}</p>
        </li>
      ))}
    </ol>
  )
}

/** /submit-location: a player's own 360° photo for the game. How to make one stands next to the form on a computer and folds above it on a phone. */
export default function SubmitLocationPage() {
  return (
    <ReadPage page="place" asideName="Jak zrobić zdjęcie 360°" aside={<div className="gsh gside"><h2>Jak zrobić takie zdjęcie</h2><Steps /></div>}>
      <div className="gwr">
        <Fold cls="wp12-phone" h="h2" name="Jak zrobić takie zdjęcie telefonem?" note="Darmowa aplikacja Polycam, cztery kroki"><Steps /></Fold>
      </div>
      <PlaceForm />
    </ReadPage>
  )
}
