'use client'

import { MAX_ROUND_SCORE } from '@/lib/constants'
import { panoramaThumbUrl } from '../panoramaVariant'
import { missShort, points, toneOf } from '../screen/words'
import type { RoundResult } from '../useGameStore'

/** The rounds as a strip of film. Each frame opens its round once more: the photo, the pin and the real spot. */
export function Film({ rounds, onOpen }: { rounds: RoundResult[]; onOpen: (at: number) => void }) {
  return (
    <ul className={`film wp2-film ${rounds.length > 5 ? 'wp2-two' : ''}`} aria-label="Rundy tej gry" style={{ '--per-row': Math.ceil(rounds.length / (rounds.length > 5 ? 2 : 1)) } as React.CSSProperties}>
      {rounds.map((r, k) => (
        <li key={r.roundNumber} className={`fr ${toneOf(r)}`} style={{ animationDelay: `${k * 0.07}s` }}>
          <button type="button" className="wp2-frame" aria-label={`Runda ${r.roundNumber}: ${points(r.score)} z ${MAX_ROUND_SCORE}, ${missShort(r)}. Pokaż na mapie`} onClick={() => onOpen(k)}>
            <span className="shot" style={r.imageUrl ? { backgroundImage: `url("${panoramaThumbUrl(r.imageUrl)}")` } : undefined} />
            <i>{r.roundNumber}</i>
            <b>{r.score}</b>
            <small>{missShort(r)}</small>
          </button>
        </li>
      ))}
    </ul>
  )
}
