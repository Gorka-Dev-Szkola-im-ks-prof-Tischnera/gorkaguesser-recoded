'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { PlayerChip } from '@/components/player'
import { ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import { useGameStore } from '@/features/game/useGameStore'
import { useVersusSession } from '@/features/versus/versusSocket'
import { cancelChallenge, respondChallenge, respondInvite } from './actions'
import {
  realtimeActions,
  useRealtimeStore,
  type Notice,
  type PendingChallengeIn,
  type PendingChallengeOut,
  type PendingInvite,
  type PendingStart,
} from './realtimeStore'

/* eslint-disable @next/next/no-img-element -- fixed-size icon art from /public */

/**
 * The realtime pop-ups: a duel challenge (30 s, "Przyjmij / Odrzuć"), a party
 * invite ("Dołącz / Nie teraz"), the challenger's "Czekam na odpowiedź", and
 * short notices (declined, offline, sent).
 *
 * Placement: fixed, top, just under the HUD (or the notch when a game screen
 * hid the HUD), at z-[110]. That clears the full-screen game screens (z-100)
 * and stays under the map sheet (z-120) and every modal, and the confirm bar
 * of a round lives at the bottom of the screen, so a pop-up never covers it.
 * A card opened from the fold tab mid-round drops below the round's top bar
 * (useRoundTopClearance), so the clock and the round plate stay in sight.
 *
 * Two at most on screen, answers first; the rest wait behind a "+N" tab.
 * During a live round (a solo round, or a versus match: its rounds and the
 * results between them) nothing pops up: challenges and invites fold into a
 * small tab on the left edge and open by themselves when the round (or the
 * match) ends, or when the player taps the tab. A card opened that way does
 * not take focus: a stray Enter must not answer it for the player.
 *
 * Accessibility: a pop-up that asks for an answer is an `alertdialog`. It
 * takes focus only when nothing else has it, so a player typing in the chat
 * or a search box keeps their caret. No sound, ever. The countdown is a
 * number that ticks once a second; the shrinking bar under it is CSS and goes
 * away with reduced motion (realtime.css).
 */

const MAX_VISIBLE = 2

type Item =
  | { kind: 'start'; key: string; st: PendingStart }
  | { kind: 'in'; key: string; c: PendingChallengeIn }
  | { kind: 'invite'; key: string; i: PendingInvite }
  | { kind: 'out'; key: string; c: PendingChallengeOut }
  | { kind: 'notice'; key: string; n: Notice }

/** Nothing focused, or only the page itself: a pop-up may take focus. */
function focusIsFree(): boolean {
  const el = document.activeElement
  return !el || el === document.body || el === document.documentElement
}

function useSecondsLeft(deadline: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}

function Countdown({ deadline, ttlMs, accent }: { deadline: number; ttlMs: number; accent: string }) {
  const left = useSecondsLeft(deadline)
  // The bar starts where the clock already is (a tab that got it late).
  const [elapsed] = useState(() => Math.max(0, ttlMs - Math.max(0, deadline - Date.now())))
  return (
    <div className="flex items-center gap-2">
      <div aria-hidden className="gg-rt-track relative h-2 flex-1 overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
        <span
          className="gg-rt-bar absolute inset-y-0 left-0 w-full"
          style={{ background: accent, animationDuration: `${ttlMs}ms`, animationDelay: `-${elapsed}ms` }}
        />
      </div>
      {/* Not read out every second; the pop-up's announcement says 30 s once. */}
      <span aria-hidden className="min-w-[3.2ch] text-right font-num text-[15px] leading-none text-[var(--gg-ink)]">
        {left} s
      </span>
    </div>
  )
}

const BTN = 'gg-press inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] px-3 font-mono text-[12px] font-bold uppercase tracking-[1px] transition-transform duration-150 disabled:cursor-wait disabled:opacity-60'
const PRIMARY = `${BTN} bg-[var(--gg-lime)] text-[#141118] shadow-[3px_3px_0_var(--gg-edge)]`
const SECONDARY = `${BTN} bg-[var(--gg-paper)] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]`

function Card({
  accent,
  tilt,
  children,
  role,
  labelledBy,
  describedBy,
  label,
}: {
  accent: string
  tilt: 'l' | 'r'
  children: React.ReactNode
  role: 'alertdialog' | 'status' | 'group'
  labelledBy?: string
  describedBy?: string
  label?: string
}) {
  return (
    <div
      role={role}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-label={label}
      className={cn(
        'gg-rt-in pointer-events-auto w-full max-w-[400px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 pb-3 pt-2.5',
        'shadow-[0_0_0_2px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]',
        tilt === 'l' ? '-rotate-[0.6deg]' : 'rotate-[0.5deg]',
      )}
      style={{ borderTopColor: accent, borderTopWidth: 6 }}
    >
      {children}
    </div>
  )
}

function Title({ id, icon, children, accent }: { id: string; icon: string; children: React.ReactNode; accent: string }) {
  return (
    <p id={id} className="m-0 mb-1.5 flex items-center gap-1.5 font-display text-[16px] uppercase leading-tight tracking-[1px] text-[var(--gg-ink)]">
      <img src={icon} alt="" aria-hidden draggable={false} className="w-5" />
      <span style={{ textShadow: `2px 2px 0 ${accent}` }}>{children}</span>
    </p>
  )
}

function IncomingChallenge({ c, mayFocus }: { c: PendingChallengeIn; mayFocus: boolean }) {
  const titleId = useId()
  const descId = useId()
  const accept = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)
  const accent = 'var(--gg-pink)'

  useEffect(() => {
    if (mayFocus && focusIsFree()) accept.current?.focus({ preventScroll: true })
  }, [mayFocus])

  const answer = async (yes: boolean) => {
    setBusy(true)
    const res = await respondChallenge(c.id, yes)
    // Accepted: the server sends challenge:start, which navigates; the
    // pop-up closes with challenge:closed. Anything else ends here.
    if (!res || !res.ok || !yes) setBusy(false)
  }

  return (
    <Card accent={accent} tilt="l" role="alertdialog" labelledBy={titleId} describedBy={descId}>
      <Title id={titleId} icon={ggIcon('fun', 'target')} accent={accent}>Wyzwanie na pojedynek</Title>
      <div className="mb-2 flex items-center gap-2">
        <PlayerChip player={c.from} size="sm" href={null} level={c.from.level} showTag={false} className="min-w-0 flex-1" />
      </div>
      <p id={descId} className="m-0 mb-2 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
        {c.from.displayName} wyzywa cię na Pojedynek 1 na 1. Przyjmij, a od razu siądziecie w jednym pokoju.
      </p>
      <Countdown deadline={c.deadline} ttlMs={c.ttlMs} accent={accent} />
      <div className="mt-2.5 flex gap-2.5">
        <button ref={accept} type="button" className={PRIMARY} disabled={busy} onClick={() => void answer(true)}>
          Przyjmij
        </button>
        <button type="button" className={SECONDARY} disabled={busy} onClick={() => void answer(false)}>
          Odrzuć
        </button>
      </div>
    </Card>
  )
}

