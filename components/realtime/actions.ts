'use client'

import type { RespondResult, SendResult } from '@/lib/socket/realtimeContract'
import { emitWithAck } from './realtimeSocket'
import { realtimeActions, useRealtimeStore } from './realtimeStore'

/**
 * The calls a button makes. Each one reports its own outcome as a line on the
 * tape (refusals in the server's Polish, "dostanie powiadomienie"
 * for an offline player), so a caller only needs the result to update its
 * own button. Pass `quiet` to show the outcome yourself instead.
 */

const NO_LINK = 'Brak połączenia. Spróbuj za chwilę.'

function offline<T>(quiet: boolean | undefined): T | null {
  if (!quiet) realtimeActions.notify(NO_LINK, 'warn')
  return null
}

/** "Wyzwij": a duel challenge. Null when the server did not answer. */
export async function sendChallenge(toUserId: number, opts: { quiet?: boolean } = {}): Promise<SendResult | null> {
  if (!useRealtimeStore.getState().connected) return offline(opts.quiet)
  const res = await emitWithAck('challenge:send', { toUserId })
  if (!res) return offline(opts.quiet)
  if (!opts.quiet) {
    if (!res.ok) realtimeActions.notify(res.error, 'warn')
    else if (res.delivery === 'notified') {
      realtimeActions.notify(`${res.to.displayName} jest offline. Dostanie powiadomienie o wyzwaniu.`)
    }
    // Live: the "Czekam na odpowiedź" card comes from the server's challenge:outgoing.
  }
  return res
}

/** "Zaproś": an invite into the lobby the sender sits in. */
export async function sendInvite(toUserId: number, roomCode: string, opts: { quiet?: boolean } = {}): Promise<SendResult | null> {
  if (!useRealtimeStore.getState().connected) return offline(opts.quiet)
  const res = await emitWithAck('invite:send', { toUserId, roomCode })
  if (!res) return offline(opts.quiet)
  // "pending": asked before this tab was reloaded
  if (res.ok || res.code === 'pending') realtimeActions.addSentInvite(toUserId, { room: roomCode, live: !res.ok || res.delivery === 'live' })
  if (!opts.quiet) {
    if (!res.ok) realtimeActions.notify(res.error, 'warn')
    else if (res.delivery === 'notified') {
      realtimeActions.notify(`${res.to.displayName} jest offline. Zaproszenie czeka w powiadomieniach.`)
    } else {
      realtimeActions.notify(`${res.to.displayName} dostaje zaproszenie do pokoju`, 'good')
    }
  }
  return res
}

export async function respondChallenge(id: string, accept: boolean): Promise<RespondResult | null> {
  const res = await emitWithAck('challenge:respond', { id, accept })
  if (!res) {
    realtimeActions.notify(NO_LINK, 'warn')
    return null
  }
  if (!res.ok) {
    realtimeActions.notify(res.error, 'warn')
    // Gone on the server: the pop-up has nothing left to answer.
    if (res.code === 'expired' || res.code === 'not_yours' || res.code === 'unavailable') realtimeActions.dropChallenge(id)
  } else if (!accept) {
    realtimeActions.dropChallenge(id)
  }
  return res
}

export async function cancelChallenge(id: string): Promise<RespondResult | null> {
  const res = await emitWithAck('challenge:cancel', { id })
  if (!res) {
    realtimeActions.notify(NO_LINK, 'warn')
    return null
  }
  if (res.ok) realtimeActions.dropChallenge(id)
  else realtimeActions.notify(res.error, 'warn')
  return res
}

/** Accept resolves with the room code; the caller sends the player to /versus?join=CODE. */
export async function respondInvite(id: string, accept: boolean): Promise<RespondResult | null> {
  const res = await emitWithAck('invite:respond', { id, accept })
  if (!res) {
    realtimeActions.notify(NO_LINK, 'warn')
    return null
  }
  if (!res.ok) realtimeActions.notify(res.error, 'warn')
  // Refused because this account is mid-match: the invite stays open on the
  // server, so it stays here too (folded until the match ends).
  if (res.ok || res.code !== 'in_match') realtimeActions.dropInvite(id)
  return res
}
