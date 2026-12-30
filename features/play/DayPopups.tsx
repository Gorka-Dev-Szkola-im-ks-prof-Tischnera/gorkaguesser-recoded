'use client'

/* eslint-disable @next/next/no-img-element -- the player's own face, 92 px */
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { usePlayer } from '@/components/redesign/app/player'
import { money } from '@/components/redesign/Island'
import { BtnLink } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { Coin3d } from '@/features/coin/Coin3d'
import { COIN_PRICE, type PopupsClosed, type TodayPopup } from '@/lib/apiTypes'
import { faceOf } from '@/lib/redesign/faces'
import { sfx } from '@/lib/redesign/sfx'

const SWIPE = 45

type Kind = 'class' | 'coin' | 'crew' | 'plain'

/** What a card is about. The three drawn ones promise something of their own (a class, the coin with its price, a reward for a friend), so they need the page that keeps it, not only the icon. */
function kindOf({ icon, target }: TodayPopup): Kind {
  const { pathname, searchParams } = new URL(target, 'https://app.invalid')
  if (icon === 'fist' && pathname === '/klasy') return 'class'
  if (icon === 'coin' && pathname === '/shop' && searchParams.get('moneta') === '1') return 'coin'
  if (icon === 'peace' && (pathname === '/znajomi' || pathname === '/referrals')) return 'crew'
  return 'plain'
}

/** The button says where it leads. */
function leadsTo(target: string, inClass: boolean): string {
  const { protocol, host, pathname } = new URL(target, 'https://app.invalid')
  if (host !== 'app.invalid') return protocol === 'https:' && host.startsWith('discord.') ? 'Wejdź na Discorda' : 'Zobacz'
  const names: Record<string, string> = {
    '/klasy': inClass ? 'Zobacz klasy' : 'Wybierz klasę',
    '/shop': 'Zobacz w sklepie',
    '/znajomi': 'Zaproś kogoś',
    '/referrals': 'Zaproś kogoś',
    '/level-rewards': 'Otwórz karnet',
    '/leaderboard': 'Zobacz ranking',
    '/puzzle': 'Układam',
    '/versus': 'Gram',
    '/game': 'Gram',
    '/lern-map': 'Otwórz mapę',
    '/profile': target.includes('tab=ustawienia') ? 'Otwórz ustawienia' : 'Otwórz profil',
  }
  return names[pathname] ?? 'Zobacz'
}

/** The title as big letters: broken where the longest line stays the shortest, into two lines, or three when it is long. */
function broken(title: string): string[] {
  const words = title.toUpperCase().split(' ')
  let best = [words.join(' ')]
  const longest = (lines: string[]) => Math.max(...lines.map((x) => x.length))
  const cut = (at: number[]) => at.map((from, k) => words.slice(from, at[k + 1]).join(' '))
  for (let a = 1; a < words.length; a++) if (longest(cut([0, a])) < longest(best)) best = cut([0, a])
  if (longest(best) <= 14) return best
  for (let a = 1; a < words.length; a++) for (let b = a + 1; b < words.length; b++) if (longest(cut([0, a, b])) < longest(best)) best = cut([0, a, b])
  return best
}

function Art({ popup, kind }: { popup: TodayPopup; kind: Kind }) {
  const player = usePlayer()
  if (kind === 'class') return <div aria-hidden className="dpcl"><span className="kbadge e-c"><b>1A</b></span><span className="kbadge e-p"><b>2B</b></span><span className="kbadge e-y"><b>3C</b></span></div>
  if (kind === 'coin') return <Coin3d />
  if (kind === 'plain') return <span aria-hidden className="hero pldpi"><span className={`ic ${popup.icon === 'gift' ? 'i' : 'ic'}-${popup.icon}`} /></span>
  // the first number of the text is the reward, so the picture cannot promise anything else than the words do
  const reward = /\d+/.exec(popup.body)?.[0]
  return (
    <div aria-hidden className="dpcr">
      <img src={faceOf(player?.avatarUrl, player?.username)} alt="" /><span className="ic ic-peace" /><span className="dpq"><b>?</b></span>
      {reward && <span className="dpl"><span className="ic ic-coin" /><b>+{reward}</b></span>}
    </div>
  )
}

const Price = () => (
  <div className="dpprice">
    <span><span role="img" aria-label="monety" className="ic ic-coin" />{money(COIN_PRICE.coins)}</span><i>+</i><span><span role="img" aria-label="gemy" className="ic ic-gem" />{money(COIN_PRICE.gems)}</span>
  </div>
)

const TONE = { class: 'l', coin: 'y', crew: 'cy', plain: 'y' } as const

