'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { openWhy, type WhyId } from '@/components/redesign/app/guest'
import { WordArt } from '@/components/redesign/WordArt'
import { letGo } from './usePlay'

const TABS: { href: string; name: string; icon: string; narrow?: boolean; why?: WhyId }[] = [
  { href: '/shop', name: 'Sklep', icon: 'ic-cart' },
  { href: '/level-rewards', name: 'Karnet', icon: 'ic-star', why: 'pass' },
  { href: '/leaderboard', name: 'Ranking', icon: 'ic-trophy' },
  { href: '/znajomi', name: 'Znajomi', icon: 'ic-peace', narrow: true, why: 'friends' },
]

function Tab({ tab: { href, name, icon, narrow, why }, phone, guest, reward }: { tab: (typeof TABS)[number]; phone: boolean; guest: boolean; reward?: boolean }) {
  const inside = <><span aria-hidden className={`ic ${icon}`} style={phone ? { width: narrow ? 24 : 30, height: 30 } : { width: narrow ? 32 : 40, height: 40 }} />{name}</>
  const cls = phone ? 'tab' : 'rtab'
  if (guest && why) return <button type="button" className={`${cls} lk`} aria-label={`${name}, po zalogowaniu`} onClick={() => openWhy(why)}>{inside}</button>
  return <Link className={cls} href={href}>{inside}{reward && why === 'pass' && <span role="img" aria-label="nagroda do odebrania" className="pldot" />}</Link>
}

interface GoProps {
  phone: boolean
  /** GRAJ, or DOŁĄCZ when a guest joins a room */
  word: string
  /** the small capitals under it */
  short: string
  label: string
  onPlay: () => void
}

/** The one pink button of the screen. */
export function Go({ phone, word, short, label, onPlay }: GoProps) {
  const max = phone ? 38 : 50
  return (
    <button type="button" className="go" data-sfx="none" aria-label={label} aria-keyshortcuts={phone ? undefined : 'Space'} onClick={(e) => { letGo(e); onPlay() }} style={phone ? { left: 111, top: 12, width: 144, height: 86 } : { left: 290, top: 13, width: 180, height: 92 }}>
      <span className="bg d" /><span className="bg f" />
      <span className="lab" style={{ top: phone ? 15 : 16 }}>
        {word === 'GRAJ'
          ? <WordArt text={word} max={max} enter="" className="sm" tones={['c1', 'c0', 'c0', 'c0']} tilts={[-13, -4, 5, 13]} lifts={[12, 0, 0, 12]} />
          : <WordArt text={word} max={Math.round(max * 0.72)} enter="" className="sm" tones={['c1', 'c0']} tilts={[-13, -7, -2, 2, 7, 13]} lifts={[14, 3, 0, 0, 3, 14]} />}
        <span className={`plshort ${word === 'GRAJ' ? '' : 'low'}`}>{short}</span>
      </span>
    </button>
  )
}

/** A phone's dock with GRAJ in the middle, instead of the one that leads back here from other pages. */
export function PhoneDock({ guest, reward, children }: { guest: boolean; /** something on the pass waits to be claimed */ reward?: boolean; /** <Go/> */ children: ReactNode }) {
  const pair = (from: number) => <div className="pltabs" style={{ [from ? 'right' : 'left']: 8 }}>{TABS.slice(from, from + 2).map((tab) => <Tab key={tab.href} tab={tab} phone guest={guest} reward={reward} />)}</div>
  return (
    <nav aria-label="Strony" className="pldock">
      <span aria-hidden className="plstar"><span className="gostar" style={{ left: 98, top: 20, width: 170, height: 170 }} /></span>
      <svg aria-hidden className="stk" width="366" height="114" viewBox="0 0 366 114"><polygon points="2,48 20,41 98,45 124,18 183,4 242,18 268,45 346,40 364,48 361,112 5,108" fill="#141118" /></svg>
      {pair(0)}
      {pair(2)}
      {children}
    </nav>
  )
}

/** A computer has its pages on a rail at the left side… */
export function DeskRail({ guest, reward }: { guest: boolean; reward?: boolean }) {
  return (
    <nav className="rail plrail" aria-label="Strony">
      <svg aria-hidden className="stk" width="108" height="380" viewBox="0 0 108 380"><polygon points="8,3 99,10 106,190 100,373 5,377 1,184" fill="#141118" /></svg>
      <div style={{ position: 'absolute', inset: '14px 0', display: 'flex', flexDirection: 'column' }}>{TABS.map((tab) => <Tab key={tab.href} tab={tab} phone={false} guest={guest} reward={reward} />)}</div>
    </nav>
  )
}

/** …and a dock of its own under the stage: something on each side of GRAJ, and the key that presses it. */
export function DeskDock({ space, children }: { /** Space is held down */ space: boolean; children: ReactNode }) {
  return (
    <div className="dk2">
      <span aria-hidden className="plstar"><span className="gostar" style={{ left: 292, top: 26, width: 176, height: 176 }} /></span>
      <svg aria-hidden className="stk" width="760" height="116" viewBox="0 0 760 116"><polygon points="3,54 34,46 276,50 312,19 380,4 448,19 484,50 726,45 757,54 754,113 6,109" fill="#141118" /></svg>
      {children}
      <span aria-hidden className={`kc ${space ? 'dn' : ''}`} style={{ position: 'absolute', left: '50%', top: 100, width: 96, marginLeft: -48, rotate: '-2deg' }}>SPACJA</span>
    </div>
  )
}
