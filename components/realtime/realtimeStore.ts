'use client'

import { create } from 'zustand'
import type { PlayerCard } from '@/lib/playerCosmetics'
import type {
  ChallengeIncoming,
  ChallengeOutgoing,
  InviteIncoming,
  PresenceEntry,
} from '@/lib/socket/realtimeContract'

/**
 * What the realtime layer knows on this tab: the public online count,
 * friends' presence as pushed by the server, and the pop-ups that wait for an
 * answer. Filled by RealtimeProvider's socket listeners, read by the toast
 * stack, the online list and `usePresence`.
 *
 * Deadlines are kept in this tab's clock: the server sends `expiresAt` with
 * its own `serverNow`, and the difference is added to Date.now() on arrival,
 * so a phone whose clock is off by a minute still counts down 30 s.
 */

export interface PendingChallengeIn {
  id: string
  from: PlayerCard
  /** Local epoch ms. */
  deadline: number
  ttlMs: number
}

export interface PendingChallengeOut {
  id: string
  to: PlayerCard
  deadline: number
  ttlMs: number
}

export interface PendingInvite {
  id: string
  from: PlayerCard
  roomCode: string
  modeLabel: string
  deadline: number
}

/**
 * A duel this tab's challenge started while a solo round was being played:
 * both seats already exist, the tab just did not jump to /versus mid-round.
 * Shown as "Pojedynek czeka" once the round is over.
 */
export interface PendingStart {
  id: string
  roomCode: string
  opponent?: PlayerCard
}

export type NoticeTone = 'info' | 'good' | 'warn'

export interface Notice {
  id: number
  text: string
  tone: NoticeTone
  player?: PlayerCard
  /** Local epoch ms when it goes by itself. */
  until: number
}

interface RealtimeState {
  /** RealtimeProvider is mounted (a signed-in tab). Hooks stay quiet otherwise. */
  enabled: boolean
  connected: boolean
  /** Public online count; null until the server sent one. */
  count: number | null
  /** Latest known presence per player (pushed for friends, queried for others). */
  presence: ReadonlyMap<number, PresenceEntry>
  /** Bumped whenever a list on screen should refetch (a change, a reconnect). */
  listVersion: number
  incoming: PendingChallengeIn[]
  outgoing: PendingChallengeOut[]
  invites: PendingInvite[]
  starts: PendingStart[]
  notices: Notice[]
}

export const useRealtimeStore = create<RealtimeState>(() => ({
  enabled: false,
  connected: false,
  count: null,
  presence: new Map(),
  listVersion: 0,
  incoming: [],
  outgoing: [],
  invites: [],
  starts: [],
  notices: [],
}))

const set = useRealtimeStore.setState
const get = useRealtimeStore.getState

function localDeadline(expiresAt: number, serverNow: number): number {
  return Date.now() + Math.max(0, expiresAt - serverNow)
}

export const realtimeActions = {
  setEnabled(enabled: boolean) {
    set({ enabled })
  },
  setConnected(connected: boolean) {
    set({ connected })
  },
  setCount(count: number) {
    if (Number.isFinite(count) && count >= 0) set({ count })
  },
  mergePresence(entries: PresenceEntry[]) {
    if (entries.length === 0) return
    const next = new Map(get().presence)
    for (const e of entries) next.set(e.userId, e)
    set({ presence: next, listVersion: get().listVersion + 1 })
  },
  /** Query answers: stored without asking lists to refetch. */
  storePresence(entries: PresenceEntry[]) {
    if (entries.length === 0) return
    const next = new Map(get().presence)
    for (const e of entries) next.set(e.userId, e)
    set({ presence: next })
  },
  bumpLists() {
    set({ listVersion: get().listVersion + 1 })
  },

  addIncoming(c: ChallengeIncoming) {
    if (get().incoming.some((x) => x.id === c.id)) return
    const ttlMs = Math.max(0, c.expiresAt - c.serverNow)
    set({ incoming: [...get().incoming, { id: c.id, from: c.from, deadline: localDeadline(c.expiresAt, c.serverNow), ttlMs }] })
  },
  addOutgoing(c: ChallengeOutgoing) {
    if (get().outgoing.some((x) => x.id === c.id)) return
    const ttlMs = Math.max(0, c.expiresAt - c.serverNow)
    set({ outgoing: [...get().outgoing, { id: c.id, to: c.to, deadline: localDeadline(c.expiresAt, c.serverNow), ttlMs }] })
  },
  addInvite(i: InviteIncoming) {
    if (get().invites.some((x) => x.id === i.id)) return
    set({
      invites: [...get().invites, {
        id: i.id, from: i.from, roomCode: i.roomCode, modeLabel: i.modeLabel,
        deadline: localDeadline(i.expiresAt, i.serverNow),
      }],
    })
  },
  /** Drop a challenge from either list; returns which side it was on. */
  dropChallenge(id: string): { incoming?: PendingChallengeIn; outgoing?: PendingChallengeOut } {
    const s = get()
    const incoming = s.incoming.find((x) => x.id === id)
    const outgoing = s.outgoing.find((x) => x.id === id)
    if (incoming || outgoing) {
      set({ incoming: s.incoming.filter((x) => x.id !== id), outgoing: s.outgoing.filter((x) => x.id !== id) })
    }
    return { incoming, outgoing }
  },
  dropInvite(id: string) {
    const s = get()
    if (s.invites.some((x) => x.id === id)) set({ invites: s.invites.filter((x) => x.id !== id) })
  },
  holdStart(st: PendingStart) {
    if (get().starts.some((x) => x.id === st.id)) return
    set({ starts: [...get().starts, st] })
  },
  dropStart(id: string) {
    const s = get()
    if (s.starts.some((x) => x.id === id)) set({ starts: s.starts.filter((x) => x.id !== id) })
  },
  /** A deadline passed and the server's close never arrived (the link dropped). */
  sweep(now = Date.now()) {
    const s = get()
    const incoming = s.incoming.filter((x) => x.deadline > now - 2000)
    const outgoing = s.outgoing.filter((x) => x.deadline > now - 2000)
    const invites = s.invites.filter((x) => x.deadline > now)
    const notices = s.notices.filter((x) => x.until > now)
    if (incoming.length !== s.incoming.length || outgoing.length !== s.outgoing.length
      || invites.length !== s.invites.length || notices.length !== s.notices.length) {
      set({ incoming, outgoing, invites, notices })
    }
  },

  notify(text: string, tone: NoticeTone = 'info', player?: PlayerCard, ms = 5000) {
    const id = (get().notices.at(-1)?.id ?? 0) + 1
    // Three at most: an older one makes room rather than stacking up.
    set({ notices: [...get().notices.slice(-2), { id, text, tone, player, until: Date.now() + ms }] })
  },
  dismissNotice(id: number) {
    set({ notices: get().notices.filter((n) => n.id !== id) })
  },

  /** Signed out, or the provider unmounted: forget everything. */
  reset() {
    set({ enabled: false, connected: false, count: null, presence: new Map(), incoming: [], outgoing: [], invites: [], starts: [], notices: [] })
  },
}
