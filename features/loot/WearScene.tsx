'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useRef, useState, type CSSProperties } from 'react'
import { ItemArt, ThingArt } from '@/components/ItemArt'
import { PlayerName } from '@/components/player'
import { WearStage, type WearStageHandle } from '@/components/redesign/3d/WearStage'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { ThemeSwatch } from '@/components/redesign/ProfileCover'
import { SoundLink } from '@/components/redesign/Sound'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'
import { burstFromElement } from '@/features/rewards/burstAt'
import { withOn } from '@/features/shop/look'
import { NO_COSMETICS, type PlayerCosmetics } from '@/lib/playerCosmetics'
import { sfx } from '@/lib/redesign/sfx'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { ask, type Answer } from './ask'
import { isLow, LootFrame, SpaceKey } from './LootFrame'
import type { LootItem, WearRequest } from './types'
import { useLater } from './useLater'
import { useWayBack } from './useWayBack'
import { whatItIs } from './words'

/** What it is called when its own name is too long for big letters, and where others will see it. */
const KIND: Record<string, { words: [string, string]; seen: string }> = {
  avatar_frame: { words: ['NOWA', 'RAMKA'], seen: 'Widać ją w lobby, na czacie i w rankingu' },
  title: { words: ['NOWY', 'TAG'], seen: 'Widać go wszędzie pod Twoim nickiem' },
  profile_theme: { words: ['NOWY', 'MOTYW'], seen: 'Widać go na Twoim profilu' },
  name_style: { words: ['NOWY', 'STYL'], seen: 'Widać go wszędzie tam, gdzie Twój nick' },
  font: { words: ['NOWA', 'CZCIONKA'], seen: 'Widać ją wszędzie tam, gdzie Twój nick' },
  guess_pin: { words: ['NOWA', 'PINEZKA'], seen: 'Postawisz ją na mapie w najbliższej grze' },
}
const SOME = { words: ['NOWA', 'RZECZ'], seen: 'Masz ją na sobie' }

/** "Złota Ramka" fits in two lines of big letters, "Ramka Kolczasta Korona" does not. */
function headOf(item: LootItem) {
  const words = item.name.toLocaleUpperCase('pl').split(' ')
  const kind = KIND[item.category] ?? SOME
  return words.length <= 2 && words.every((w) => w.length <= 10 && /^[\p{L}\d]+$/u.test(w))
    ? { words, sub: whatItIs(item.category, item.rarity) }
    : { words: kind.words, sub: item.name }
}

/** How long a thing without a model flies. */
const FLIGHT_MS = 620
/** the player's card (.wp3-card in loot.css), and how much bigger it is on a computer */
const CARD_W = 324
const CARD_ZOOM = 1.35

/**
 * Putting something on. The gold frame has a model and flies by itself; every other frame is its own drawing and pops onto the avatar the
 * same way; a title, a theme, a nick style, a font and a pin land on a small card of the player. The server is asked while it flies.
 */
