'use client'

import { call } from './api'

/**
 * The calls every friend button makes (a profile, /znajomi, the notifications), against app/api/friends/[userId]. Each answers with the
 * server's own sentence when it refuses, so a caller only has to show it.
 */

export type FriendAction = 'accept' | 'reject' | 'cancel' | 'remove' | 'block' | 'unblock'

export interface FriendResult {
  ok: boolean
  /** sendFriendRequest only: their request to you was waiting, so this made you friends */
  accepted?: boolean
  error?: string
}

const ask = (method: 'POST' | 'PUT', userId: number, body?: object): Promise<FriendResult> =>
  call<{ accepted?: boolean }>(method, `/api/friends/${userId}`, body).then((answer) => (answer.ok ? { ok: true, accepted: answer.data?.accepted } : { ok: false, error: answer.error }))

export const sendFriendRequest = (userId: number) => ask('POST', userId)
export const friendAction = (userId: number, action: FriendAction) => ask('PUT', userId, { action })

/** "5 min temu", "wczoraj": for a player who shows their status. */
export function lastSeenLabel(iso: string | null, now = Date.now()): string | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return null
  const min = Math.max(0, Math.round((now - t) / 60_000))
  if (min < 2) return 'przed chwilą'
  if (min < 60) return `${min} min temu`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} godz. temu`
  const d = Math.round(h / 24)
  if (d === 1) return 'wczoraj'
  if (d < 30) return `${d} dni temu`
  return 'dawno'
}
