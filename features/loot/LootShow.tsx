'use client'

import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { ChestStage, prizeY, type ChestStageHandle } from '@/components/redesign/3d/ChestStage'
import { onCanvas } from '@/components/redesign/3d/useStage'
import { sayReward } from '@/components/redesign/app/reward'
import { say } from '@/components/redesign/app/say'
import { SoundLink } from '@/components/redesign/Sound'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { payIn } from '@/features/rewards/flyToTarget'
import type { ChestKind } from '@/lib/redesign/gg3dModels'
import { sfx } from '@/lib/redesign/sfx'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { isLow, LootFrame, SpaceKey } from './LootFrame'
import { LootList, type ListText } from './LootList'
import { PrizePicture } from './PrizeArt'
import type { Prize } from './prizes'
import { Tray } from './Tray'
import { useLater } from './useLater'
import { useWayBack } from './useWayBack'

export interface Paid {
  ok: true
  coins: number
  gems: number
  /** prizes that stayed behind, by their number, each with the reason */
  missed?: Record<number, string>
}
export type Pay = () => Promise<Paid | { ok: false; error: string }>

export interface ShowText extends ListText {
  head: string[]
  sub: string
  /** when everything is taken */
  end: string[]
  endSub: string
}

/* ---------------------------------------------------------------- where the show is: only ever forward */

type Phase = 'box' | 'loose' | 'open' | 'prize' | 'pop' | 'done'
const ORDER: Phase[] = ['box', 'loose', 'open', 'prize', 'pop', 'done']
interface Show {
  phase: Phase
  hits: number
  /** the prize that is out now */
  prize: number
  /** the ones that lie in the tray */
  got: number[]
  /** no live scene: still pictures, and the page moves things along by itself */
  still: boolean
}
type Step = { to: Phase; prize?: number } | { hits: number } | { got: number } | { still: boolean }

function next(s: Show, step: Step): Show {
  if ('hits' in step) return s.hits === step.hits ? s : { ...s, hits: step.hits }
  if ('got' in step) return s.got.includes(step.got) ? s : { ...s, got: [...s.got, step.got] }
  if ('still' in step) return s.still === step.still ? s : { ...s, still: step.still }
  const back = ORDER.indexOf(step.to) < ORDER.indexOf(s.phase)
  if (back || (step.to === s.phase && step.prize === undefined)) return s
  return { ...s, phase: step.to, prize: step.prize ?? s.prize }
}

/** What a hit sounds like in letters, and for how long it hangs there. */
const NOISE = ['ŁUP!', 'TRACH!', 'BAM!', 'BUM!']
const NOISE_MS = 620
/** The flight of a prize to its slot, as long as in the scene. */
const FLIGHT_MS = 460

/**
 * A chest, a parcel or the light of a new level: hit it, open it, see the prizes one after another, take them.
 *
 * What is inside is decided before the show starts. `pay` puts it on the account: it is called once, as soon as the lid goes up (or the
 * player leaves), so nothing can be lost any more, and again only when it failed. "Odbierz" waits for it and lets the purse rise.
 * Without WebGL, or while the models are still on their way, the same buttons move still pictures along.
 */
