'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useGameStore } from '@/features/game/useGameStore'
import { useVersusSession } from '@/features/versus/versusSocket'
import type {
  ChallengeClosed,
  ChallengeIncoming,
  ChallengeOutgoing,
  ChallengeStart,
  InviteAnswered,
  InviteClosed,
  InviteIncoming,
  PresenceEntry,
} from '@/lib/socket/realtimeContract'
import { attachRealtime, detachRealtime, emitWithAck, getRealtimeSocket } from './realtimeSocket'
import { realtimeActions, useRealtimeStore } from './realtimeStore'
import { Calls } from './Calls'

/** A hidden tab lets go of its connection after this long (unless it holds a versus seat). */
const PAUSE_HIDDEN_AFTER_MS = 5 * 60_000

/**
 * The realtime layer for a signed-in tab: presence, duel challenges, party
 * invites. Mounted by components/redesign/app/AppOver.tsx for signed-in players
 * only, so a guest or a public page never opens a socket for it.
 *
 * One connection per tab: this attaches to the versus socket
 * (features/versus/versusSocket.ts), which already reconnects with backoff
 * and outlives navigation. The server puts the socket in `user:<id>` and
 * derives the versus status from the rooms; this tab only reports a solo game
 * (`presence:activity`), since the solo game never touches the socket.
 *
 * A tab hidden for PAUSE_HIDDEN_AFTER_MS disconnects (the player then reads
 * offline and gets Notifications instead of pop-ups) and reconnects when it
 * is shown or focused again. A tab seated in a versus room never pauses: the
 * seat would be lost.
 *
 * A soft navigation to a page without AppOver (the landing page, signing in)
 * unmounts this but keeps the socket; the tab then detaches
 * (realtimeSocket.ts), so it reads offline and the server sends
 * Notifications instead of pop-ups nobody would see. Coming back attaches it
 * again, and the server re-sends whatever is still pending.
 *
 * A duel this tab challenged that starts in the middle of a solo round does
 * not yank the player out of it: the start waits as a "Pojedynek czeka" card
 * that shows when the round ends (both seats already exist).
 *
 * Renders the pop-ups (Calls.tsx), straight under the layout and over every
 * page. Who is online is on the Versus page and on /znajomi.
 */
