'use client'

import { Btn, BtnLink } from '@/components/redesign/ui'
import { DeadEnd, Ways } from '@/features/states/DeadEnd'
import type { GameLoadError } from '../useGameStore'

/** The game did not start, or cannot go on. It says why and gives the way out of it: again, other settings, signing in, or the menu. */
export function FailedStart({ error, onAgain, onSettings, home, homeText }: { error: GameLoadError; onAgain: () => void; /** where settings can help: there are too few photos for them */ onSettings?: () => void; home: string; homeText: string }) {
  return (
    <DeadEnd icon="ic-pin" words={['FALSTART']} label="Gra nie wystartowała" tape={error.status === 422 ? 'Brak panoram do gry' : error.status === 401 ? 'Sesja wygasła' : 'Gra nie wystartowała'} text={error.message}>
      <Ways>
        {error.status === 401 ? <BtnLink tone="y" href="/login?callbackUrl=/game">Zaloguj się</BtnLink>
          : error.status === 422 && onSettings ? <Btn tone="y" onClick={onSettings}>Zmień ustawienia</Btn>
            : <Btn tone="y" onClick={onAgain}>Spróbuj jeszcze raz</Btn>}
        <BtnLink tone="c" href={home}>{homeText}</BtnLink>
      </Ways>
    </DeadEnd>
  )
}
