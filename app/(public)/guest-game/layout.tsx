import { sitePageMetadata } from '@/components/site/metadata'
import { ROUNDS_PER_GAME } from '@/lib/constants'

/* The guest game is a client page, so its metadata and the `#tresc` skip-link
   target live here. No site header: this is a full-screen game. */
export const metadata = sitePageMetadata({
  title: 'Graj bez konta',
  description: `Pełna gra w GórkaGuessera bez rejestracji: ${ROUNDS_PER_GAME} rund, panoramy 360° ze szkoły i plan budynku do wbicia pinezki.`,
  path: '/guest-game',
})

export default function GuestGameLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="tresc" tabIndex={-1} className="relative flex flex-1 flex-col outline-none">
      {/* The screen is the game itself, with no visible title; this names the
          page for screen readers and for the first HTML a crawler reads. */}
      <h1 className="sr-only">GórkaGuesser: graj bez konta</h1>
      {children}
    </div>
  )
}
