import { sitePageMetadata } from '@/components/site/metadata'
import { gorkaApiHelpUrl } from '@/features/auth/gorkaApiHelp'
import { ContactClient } from './ContactClient'
import { parseContactCategory, parseContactEmail } from './categories'

export const metadata = sitePageMetadata({
  title: 'Kontakt',
  description:
    'Napisz do twórców GórkaGuesser: problem z kontem, błąd w grze, pomysł albo zgłoszenie gracza.',
  path: '/contact',
})

type SearchParams = Promise<Record<string, string | string[] | undefined>>

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * /contact. Public (proxy.ts), so a player locked out of their account can
 * still write in.
 *
 * `?kategoria=` picks the category tile and `?email=` fills the guest reply
 * address; GorkaAPI's "napisz do nas" links here with both. Each is checked
 * on the server before it reaches the form, and anything that does not pass
 * is dropped, so a crafted link cannot put arbitrary text on the page.
 */
export default async function ContactPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const category = parseContactCategory(firstValue(params.kategoria))
  const email = parseContactEmail(firstValue(params.email))

  return (
    <ContactClient
      initialCategory={category}
      initialEmail={email}
      helpUrl={gorkaApiHelpUrl(email ? { email } : undefined)}
    />
  )
}
