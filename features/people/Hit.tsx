import Link from 'next/link'
import type { ReactNode } from 'react'
import { PlayerName, PlayerTag } from '@/components/player'
import type { PlayerCard } from '@/lib/playerCosmetics'
import { Face } from './Face'
import { nick, profileOf } from './Person'

/** Somebody who was found: the whole strip leads to their profile. */
export function Hit({ who, extra, line, ground }: { who: PlayerCard; /** next to the nick */ extra?: ReactNode; line?: ReactNode; /** their theme behind the portrait */ ground?: boolean }) {
  return (
    <li className="rww">
      <Link href={profileOf(who)} className="rw">
        <Face who={who} ground={ground} />
        <span className="gg-grow">
          <span className="wp9-nick"><b><PlayerName name={nick(who)} nameEffect={who.cosmetics.nameEffect} fontName={who.cosmetics.fontName} /></b>{extra}</span>
          <PlayerTag title={who.cosmetics.title} />
          {line && <small>{line}</small>}
        </span>
        <span className="val">Poz. {who.level}</span>
      </Link>
    </li>
  )
}
