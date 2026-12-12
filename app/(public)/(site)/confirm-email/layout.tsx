import { sitePageMetadata } from '@/components/site/metadata'

/* The page is a client component (it reads the token from the query string),
   so its metadata lives here. A confirmation link is personal and one-shot:
   never a search result. */
export const metadata = sitePageMetadata({
  title: 'Potwierdzenie e-maila',
  description: 'Potwierdzenie adresu e-mail konta GórkaGuesser.',
  path: '/confirm-email',
  noindex: true,
})

export default function ConfirmEmailLayout({ children }: { children: React.ReactNode }) {
  return children
}
