import Link from 'next/link'
import type { ReactNode } from 'react'
import { PlayerName, PlayerTag } from '@/components/player'
import type { PlayerCard } from '@/lib/playerCosmetics'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'
import { Face } from './Face'

export const nick = (p: { displayName: string; username: string }) => p.displayName || p.username
export const profileOf = (p: { username: string }) => `/profile/${encodeURIComponent(p.username)}`

/** A person in a list: a face that leads to the profile, the nick and the title as they wear them, one line about them, and what can be done. */
export function Person({ who, line, status, dim, wide, extra, menu, children }: { who: PlayerCard; line: ReactNode; status?: VisibleStatus; dim?: boolean; /** many buttons: they stand under the nick, which keeps the whole width */ wide?: boolean; /** next to the nick: badges */ extra?: ReactNode; /** the strip that opens under the row */ menu?: ReactNode; /** the buttons on the right */ children?: ReactNode }) {
  return (
    <li className="rww">
      <div className={`rw wp9-person ${dim ? 'dim' : ''} ${wide ? 'wp9-wide' : ''}`}>
        <Link href={profileOf(who)} className="wp9-look" aria-label={`Profil gracza ${nick(who)}`}><Face who={who} status={status} ground /></Link>
        <span className="gg-grow">
          <span className="wp9-nick"><b><PlayerName name={nick(who)} nameEffect={who.cosmetics.nameEffect} fontName={who.cosmetics.fontName} /></b>{extra}</span>
          <span className="wp9-under"><PlayerTag title={who.cosmetics.title} /><small>{line}</small></span>
        </span>
        {children && <span className="acts">{children}</span>}
      </div>
      {menu}
    </li>
  )
}
