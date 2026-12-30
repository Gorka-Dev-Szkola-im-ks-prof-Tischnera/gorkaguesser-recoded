import { useEffect, useRef } from 'react'
import { keyOf } from '@/features/versus/chat/lines'
import type { ChatMsg } from '@/features/versus/versusTypes'
import { sfx } from '@/lib/redesign/sfx'

/** A line in the chat, heard once: your own, somebody's words, a shout or a sticker. Quiet about what was there before and about muted players. */
export function useChatSounds(chat: readonly ChatMsg[], username: string, muted: ReadonlySet<string>) {
  const last = chat.at(-1)
  const key = last ? keyOf(last) : null
  const heard = useRef(key)
  useEffect(() => {
    if (!last || key === heard.current) return
    heard.current = key
    if (last.isSystem || muted.has(last.username)) return
    sfx.play(last.username === username ? 'sent' : last.sticker || last.quick ? 'stick' : 'got')
  }, [last, key, username, muted])
}
