import { sitePageMetadata } from '@/components/site/metadata'

/* A one-shot flow (the page is a client component reading a code or a
   token): never a search result, and the canonical drops the query. */
export const metadata = sitePageMetadata({
  title: 'Potwierdź e-mail',
  description: 'Potwierdź adres e-mail konta GórkaGuesser kodem z wiadomości.',
  path: '/verify-email',
  noindex: true,
})

export default function VerifyEmailLayout({ children }: { children: React.ReactNode }) {
  return children
}
