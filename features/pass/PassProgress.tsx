import Link from 'next/link'
import { money } from '@/components/redesign/Island'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import type { PassData } from './types'
import { dayOf, daysLeftText, lastDayOf, nameOf } from './words'

/** How far the player is, what comes next, and how long the season still runs. */
export function PassProgress({ data, phone }: { data: PassData; phone: boolean }) {
  const { pass, season, next } = data
  const coming = data.rewards.find((r) => r.level === pass.level + 1)
  const left = daysLeftText(season.daysLeft)
  const after = next && `potem ${next.label.charAt(0).toLowerCase()}${next.label.slice(1)}`
  // A phone has room for one line: there the dates are on /sezony.
  const span = !phone && season.endsAt && `${dayOf(season.startsAt)} do ${lastDayOf(season.endsAt)}`
  return (
    <>
      <div className="prog">
        <span className="lvb" role="img" aria-label={`Poziom karnetu: ${pass.level}`}><b className={pass.level > 99 ? 'wp5-hundred' : undefined}>{pass.level}</b></span>
        <div className="gg-grow">
          <div className="pline"><b>Poziom {pass.level}<i> / {SEASON_TRACK_LENGTH}</i></b><small>{pass.maxed ? `${money(pass.seasonXp)} pkt` : `${money(pass.xpInLevel)} / ${money(pass.xpForNext)} pkt`}</small></div>
          <div className="stks"><div className="pbar" role="img" aria-label={pass.maxed ? 'Karnet ukończony' : `Postęp do następnego poziomu: ${pass.pct}%`}><i style={{ width: `${pass.pct}%` }} /></div></div>
          <small className="pnote">{pass.maxed ? 'Karnet ukończony. Wszystkie poziomy są Twoje' : `Do poziomu ${pass.level + 1}: jeszcze ${money(pass.xpForNext - pass.xpInLevel)} pkt${coming ? ` · potem ${nameOf(coming)}` : ''}`}</small>
        </div>
      </div>
      <p className="wp5-when">
        {season.preview && <b>Podgląd</b>}
        <span>{[span, [left, after].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || season.label}</span>
        <Link href="/sezony">Sezony</Link>
      </p>
    </>
  )
}
