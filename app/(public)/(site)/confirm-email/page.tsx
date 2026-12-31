import { BtnLink } from '@/components/redesign/ui'
import { sitePageMetadata } from '@/components/site/metadata'
import { DeadEnd, Ways } from '@/features/states/DeadEnd'

/* A confirmation link is personal and one-shot: never a search result. */
export const metadata = sitePageMetadata({
  title: 'Potwierdzenie e-maila',
  description: 'Potwierdzenie adresu e-mail konta GórkaGuesser.',
  path: '/confirm-email',
  noindex: true,
})

/** The end of an e-mail change that was confirmed with a link: `?error` when the link was too old. */
export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams
  if (error) {
    return (
      <DeadEnd icon="i-alert" words={['LINK', 'WYGASŁ']} plain tint="rank" label="Link wygasł" tape="Ups, za późno" text="Link potwierdzający jest nieważny lub wygasł. Zmień adres e-mail jeszcze raz w Ustawieniach.">
        <Ways><BtnLink tone="y" href="/profile?tab=ustawienia">Otwórz Ustawienia</BtnLink></Ways>
      </DeadEnd>
    )
  }
  return (
    <DeadEnd icon="ic-check" words={['GOTOWE!']} tones={['c3', 'c0', 'c2', 'c0']} tint="rank" label="E-mail potwierdzony" tape="E-mail potwierdzony!" text="Adres e-mail Twojego konta jest już zmieniony.">
      <Ways><BtnLink tone="y" href="/profile">Wróć do profilu</BtnLink></Ways>
    </DeadEnd>
  )
}