export default function RealtimeProvider() {
  const router = useRouter()
  const routerRef = useRef(router)
  const pathname = usePathname()
  const phase = useGameStore((s) => s.phase)
  const solo = pathname === '/game' && (phase === 'loading' || phase === 'playing' || phase === 'round-result')
  const soloRef = useRef(solo)
  /** A solo round being played right now (the pop-ups fold for it too). */
  const liveRound = pathname === '/game' && (phase === 'loading' || phase === 'playing')
  const liveRoundRef = useRef(liveRound)

  useEffect(() => {
    routerRef.current = router
  }, [router])

  useEffect(() => {
    liveRoundRef.current = liveRound
  }, [liveRound])

  // Socket listeners, for the provider's lifetime.
  useEffect(() => {
    const s = getRealtimeSocket()
    realtimeActions.setEnabled(true)
    // Before anything else goes out on this socket: the tab counts again.
    attachRealtime()
    const started = new Set<string>()
    /** Challenges this tab sent that were accepted: id -> who accepted. */
    const acceptedBy = new Map<string, ChallengeOutgoing['to']>()

    const onConnect = () => {
      realtimeActions.setConnected(true)
      s.emit('presence:activity', { solo: soloRef.current })
      realtimeActions.bumpLists()
      // The server pushes the count on connect; a provider that attached to
      // an already open socket (the versus dock opened it) asks instead.
      void emitWithAck('presence:count', {}).then((n) => {
        if (typeof n === 'number') realtimeActions.setCount(n)
      })
    }
    const onDisconnect = () => realtimeActions.setConnected(false)
    const onCount = (n: number) => realtimeActions.setCount(n)
    const onUpdate = (entries: PresenceEntry[]) => {
      if (Array.isArray(entries)) realtimeActions.mergePresence(entries)
    }
    const onIncoming = (c: ChallengeIncoming) => realtimeActions.addIncoming(c)
    const onOutgoing = (c: ChallengeOutgoing) => realtimeActions.addOutgoing(c)
    const onClosed = (c: ChallengeClosed) => {
      const { incoming, outgoing } = realtimeActions.dropChallenge(c.id)
      if (outgoing && c.reason === 'accepted') acceptedBy.set(c.id, outgoing.to)
      if (outgoing) {
        // The challenger is told what happened, in the server's words.
        const tone = c.reason === 'accepted' ? 'good' : c.reason === 'cancelled' ? null : 'warn'
        if (tone && c.message) realtimeActions.notify(c.message, tone)
      } else if (incoming && (c.reason === 'cancelled' || c.reason === 'failed' || c.reason === 'timeout') && c.message) {
        realtimeActions.notify(c.message)
      }
    }
    const onStart = (c: ChallengeStart) => {
      if (started.has(c.id) || !/^[0-9A-Z]{4,8}$/.test(c.roomCode)) return
      started.add(c.id)
      // Our challenge, accepted while we are mid solo round: the seat waits
      // in the lobby, the round is not thrown away. (The side that pressed
      // "Przyjmij" chose to go, so it always goes.)
      if (acceptedBy.has(c.id) && liveRoundRef.current) {
        realtimeActions.holdStart({ id: c.id, roomCode: c.roomCode, opponent: acceptedBy.get(c.id) })
        return
      }
      routerRef.current.push(`/versus?join=${encodeURIComponent(c.roomCode)}`)
    }
    const onInvite = (i: InviteIncoming) => realtimeActions.addInvite(i)
    const onInviteClosed = (i: InviteClosed) => realtimeActions.dropInvite(i.id)
    const onAnswered = (a: InviteAnswered) => {
      realtimeActions.dropSentInvite(a.to.id)
      // `accepted` comes once the seat has landed (lib/socket/invites.ts).
      realtimeActions.notify(
        a.accepted ? `${a.to.displayName} jest już w pokoju.` : `${a.to.displayName}: nie teraz.`,
        a.accepted ? 'good' : 'info',
      )
    }

    s.on('connect', onConnect)
    s.on('disconnect', onDisconnect)
    s.on('presence:count', onCount)
    s.on('presence:update', onUpdate)
    s.on('challenge:incoming', onIncoming)
    s.on('challenge:outgoing', onOutgoing)
    s.on('challenge:closed', onClosed)
    s.on('challenge:start', onStart)
    s.on('invite:incoming', onInvite)
    s.on('invite:closed', onInviteClosed)
    s.on('invite:answered', onAnswered)
    if (s.connected) onConnect()

    return () => {
      s.off('connect', onConnect)
      s.off('disconnect', onDisconnect)
      s.off('presence:count', onCount)
      s.off('presence:update', onUpdate)
      s.off('challenge:incoming', onIncoming)
      s.off('challenge:outgoing', onOutgoing)
      s.off('challenge:closed', onClosed)
      s.off('challenge:start', onStart)
      s.off('invite:incoming', onInvite)
      s.off('invite:closed', onInviteClosed)
      s.off('invite:answered', onAnswered)
      realtimeActions.reset()
      // Off the app shell: nothing here would show a pop-up any more.
      detachRealtime()
    }
  }, [])

  // A solo game in progress reads "w grze" to friends.
  useEffect(() => {
    soloRef.current = solo
    const s = getRealtimeSocket()
    if (s.connected) s.emit('presence:activity', { solo })
  }, [solo])

  // The server closes the invitations to a room whose match starts, and does not tell who sent them.
  const inLobby = useVersusSession((s) => s.inRoom && s.room?.status === 'lobby')
  useEffect(() => {
    if (!inLobby) realtimeActions.clearSentInvites()
  }, [inLobby])

  // Pause a long-hidden tab, resume on return.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    let paused = false
    const s = getRealtimeSocket()

    const resume = () => {
      if (timer) { clearTimeout(timer); timer = null }
      if (paused) {
        paused = false
        if (!s.connected) s.connect()
      }
    }
    const pause = () => {
      timer = null
      if (document.visibilityState !== 'hidden') return
      // A seat (lobby or match) or a challenge waiting for an answer keeps the line open.
      if (useVersusSession.getState().inRoom || useRealtimeStore.getState().outgoing.length > 0) return
      paused = true
      s.disconnect()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (!timer) timer = setTimeout(pause, PAUSE_HIDDEN_AFTER_MS)
      } else {
        resume()
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', resume)
    window.addEventListener('online', resume)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', resume)
      window.removeEventListener('online', resume)
      if (timer) clearTimeout(timer)
      if (paused && !s.connected) s.connect()
    }
  }, [])

  // Deadlines the server's close did not reach (a dropped link).
  const pending = useRealtimeStore((s) => s.incoming.length + s.outgoing.length + s.invites.length + s.notices.length)
  useEffect(() => {
    if (pending === 0) return
    const timer = setInterval(() => realtimeActions.sweep(), 1000)
    return () => clearInterval(timer)
  }, [pending])

  return <Calls />
}
