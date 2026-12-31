'use client'

import { useRef, useState } from 'react'
import { rewardWords } from '@/components/redesign/app/reward'
import { Btn, Section } from '@/components/redesign/ui'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { sfx } from '@/lib/redesign/sfx'
import { flyFrom } from './payIn'
import { post } from './post'

/** A code is letters and digits, at most as many as /api/codes/redeem takes. */
const MAX = 16
const MIN = 4
const WORDS: Record<string, string> = {
  INVALID_CODE: 'Nieprawidłowy kod.',
  CODE_EXPIRED: 'Ten kod wygasł.',
  ALREADY_USED: 'Ten kod został już wykorzystany.',
  ALREADY_REDEEMED: 'Już wykorzystałeś ten kod.',
  TOO_MANY_ATTEMPTS: 'Za dużo prób. Spróbuj ponownie za kilka minut.',
}

/** "Masz kod?": a code from Discord or a tournament turned into coins and gems. */
export function CodeBox() {
  const { bump } = useAppState()
  const [code, setCode] = useState('')
  const [said, setSaid] = useState<{ text: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  const tell = (text: string, ok = false) => {
    setSaid({ text, ok })
    sfx.play(ok ? 'good' : 'nope')
  }

  const redeem = async () => {
    if (busy) return
    if (code.length < MIN) return tell(code ? `Kod ma co najmniej ${MIN} znaki.` : 'Wpisz kod.')
    setBusy(true)
    const answer = await post<{ coinsAwarded: number; gemsAwarded: number }>('/api/codes/redeem', { code }, WORDS)
    setBusy(false)
    if (!answer.ok) return tell(answer.error)
    const got = { coins: answer.data.coinsAwarded, gems: answer.data.gemsAwarded }
    setCode('')
    tell(`Kod zrealizowany! +${rewardWords(got)}`, true)
    flyFrom(button.current, got)
    bump(got)
  }

  return (
    <section aria-label="Kod">
      <Section name="Masz kod?" note="Z Discorda albo z turnieju" />
      <form
        className="coderow"
        onSubmit={(e) => {
          e.preventDefault()
          void redeem()
        }}
      >
        <label className="gg-grow wp5-code">
          <span className="field">
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, MAX))
                setSaid(null)
              }}
              placeholder="np. GORKA2026"
              aria-label="Kod"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
            />
          </span>
        </label>
        <Btn ref={button} type="submit" data-sfx="none" off={busy}>Wykorzystaj</Btn>
      </form>
      {said && <p className={`codemsg ${said.ok ? 'ok' : ''}`} role={said.ok ? 'status' : 'alert'}>{said.text}</p>}
    </section>
  )
}
