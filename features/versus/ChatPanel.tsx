'use client'

import { useEffect, useRef, useState } from 'react'
import { ggIcon } from '@/lib/ggAssets'
import { CYAN, LIME, ORANGE, PINK, PURPLE, YELLOW } from '@/features/versus/versusTheme'
import type { ChatMsg } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Chat Panel ────────────────────────────────────────────────────────────────

export function ChatPanel({ messages, onSend, username, onClose, canChat = true }: { messages: ChatMsg[]; onSend: (text: string) => void; username: string; onClose?: () => void; canChat?: boolean }) {
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  function send() {
    if (!input.trim() || !canChat) return
    onSend(input.trim())
    setInput('')
  }

  const grouped: { sender: string; msgs: ChatMsg[]; isOwn: boolean; isSystem: boolean }[] = []
  for (const msg of messages) {
    const last = grouped[grouped.length - 1]
    const isOwn = msg.username === username
    const isSystem = !!msg.isSystem
    if (last && last.sender === msg.username && !isSystem && !last.isSystem) {
      last.msgs.push(msg)
    } else {
      grouped.push({ sender: msg.username, msgs: [msg], isOwn, isSystem })
    }
  }

  const NICK_COLOURS = [CYAN, YELLOW, LIME, PURPLE, ORANGE]

  return (
    <div className="flex h-full flex-col bg-[var(--gg-card)]">
      <div className="gg-panel-head shrink-0">
        <span className="flex items-center gap-2">
          <img src={ggIcon('hexbtn', 'chat-a')} alt="" aria-hidden draggable={false} className="w-7" />
          <span className="font-num text-[13px] tracking-[2px] text-white">CZAT</span>
        </span>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Zamknij czat"
            className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">
        {grouped.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-2.5 py-8 opacity-70">
            <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden draggable={false} className="w-12" />
            <span className="gg-meta">Napisz coś pierwszy!</span>
          </div>
        )}
        {grouped.map((g, gi) => (
          g.isSystem ? (
            <p key={gi} className="m-0 font-mono text-[11px] text-[var(--gg-meta)]">{g.msgs[0].text}</p>
          ) : (
            <div key={gi} className={`flex flex-col gap-0.5 ${g.isOwn ? 'items-end' : 'items-start'}`}>
              <span
                className="font-mono text-[10px] font-bold tracking-[1px]"
                style={{ color: g.isOwn ? PINK : NICK_COLOURS[gi % NICK_COLOURS.length] }}
              >
                {g.sender}
              </span>
              {g.msgs.map((m, mi) => (
                <div
                  key={mi}
                  className={`max-w-[220px] break-words font-ui text-[13px] leading-relaxed ${
                    g.isOwn
                      ? '-rotate-[0.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1.5 text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]'
                      : 'text-[var(--gg-ink)]'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
          )
        ))}
        <div ref={endRef} />
      </div>
      {canChat ? (
        <div className="flex shrink-0 gap-2 border-t-[3px] border-[var(--gg-edge)] p-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder="Napisz wiadomość…"
            aria-label="Wiadomość na czacie"
            maxLength={200}
            className="min-w-0 flex-1 border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[13px] text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
          />
          <button
            onClick={send}
            aria-label="Wyślij"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform duration-150 hover:translate-x-[3px]"
          >
            <img
              src={ggIcon('ui', 'arrow-right')}
              alt=""
              aria-hidden
              draggable={false}
              className="block w-9"
              style={{ filter: 'var(--gg-inkart) drop-shadow(2px 3px 0 var(--gg-shadow))' }}
            />
          </button>
        </div>
      ) : (
        <div className="shrink-0 border-t-[3px] border-[var(--gg-edge)] px-3 py-3 text-center">
          <span className="gg-meta">Goście nie mogą pisać na czacie</span>
        </div>
      )}
    </div>
  )
}