export function WearScene({ ask: { item, onDone }, onClose }: { ask: WearRequest; onClose: () => void }) {
  const layout = useLayout()
  const { phone, height, width, safe } = layout
  const low = phone && isLow(layout)
  const router = useRouter()
  const path = usePathname()
  const player = usePlayer()
  const later = useLater()
  const back = useWayBack()
  const [phase, setPhase] = useState<'offer' | 'flight' | 'on'>('offer')
  const [error, setError] = useState<string | null>(null)
  /** the gold frame without its model */
  const [still, setStill] = useState(false)

  const stage = useRef<WearStageHandle>(null)
  const middle = useRef<HTMLDivElement>(null)
  const ready = useRef(false)
  const pressed = useRef(false)
  const job = useRef<Promise<Answer<unknown>> | null>(null)

  const frame = item.category === 'avatar_frame'
  const tag = item.category === 'title'
  const model = item.frameEffect === 'gold' && !still
  const on = phase === 'on'
  // the avatar's place: on a phone the frame waits below it and the two meet half way, on a computer it waits on the right
  const x = Math.round(safe.left + width / 2)
  const y = Math.round(safe.top + height * (low ? 0.425 : phone ? 0.447 : 0.54))
  const y2 = Math.round(safe.top + height * (phone ? 0.55 : 0.54))
  const d = Math.round(phone ? Math.min(150, height * 0.178) : height * 0.32)
  const unit = d / 2 / 0.625
  // a tile stands next to the card, and both have a width of their own that does not follow the window
  const tall = tag ? (phone ? 104 : 176) : phone ? 116 : 190
  const wide = tag ? (phone ? 230 : 380) : tall
  const beside = frame ? 2.05 : ((CARD_W * CARD_ZOOM + wide) / 2 + 44) / unit
  const [right, up, size]: [number, number, number] = low ? [0, -1.3, 0.7] : phone ? [0, -1.42, 0.8] : [beside, 0, 1]

  const land = async () => {
    setPhase('on')
    if (!model) {
      sfx.play('stick')
      sfx.play('drop2', { at: 0.06 })
      burstFromElement(middle.current, { count: 20, distance: 150 })
    }
    const answer = await job.current
    if (!answer) return
    if (answer.ok) return router.refresh()
    job.current = null
    sfx.play('nope')
    setError(answer.error)
    setPhase('offer')
    stage.current?.reset()
  }

  const fly = () => {
    setError(null)
    setPhase('flight')
    job.current ??= ask('/api/shop/equip', { itemId: item.id })
  }

  /** The page moves it by itself: everything that has no model. */
  const push = () => {
    fly()
    sfx.play('pplane', { rate: 1.25 })
    later(() => void land(), prefersReducedMotion() ? 0 : FLIGHT_MS)
  }

  const act = () => {
    if (phase !== 'offer') return
    if (!model) return push()
    if (ready.current) return stage.current?.act()
    if (pressed.current) return
    pressed.current = true
    later(() => !ready.current && stage.current?.giveUp(), 1200)
  }

  const onEvent = (event: string) => {
    if (event === 'ready') {
      ready.current = true
      if (pressed.current) stage.current?.act()
      pressed.current = false
    } else if (event === 'flight') fly()
    else if (event === 'on') void land()
    else if (event === 'error' || event === 'lost') {
      ready.current = false
      setStill(true)
      if (phase === 'flight') void land()
      else if (pressed.current) push()
      pressed.current = false
    }
  }

  const leave = () => {
    onClose()
    void job.current?.then((answer) => {
      if (!answer.ok) return say(answer.error, { bad: true })
      if (phase !== 'on') router.refresh()
      onDone?.()
    })
  }

  /** From another tab of the same page: the path stays, so nothing else would take this screen away. */
  const toProfile = () => {
    leave()
    router.push('/profile')
  }

  const me = { username: player?.username ?? '', displayName: player?.displayName ?? '', avatarUrl: player?.avatarUrl ?? null }
  const was = player?.cosmetics ?? NO_COSMETICS
  const seen = (KIND[item.category] ?? SOME).seen
  return (
    <LootFrame
      label={item.name}
      phase={phase}
      cls="p-use"
      head={on ? { words: ['LEŻY', 'IDEALNIE!'], sub: seen, look: 'end', seed: 2 } : headOf(item)}
      said={on ? `${item.name}. ${seen}` : ''}
      onAct={act}
      onEscape={leave}
      onLeave={leave}
      scene={
        <div className="wp3-floor">
          {on && !model && <i aria-hidden className="wp3-boom" style={{ left: x, top: y2, width: frame ? d * 2.4 : phone ? 380 : 600 }} />}
          <div ref={middle} aria-hidden key={on ? 'on' : 'off'} className={`${frame ? 'wearav' : 'wp3-mid'} ${on ? 'hit' : ''}`} style={{ left: x, top: phase === 'offer' ? y : y2, ...(frame && { width: d, height: d, margin: `${-d / 2}px 0 0 ${-d / 2}px` }) }}>
            {frame ? <UserAvatar avatarUrl={me.avatarUrl} username={me.username} size={d} frameEffect={on && !model ? item.frameEffect : null} /> : <MyCard me={me} look={on ? withOn(was, item) : was} pin={item.category === 'guess_pin'} zoom={phone ? 1 : CARD_ZOOM} />}
          </div>
          {model && <WearStage ref={stage} at={[x, y]} to={[x, y2]} diameter={d} offer={[right, up, size]} onEvent={onEvent} />}
          {!model && !on && (
            <button type="button" aria-hidden tabIndex={-1} data-sfx="none" className={`wp3-offer ${phase}`} onClick={act} style={{ left: x, top: phase === 'offer' ? y : y2, '--fx': `${right * unit}px`, '--fy': `${-up * unit}px`, '--size': size } as CSSProperties}>
              {frame
                ? <span className="wp3-hollow"><UserAvatar username={me.username} size={d} frameEffect={item.frameEffect} /></span>
                : <span className={`wp3-art r-${item.rarity ?? 'common'}`} style={{ width: wide }}><ItemArt item={item} size={tall} wide={tag} me={me} /></span>}
            </button>
          )}
        </div>
      }
    >
      {phase === 'offer' && <p className="cerhint" role={error ? 'alert' : undefined}>{error ?? (model ? 'Obróć ją. Kliknij, żeby założyć.' : 'Kliknij, żeby założyć')}</p>}
      {phase === 'offer' && <Btn tone="l" className="cerb" data-focus onClick={act}>{error ? 'Spróbuj jeszcze raz' : 'Załóż'}<SpaceKey /></Btn>}
      {on && (path === '/profile' ? <Btn tone="y" className="cerb" data-focus onClick={toProfile}>Zobacz profil</Btn> : <BtnLink tone="y" className="cerb" data-focus href="/profile">Zobacz profil</BtnLink>)}
      <div className="cerl">
        {(phase === 'offer' || (on && path !== '/profile')) && <button type="button" className="lnk lt" onClick={leave}>{on ? back : 'Nie teraz'}</button>}
        <SoundLink className="lt" />
      </div>
    </LootFrame>
  )
}

/** The player as others see them, for things that are not worn round the avatar. A pin stands on the map instead. */
function MyCard({ me, look, pin, zoom }: { me: { username: string; displayName: string; avatarUrl: string | null }; look: PlayerCosmetics; pin: boolean; zoom: number }) {
  if (pin) return <span className="wp3-card wp3-map" style={{ zoom }}><ThingArt item={{ name: '', icon: '', category: 'guess_pin', pinEffect: look.pinEffect }} /></span>
  return (
    <span className="wp3-card" style={{ zoom }}>
      {look.themeName && <ThemeSwatch theme={look.themeName} />}
      <span className="fav"><UserAvatar avatarUrl={me.avatarUrl} username={me.username} size={78} frameEffect={look.frameEffect} /></span>
      <span className="col">
        <span className="plate"><PlayerName name={me.displayName} nameEffect={look.nameEffect} fontName={look.fontName} className="nk" /></span>
        {look.title && <span className="slip"><TitleBadge name={look.title.name} icon={look.title.icon} effect={look.title.effect} size="sm" /></span>}
      </span>
    </span>
  )
}
