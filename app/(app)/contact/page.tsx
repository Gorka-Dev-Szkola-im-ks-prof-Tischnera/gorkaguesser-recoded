import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import { CONTACT_MAIL } from '@/components/site/pages'
import { Fold, Paper, TapeTitle } from '@/components/site/parts'
import { gorkaApiHelpUrl } from '@/features/auth/gorkaApiHelp'
import { loadShell } from '@/lib/shell'
import { ContactClient } from './ContactClient'
import { parseContactCategory, parseContactEmail } from './categories'
import { loadDesk } from './talks'

export const metadata = sitePageMetadata({
  title: 'Kontakt',
  description:
    'Napisz do twórców GórkaGuesser: problem z kontem, błąd w grze, pomysł albo zgłoszenie gracza.',
  path: '/contact',
})

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * /contact. Public (proxy.ts), so a player locked out of their account can still write in.
 *
 * `?kategoria=` picks the category and `?email=` fills the guest's reply address; GorkaAPI's "napisz do nas" links here with both. Each is checked
 * on the server before it reaches the form, and anything that does not pass is dropped, so a crafted link cannot put arbitrary text on the page.
 * `?rozmowa=` opens one of the player's own conversations.
 */
export default async function ContactPage({ searchParams }: { searchParams: SearchParams }) {
  const [params, { player }] = await Promise.all([searchParams, loadShell()])
  const email = parseContactEmail(first(params.email))
  const talk = first(params.rozmowa)
  const asked = talk !== undefined && /^\d{1,9}$/.test(talk) ? Number(talk) : null

  return (
    <>
      {/* The page is streamed in behind the waiting screen and a script swaps the two: without scripts it is shown where it lies.
          In Tailwind's first layer, because its own important rule for [hidden] is in the second, and there the earlier layer wins. */}
      <noscript><style>{'@layer theme{[hidden][id^="S:"]{display:block!important}}'}</style></noscript>
      <ContactClient
        initialCategory={parseContactCategory(first(params.kategoria))}
        initialEmail={email}
        helpUrl={gorkaApiHelpUrl(email ? { email } : undefined)}
        desk={player && (await loadDesk(player.id, asked))}
        asked={asked !== null}
        staff={Boolean(player?.isAdmin || player?.isModerator)}
      >
        <TapeTitle>Zanim napiszesz</TapeTitle>
        <div className="gfaq">
          <div className="gwr">
            <Fold name="Nie mogę się zalogować">
              <p>Najczęściej pomaga wejście jeszcze raz przez „Zaloguj szkolnym kontem” i sprawdzenie kodu w szkolnej poczcie, także w spamie. Konto z hasłem jest pod „Mam konto na hasło”, wejdziesz na nie nickiem albo mailem, a hasło zmienisz przez <Link href="/forgot-password">Nie pamiętam hasła</Link>. Dalej nic? Napisz, kategoria „Konto”, i podaj nazwę użytkownika. Hasła nie podawaj nigdy.</p>
            </Fold>
          </div>
          <div className="gwr">
            <Fold name="Chcę usunąć konto albo dostać kopię danych">
              <p>Wybierz „Konto” i napisz to jednym zdaniem. Odpowiadamy najpóźniej w ciągu miesiąca. Co i jak, opisuje <Link href="/privacy#twoje-prawa">polityka prywatności</Link>.</p>
            </Fold>
          </div>
          <div className="gwr">
            <Fold name="Dostałem bana i się nie zgadzam">
              <p>Wybierz „Konto”, podaj nick i napisz, co się stało. Każde odwołanie czyta człowiek.</p>
            </Fold>
          </div>
        </div>

        <Paper>
          <h2>Kto prowadzi stronę</h2>
          <p>GórkaGuessera robi Górka Dev, zespół uczniów Szkoły Górki. Ten sam zespół <Link href="/privacy#administrator">odpowiada za dane graczy</Link>.</p>
          <p>E-mail: <a href={`mailto:${CONTACT_MAIL}`}>{CONTACT_MAIL}</a>. Więcej o projekcie na stronie <Link href="/o-nas">O grze</Link>.</p>
        </Paper>
      </ContactClient>
    </>
  )
}
