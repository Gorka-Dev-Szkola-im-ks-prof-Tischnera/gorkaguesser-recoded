import { sitePageMetadata } from '@/components/site/metadata'

/* Reached only from a reset e-mail, with a one-time token in the query. The
   canonical drops the token, and the page is never indexed. */
export const metadata = sitePageMetadata({
  title: 'Nowe hasło',
  description: 'Ustaw nowe hasło do konta GórkaGuesser.',
  path: '/reset-password',
  noindex: true,
})

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
