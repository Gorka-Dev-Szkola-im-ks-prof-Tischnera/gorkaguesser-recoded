import { useEffect, useRef } from 'react'
import { sfx } from '@/lib/redesign/sfx'
import type { RoomState } from '@/lib/versusTypes'
import type { ChatMsg } from '../versusTypes'
import { keyOf } from '../chat/lines'

/** What everybody in the room hears: somebody came or left, is ready or not after all, the host changed something, a line in the chat. One change, one sound. */
export function useLobbySounds(room: RoomState, chat: readonly ChatMsg[], username: string, muted: ReadonlySet<string>) {
  const before = useRef(room)
  useEffect(() => {
    const was = before.current
    before.current = room
    if (was === room || was.code !== room.code) return
    const [people, ready] = [room.players.length - was.players.length, countReady(room) - countReady(was)]
    if (people) sfx.play(people > 0 ? 'friend' : 'gone')
    // New settings send everybody back to "not ready": that is the settings' sound, not theirs.
    else if (JSON.stringify(room.settings) !== JSON.stringify(was.settings)) { if (room.hostUsername !== username) sfx.play('tab') }
    else if (ready) sfx.play(ready > 0 ? 'on' : 'off')
  }, [room, username])

  const last = chat.at(-1)
  const lastKey = last ? keyOf(last) : null
  const heard = useRef(lastKey)
  useEffect(() => {
    if (!last || lastKey === heard.current) return
    heard.current = lastKey
    if (last.isSystem || muted.has(last.username)) return
    sfx.play(last.username === username ? 'sent' : last.sticker || last.quick ? 'stick' : 'got')
  }, [last, lastKey, username, muted])
}

const countReady = (room: RoomState) => room.players.filter((p) => p.ready).length