function IncomingInvite({ i, mayFocus }: { i: PendingInvite; mayFocus: boolean }) {
  const titleId = useId()
  const descId = useId()
  const join = useRef<HTMLButtonElement>(null)
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const accent = 'var(--gg-cyan)'

  useEffect(() => {
    if (mayFocus && focusIsFree()) join.current?.focus({ preventScroll: true })
  }, [mayFocus])

  const answer = async (yes: boolean) => {
    setBusy(true)
    const res = await respondInvite(i.id, yes)
    setBusy(false)
    if (yes && res?.ok && res.roomCode) router.push(`/versus?join=${encodeURIComponent(res.roomCode)}`)
  }

  return (
    <Card accent={accent} tilt="r" role="alertdialog" labelledBy={titleId} describedBy={descId}>
      <Title id={titleId} icon={ggIcon('fun', 'flag')} accent={accent}>Zaproszenie do gry</Title>
      <div className="mb-2 flex items-center gap-2">
        <PlayerChip player={i.from} size="sm" href={null} level={i.from.level} showTag={false} className="min-w-0 flex-1" />
      </div>
      <p id={descId} className="m-0 mb-2 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
        {i.from.displayName} zaprasza cię do pokoju ({i.modeLabel}).
      </p>
      <div className="flex gap-2.5">
        <button ref={join} type="button" className={PRIMARY} disabled={busy} onClick={() => void answer(true)}>
          Dołącz
        </button>
        <button type="button" className={SECONDARY} disabled={busy} onClick={() => void answer(false)}>
          Nie teraz
        </button>
      </div>
    </Card>
  )
}

