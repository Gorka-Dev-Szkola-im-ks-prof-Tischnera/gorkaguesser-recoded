import type { BioFacts, BioStyle } from '@/lib/apiTypes'
import { bioFactLines } from '@/lib/bio'

/** A description in the look its owner picked, with the small facts under it. `empty` stands in for a missing text. */
export function Bio({ text, look, facts, empty }: { text: string; look: BioStyle; facts: BioFacts; empty: string }) {
  const chips = bioFactLines(facts)
  return (
    <div className={`bioc wp6-bio b-${look} ${text ? '' : 'none'}`}>
      <p>{text || empty}</p>
      {chips.length > 0 && <div className="biof">{chips.map((chip) => <span key={chip}>{chip}</span>)}</div>}
    </div>
  )
}
