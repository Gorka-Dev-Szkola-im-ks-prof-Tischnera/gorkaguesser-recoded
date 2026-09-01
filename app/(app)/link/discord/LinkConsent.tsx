'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { GGButton, GGHeading, GGMeta, GGSurface } from '@/components/gg'

interface Props {
  token: string
  /** The Discord account asking, as the bot saw it. */
  discordTag: string
  /** The GorkaGuesser account currently signed in. */
  username: string
  /** A different Discord account already on this profile, if any. */
  replacing: string | null
}

/**
 * The consent step itself. Everything that could be decided on the server
 * already was — this component only asks the question and posts the answer.
 */
export default function LinkConsent({ token, discordTag, username, replacing }: Props) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)

  async function confirm() {
    setPending(true)
    try {
      const res = await fetch('/api/link/discord/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        toast.error(data.error ?? 'Nie udało się połączyć kont.')
        return
      }

      setDone(true)
      toast.success('Konto Discord połączone!')
      router.refresh()
    } catch {
      toast.error('Błąd połączenia. Spróbuj ponownie.')
    } finally {
      setPending(false)
    }
  }

  if (done) {
    return (
      <div className="mx-auto w-full max-w-[560px] px-4 py-10">
        <GGSurface tilt="r" className="p-6 sm:p-8">
          <GGMeta className="mb-2">Discord</GGMeta>
          <GGHeading level={2} className="mb-4">
            Połączono!
          </GGHeading>
          <p className="m-0 text-[15px] text-[var(--gg-ink)]">
            <strong className="font-display uppercase">{discordTag}</strong> jest teraz połączone z
            kontem <strong className="font-display uppercase">{username}</strong>. Możesz wrócić na
            Discorda i użyć <code className="font-mono font-bold">/stats</code>.
          </p>
          <GGButton as={Link} href="/home" className="mt-5">
            Wróć do gry
          </GGButton>
        </GGSurface>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[560px] px-4 py-10">
      <GGSurface tilt="l" className="p-6 sm:p-8">
        <GGMeta className="mb-2">Discord</GGMeta>
        <GGHeading level={2} className="mb-4">
          Połączyć konta?
        </GGHeading>

        <p className="m-0 text-[15px] leading-relaxed text-[var(--gg-ink)]">
          Konto Discord <strong className="font-display uppercase">{discordTag}</strong> prosi o
          połączenie z Twoim kontem GorkaGuesser{' '}
          <strong className="font-display uppercase">{username}</strong>.
        </p>

        {replacing && (
          <GGSurface variant="sketch" className="mt-4 p-4">
            <p className="m-0 text-[14px] text-[var(--gg-ink)]">
              Uwaga: to konto jest teraz połączone z{' '}
              <strong className="font-display uppercase">{replacing}</strong>. Potwierdzenie zastąpi
              tamto połączenie.
            </p>
          </GGSurface>
        )}

        <GGMeta className="mt-4 leading-relaxed">
          Bot będzie mógł pokazywać Twoje publiczne statystyki, gdy użyjesz komend. Nie dostaje
          dostępu do Twojego konta ani adresu e-mail. Możesz to cofnąć w każdej chwili komendą
          /unlink.
        </GGMeta>

        <div className="mt-6 flex flex-wrap gap-3">
          <GGButton onClick={confirm} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {replacing ? 'Zastąp połączenie' : 'Połącz konta'}
          </GGButton>
          <GGButton as={Link} href="/home" variant="ghost" disabled={pending}>
            Anuluj
          </GGButton>
        </div>
      </GGSurface>
    </div>
  )
}