function DuelWaiting({ st, mayFocus }: { st: PendingStart; mayFocus: boolean }) {
  const titleId = useId()
  const descId = useId()
  const go = useRef<HTMLButtonElement>(null)
  const router = useRouter()
  const accent = 'var(--gg-lime)'

  useEffect(() => {
    if (mayFocus && focusIsFree()) go.current?.focus({ preventScroll: true })
  }, [mayFocus])

  return (
    <Card accent={accent} tilt="l" role="alertdialog" labelledBy={titleId} describedBy={descId}>
      <Title id={titleId} icon={ggIcon('fun', 'target')} accent={accent}>Pojedynek czeka</Title>
      {st.opponent && (
        <div className="mb-2 flex items-center gap-2">
          <PlayerChip player={st.opponent} size="sm" href={null} level={st.opponent.level} showTag={false} className="min-w-0 flex-1" />
        </div>
      )}
      <p id={descId} className="m-0 mb-2 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
        {st.opponent ? `${st.opponent.displayName} przyjmuje wyzwanie.` : 'Wyzwanie przyjęte.'} Twoje miejsce w pokoju już czeka.
      </p>
      <div className="flex gap-2.5">
        <button
          ref={go}
          type="button"
          className={PRIMARY}
          onClick={() => {
            realtimeActions.dropStart(st.id)
            router.push(`/versus?join=${encodeURIComponent(st.roomCode)}`)
          }}
        >
          Przejdź do pokoju
        </button>
        <button type="button" className={SECONDARY} onClick={() => realtimeActions.dropStart(st.id)}>
          Później
        </button>
      </div>
    </Card>
  )
}

function OutgoingChallenge({ c }: { c: PendingChallengeOut }) {
  const titleId = useId()
  const [busy, setBusy] = useState(false)
  const accent = 'var(--gg-purple)'
  return (
    <Card accent={accent} tilt="r" role="group" labelledBy={titleId}>
      <Title id={titleId} icon={ggIcon('fun', 'hourglass')} accent={accent}>Czekam na odpowiedź</Title>
      <div className="mb-2 flex items-center gap-2">
        <PlayerChip player={c.to} size="sm" href={null} level={c.to.level} showTag={false} className="min-w-0 flex-1" />
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            void cancelChallenge(c.id).finally(() => setBusy(false))
          }}
          className="inline-flex min-h-11 flex-none cursor-pointer items-center border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-2 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-wait"
        >
          Anuluj
        </button>
      </div>
      <Countdown deadline={c.deadline} ttlMs={c.ttlMs} accent={accent} />
    </Card>
  )
}

const NOTICE_ACCENT: Record<Notice['tone'], string> = {
  good: 'var(--gg-lime)',
  warn: 'var(--gg-yellow)',
  info: 'var(--gg-cyan)',
}

function NoticeToast({ n }: { n: Notice }) {
  return (
    <Card accent={NOTICE_ACCENT[n.tone]} tilt="l" role="status">
      <div className="flex items-center gap-2">
        <p className="m-0 min-w-0 flex-1 font-ui text-[14px] font-bold leading-snug text-[var(--gg-ink)]">{n.text}</p>
        <button
          type="button"
          aria-label="Zamknij"
          onClick={() => realtimeActions.dismissNotice(n.id)}
          className="-mr-1 flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent font-mono text-xl font-bold leading-none text-[var(--gg-muted)] hover:text-[var(--gg-pink)]"
        >
          ×
        </button>
      </div>
    </Card>
  )
}

/**
 * True while a round is being played on this tab: a solo round, or a versus
 * match in its rounds or the results between them ('results' counted too:
 * the round-results screen has its own countdown to the next round).
 */
function useInRound(): boolean {
  const pathname = usePathname()
  const phase = useGameStore((s) => s.phase)
  const versusLive = useVersusSession((s) => s.inRoom && s.room !== null && s.room.status !== 'lobby')
  return (pathname === '/game' && (phase === 'loading' || phase === 'playing'))
    || (pathname === '/versus' && versusLive)
}

/**
 * Where the round's own top bar (plate, timer, buttons: `.gg-round-top` from
 * features/game/screen/RoundHud.tsx) ends, in px from the top of the screen,
 * while `active`. A card peeked at mid-round sits below it instead of over the
 * clock. Capped at 40 % of the screen, so a tall bar on a landscape phone
 * cannot push the cards off the bottom. Null when there is no bar.
 */
function useRoundTopClearance(active: boolean): number | null {
  const [bottom, setBottom] = useState<number | null>(null)
  useEffect(() => {
    if (!active) return
    const bar = document.querySelector<HTMLElement>('.gg-round-top')
    if (!bar) return
    // A ResizeObserver reports once as soon as it observes, then on every change.
    const read = () => setBottom(Math.round(Math.min(bar.getBoundingClientRect().bottom, window.innerHeight * 0.4)))
    const ro = new ResizeObserver(read)
    ro.observe(bar)
    window.addEventListener('resize', read)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', read)
    }
  }, [active])
  return active ? bottom : null
}

