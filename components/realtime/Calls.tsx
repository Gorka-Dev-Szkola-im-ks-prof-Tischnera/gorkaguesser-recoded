'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Over } from '@/components/redesign/app/Over'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import { useGameStore } from '@/features/game/useGameStore'
import { Face } from '@/features/people/Face'
import { useVersusSession } from '@/features/versus/versusSocket'
import type { PlayerCard } from '@/lib/playerCosmetics'
import { sfx } from '@/lib/redesign/sfx'
import { cancelChallenge, respondChallenge, respondInvite } from './actions'
import { realtimeActions, useRealtimeStore, type PendingChallengeIn, type PendingChallengeOut, type PendingInvite, type PendingStart } from './realtimeStore'

/** More than two would hide the page; the rest waits behind "+N". */
const MAX_VISIBLE = 2

type Call =
  | { kind: 'start'; key: string; at: number; call: PendingStart }
  | { kind: 'in'; key: string; at: number; call: PendingChallengeIn }
  | { kind: 'invite'; key: string; at: number; call: PendingInvite }
  | { kind: 'out'; key: string; at: number; call: PendingChallengeOut }

const roomAt = (code: string) => `/versus?join=${encodeURIComponent(code)}`

/** Nothing focused, or only the page itself: a call may take focus. */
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

/** The 30 seconds of a challenge: a bar that runs out and the number. Not read out every second, the call itself says it once. */
function Clock({ deadline, ttlMs }: { deadline: number; ttlMs: number }) {
  const left = useSecondsLeft(deadline)
  return (
    <div className="wp9-clock" role="timer" aria-label={`Zostało sekund: ${left}`}>
      <div className="fdt"><i style={{ width: `${Math.min(100, Math.round((left * 100_000) / Math.max(1, ttlMs)))}%` }} /></div>
      <b aria-hidden>{left}</b>
    </div>
  )
}

/**
 * A piece of paper with a face, one sentence and the answers. When nothing has focus the card takes it, not its button: Space on the play
 * screen starts a game, it must not accept a duel that has just popped up. Tab goes to the answers from there.
 */
function Card({ look, title, who, text, calm, clock, aside, children }: { look: 'in' | 'inv' | 'ok' | 'out'; title: string; who?: PlayerCard; text: ReactNode; /** leaves focus where it is */ calm: boolean; clock?: { deadline: number; ttlMs: number }; /** a quiet answer beside the text */ aside?: ReactNode; children?: ReactNode }) {
  const id = useId()
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!calm && focusIsFree()) card.current?.focus({ preventScroll: true })
  }, [calm])
  return (
    <div ref={card} tabIndex={-1} className={`fduel ${look}`} role={look === 'out' ? 'group' : 'alertdialog'} aria-labelledby={`${id}t`} aria-describedby={`${id}p`}>
      <div className="fduelc">
        <span className="stks"><b className="tp" id={`${id}t`}>{title}</b></span>
        <div className="fdr">{who && <Face who={who} />}<p className="gg-grow" id={`${id}p`}>{text}</p>{aside}</div>
        {children && <div className="fdb">{children}</div>}
        {clock && <Clock {...clock} />}
      </div>
    </div>
  )
}

function Incoming({ call: c, calm }: { call: PendingChallengeIn; calm: boolean }) {
  const [busy, setBusy] = useState(false)
  const answer = async (yes: boolean) => {
    if (busy) return
    setBusy(true)
    if (!yes) sfx.play('close')
    const res = await respondChallenge(c.id, yes)
    // accepted: the server sends challenge:start, which opens the room, and closes the card
    if (!res?.ok || !yes) setBusy(false)
    if (res?.ok && !yes) say(`Odrzucono wyzwanie od ${c.from.displayName}`, { sound: null })
  }
  return (
    <Card look="in" title="Wyzwanie na pojedynek" who={c.from} text={`${c.from.displayName} wyzywa Cię na 1\u00a0na\u00a01`} calm={calm} clock={c}>
      <Btn tone="l" aria-disabled={busy} onClick={() => void answer(true)}>Przyjmij</Btn>
      <Btn tone="c" className="wp9-ink" aria-disabled={busy} onClick={() => void answer(false)}>Odrzuć</Btn>
    </Card>
  )
}

