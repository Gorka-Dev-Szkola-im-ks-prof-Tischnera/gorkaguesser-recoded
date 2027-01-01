import Link from 'next/link'
import { WordArt } from './WordArt'

export type DockTab = 'shop' | 'pass' | 'rank' | 'friends'

const TABS: { id: DockTab; href: string; name: string; icon: string; narrow?: boolean; account?: boolean }[] = [
  { id: 'shop', href: '/shop', name: 'Sklep', icon: 'ic-cart' },
  { id: 'pass', href: '/level-rewards', name: 'Karnet', icon: 'ic-star', account: true },
  { id: 'rank', href: '/leaderboard', name: 'Ranking', icon: 'ic-trophy' },
  { id: 'friends', href: '/znajomi', name: 'Znajomi', icon: 'ic-peace', narrow: true, account: true },
]

/**
 * Pages of the game: a dock at the bottom of a phone, a rail at the side of a computer. GRAJ goes back to the mode picker.
 * For a guest the tabs that need an account stay visible and call `onLocked` instead of leading to a dead end.
 */
export function Dock({ active, phone, guest = false, onLocked }: { active?: DockTab; phone: boolean; guest?: boolean; onLocked?: (tab: DockTab) => void }) {
  const tab = (t: (typeof TABS)[number]) => {
    const base = phone ? 'tab' : 'rtab'
    const style = phone ? { height: 56 } : undefined
    const icon = <span className={`ic ${t.icon}`} style={phone ? { width: t.narrow ? 24 : 30, height: 30 } : { width: t.narrow ? 32 : 40, height: 40 }} />
    return guest && t.account ? (
      <button key={t.id} type="button" className={`${base} lk`} style={style} aria-label={`${t.name}, po zalogowaniu`} onClick={() => onLocked?.(t.id)}>{icon}{t.name}</button>
    ) : (
      <Link key={t.id} className={`${base} ${active === t.id ? 'on' : ''}`} style={style} href={t.href} aria-current={active === t.id ? 'page' : undefined}>{icon}{t.name}</Link>
    )
  }
  const word = <WordArt text="GRAJ" max={phone ? 38 : 21} enter="" className="sm" tones={['c1', 'c0', 'c0', 'c0']} tilts={[-13, -4, 5, 13]} lifts={[12, 0, 0, 12]} />

  if (phone)
    return (
      <nav aria-label="Strony" className="pdock" style={{ position: 'absolute', left: '50%', width: 366, marginLeft: -183, height: 114, zIndex: 45 }}>
        <span aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: -60, height: 120, overflow: 'hidden', pointerEvents: 'none' }}><span className="gostar" style={{ left: 98, top: 20, width: 170, height: 170 }} /></span>
        <svg aria-hidden className="stk" width="366" height="114" viewBox="0 0 366 114" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}><polygon points="2,48 20,41 98,45 124,18 183,4 242,18 268,45 346,40 364,48 361,112 5,108" fill="#141118" /></svg>
        <div style={{ position: 'absolute', left: 8, top: 50, width: 100, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>{TABS.slice(0, 2).map(tab)}</div>
        <div style={{ position: 'absolute', right: 8, top: 50, width: 100, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>{TABS.slice(2).map(tab)}</div>
        <Link className="go" href="/home" aria-label="Graj: wróć do wyboru trybu" style={{ left: 111, top: 12, width: 144, height: 86, display: 'block' }}>
          <span className="bg d" /><span className="bg f" /><span className="lab" style={{ top: 22 }}>{word}</span>
        </Link>
      </nav>
    )
  return (
    <nav className="rail" aria-label="Strony" style={{ left: 'max(34px, calc(50% - 640px))', top: 'calc(50% - 150px)', width: 108, height: 380, zIndex: 35 }}>
      <svg aria-hidden className="stk" width="108" height="380" viewBox="0 0 108 380" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}><polygon points="8,3 30,-44 54,-62 78,-44 99,10 106,190 100,373 5,377 1,184" fill="#141118" /></svg>
      <Link className="rgo" href="/home" aria-label="Graj: wróć do wyboru trybu" style={{ left: 12, top: -52, width: 84, height: 62 }}>
        <span className="bg d" /><span className="bg f" /><span className="lab" style={{ top: 24 }}>{word}</span>
      </Link>
      <div style={{ position: 'absolute', inset: '14px 0', display: 'flex', flexDirection: 'column' }}>{TABS.map(tab)}</div>
    </nav>
  )
}
