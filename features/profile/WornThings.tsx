import { ThingArt } from '@/components/ItemArt'
import { Section } from '@/components/redesign/ui'
import type { ProfileBase } from '@/lib/profileSocialTypes'
import { holds, POCKETS } from './pockets'

/** The six pockets of somebody else: what each one holds, nothing to press. */
export function WornThings({ who }: { who: ProfileBase }) {
  return (
    <section aria-label="Co nosi">
      <Section name="Co nosi" note="To, co widzisz na tym profilu" />
      <ul className="lo" aria-label="Co nosi">
        {POCKETS.map((pocket) => {
          const item = who[pocket.worn]
          return (
            <li key={pocket.category} className={`pk2 ${item ? '' : 'bare'}`} title={item?.name}>
              <span className="sr-only">{holds(pocket, item)}</span>
              <span aria-hidden className="bag" />
              <span aria-hidden className="peek">{item ? <ThingArt item={item} me={who} /> : <span className="plus">·</span>}</span>
              <span aria-hidden className="lab">{pocket.name}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
