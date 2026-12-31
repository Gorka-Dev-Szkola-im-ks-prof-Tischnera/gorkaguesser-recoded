import Link from 'next/link'
import { PlayerName, PlayerTag } from '@/components/player'
import type { LeaderboardEntry } from '@/app/(app)/leaderboard/leaderboardData'
import { UserAvatar } from '@/components/UserAvatar'
import { faceOf } from '@/lib/redesign/faces'
import { Staff } from '../Staff'
import type { Column } from './boards'
import { MainValue } from './RankRow'

function Portrait({ who, big }: { who: LeaderboardEntry; big: boolean }) {
  const frame = who.cosmetics.frameEffect
  const size = big ? 86 : 64
  if (!frame) return <span className="pav" style={{ backgroundImage: `url(${JSON.stringify(faceOf(who.avatarUrl, who.username))})` }} />
  return <span className="pav wp9-pav"><UserAvatar avatarUrl={who.avatarUrl} username={who.username} frameEffect={frame} size={Math.round(size * 0.86)} /></span>
}

/** The first three. The winner stands in the middle; a place nobody has taken yet is left out. */
export function Podium({ top, by, meId }: { top: LeaderboardEntry[]; by: Column; meId?: number }) {
  return (
    <div className="podium pa">
      {[1, 0, 2].map((k) => {
        const p = top[k]
        if (!p) return null
        const me = p.id === meId
        return (
          <Link key={p.id} href={`/profile/${encodeURIComponent(p.username)}`} className={`pod p${k + 1}`} data-me={me || undefined}>
            <span className="pavw"><Portrait who={p} big={k === 0} /><span className={`medal md-${k + 1}`} /></span>
            <span className="stks" style={{ marginTop: 8 }}><span className="tp" style={me ? { background: '#ffd02e', color: '#141118' } : undefined}><PlayerName name={p.displayName} nameEffect={p.cosmetics.nameEffect} fontName={p.cosmetics.fontName} />{me && <span className="sr-only"> to Ty</span>}</span></span>
            {(p.cosmetics.title || p.isAdmin || p.isModerator) && <span className="wp9-podtag"><PlayerTag title={p.cosmetics.title} className="wp9-slip" /><Staff who={p} /></span>}
            <b><MainValue by={by} entry={p} /></b>
            <span className="pbw"><span className="pblock"><i><span className="sr-only">Miejsce </span>{p.rank}</i></span></span>
          </Link>
        )
      })}
    </div>
  )
}
