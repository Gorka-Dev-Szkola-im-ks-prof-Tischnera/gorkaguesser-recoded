'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { CHAT_STICKERS_LIVE, chatStickerSrc } from '@/lib/chatStickers'
import { CHAT_QUICK, CHAT_QUICK_KEYS } from '@/lib/versusChat'
import type { ChatReactions } from '@/lib/versusTypes'
import { ChatLine } from './chat/ChatLine'
import { inOrder, keyOf, newSince, startsGroup } from './chat/lines'
import { StickerTray } from './chat/StickerTray'
import { useKeyboard } from './chat/useKeyboard'
import { attachChatListeners, pullChatHistory, useVersusChat } from './chatStore'
import { getVersusSocket, useVersusSession } from './versusSocket'
import type { ChatMsg } from './versusTypes'

const NO_REACTIONS: ChatReactions = {}
/** How near the last line still counts as reading along. */
const NEAR_PX = 40

/**
 * The room's chat, without a head: it fills whatever it is put in, the paper of the lobby as well as the dark sheet of a match. Words, the
 * six shouts and the player's own stickers go in; a tap on a line opens the reactions and the report.
 */
export function ChatPanel({ messages, onSend, username, canChat = true, why = 'Goście nie mogą pisać na czacie', hiddenUsers }: {
  /** the lines that came while the page was open; the ones from before come from the server (chatStore.ts) */
  messages: ChatMsg[]
  onSend: (text: string) => void
  username: string
  canChat?: boolean
  /** what stands in place of the field when this player may not write */
  why?: string
  /** players muted on this device: their lines are left out, the old ones too */
  hiddenUsers?: ReadonlySet<string>
}) {
  const { phone } = useLayout()
  const roomCode = useVersusSession((s) => s.roomCode)
  const kept = useVersusChat((s) => (s.roomCode !== null && s.roomCode === roomCode ? s.history : null))
  const reactions = useVersusChat((s) => s.reactions)
  const [open, setOpen] = useState<string | null>(null)
  const [tray, setTray] = useState(false)
  const [text, setText] = useState('')
  useKeyboard()

  useEffect(() => {
    const socket = getVersusSocket()
    attachChatListeners(socket)
    if (roomCode) pullChatHistory(socket, roomCode)
  }, [roomCode])

  const lines = useMemo(() => inOrder(kept ?? [], messages, hiddenUsers), [kept, messages, hiddenUsers])
  const old = useMemo(() => new Set(kept?.map(keyOf)), [kept])
  const { list, onScroll, missed, toEnd } = useReadingAlong(lines, username, reactions)

  const send = (e: FormEvent) => {
    e.preventDefault()
    const said = text.trim()
    if (!said) return
    onSend(said)
    setText('')
  }
  const sticker = (id: string) => {
    getVersusSocket().emit('send_chat', { sticker: id })
    setTray(false)
  }

  return (
    <div className="wp7-chat">
      <div className="wp7-log">
        <div ref={list} className="chatlog" role="log" aria-label="Wiadomości w pokoju" tabIndex={0} onScroll={onScroll}>
          {lines.length === 0 && <p className="wp7-sys">Napisz coś pierwszy!</p>}
          {lines.map((m, k) => {
            const key = keyOf(m)
            return <ChatLine key={key} m={m} me={username} first={startsGroup(m, lines[k - 1])} fresh={!old.has(key)} reactions={(m.id ? reactions[m.id] : undefined) ?? m.reactions ?? NO_REACTIONS} open={open === key} onToggle={canChat && m.id ? () => setOpen(open === key ? null : key) : undefined} />
          })}
        </div>
        {missed > 0 && <span className="wp7-missed"><Btn tone="cy" small onClick={toEnd}>Nowe wiadomości: {missed}</Btn></span>}
      </div>
      {canChat ? (
        <>
          {tray && <StickerTray onPick={sticker} />}
          <div className="stkrow" role="group" aria-label="Szybkie okrzyki">
            {CHAT_STICKERS_LIVE && (
              <button type="button" className={`stkb wp7-own ${tray ? 'on' : ''}`} aria-expanded={tray} aria-label={tray ? 'Schowaj naklejki' : 'Twoje naklejki'} onClick={() => setTray(!tray)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a small sticker from /public or a data: SVG */}
                <img src={chatStickerSrc('gg') ?? ''} alt="" width={36} height={36} draggable={false} />
              </button>
            )}
            {CHAT_QUICK_KEYS.map((key) => <button key={key} type="button" className="stkb" aria-label={`Wyślij: ${CHAT_QUICK[key]}`} data-sfx="none" onClick={() => getVersusSocket().emit('send_chat', { quick: key })}><WordArt text={CHAT_QUICK[key].toUpperCase()} max={phone ? 18 : 15} enter="" className="sm" /></button>)}
          </div>
          <form className="wp7-say" onSubmit={send}>
            <label className="field"><input type="text" value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setTray(false)} maxLength={200} placeholder="Napisz coś…" aria-label="Wiadomość do pokoju" autoComplete="off" enterKeyHint="send" /></label>
            <Btn type="submit" small off={!text.trim()} data-sfx="none">Wyślij</Btn>
          </form>
        </>
      ) : <p className="wp7-sys">{why}</p>}
    </div>
  )
}

/** Stays at the last line while the reader is there, and goes to it after their own; whoever scrolled up is left alone and told how much came since. */
function useReadingAlong(lines: ChatMsg[], me: string, reactions: unknown) {
  const list = useRef<HTMLDivElement>(null)
  const along = useRef(true)
  const shown = useRef<string | null>(null)
  /** the last line at the moment the reader scrolled up; null while reading along */
  const [left, setLeft] = useState<string | null>(null)
  const last = lines.at(-1)
  const lastKey = last ? keyOf(last) : null
  const own = !!last && !last.isSystem && last.username === me

  // At once, not smoothly: a smooth scroll reports "not at the end" on its way, and the next line would not follow.
  useLayoutEffect(() => {
    const box = list.current
    const isNew = shown.current !== lastKey
    shown.current = lastKey
    if (box && (along.current || (isNew && own))) box.scrollTop = box.scrollHeight
  }, [lastKey, own, reactions])
  // The keyboard of a phone makes the log shorter: whoever was reading the end still sees it.
  useEffect(() => {
    const box = list.current
    if (!box) return
    const watch = new ResizeObserver(() => {
      if (along.current) box.scrollTop = box.scrollHeight
    })
    watch.observe(box)
    return () => watch.disconnect()
  }, [])

  const onScroll = () => {
    const box = list.current
    if (!box) return
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_PX
    if (near === along.current) return
    along.current = near
    setLeft(near ? null : lastKey)
  }
  const toEnd = () => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }
  return { list, onScroll, missed: left === null ? 0 : newSince(lines, left, me), toEnd }
}
