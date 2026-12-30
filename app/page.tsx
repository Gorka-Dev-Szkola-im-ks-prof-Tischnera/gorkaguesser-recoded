import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AppShell } from '@/components/redesign/app/AppShell'
import { JsonLd } from '@/components/site/JsonLd'
import { sitePageMetadata } from '@/components/site/metadata'
import { GuestPlay } from '@/features/play/GuestPlay'
import { invitedTo, type InviteQuery } from '@/features/play/invite'
import { MODE_COOKIE, readMode } from '@/features/play/modes'
import { roomByCode } from '@/features/play/roomByCode'
import { MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import { loadShell } from '@/lib/shell'
import { SITE_URL, absoluteUrl } from '@/lib/siteUrl'

const HEADING = 'GórkaGuesser: zgadnij, gdzie w szkole zrobiono zdjęcie'
const DESCRIPTION =
  `Szkolna gra w zgadywanie miejsc z panoram 360°. Rozpoznaj korytarz, wybierz piętro, wbij pinezkę. ` +
  `${ROUNDS_PER_GAME} rund, do ${MAX_ROUND_SCORE} pkt za rundę, za darmo w przeglądarce.`

export const metadata = sitePageMetadata({ title: HEADING, description: DESCRIPTION, path: '/', absoluteTitle: true })

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'GórkaGuesser',
      url: SITE_URL,
      inLanguage: 'pl-PL',
      description: DESCRIPTION,
    },
    {
      '@type': 'VideoGame',
      '@id': `${SITE_URL}/#game`,
      name: 'GórkaGuesser',
      url: SITE_URL,
      description: DESCRIPTION,
      image: absoluteUrl('/opengraph/gg-og.jpg'),
      inLanguage: 'pl-PL',
      genre: ['Gra w zgadywanie miejsc', 'Gra przeglądarkowa'],
      gamePlatform: ['Przeglądarka internetowa'],
      applicationCategory: 'GameApplication',
      operatingSystem: 'Dowolny system z przeglądarką',
      playMode: ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer'],
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
  ],
}

/**
 * The front door is the game itself: somebody who comes from a search, a link or a poster on the school wall presses GRAJ and plays. The small
 * links around the dock lead to what the game is, the rules and the contact. A signed-in player goes straight to their own screen.
 */
export default async function FrontPage({ searchParams }: { searchParams: Promise<InviteQuery> }) {
  const [shell, jar, query] = await Promise.all([loadShell(), cookies(), searchParams])
  const code = invitedTo(query)
  if (shell.player) redirect(code ? `/versus?join=${code}` : '/home')
  return (
    <AppShell data={shell}>
      <JsonLd data={JSON_LD} />
      <GuestPlay key={code} front heading={HEADING} start={readMode(jar.get(MODE_COOKIE)?.value, true)} code={code} room={code ? await roomByCode(code) : undefined} />
    </AppShell>
  )
}
