'use client'

import { say } from '@/components/redesign/app/say'
import { friendAction, sendFriendRequest, type FriendAction, type FriendResult } from '@/features/profile/friendApi'
import type { FriendCard } from '@/lib/friendsShape'
import { sfx } from '@/lib/redesign/sfx'
import { comesBack, goes, sayThenSend } from '../later'
import { nick } from '../Person'

const failed = (res: FriendResult) => say(res.error ?? 'Coś poszło nie tak. Spróbuj ponownie.', { bad: true })

/** Somebody disappears from a list at once; the server hears about it when "Cofnij" is gone. */
function letGo(p: FriendCard, action: FriendAction, text: string, load: () => Promise<void>) {
  goes(p.id)
  sayThenSend(text, {
    undo: () => comesBack(p.id),
    send: (leaving) => {
      if (leaving) {
        void fetch(`/api/friends/${p.id}`, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) })
        return
      }
      void friendAction(p.id, action).then(async (res) => {
        if (!res.ok) failed(res)
        await load()
        comesBack(p.id)
      })
    },
  })
}

export const unfriend = (p: FriendCard, load: () => Promise<void>) => letGo(p, 'remove', `Usunięto z ekipy: ${nick(p)}`, load)
export const decline = (p: FriendCard, load: () => Promise<void>) => letGo(p, 'reject', `Odrzucono zaproszenie: ${nick(p)}`, load)
export const withdraw = (p: FriendCard, load: () => Promise<void>) => letGo(p, 'cancel', `Wycofano zaproszenie: ${nick(p)}`, load)

export async function accept(p: FriendCard): Promise<boolean> {
  const res = await friendAction(p.id, 'accept')
  if (!res.ok) failed(res)
  else {
    sfx.play('friend')
    say(`${nick(p)} dołącza do ekipy`, { sound: null })
  }
  return res.ok
}

/** Cuts both ways and cannot be taken back in full, so whoever calls this has asked first. */
export async function block(p: FriendCard): Promise<boolean> {
  const res = await friendAction(p.id, 'block')
  if (!res.ok) failed(res)
  else say(`Zablokowano: ${nick(p)}`)
  return res.ok
}

export async function unblock(p: FriendCard): Promise<boolean> {
  const res = await friendAction(p.id, 'unblock')
  if (!res.ok) failed(res)
  else say(`Odblokowano: ${nick(p)}`)
  return res.ok
}

/** Takes a request back at once: the player asked for exactly that, there is nothing to undo. */
export async function cancel(p: FriendCard): Promise<boolean> {
  const res = await friendAction(p.id, 'cancel')
  if (!res.ok) failed(res)
  else say(`Wycofano zaproszenie: ${nick(p)}`, { sound: 'close' })
  return res.ok
}

/** A request to join the crew. Somebody who had already asked us is in at once. */
export async function ask(p: FriendCard, undone: () => void): Promise<'friends' | 'pending_sent' | null> {
  const res = await sendFriendRequest(p.id)
  if (!res.ok) {
    failed(res)
    return null
  }
  if (res.accepted) {
    sfx.play('friend')
    say(`${nick(p)} dołącza do ekipy`, { sound: null })
    return 'friends'
  }
  say(`Zaproszenie poleciało do ${nick(p)}`, { sound: 'sent', undo: () => void cancel(p).then((ok) => ok && undone()) })
  return 'pending_sent'
}
