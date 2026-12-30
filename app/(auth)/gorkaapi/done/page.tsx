import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import type { GorkaApiPopupMessage } from '@/lib/gorkaapi/types'
import { safeReturnTo } from '@/lib/gorkaapi/returnTo'
import { DeadEnd } from '@/features/states/DeadEnd'
import { DoneNotifier } from './DoneNotifier'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'GorkaAPI',
  robots: { index: false, follow: false },
}

/**
 * The last stop of the GorkaAPI flow.
 *
 * The callback handler has already done everything that matters (signed the
 * player in, or attached the identity, or given up with a code); this page only
 * carries that verdict from the popup back to the tab that opened it. It is a
 * server component so the query is parsed once, on the server, and the client
 * half receives a finished message object rather than a query string to trust.
 *
 * Two very different shapes come through here. `display=redirect` means the
 * popup was blocked and the whole tab went through the provider, so there is
 * nothing to notify and the browser is simply sent where it was going.
 * `display=popup` means this document is the popup, and it broadcasts.
 */

/**
 * Every field falls back rather than failing. This page is the flow's only exit
 * ramp: a query someone has truncated or replayed must still land the player
 * somewhere sensible instead of on an error boundary.
 */
const QUERY = z.object({
  intent: z.enum(['login', 'link']).catch('login'),
  status: z.enum(['ok', 'error']).catch('error'),
  code: z.string().max(64).optional().catch(undefined),
  run: z.string().max(64).optional().catch(undefined),
  display: z.enum(['popup', 'redirect']).catch('popup'),
  returnTo: z.string().max(512).optional().catch(undefined),
})

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function GorkaApiDonePage({ searchParams }: Props) {
  const query = QUERY.parse(await searchParams)
  // Re-sanitised rather than trusted: it has been through a query string
  // since the last time anyone checked it.
  const returnTo = safeReturnTo(query.returnTo)
  const ok = query.status === 'ok'

  // The full-page fallback never sees this card. A success goes straight where
  // the player was headed; a failure goes back to the screen that started the
  // flow, which knows how to render the code in its own banner.
  if (query.display === 'redirect') {
    if (ok) redirect(returnTo)
    const code = encodeURIComponent(query.code ?? 'unknown')
    if (query.intent === 'link') redirect(`/profile?gorkaapi=${code}`)
    // Keep where the player was headed, so a retry from the login screen
    // (say, after "Zaloguj się hasłem" for an email_taken) still lands there.
    const back = returnTo !== '/' ? `&callbackUrl=${encodeURIComponent(returnTo)}` : ''
    redirect(`/login?gorkaapi=${code}${back}`)
  }

  // The code is passed through rather than validated against the union: the
  // opener only ever hands it to `gorkaApiErrorMessage`, which answers with the
  // generic line for anything it does not recognise.
  const message: GorkaApiPopupMessage = {
    type: 'gorkaapi:result',
    intent: query.intent,
    status: query.status,
    code: query.code as GorkaApiPopupMessage['code'],
    run: query.run ?? '',
  }

  // The popup's last screen: how it went in big letters, while the notifier
  // hands the verdict back and tries to close the window. The detailed help
  // (email_taken and friends) is shown by the tab that opened the popup, which
  // is where the player goes next.
  const title = ok ? (query.intent === 'link' ? 'Połączone!' : 'Gotowe!') : 'Nie udało się'
  return (
    <DeadEnd
      icon={ok ? 'ic-check' : 'i-alert'}
      words={ok ? [title.toUpperCase()] : ['NIE UDAŁO', 'SIĘ']}
      tones={ok ? ['c3', 'c0', 'c2', 'c0'] : undefined}
      plain={!ok}
      tint="me"
      label={title}
      tape="GorkaAPI"
      text={ok ? 'Wracamy do gry w drugiej karcie. To okno zaraz się zamknie.' : gorkaApiErrorMessage(query.code)}
    >
      <DoneNotifier message={message} returnTo={returnTo} />
    </DeadEnd>
  )
}