/**
 * The pop-ups of the day, a stack of at most three: swipe, arrows, Space, or the word under the button. Closing them, or leaving through one,
 * ends it for today. The box under the card is safe to tick: it hides these, never the ones somebody publishes later.
 */
export function DayPopups({ popups, onClose }: { popups: TodayPopup[]; onClose: (closed: PopupsClosed) => void }) {
  const { phone } = useLayout()
  const inClass = !!usePlayer()?.clan
  const [{ i, n, dir, far }, setAt] = useState({ i: 0, n: 0, dir: 1, far: 0 })
  const [mute, setMute] = useState(false)
  const from = useRef<number | null>(null)

  const done = (opened?: number) => onClose({ seen: popups.slice(0, far + 1).map((p) => p.id), opened, mute })
  const close = () => {
    sfx.play('close')
    done()
  }
  const go = (by: 1 | -1) => {
    const k = i + by
    if (k < 0) return
    if (k >= popups.length) return close()
    sfx.play('tab')
    setAt({ i: k, n: n + 1, dir: by, far: Math.max(far, k) })
  }
  const ref = useDialog(close)

  const key = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ' ': 1, ArrowLeft: -1 }[e.key] as 1 | -1 | undefined
    if (!by || e.repeat || (e.key === ' ' && (e.target as Element).closest('button, a'))) return
    e.preventDefault()
    go(by)
  }
  const down = (e: PointerEvent) => {
    // the coin is turned by hand
    from.current = e.isPrimary && !(e.target as Element).closest('.coin3') ? e.clientX : null
  }
  const up = (e: PointerEvent) => {
    const by = from.current === null ? 0 : e.clientX - from.current
    from.current = null
    if (Math.abs(by) > SWIPE) go(by < 0 ? 1 : -1)
  }

  const popup = popups[i]
  const kind = kindOf(popup)
  const many = popups.length > 1
  const last = i === popups.length - 1
  const outside = popup.target.startsWith('https:')
  return (
    <>
      <div className="shade" onClick={close} style={{ zIndex: 72 }} />
      <div ref={ref} className={`dpop dp-${kind} dpi-${popup.icon}`} role="dialog" aria-modal="true" aria-label={popup.title} onKeyDown={key}>
        <p className="sr-only" role="status">{n > 0 ? `${i + 1} z ${popups.length}. ${popup.title}. ${popup.body}` : ''}</p>
        <div className="dpst" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { from.current = null }}>
          {popups.length - i > 2 && <i aria-hidden className="dpb b2" />}
          {popups.length - i > 1 && <i aria-hidden className="dpb b1" />}
          <div className={`dpc ${n > 0 ? `${dir < 0 ? 'back' : 'fwd'}${n % 2}` : ''}`}>
            <div className="dpart">
              <span aria-hidden className="dprays" />
              <Art popup={popup} kind={kind} />
              <span className="dpn">{many ? `${i + 1} z ${popups.length} na dziś` : 'Na dziś'}</span>
              <button type="button" className="xbtn" data-sfx="none" aria-label="Zamknij na dziś" onClick={close}>X</button>
            </div>
            <div key={popup.id} className="dpt" role="img" aria-label={popup.title}>
              {broken(popup.title).map((words, k) => <WordArt key={k} text={words} className="sm" max={phone ? 50 : 58} width={phone ? 300 : 370} enter={`in-${n % 2 ? 'b' : 'a'}`} step={28} delay={90 + k * 90} seed={i * 2 + k * 3} />)}
            </div>
            <p>{popup.body}</p>
            {kind === 'coin' && <Price />}
            <div className="dpgo">
              <BtnLink tone={TONE[kind]} href={popup.target} {...(outside ? { target: '_blank', rel: 'noopener noreferrer' } : {})} onClick={() => done(popup.id)}>{leadsTo(popup.target, inClass)}</BtnLink>
              <button type="button" className="lnk" data-sfx="none" onClick={() => go(1)}>{last ? 'Zamknij' : 'Dalej'}</button>
            </div>
            {many && <div aria-hidden className="dpp">{popups.map((p, k) => <i key={p.id} className={k === i ? 'on' : k < i ? 'was' : ''} />)}</div>}
          </div>
        </div>
        <Mute on={mute} onFlip={() => setMute(!mute)}>{mute ? 'Dobra, wrócimy dopiero z nowymi' : 'Nie pokazuj, dopóki nie wyjdą nowe'}</Mute>
      </div>
    </>
  )
}

const Mute = ({ on, onFlip, children }: { on: boolean; onFlip: () => void; children: ReactNode }) => (
  <div className="dpmute"><button type="button" role="checkbox" className={`dpck ${on ? 'on' : ''}`} aria-checked={on} onClick={onFlip}><i aria-hidden><span className="ic ic-check" /></i>{children}</button></div>
)
