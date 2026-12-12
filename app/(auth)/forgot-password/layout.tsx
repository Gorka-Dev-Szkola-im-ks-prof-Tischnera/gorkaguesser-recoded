import { sitePageMetadata } from '@/components/site/metadata'

/* A one-shot flow (the page is a client component): a full card so a pasted
   link unfurls, but never a search result. */
export const metadata = sitePageMetadata({
  title: 'Nie pamiętam hasła',
  description: 'Ustaw nowe hasło do konta GórkaGuesser z hasłem. Link do zmiany przyjdzie na Twój e-mail.',
  path: '/forgot-password',
  noindex: true,
})

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