function Invite({ call: i, calm }: { call: PendingInvite; calm: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const answer = async (yes: boolean) => {
    if (busy) return
    setBusy(true)
    if (!yes) sfx.play('close')
    const res = await respondInvite(i.id, yes)
    setBusy(false)
    if (yes && res?.ok && res.roomCode) router.push(roomAt(res.roomCode))
  }
  return (
    <Card look="inv" title="Zaproszenie do gry" who={i.from} text={`${i.from.displayName} zaprasza Cię do pokoju: ${i.modeLabel}`} calm={calm}>
      <Btn tone="l" aria-disabled={busy} onClick={() => void answer(true)}>Dołącz</Btn>
      <Btn tone="c" className="wp9-ink" aria-disabled={busy} onClick={() => void answer(false)}>Nie teraz</Btn>
    </Card>
  )
}

/** Our own challenge, accepted while we were busy with a round: both seats wait in the room. */
function Waiting({ call: st, calm }: { call: PendingStart; calm: boolean }) {
  const router = useRouter()
  return (
    <Card look="ok" title="Pojedynek czeka" who={st.opponent} text={st.opponent ? `${st.opponent.displayName} przyjmuje wyzwanie!` : 'Wyzwanie przyjęte. Twoje miejsce czeka.'} calm={calm}>
      <Btn tone="l" onClick={() => {
        realtimeActions.dropStart(st.id)
        router.push(roomAt(st.roomCode))
      }}>Do pokoju</Btn>
      <button type="button" className="lnk" onClick={() => {
        sfx.play('close')
        realtimeActions.dropStart(st.id)
      }}>Później</button>
    </Card>
  )
}

function Outgoing({ call: c }: { call: PendingChallengeOut }) {
  const [busy, setBusy] = useState(false)
  const cancel = () => {
    if (busy) return
    setBusy(true)
    sfx.play('close')
    void cancelChallenge(c.id).finally(() => setBusy(false))
  }
  return (
    <Card look="out" title="Czekam na odpowiedź" who={c.to} text={`${c.to.displayName} ma ${Math.round(c.ttlMs / 1000)} sekund`} calm clock={c} aside={<button type="button" className="lnk" aria-disabled={busy} onClick={cancel}>Anuluj</button>} />
  )
}

/** True while a round is being played on this tab: a solo round, or a versus match from its first round to its last results. */
function useInRound(pathname: string): boolean {
  const phase = useGameStore((s) => s.phase)
  const versusLive = useVersusSession((s) => s.inRoom && s.room !== null && s.room.status !== 'lobby')
  return (pathname === '/game' && (phase === 'loading' || phase === 'playing')) || (pathname === '/versus' && versusLive)
}

function sentence(it: Call): string {
  switch (it.kind) {
    case 'start': return `Pojedynek czeka. ${it.call.opponent ? `${it.call.opponent.displayName} przyjmuje wyzwanie.` : ''}`
    case 'in': return `${it.call.from.displayName} wyzywa Cię na pojedynek. Masz ${Math.round(it.call.ttlMs / 1000)} sekund na odpowiedź.`
    case 'invite': return `${it.call.from.displayName} zaprasza Cię do pokoju: ${it.call.modeLabel}.`
    case 'out': return `Czekam na odpowiedź: ${it.call.to.displayName}.`
  }
}

/**
 * What friends send while you are anywhere in the game: a duel challenge with its 30 seconds, an invitation to a room, and our own
 * challenge that waits for an answer. Two at most, in the order they came, so a card never moves away from under a thumb. Short answers
 * ("X odrzuca wyzwanie") are lines on the tape, say().
 *
 * During a round nothing pops up. Whatever waits folds into a tab at the edge of the screen and opens by itself when the round (or the
 * match) is over, or when the player taps the tab. Where the cards stand on which page is in styles/redesign/app/people.css: never on
 * GRAJ, on the guess button or on the clock.
 */
export function Calls() {
  const pathname = usePathname()
  const incoming = useRealtimeStore((s) => s.incoming)
  const invites = useRealtimeStore((s) => s.invites)
  const outgoing = useRealtimeStore((s) => s.outgoing)
  const notices = useRealtimeStore((s) => s.notices)
  const allStarts = useRealtimeStore((s) => s.starts)
  const seat = useVersusSession((s) => s.roomCode)
  const inRound = useInRound(pathname)
  const live = useRef<HTMLParagraphElement>(null)
  const stack = useRef<HTMLDivElement>(null)
  const heard = useRef(new Set<string>())

  // a duel that waits is only worth showing while its seat is still ours
  const starts = allStarts.filter((st) => st.roomCode === seat)
  useEffect(() => {
    for (const st of allStarts) if (st.roomCode !== seat) realtimeActions.dropStart(st.id)
  }, [allStarts, seat])

  // a look during a round lasts until that round ends
  const [peek, setPeek] = useState({ on: false, round: inRound })
  if (peek.round !== inRound) setPeek({ on: false, round: inRound })
  const folded = inRound && !peek.on

  useEffect(() => {
    if (folded) return
    for (const n of notices) {
      say(n.text, { bad: n.tone === 'warn' })
      realtimeActions.dismissNotice(n.id)
    }
  }, [folded, notices])

  const waiting = starts.length + incoming.length + invites.length
  const calls: Call[] = [
    ...starts.map((c) => ({ kind: 'start' as const, key: `s${c.id}`, at: c.at, call: c })),
    ...incoming.map((c) => ({ kind: 'in' as const, key: `c${c.id}`, at: c.at, call: c })),
    ...invites.map((c) => ({ kind: 'invite' as const, key: `i${c.id}`, at: c.at, call: c })),
    ...outgoing.map((c) => ({ kind: 'out' as const, key: `o${c.id}`, at: c.at, call: c })),
  ]
  const shown = folded ? [] : calls.slice(0, MAX_VISIBLE).sort((a, b) => a.at - b.at)
  const more = calls.length - shown.length
  const newest = shown.at(-1)
  const news = folded ? (waiting ? `Czeka na Ciebie: ${waiting}. Pokażę po rundzie.` : '') : newest ? sentence(newest) : ''
  const keys = shown.map((it) => it.key).join()

  // read out once: a card that took focus has already been read
  useEffect(() => {
    if (live.current) live.current.textContent = stack.current?.contains(document.activeElement) ? '' : news
  }, [news])
  useEffect(() => {
    const now = keys ? keys.split(',') : []
    const fresh = now.filter((k) => !heard.current.has(k))
    fresh.forEach((k) => heard.current.add(k))
    if (fresh.length) sfx.play(fresh.every((k) => k.startsWith('o')) ? 'sent' : 'match')
  }, [keys])

  const spot = inRound ? 'peek' : pathname === '/game' ? 'left' : pathname.startsWith('/versus') ? 'top' : pathname === '/home' ? 'high' : ''
  return (
    <>
      <p ref={live} className="sr-only" aria-live="polite" />
      {folded && waiting > 0 && (
        <Over layer="people">
          <button type="button" className="wp9-fold" aria-label={`Czekają na Ciebie wyzwania i zaproszenia: ${waiting}. Pokaż`} onClick={() => setPeek({ on: true, round: inRound })}>
            <span aria-hidden className={`ic ${starts.length + incoming.length ? 'ic-fist' : 'i-flag'}`} />{waiting}
          </button>
        </Over>
      )}
      {shown.length > 0 && (
        <Over layer="people">
          <div ref={stack} className={`wp9-calls ${spot}`}>
            {shown.map((it) => {
              switch (it.kind) {
                case 'start': return <Waiting key={it.key} call={it.call} calm={inRound} />
                case 'in': return <Incoming key={it.key} call={it.call} calm={inRound} />
                case 'invite': return <Invite key={it.key} call={it.call} calm={inRound} />
                case 'out': return <Outgoing key={it.key} call={it.call} />
              }
            })}
            {(more > 0 || inRound) && (
              <div className="wp9-rest">
                {more > 0 && <span className="stks"><span className="tp">+{more} czeka</span></span>}
                {inRound && <Btn tone="k" small data-sfx="close" onClick={() => setPeek({ on: false, round: inRound })}>Schowaj do końca rundy</Btn>}
              </div>
            )}
          </div>
        </Over>
      )}
    </>
  )
}
