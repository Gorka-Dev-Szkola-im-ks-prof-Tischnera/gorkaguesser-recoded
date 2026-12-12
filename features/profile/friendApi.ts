'use client'

/**
 * The calls every friend button makes (profile header, /znajomi rows, the
 * notifications panel), against app/api/friends/[userId]. Each returns
 * `{ ok, error }` with the server's Polish message, so a caller only picks
 * the toast.
 */

export type FriendAction = 'accept' | 'reject' | 'cancel' | 'remove' | 'block' | 'unblock'

export interface FriendResult {
  ok: boolean
  /** POST only: their request to the caller was waiting, so this made you friends. */
  accepted?: boolean
  error?: string
}

async function call(url: string, init: RequestInit): Promise<FriendResult> {
  try {
    const res = await fetch(url, init)
    const j = (await res.json().catch(() => ({}))) as { accepted?: boolean; error?: string }
    return res.ok ? { ok: true, accepted: j.accepted } : { ok: false, error: j.error ?? 'Coś poszło nie tak' }
  } catch {
    return { ok: false, error: 'Brak połączenia. Spróbuj za chwilę.' }
  }
}

/** "Dodaj znajomego". */
export function sendFriendRequest(userId: number): Promise<FriendResult> {
  return call(`/api/friends/${userId}`, { method: 'POST' })
}

export function friendAction(userId: number, action: FriendAction): Promise<FriendResult> {
  return call(`/api/friends/${userId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  })
}

/** The toast after a successful action. */
export const FRIEND_ACTION_DONE: Record<FriendAction, string> = {
  accept: 'Jesteście znajomymi!',
  reject: 'Odrzucono zaproszenie',
  cancel: 'Wycofano zaproszenie',
  remove: 'Usunięto ze znajomych',
  block: 'Zablokowano. Nie zobaczycie się nawzajem.',
  unblock: 'Odblokowano',
}

/** "aktywny 5 min temu", for a friend who shows their status. */
export function lastSeenLabel(iso: string | null, now = Date.now()): string | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return null
  const min = Math.max(0, Math.round((now - t) / 60_000))
  if (min < 2) return 'przed chwilą'
  if (min < 60) return `${min} min temu`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h temu`
  const d = Math.round(h / 24)
  if (d === 1) return 'wczoraj'
  if (d < 30) return `${d} dni temu`
  return 'dawno'
}
