'use client'

import { WordArt } from '@/components/redesign/WordArt'

/** "RUNDA 3" until the photo is there. The round's clock starts when it is gone. */
export function RoundCover({ round, note, chips = [], still = false, gone = false }: {
  round: number
  /** "z 5", or what is being waited for */
  note: string
  /** the handicaps */
  chips?: readonly string[]
  /** it stands already: it takes over from the cover of the start */
  still?: boolean
  /** the photo is there: it fades */
  gone?: boolean
}) {
  return (
    <div className={`wp2-cover ${gone ? 'wp2-gone' : ''}`} role="status" aria-label={`Runda ${round}. ${note}. Wczytuję zdjęcie.`}>
      <WordArt text={`RUNDA ${round}`} max={78} width={330} enter={still ? '' : undefined} step={35} />
      <span className="stks"><span className="tp">{note}</span></span>
      {chips.length > 0 && <span className="wp2-chips">{chips.map((n) => <span key={n} className="wp2-chip">{n}</span>)}</span>}
    </div>
  )
}