export default function ToastStack() {
  const incoming = useRealtimeStore((s) => s.incoming)
  const invites = useRealtimeStore((s) => s.invites)
  const outgoing = useRealtimeStore((s) => s.outgoing)
  const notices = useRealtimeStore((s) => s.notices)
  const allStarts = useRealtimeStore((s) => s.starts)
  const seatCode = useVersusSession((s) => s.roomCode)
  const inRound = useInRound()

  // A held duel start is only worth showing while its seat is still ours.
  const starts = allStarts.filter((st) => st.roomCode === seatCode)
  useEffect(() => {
    for (const st of allStarts) if (st.roomCode !== seatCode) realtimeActions.dropStart(st.id)
  }, [allStarts, seatCode])

  // Peeking during a round lasts until that round ends.
  const [peek, setPeek] = useState({ on: false, round: inRound })
  if (peek.round !== inRound) setPeek({ on: false, round: inRound })
  const folded = inRound && !peek.on
  const roundTop = useRoundTopClearance(inRound && peek.on)

  const waiting = starts.length + incoming.length + invites.length
  const items: Item[] = [
    ...starts.map((st) => ({ kind: 'start' as const, key: `s${st.id}`, st })),
    ...incoming.map((c) => ({ kind: 'in' as const, key: `c${c.id}`, c })),
    ...invites.map((i) => ({ kind: 'invite' as const, key: `i${i.id}`, i })),
    ...(folded ? [] : outgoing.map((c) => ({ kind: 'out' as const, key: `o${c.id}`, c }))),
    ...(folded ? [] : notices.map((n) => ({ kind: 'notice' as const, key: `n${n.id}`, n }))),
  ]

  const first = items[0]
  const announcement = folded
    ? (waiting > 0 ? `Czeka na ciebie: ${waiting}. Pokażę po rundzie.` : '')
    : !first ? ''
      : first.kind === 'start' ? `Pojedynek czeka. ${first.st.opponent ? `${first.st.opponent.displayName} przyjmuje wyzwanie.` : ''}`
      : first.kind === 'in' ? `${first.c.from.displayName} wyzywa cię na pojedynek. Masz ${Math.round(first.c.ttlMs / 1000)} sekund na odpowiedź.`
        : first.kind === 'invite' ? `${first.i.from.displayName} zaprasza cię do pokoju (${first.i.modeLabel}).`
          : first.kind === 'out' ? `Czekam na odpowiedź: ${first.c.to.displayName}.`
            : first.n.text
  // Always in the DOM, so a screen reader hears each new pop-up once.
  const live = <p className="sr-only" aria-live="polite" aria-atomic>{announcement}</p>

  if (folded) {
    if (waiting === 0) return live
    return (
      <>
      {live}
      <button
        type="button"
        onClick={() => setPeek({ on: true, round: inRound })}
        aria-label={`Czekają na ciebie wyzwania i zaproszenia: ${waiting}. Pokaż`}
        className="gg-rt-fold fixed left-0 top-[38%] z-[110] flex min-h-11 cursor-pointer items-center gap-1.5 border-[3px] border-l-0 border-[var(--gg-edge)] bg-[var(--gg-pink)] py-1 pl-2 pr-2.5 font-num text-[16px] leading-none text-white shadow-[3px_3px_0_var(--gg-shadow)]"
      >
        <img src={ggIcon('fun', starts.length + incoming.length > 0 ? 'target' : 'flag')} alt="" aria-hidden draggable={false} className="w-5" />
        {waiting}
      </button>
      </>
    )
  }

  if (items.length === 0) return live
  const shown = items.slice(0, MAX_VISIBLE)
  const more = items.length - shown.length

  return (
    <>
    {live}
    <div
      className="pointer-events-none fixed inset-x-0 top-[calc(max(var(--gg-hud-h),env(safe-area-inset-top,0px))+8px)] z-[110] flex flex-col items-center gap-2.5 px-3 sm:items-end sm:px-4"
      style={roundTop != null ? { top: roundTop + 8 } : undefined}
    >
      {shown.map((it, idx) => {
        // Peeking mid-round is a look, not an answer: no focus grab then.
        const mayFocus = idx === 0 && !inRound
        switch (it.kind) {
          case 'start': return <DuelWaiting key={it.key} st={it.st} mayFocus={mayFocus} />
          case 'in': return <IncomingChallenge key={it.key} c={it.c} mayFocus={mayFocus} />
          case 'invite': return <IncomingInvite key={it.key} i={it.i} mayFocus={mayFocus} />
          case 'out': return <OutgoingChallenge key={it.key} c={it.c} />
          case 'notice': return <NoticeToast key={it.key} n={it.n} />
        }
      })}
      {(more > 0 || (inRound && peek.on)) && (
        <div className="pointer-events-auto flex gap-2">
          {more > 0 && (
            <span className="-rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
              +{more} czeka
            </span>
          )}
          {inRound && peek.on && (
            <button
              type="button"
              onClick={() => setPeek({ on: false, round: inRound })}
              className="inline-flex min-h-11 cursor-pointer items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)]"
            >
              Schowaj do końca rundy
            </button>
          )}
        </div>
      )}
    </div>
    </>
  )
}
