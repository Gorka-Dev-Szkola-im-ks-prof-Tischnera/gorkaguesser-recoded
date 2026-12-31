'use client'

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { create } from 'zustand'
import { useKeys } from '@/components/redesign/app/useKeys'
import { useDialog } from '@/components/redesign/useDialog'
import { inOrder, keyOf } from '@/features/versus/chat/lines'
import { ChatPanel } from '@/features/versus/ChatPanel'
import { attachChatListeners, pullChatHistory, useVersusChat } from '@/features/versus/chatStore'
import { serverNow } from '@/features/versus/serverClock'
import { getVersusSocket, useVersusSession } from '@/features/versus/versusSocket'
import type { ChatMsg } from '@/features/versus/versusTypes'
import { chatStickerSrc, getChatSticker } from '@/lib/chatStickers'
import { plural } from '@/lib/mapCoverage'
import { CHAT_QUICK, type ChatQuickKey } from '@/lib/versusChat'
import { useChatSounds } from './useChatSounds'

/** The four shouts that are one tap away during a round. All of them, the stickers and the reactions are in the whole chat. */
const SHOUTS: readonly ChatQuickKey[] = ['gg', 'haha', 'blisko', 'pech']
/** How many of the last lines stand next to the photo. */
const DOCK_LINES = 6
const TICKER_LINES = 2

/** When you last looked at the chat (the server's clock), so a line that came during a result still counts as new in the next round. */
const useSeen = create<{ at: number }>(() => ({ at: serverNow() }))
const markSeen = () => useSeen.setState({ at: serverNow() })

/** The room's lines in order: what the server kept from before this page was opened, then the ones that came since. */
function useLines(live: ChatMsg[], muted: ReadonlySet<string>): ChatMsg[] {
  const roomCode = useVersusSession((s) => s.roomCode)
  const kept = useVersusChat((s) => (s.roomCode === roomCode ? s.history : null))
  useEffect(() => {
    const socket = getVersusSocket()
    attachChatListeners(socket)
    if (roomCode) pullChatHistory(socket, roomCode)
  }, [roomCode])
  return useMemo(() => inOrder(kept ?? [], live, muted), [kept, live, muted])
}

interface MatchChatProps {
  phone: boolean
  /** the lines that came while this page was open */
  chat: ChatMsg[]
  muted: ReadonlySet<string>
  username: string
  /** seats in the room, for the head of the sheet */
  people: number
  canChat: boolean
  open: boolean
  setOpen: (open: boolean) => void
  send: (text: string) => void
  /** something stands in the lower corner: the ticker and the button move up */
  up: boolean
  /** a bot's remark, over the last lines */
  above?: ReactNode
}

/** The room's chat in a match. On a phone the last two lines lie on the photo and a button opens the rest; on a computer it stands on the right all the time. */
export function MatchChat({ phone, chat, muted, username, people, canChat, open, setOpen, send, up, above }: MatchChatProps) {
  const lines = useLines(chat, muted)
  useChatSounds(chat, username, muted)
  const seen = useSeen((s) => s.at)
  const fresh = useMemo(() => lines.filter((m) => !m.isSystem && m.username !== username && m.timestamp > seen).length, [lines, username, seen])
  const toggle = (next: boolean) => {
    markSeen()
    setOpen(next)
  }
  useKeys({
    c: () => {
      const field = document.getElementById('wp8-say')
      if (field) field.focus()
      else toggle(true)
    },
  })

  return (
    <>
      {phone ? (
        <>
          <div className={`mtick ${up ? 'up' : ''}`}>
            {above}
            <Lines lines={lines.slice(-TICKER_LINES)} me={username} quiet />
          </div>
          <button type="button" className={`mchb ${up ? 'up' : ''}`} data-sfx="open" aria-label={fresh ? `Otwórz czat pokoju, nowe wiadomości: ${fresh}` : 'Otwórz czat pokoju'} onClick={() => toggle(true)}>
            <span aria-hidden className="ic i-chat" />{fresh > 0 && <i aria-hidden>{fresh > 9 ? '9+' : fresh}</i>}
          </button>
        </>
      ) : (
        <>
          {above && <div className={`wp8-corner ${up ? 'up' : ''}`}>{above}</div>}
          <section className="mdock" aria-label="Czat pokoju">
            <div className="mlist" role="log" aria-label="Ostatnie wiadomości"><Lines lines={lines.slice(-DOCK_LINES)} me={username} /></div>
            {canChat && <>
              <div className="mstks" role="group" aria-label="Szybkie okrzyki">
                {SHOUTS.map((key) => <button key={key} type="button" data-sfx="none" onClick={() => getVersusSocket().emit('send_chat', { quick: key })}>{CHAT_QUICK[key]}</button>)}
              </div>
              <Say send={send} />
            </>}
            <button type="button" className="wp8-whole" data-sfx="open" onClick={() => toggle(true)}>{canChat ? 'Naklejki i cały czat' : 'Cały czat'}</button>
          </section>
        </>
      )}
      {open && (
        <Whole people={people} onClose={() => toggle(false)}>
          <ChatPanel messages={chat} hiddenUsers={muted} onSend={send} username={username} canChat={canChat} />
        </Whole>
      )}
    </>
  )
}

/** Lines over the photo: who and what, in one strip each. */
function Lines({ lines, me, quiet }: { lines: ChatMsg[]; me: string; /** the same lines are read out of the whole chat */ quiet?: boolean }) {
  return lines.map((m) => {
    const key = keyOf(m)
    if (m.isSystem) return <div key={key} className="mm wp8-sys" aria-hidden={quiet}><span>{m.text}</span></div>
    const mine = m.username === me
    const sticker = getChatSticker(m.sticker)
    return (
      <div key={key} className={`mm ${mine ? 'mine' : ''} ${m.quick ? 'ms' : ''}`} aria-hidden={quiet}>
        <b>{mine ? 'Ty' : m.displayName || m.username}</b>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small sticker from /public or a data: SVG */}
        {sticker ? <img className="wp8-stk" src={chatStickerSrc(sticker.id) ?? ''} alt={sticker.label} width={44} height={44} /> : <span>{m.text}</span>}
      </div>
    )
  })
}

/** The field of the dock. */
function Say({ send }: { send: (text: string) => void }) {
  const [text, setText] = useState('')
  const go = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    send(text.trim())
    setText('')
  }
  return (
    <form className="msend" onSubmit={go}>
      <input id="wp8-say" type="text" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()} maxLength={200} placeholder="Napisz coś… (C)" aria-label="Wiadomość do pokoju" autoComplete="off" />
      <button type="submit" data-sfx="none" aria-label="Wyślij">›</button>
    </form>
  )
}

/** The whole chat: from the bottom on a phone, over the dock on a computer. */
function Whole({ people, onClose, children }: { people: number; onClose: () => void; children: ReactNode }) {
  const ref = useDialog(onClose)
  return (
    <div ref={ref} className="msheet wp8-chat" role="dialog" aria-label="Czat pokoju">
      <div className="msheeth"><b>Czat pokoju</b><small>{people} {plural(people, 'osoba', 'osoby', 'osób')} w pokoju</small><button type="button" className="xbtn" data-sfx="close" aria-label="Zamknij czat" onClick={onClose} style={{ position: 'static', marginLeft: 'auto' }}>X</button></div>
      <div className="wp8-chatin">{children}</div>
    </div>
  )
}
