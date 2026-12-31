'use client'

/* eslint-disable @next/next/no-img-element -- the logo and a 78 px avatar, both already the right size */
import Link from 'next/link'
import { useEffect, useState, type CSSProperties } from 'react'
import { UserAvatar } from '@/components/UserAvatar'
import { sfx } from '@/lib/redesign/sfx'
import { faceOf } from '@/lib/redesign/faces'
import { useCountUp } from './useCountUp'

export interface IslandUser {
  name: string
  avatarUrl: string | null
  /** the frame they wear (components/avatarFrames.tsx), if any */
  frame?: string | null
  level: number
  /** 0 to 100, the way to the next level */
  progress: number
  coins: number
  gems: number
  /** unread notifications */
  news: number
}

/** 12000 as "12 000", with a space that does not break the line. */
export const money = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')

/** The bar drops in once per visit. On the next page it is already there. */
let dropped = false
function useDrop(): CSSProperties | undefined {
  const [still] = useState(() => dropped)
  useEffect(() => {
    dropped = true
  }, [])
  return still ? { animation: 'none' } : undefined
}

const Logo = ({ phone }: { phone: boolean }) => (
  <Link href="/home" aria-label="GórkaGuesser: wróć do gry" style={{ position: 'absolute', left: phone ? 2 : 8, top: phone ? -14 : -22, display: 'block', rotate: '-6deg' }}>
    <img src="/gg/r/brand/logo.webp" alt="" style={{ display: 'block', height: phone ? 78 : 110, width: 'auto' }} />
  </Link>
)

/** What the purse sounds like: more coins for more money, each a little higher. */
const jingle = {
  coin: (more: number) => sfx.coins(Math.max(2, Math.min(9, Math.round(Math.log2(Math.max(2, more / 12))))), 0.065),
  gem: (more: number) => {
    for (let i = 0; i < Math.min(4, more); i++) sfx.play('gem', { at: i * 0.1 + 0.001, rate: 1 + i * 0.12 })
  },
}

function Purse({ kind, amount, size, bump, style }: { kind: 'coin' | 'gem'; amount: number; size: number; bump?: boolean; style?: CSSProperties }) {
  const { shown, moving } = useCountUp(amount, jingle[kind])
  return (
    <Link className={`wal ${bump || moving ? 'bump' : ''}`} href="/earn" aria-label={`${kind === 'coin' ? 'Monety' : 'Gemy'}: ${money(amount)}. Zdobądź więcej`} style={style} data-gg-fly-target={kind === 'coin' ? 'coins' : 'gems'}>
      <span>
        <span className={`ic ic-${kind}`} style={{ width: size, height: size, marginLeft: size > 34 ? -18 : -14 }} />
        <b>{money(shown)}</b>
        <i style={{ background: kind === 'coin' ? '#ffd02e' : '#22c9e0' }}>+</i>
      </span>
    </Link>
  )
}

/** The bar on top of every screen: logo, purse, level, profile. An island, not a website header. */
export function Island({ user, phone, bump }: { user: IslandUser; phone: boolean; bump?: 'coins' | 'gems' | null }) {
  const drop = useDrop()
  const progress = Math.max(0, Math.min(100, Math.round(user.progress)))
  const bar = (
    <div role="img" aria-label={`Postęp poziomu: ${progress} procent`} style={phone ? { position: 'absolute', left: 88, right: 74, bottom: 6, height: 4, background: '#3a2a55' } : { width: 120, height: 6, background: '#3a2a55' }}>
      <div style={{ width: `${progress}%`, height: '100%', background: '#8fd41f', transition: 'width .6s' }} />
    </div>
  )
  const side = 'max(34px, calc(50% - 640px))'
  const lvl = phone ? { left: -12, bottom: -8, width: 34, height: 34 } : { left: -14, bottom: -8, width: 42, height: 42 }
  const box = phone ? 60 : 78
  return (
    <header className="isl" style={{ ...(phone ? { left: 10, right: 10, top: 20, height: 50 } : { left: side, right: side, top: 22, height: 62 }), ...drop }}>
      <div className="islin" style={phone ? { boxSizing: 'border-box', padding: '0 64px 8px 84px', gap: 8 } : { boxSizing: 'border-box', padding: '0 92px 0 132px', gap: 14, justifyContent: 'flex-end' }}>
        <span className="slab" />
        <Purse kind="coin" amount={user.coins} size={phone ? 30 : 38} bump={bump === 'coins'} />
        <Purse kind="gem" amount={user.gems} size={phone ? 30 : 38} bump={bump === 'gems'} style={phone ? undefined : { marginLeft: 10 }} />
        {phone ? bar : (
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 5, marginLeft: 14, textAlign: 'right' }}>
            <span style={{ fontSize: 18, lineHeight: 1, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</span>
            {bar}
          </div>
        )}
        <Link href="/profile" data-gg-fly-target="xp" aria-label={`Twój profil, poziom ${user.level}. Nowe powiadomienia: ${user.news}`} style={phone ? { position: 'absolute', right: 0, top: -6, display: 'block', width: 60, height: 60 } : { position: 'absolute', right: 6, top: -8, display: 'block', width: 78, height: 78 }}>
          {user.frame
            ? <span style={{ display: 'grid', placeItems: 'center', width: box, height: box }}><UserAvatar avatarUrl={user.avatarUrl} username={user.name} frameEffect={user.frame} size={Math.round(box * 0.78)} /></span>
            : <img src={faceOf(user.avatarUrl, user.name)} alt="" style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />}
          <span className="lvl" style={lvl}><b>{user.level}</b></span>
          {user.news > 0 && <span aria-hidden className="nb" style={phone ? undefined : { right: 0, top: 0 }}>{user.news > 9 ? '9+' : user.news}</span>}
        </Link>
      </div>
      <Logo phone={phone} />
    </header>
  )
}

/** The same bar for somebody without an account. */
export function GuestIsland({ nick, phone, onLogin }: { nick: string; phone: boolean; onLogin: () => void }) {
  const drop = useDrop()
  const side = 'max(34px, calc(50% - 640px))'
  return (
    <header className="isl" style={{ ...(phone ? { left: 10, right: 10, top: 20, height: 50 } : { left: side, right: side, top: 22, height: 62 }), ...drop }}>
      <div className="islin" style={phone ? { boxSizing: 'border-box', padding: '0 18px 5px 92px', gap: 8 } : { boxSizing: 'border-box', padding: '0 200px 4px 150px', gap: 12, justifyContent: 'flex-start' }}>
        <span className="slab" />
        <span className="gwho"><small>Grasz jako gość</small><b>{nick}</b></span>
      </div>
      <button type="button" className="gapib" onClick={onLogin} style={phone ? { position: 'absolute', right: 14, top: 0 } : { position: 'absolute', right: 26, top: 5, minHeight: 48, fontSize: 17 }}>
        <span aria-hidden className="ic j-gm" style={phone ? undefined : { width: 26, height: 26 }} />
        Zaloguj
      </button>
      <Logo phone={phone} />
    </header>
  )
}
