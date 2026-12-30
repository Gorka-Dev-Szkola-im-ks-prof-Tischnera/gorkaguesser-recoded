'use client'

import { ThingArt, type ItemArtMe } from '@/components/ItemArt'
import { BadgeArt } from '@/components/badges'
import { BADGES } from '@/lib/badges'
import type { ShowcaseView } from '@/lib/profileSocialTypes'

export const showcaseName = (entry: ShowcaseView) => (entry.kind === 'badge' ? `Odznaka: ${BADGES[entry.id].name}` : entry.item.name)

/** "Gablota": up to three badges or things its owner is proud of, in the order they picked. */
export function Shelf({ entries, me, onPaper = false }: { entries: ShowcaseView[]; /** whose avatar and nick the things are drawn on */ me: ItemArtMe; /** on the cream card of the computer's second column */ onPaper?: boolean }) {
  return (
    <ul className={`shelf wp6-shelf ${onPaper ? 'wp6-onpaper' : ''}`}>
      {entries.map((entry) => (
        <li key={`${entry.kind}:${entry.id}`} className="sv" title={showcaseName(entry)}>
          <span className="sr-only">{showcaseName(entry)}</span>
          {entry.kind === 'badge' ? <BadgeArt id={entry.id} size={onPaper ? 62 : 70} /> : <ThingArt item={entry.item} me={me} />}
        </li>
      ))}
    </ul>
  )
}
