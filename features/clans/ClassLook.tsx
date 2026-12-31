'use client'

import type { ReactNode } from 'react'
import { money } from '@/components/redesign/Island'
import { Emblem, fitsEmblem, inColor } from './Emblem'
import { Pullers } from './Givers'
import { Join } from './Join'
import { RewardArt } from './Rewards'
import type { ClassDetail, ClassRow } from './types'
import type { Classes } from './useClasses'
import { duelText, people } from './words'

/** Two classes side by side: the one on the card and the player's own. For their own class, and for a player who has none, the nearest rival. */
function Duel({ row, classes }: { row: ClassRow; classes: Classes }) {
  const { clans, mine } = classes
  const ours = clans.find((c) => c.id === mine?.clanId)
  const rival = ours && ours !== row ? ours : clans.find((c) => c.rank === (row.rank === 1 ? 2 : row.rank - 1))
  if (!rival) return null
  const most = Math.max(row.points, rival.points, 1)
  return (
    <div className="kpvd">
      <h2>{rival === ours ? `Przy Twojej ${rival.name}` : `Najbliższy rywal: ${rival.name}`}</h2>
      {[row, rival].map((c) => (
        <div key={c.id} className="kpvr" style={inColor(c.color)}><Emblem name={c.name} color={c.color} small cls="wp9-xs" /><span className="gg-grow"><u style={{ width: `${Math.max(2, (c.points / most) * 100)}%` }} /></span><em>{money(c.points)}</em></div>
      ))}
      <p>{duelText(row, rival, ours)}</p>
    </div>
  )
}

/**
 * A class from the outside: how it stands next to yours, who pulls it and what it has opened. The same card is the sheet over /klasy and
 * the page at /klasy/<slug>. `row` is there at once, `detail` a moment later.
 */
export function ClassLook({ row, detail, failed, classes, nav, onBack, onJoined }: { /** null for a class that is not in the ranking any more */ row: ClassRow | null; detail: ClassDetail | null; failed: boolean; classes: Classes; /** the buttons in the corner */ nav: ReactNode; onBack?: () => void; onJoined: () => Promise<void> }) {
  const clan = row ?? detail?.clan
  if (!clan) return null
  const own = classes.mine?.clanId === clan.id
  const points = row?.points ?? detail?.total ?? 0
  const members = row?.members ?? detail?.memberCount ?? 0
  const tier = row?.tier ?? detail?.tier ?? 0
  const place = [!fitsEmblem(clan.name) && clan.name, row && `#${row.rank} w szkole`, own && 'Twoja klasa'].filter(Boolean).join(' · ')
  return (
    <div className="kpvc" style={inColor(clan.color)}>
      <div className="kpvh">
        <span key={`x${clan.id}`} aria-hidden className="kpvx fb">{clan.name}</span>
        <Emblem key={clan.id} name={clan.name} color={clan.color} cls="fb" />
        <div className="gg-grow"><small>{place}</small><b className="klbig">{money(points)}<i>pkt</i></b>{clan.motto && <em>{clan.motto}</em>}</div>
        {nav}
      </div>
      <div key={`b${clan.id}`} className="kpvb fb">
        <div className="kpvl">
          <div className="kpvs">
            <div><b>{money(members)}</b><small>{people(members).replace(/^[\d\s]+/, '')}</small></div>
            <div><b>{money(members ? Math.round(points / members) : 0)}</b><small>pkt na osobę</small></div>
            <div><b>{tier} z 10</b><small>nagród</small></div>
          </div>
          {row && <Duel row={row} classes={classes} />}
        </div>
        <div className="kpvl">
          <div>
            <h2>Kto ciągnie wynik</h2>
            {detail ? (detail.top.length ? <Pullers people={detail.top} /> : <p className="wp9-note">Nikt jeszcze nie zagrał dla tej klasy. Pierwsza gra ustawia ranking.</p>)
              : failed ? <p className="wp9-note" role="alert">Nie udało się wczytać tej klasy. Zajrzyj za chwilę.</p> : <div className="kpvp" aria-hidden>{[0, 1, 2, 3, 4].map((n) => <span key={n} className="wp9-ghost" />)}</div>}
          </div>
          {detail && detail.rewards.length > 0 && (
            <div>
              <h2>Nagrody: {tier} z 10</h2>
              <div className="kpvt">
                {detail.rewards.map((r) => (
                  <span key={r.id} className={r.unlocked ? 'on' : ''} role="img" title={`${r.name} · ${money(r.pointsNeeded)} pkt`} aria-label={`Nagroda ${r.tier}: ${r.name}, ${r.unlocked ? 'odblokowana' : `od ${money(r.pointsNeeded)} pkt`}`}><RewardArt reward={r} /></span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <Join key={clan.id} target={clan} archived={detail?.clan.isActive === false} classes={classes} onBack={onBack} onJoined={onJoined} />
    </div>
  )
}