export function LootShow({ kind, hits, prizes, text, pay, next: onward, onClose }: {
  kind: ChestKind
  /** 0 for what has no padlock */
  hits: number
  prizes: Prize[]
  text: ShowText
  pay: Pay
  /** the button at the end when there is something to do with the loot: put it on, open the next chest. Otherwise it is the way back */
  next?: ReactNode
  onClose: () => void
}) {
  const layout = useLayout()
  const { phone } = layout
  const low = phone && isLow(layout)
  const back = useWayBack()
  const app = useAppState()
  const later = useLater()
  const box = kind !== 'none'
  const [s, go] = useReducer(next, { phase: hits ? 'box' : box ? 'loose' : 'open', hits: 0, prize: -1, got: [], still: false })
  const [bang, setBang] = useState<{ x: number; y: number; n: number; text: string } | null>(null)
  /** a picture on its way to its slot. The scene moves its own models */
  const [away, setAway] = useState<{ n: number; x: number; y: number } | null>(null)
  const [paper, setPaper] = useState<{ busy: boolean; out: boolean; gone: boolean; error: string | null; missed: Record<number, string> }>({ busy: false, out: false, gone: false, error: null, missed: {} })

  const stage = useRef<ChestStageHandle>(null)
  const floor = useRef<HTMLDivElement>(null)
  const tray = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const ready = useRef(false)
  const pressed = useRef(false)
  const bangs = useRef(0)
  const job = useRef<ReturnType<Pay> | null>(null)
  /** the money is in the purse: leaving has nothing left to do */
  const taken = useRef(false)
  const now = useRef(s)
  useEffect(() => {
    now.current = s
  })

  useEffect(() => {
    if (s.phase === 'pop') sfx.play('open')
    if (s.phase === 'done') sfx.play('level')
  }, [s.phase])

  // the light has no button to press while the models are on their way, so it does not wait for them as long
  useEffect(() => {
    if (!box) later(() => !ready.current && stage.current?.giveUp(), 3500)
  }, [box, later])

  const begin = () => (job.current ??= pay())
  const slotOf = (i: number) => onCanvas(tray.current?.querySelector(`[data-slot="${i}"]`), floor.current)

  const noise = (n: number, open: boolean, at: [number, number] | null) => {
    const k = ++bangs.current
    setBang(at && { x: at[0] + (k % 2 ? 62 : -62), y: at[1] - 66, n: k, text: open ? 'PYK!' : NOISE[(n - 1) % NOISE.length] })
    later(() => setBang((b) => (b?.n === k ? null : b)), NOISE_MS)
  }

  /** A prize leaves for the tray. */
  const stow = (i: number) => {
    const to = slotOf(i)
    const room = floor.current
    if (prefersReducedMotion() || !to || !room) return go({ got: i })
    setAway({ n: i, x: to[0] - room.clientWidth / 2, y: to[1] - room.clientHeight * prizeY(kind, phone) })
    later(() => {
      go({ got: i })
      setAway((a) => (a?.n === i ? null : a))
    }, FLIGHT_MS)
  }

  /** Everything is out. With nothing inside there is nothing to list. */
  const finish = () => {
    prizes.forEach((_, k) => go({ got: k }))
    if (prizes.length) return go({ to: 'pop' })
    taken.current = true
    go({ to: 'done' })
  }

  /* ------------------------------------------------------------ with the live scene: it says what has happened */

  const onEvent = (event: string, value?: unknown) => {
    const i = typeof value === 'number' ? value : 0
    if (event === 'ready') {
      ready.current = true
      go({ still: false })
      const { phase } = now.current
      if (!box) void begin()
      // another layout means another scene: it starts from the beginning and has to catch up with the page
      if (phase === 'box') go({ hits: 0 })
      else if (phase !== 'loose' && box) stage.current?.skip()
      if (pressed.current) {
        pressed.current = false
        stage.current?.act()
      }
    } else if (event === 'hit' || event === 'unlocked') {
      go({ hits: event === 'hit' ? i : hits })
      noise(i, event === 'unlocked', stage.current?.where('lock') ?? null)
    } else if (event === 'loose') go({ to: 'loose' })
    else if (event === 'opening') {
      void begin()
      go({ to: 'open' })
    } else if (event === 'prize') {
      void begin()
      go({ to: 'prize', prize: i })
    } else if (event === 'stow') stow(i)
    else if (event === 'done') later(finish, prefersReducedMotion() || !prizes.length ? 60 : 760)
    else if (event === 'error' || event === 'lost') {
      ready.current = false
      go({ still: true })
      later(() => {
        if (now.current.phase === 'open') lift(0)
        else if (pressed.current) press()
        pressed.current = false
      }, 60)
    }
  }

  /* ------------------------------------------------------------ with still pictures: the page does it */

  const lift = (i: number) => {
    void begin()
    if (i > 0) stow(i - 1)
    if (i >= prizes.length) return later(finish, prefersReducedMotion() || !prizes.length ? 60 : 760)
    go({ to: 'prize', prize: i })
    sfx.scene(prizes[i].reward.snd ?? 'drop1')
  }

  const press = () => {
    const { phase, hits: was, prize } = now.current
    if (phase === 'box') {
      const n = was + 1
      go({ hits: n })
      noise(n, n >= hits, onCanvas(floor.current?.querySelector('.g3still'), floor.current))
      sfx.play('lock', { rate: 0.9 + n * 0.07 })
      if (n < hits) return
      sfx.play('unlock', { at: 0.12 })
      later(() => go({ to: 'loose' }), 300)
    } else if (phase === 'loose') {
      void begin()
      go({ to: 'open' })
      sfx.play(kind === 'gift' ? 'gift' : 'burst')
      later(() => lift(0), 500)
    } else if (phase === 'prize') lift(prize + 1)
  }

  /* ------------------------------------------------------------ the buttons */

  const act = () => {
    if (s.phase === 'done') return
    if (s.phase === 'pop') return void (paper.out ? go({ to: 'done' }) : take())
    if (s.still) return press()
    if (ready.current) return stage.current?.act()
    // pressed before the models came: they get one more moment, then the still picture takes the hit
    if (pressed.current) return
    pressed.current = true
    later(() => !ready.current && stage.current?.giveUp(), 1200)
  }

  const skip = () => {
    void begin()
    if (ready.current && !s.still) return stage.current?.skip()
    pressed.current = false
    stage.current?.giveUp()
    finish()
  }

  /** The purse rolls at once, then the server says how much there really is, and the level comes with it. */
  const enrich = ({ coins, gems }: Paid) => {
    if (coins) app.bump({ coins })
    window.setTimeout(() => {
      if (gems) app.bump({ gems })
      void app.sync()
    }, coins && gems ? 250 : 0)
  }

  const take = async () => {
    if (paper.busy) return
    setPaper((p) => ({ ...p, busy: true, error: null }))
    const paid = await begin()
    if (!paid.ok) {
      job.current = null
      sfx.play('nope')
      return setPaper((p) => ({ ...p, busy: false, error: paid.error }))
    }
    if (taken.current) return
    taken.current = true
    const missed = paid.missed ?? {}
    payIn(list.current)
    setPaper({ busy: false, out: true, gone: false, error: null, missed })
    sfx.play('claim')
    enrich(paid)
    // what stayed behind waits on the paper until it has been read
    later(() => (Object.keys(missed).length ? setPaper((p) => ({ ...p, gone: true })) : go({ to: 'done' })), prefersReducedMotion() ? 50 : 520)
  }

  /** Away in the middle: what is inside is paid out all the same, and the tape says so. */
  const leave = () => {
    if (!taken.current) {
      taken.current = true
      void begin().then((paid) => {
        if (!paid.ok) return say(`${paid.error} ${text.kept}`, { bad: true })
        enrich(paid)
        const xp = prizes.reduce((sum, p) => sum + (p.kind === 'xp' ? p.amount : 0), 0)
        const things = prizes.filter((p, k) => p.kind === 'item' && !paid.missed?.[k]).map((p) => p.name)
        if (paid.coins || paid.gems || xp || things.length) sayReward('Odebrane', { coins: paid.coins, gems: paid.gems, xp, item: things.join(', ') || undefined })
      })
    }
    onClose()
  }

  const escape = () => {
    if (s.phase === 'done') onClose()
    else if (s.phase === 'pop') act()
    else skip()
  }

  /* ------------------------------------------------------------ the screen */

  const out = s.phase === 'prize' ? prizes[s.prize] : undefined
  const done = s.phase === 'done'
  const shut = s.phase === 'box' || s.phase === 'loose'
  const head = done
    ? { words: text.end, sub: text.endSub, look: 'end' as const }
    : out
      ? { words: [out.value === 'NOWE' ? 'NOWE!' : out.value], sub: phone || !out.note ? out.name : `${out.name} · ${out.note}`, look: 'prize' as const, seed: (s.prize + 1) * 2 }
      : { words: text.head, sub: text.sub }
  const hint = !box || !shut ? null : s.phase === 'box' ? 'Obróć ją. Walnij w kłódkę albo ją zerwij' : hits ? 'Kłódka leży. Coś w środku puka!' : 'Coś w środku puka!'
  const button = s.phase === 'box' ? 'Walnij w kłódkę' : s.phase === 'loose' ? (hits ? 'Otwórz' : 'Rozpakuj') : s.prize < prizes.length - 1 ? 'Dalej' : 'Zobacz łup'
  const pictures = [...new Set([out ? s.prize : -1, away?.n ?? -1])].filter((k) => k >= 0 && (s.still || !prizes[k].reward.model))

  return (
    <LootFrame
      label={text.tag}
      phase={s.phase}
      head={head}
      said={out ? `${out.name} ${out.value}. ${out.note}` : done ? `${text.end.join(' ')} ${text.endSub}` : ''}
      onAct={act}
      onEscape={escape}
      onLeave={leave}
      scene={
        <div ref={floor} className="wp3-floor">
          <ChestStage ref={stage} kind={kind} hits={hits} rewards={prizes.map((p) => p.reward)} phone={phone} low={low} opened={box ? !shut : s.phase === 'prize'} knocks={s.hits} slot={slotOf} onEvent={onEvent} />
          {pictures.map((k) => <PrizePicture key={k} prize={prizes[k]} y={prizeY(kind, phone)} size={low ? 120 : phone ? 150 : 230} away={away?.n === k ? away : undefined} />)}
          {bang && <span key={bang.n} aria-hidden className={`pow3 ${bang.n % 2 ? 'pa' : 'pb'}`} style={{ left: bang.x, top: bang.y }}><b>{bang.text}</b></span>}
        </div>
      }
      tray={prizes.length > 0 && <Tray ref={tray} prizes={prizes} got={s.got} />}
      over={s.phase === 'pop' && <LootList ref={list} prizes={prizes} text={text} {...paper} onTake={() => void take()} onNext={() => go({ to: 'done' })} onLater={leave} />}
    >
      {hint && <p className="cerhint">{hint}</p>}
      {done && (onward ?? <Btn tone="y" className="cerb" data-focus onClick={onClose}>{back}</Btn>)}
      {((box && shut) || out) && (
        <Btn tone={s.phase === 'box' ? undefined : s.phase === 'loose' ? 'l' : 'c'} className="cerb" data-focus onClick={act}>
          {button}
          {s.phase === 'box' && (
            <span className="hitb" role="img" aria-label={`Uderzenia w kłódkę: ${s.hits} z ${hits}`}>
              {Array.from({ length: hits }, (_, k) => <i key={k} className={k < s.hits ? 'on' : ''} />)}
            </span>
          )}
          <SpaceKey />
        </Btn>
      )}
      <div className="cerl">
        {!done && <button type="button" className="lnk lt" onClick={skip}>Pomiń</button>}
        {done && onward && <button type="button" className="lnk lt" onClick={onClose}>{back}</button>}
        <SoundLink className="lt" />
      </div>
    </LootFrame>
  )
}
