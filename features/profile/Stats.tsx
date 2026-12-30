'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { money } from '@/components/redesign/Island'
import { Section } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { many } from '@/features/people/words'
import type { ProfileBase } from '@/lib/profileSocialTypes'
import { since } from './PersonHead'
import { clock } from './words'

const DAYS = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So']
const weekday = (day: string) => DAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]

interface Fact {
  name: string
  value: string
  /** the bright one */
  hi?: boolean
  href?: string
}

/** Everything the drawings do not show, as slips of paper. What a player has none of is left out instead of standing there as a zero. */
function factsOf({ gamesPlayed, xpProgress, level, social }: ProfileBase, mine: boolean): Fact[] {
  const { season, pass, games, versus, puzzles, streak } = social
  const facts: (Fact | false | null)[] = [
    pass && { name: 'Karnet', value: `${pass.level} / ${pass.max}`, hi: true, href: mine ? '/level-rewards' : undefined },
    season !== null && season.points > 0 && { name: 'Punkty sezonu', value: money(season.points) },
    gamesPlayed > 0 && { name: 'Rozegrane gry', value: money(gamesPlayed) },
    games.best !== null && { name: 'Najlepsza gra', value: money(games.best) },
    versus.bestStreak > 0 && { name: 'Seria wygranych', value: money(versus.bestStreak) },
    streak.best > 0 && { name: 'Rekord serii', value: `${streak.best} ${many(streak.best, 'dzień', 'dni', 'dni')}` },
    mine && { name: `Do poziomu ${level + 1}`, value: `${money(Math.max(0, xpProgress.needed - xpProgress.current))} XP` },
    puzzles.solved > 0 && { name: 'Ułożone puzzle', value: money(puzzles.solved) },
    puzzles.bestMs !== null && { name: 'Najszybsze puzzle', value: clock(puzzles.bestMs) },
  ]
  return facts.filter((f): f is Fact => Boolean(f))
}

/** The numbers of a profile, drawn straight on the paper. */
export function Stats({ who, mine = false }: { who: ProfileBase; mine?: boolean }) {
  const { phone } = useLayout()
  const { season, streak, games, versus } = who.social
  const top = Math.max(1, ...games.days.map((d) => d.count))
  const played = games.modes.reduce((sum, m) => sum + m.count, 0)
  const modes = games.modes.map((m, i) => ({ ...m, cls: `m${i}` })).filter((m) => m.count > 0)
  const wins = versus.winRate ?? (versus.matches ? Math.round((versus.wins / versus.matches) * 100) : 0)
  const facts = factsOf(who, mine)

  return (
    <section aria-label="Statystyki">
      <Section name="Statystyki" note={`Od ${since(who.createdAt)}`} />
      <div className="sb">
        <div className={phone ? 'wide' : undefined} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: phone ? 12 : 26 }}>
          <div style={{ minWidth: 0 }}>
            <span className="sbl">Łączny wynik</span>
            <span className="sbigw"><b className={`sbig ${who.totalScore >= 10_000_000 ? 'wp6-huge' : ''}`}>{money(who.totalScore)}</b></span>
            {season && <span className="sbl">{season.rank ? `#${season.rank} w rankingu sezonu` : 'Jeszcze poza rankingiem sezonu'}</span>}
          </div>
          <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div className="donut xpd" role="img" aria-label={`Poziom ${who.level}, ${who.xpProgress.pct} procent do następnego`} style={{ '--v': who.xpProgress.pct } as CSSProperties}><b>{who.level}</b></div>
            <span aria-hidden className="sbl">{who.xpProgress.pct}% do {who.level + 1}</span>
          </div>
        </div>
        {phone && <i className="rule" />}
        <div style={{ display: 'flex', flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'flex-start' : 'center', gap: 10 }}>
          <div className="donut" role="img" aria-label={versus.matches ? `Wygrane mecze: ${wins} procent` : 'Jeszcze bez meczów'} style={{ '--v': wins } as CSSProperties}><b>{versus.matches ? `${wins}%` : '0'}</b></div>
          <div>
            <span className="sbn">{money(versus.wins)}</span>
            <span className="sbl" style={{ marginTop: 4 }}>{many(versus.wins, 'wygrany', 'wygrane', 'wygranych')}</span>
            <span className="sbl">na {money(versus.matches)} {many(versus.matches, 'mecz', 'mecze', 'meczów')}</span>
          </div>
        </div>
        <div>
          <div className="duo" style={{ gap: 8 }}>
            <span aria-hidden className="ic ic-fire" style={{ width: 40, height: 40 }} />
            <div><span className="sbn">{streak.current} {many(streak.current, 'dzień', 'dni', 'dni')}</span><span className="sbl">seria dzienna</span></div>
          </div>
          <div className="wk" role="img" aria-label={`Gry w ostatnich 7 dniach: ${games.days.map((d) => `${weekday(d.day)} ${d.count}`).join(', ')}`}>
            {games.days.map((d) => (
              <div key={d.day} className={d.count === 0 ? 'zero' : d.count === top ? 'top' : ''}>
                <b>{d.count}</b><i style={{ height: d.count ? Math.round(8 + (d.count / top) * 34) : 4 }} /><small>{weekday(d.day)}</small>
              </div>
            ))}
          </div>
        </div>
        <i className="rule" />
        <div className="wide">
          <span className="sbl">{mine ? 'W co grasz' : 'W co gra'}</span>
          {played > 0 ? (
            <>
              <div className="split" role="img" aria-label={`Gry według trybu: ${modes.map((m) => `${m.label} ${m.count}`).join(', ')}`}>
                {modes.map((m) => <i key={m.mode} className={m.cls} style={{ width: `${(m.count / played) * 100}%` }} />)}
              </div>
              <div className="splitl" aria-hidden>{modes.map((m) => <div key={m.mode}><i className={m.cls} />{m.label} {money(m.count)}</div>)}</div>
            </>
          ) : (
            <p className="wp6-none">{mine ? 'Zagraj pierwszą grę, a zobaczysz tu, co lubisz najbardziej.' : 'Jeszcze ani jednej gry.'}</p>
          )}
        </div>
        {facts.length > 0 && (
          <div className="wide facts">
            {facts.map((f) => (
              <span key={f.name} className={`factw ${f.hi ? 'hi' : ''}`}>
                {f.href ? <Link className="fact" href={f.href}>{f.name}<b>{f.value}</b></Link> : <span className="fact">{f.name}<b>{f.value}</b></span>}
              </span>
            ))}
          </div>
        )}
        {versus.modes.length > 0 && (
          <div className="wide">
            <span className="sbl">Versus, tryb po trybie</span>
            <div className="wp6-modes">
              {versus.modes.slice(0, 6).map((m, i) => (
                <span key={m.mode} className={i === 0 ? 'top' : ''}>{m.label}<b>{money(m.wins)}<span aria-hidden> / </span><span className="sr-only"> wygranych na </span>{money(m.matches)}</b></span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
