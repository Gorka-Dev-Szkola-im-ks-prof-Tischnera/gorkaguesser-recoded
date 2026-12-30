'use client'

import { useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { sfx } from '@/lib/redesign/sfx'
import { DeadEnd, Ways } from '@/features/states/DeadEnd'
import { errorOf } from '@/features/states/errorOf'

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
 * already was: this component only asks the question and posts the answer.
 */
export default function LinkConsent({ token, discordTag, username, replacing }: Props) {
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)

  async function confirm() {
    if (pending) return
    setPending(true)
    try {
      const res = await fetch('/api/link/discord/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (!res.ok) {
        say(await errorOf(res, 'Nie udało się połączyć kont. Spróbuj za chwilę.'), { bad: true })
        return
      }
      setDone(true)
      sfx.play('friend')
    } catch {
      say('Nie ma połączenia z serwerem. Spróbuj jeszcze raz.', { bad: true })
    } finally {
      setPending(false)
    }
  }

  if (done) {
    return (
      <DeadEnd
        arrive icon="ic-check" words={['POŁĄCZONO!']} tones={['c3', 'c0', 'c2', 'c0']} tint="friends" label="Połączono!" tape="Discord"
        text={<><b>{discordTag}</b> to teraz <b>{username}</b> w grze. Wróć na Discorda i wpisz <code className="wp11-cmd">/stats</code>.</>}
      >
        <Ways><BtnLink tone="y" href="/home">Wróć do gry</BtnLink></Ways>
      </DeadEnd>
    )
  }

  return (
    <DeadEnd icon="j-plug" words={['POŁĄCZYĆ', 'KONTA?']} plain tint="friends" label="Połączyć konta?" tape="Discord" text="Ktoś wpisał /link na Discordzie i otworzył tę stronę. Jeśli to Ty, połącz oba konta.">
      <div className="rww wp11-card">
        <dl className="sydl">
          <div><dt>Discord</dt><dd>{discordTag}</dd></div>
          <div><dt>W grze</dt><dd>{username}</dd></div>
          {replacing && <div><dt>Uwaga</dt><dd>Teraz jest tu połączone konto <b>{replacing}</b>. Nowe zajmie jego miejsce.</dd></div>}
          <div><dt>Bot pokaże</dt><dd>Twoje publiczne statystyki, kiedy wpiszesz komendę. Do konta i maila nie ma dostępu.</dd></div>
          <div><dt>Cofniesz to</dt><dd>w każdej chwili komendą <code className="wp11-cmd">/unlink</code></dd></div>
        </dl>
      </div>
      <Ways>
        <Btn tone="y" off={pending} onClick={confirm}>{pending ? 'Łączę…' : replacing ? 'Zastąp połączenie' : 'Połącz konta'}</Btn>
        <BtnLink tone="c" href="/home">Anuluj</BtnLink>
      </Ways>
    </DeadEnd>
  )
}
