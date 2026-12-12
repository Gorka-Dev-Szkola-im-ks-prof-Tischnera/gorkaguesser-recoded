'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ggIcon } from '@/lib/ggAssets'
import { GGIcon } from '@/components/gg'
import { PlayerChip } from '@/components/player'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { CHAT_STICKERS, CHAT_STICKERS_LIVE, chatStickerSrc, getChatSticker } from '@/lib/chatStickers'
import {
  CHAT_QUICK,
  CHAT_QUICK_KEYS,
  CHAT_REACTIONS,
  CHAT_REACTION_KEYS,
  type ChatQuickKey,
  type ChatReactionKey,
} from '@/lib/versusChat'
import type { ChatReactions } from '@/lib/versusTypes'
import { CYAN, LIME, ORANGE, PURPLE, YELLOW } from '@/features/versus/versusTheme'
import { getVersusSocket, useVersusSession } from '@/features/versus/versusSocket'
import { attachChatListeners, pullChatHistory, useVersusChat } from '@/features/versus/chatStore'
import type { ChatMsg } from '@/features/versus/versusTypes'
import './chat.css'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art and
   the stickers are served straight from /public (or inline SVG) at fixed
   sizes; the optimiser would add a request per glyph for no benefit. */

// ── Chat Panel ────────────────────────────────────────────────────────────────

const ACCENTS = [CYAN, YELLOW, LIME, PURPLE, ORANGE]

/**
 * A player keeps one accent for the whole conversation (the rule on the left
 * of their lines). Only an accent, never the name's colour: a name with a
 * nickname style draws its own, and a plain one stays in ink for contrast.
 */
function accentOf(username: string) {
  let h = 0
  for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) | 0
  return ACCENTS[Math.abs(h) % ACCENTS.length]
}

/** A sticker's own small tilt, stable per message. */
function tiltOf(id: string) {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 17 + id.charCodeAt(i)) | 0
  return `${(Math.abs(h) % 9) - 4}deg`
}

const hhmm = (ts: number) => new Date(ts).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })

const NO_REACTIONS: ChatReactions = {}

const keyOf = (m: ChatMsg) => m.id ?? `sys-${m.timestamp}-${m.text}`

/** Lines from one sender closer than this stay in one group. */
const GROUP_GAP_MS = 3 * 60_000
/** How near the bottom still counts as "at the bottom", in px. */
const STICK_PX = 40

const META = 'font-mono text-[11px] font-bold uppercase tracking-[1px]'
const ROW_BTN =
  'gg-press flex min-h-11 flex-none cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'

interface Group {
  key: string
  sender: string
  label: string
  isOwn: boolean
  isSystem: boolean
  look: ChatMsg
  msgs: ChatMsg[]
}

export function ChatPanel({
  messages,
  onSend,
  username,
  onClose,
  canChat = true,
  hiddenUsers,
}: {
  messages: ChatMsg[]
  onSend: (text: string) => void
  username: string
  onClose?: () => void
  canChat?: boolean
  /** Players this viewer muted on their own device: their lines are left out, history included. */
  hiddenUsers?: ReadonlySet<string>
}) {
  const [input, setInput] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [confirmReport, setConfirmReport] = useState<string | null>(null)
  const [reporting, setReporting] = useState(false)
  const [stickersOpen, setStickersOpen] = useState(false)
  const [owned, setOwned] = useState<string[] | null>(null)
  const [stickerError, setStickerError] = useState(false)
  const [atBottom, setAtBottom] = useState(true)
  const [leftAtKey, setLeftAtKey] = useState<string | null>(null)

  const listRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)
  const actionsRef = useRef<HTMLDivElement>(null)

  const roomCode = useVersusSession((s) => s.roomCode)
  const historyRoom = useVersusChat((s) => s.roomCode)
  const history = useVersusChat((s) => s.history)
  const reactions = useVersusChat((s) => s.reactions)

  // History and reactions live on the shared socket; pull the room's last
  // lines on mount and whenever the seat moves to another room.
  useEffect(() => {
    const socket = getVersusSocket()
    attachChatListeners(socket)
    if (roomCode) pullChatHistory(socket, roomCode)
  }, [roomCode])

  // The server's history, then the live lines the page collected, one copy
  // of each by id, in time order (system lines made here slot in by time).
  const { merged, historyIds } = useMemo(() => {
    const hist = historyRoom !== null && historyRoom === roomCode ? history : []
    const ids = new Set<string>()
    const all: ChatMsg[] = []
    for (const m of hist) {
      if (m.id) ids.add(m.id)
      all.push(m)
    }
    const seen = new Set(ids)
    for (const m of messages) {
      if (m.id) {
        if (seen.has(m.id)) continue
        seen.add(m.id)
      }
      all.push(m)
    }
    const ordered = all
      .map((m, i) => [m, i] as const)
      .sort((a, b) => a[0].timestamp - b[0].timestamp || a[1] - b[1])
      .map(([m]) => m)
      .filter((m) => m.isSystem || !hiddenUsers?.has(m.username))
    return { merged: ordered, historyIds: ids }
  }, [history, historyRoom, roomCode, messages, hiddenUsers])

  const groups = useMemo(() => {
    const out: Group[] = []
    for (const msg of merged) {
      const last = out[out.length - 1]
      const isSystem = !!msg.isSystem
      const prev = last?.msgs[last.msgs.length - 1]
      if (last && !isSystem && !last.isSystem && last.sender === msg.username && prev && msg.timestamp - prev.timestamp < GROUP_GAP_MS) {
        last.msgs.push(msg)
      } else {
        out.push({
          key: keyOf(msg),
          sender: msg.username,
          label: msg.displayName || msg.username,
          isOwn: msg.username === username,
          isSystem,
          look: msg,
          msgs: [msg],
        })
      }
    }
    return out
  }, [merged, username])

  const last = merged[merged.length - 1]
  const lastKey = last ? keyOf(last) : ''
  const lastOwn = !!last && !last.isSystem && last.username === username

  // Stick to the bottom while the reader is there, and always after their
  // own line. Instant, not smooth: a smooth scroll would report "left the
  // bottom" halfway and the next line would not follow.
  const shownLastRef = useRef('')
  useLayoutEffect(() => {
    const el = listRef.current
    if (!el) return
    const newLine = shownLastRef.current !== lastKey
    shownLastRef.current = lastKey
    if (stickRef.current || (newLine && lastOwn)) el.scrollTop = el.scrollHeight
  }, [lastKey, lastOwn, reactions])

  // An opened action row is pulled into view if it fell below the fold.
  useLayoutEffect(() => {
    actionsRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeId, confirmReport])

  function onScroll() {
    const el = listRef.current
    if (!el) return
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_PX
    if (bottom === stickRef.current) return
    stickRef.current = bottom
    setAtBottom(bottom)
    if (!bottom) setLeftAtKey(lastKey)
  }

  function jumpDown() {
    const el = listRef.current
    if (!el) return
    stickRef.current = true
    el.scrollTop = el.scrollHeight
    setAtBottom(true)
  }

  // Lines that came in while the reader was scrolled up.
  const unseen = useMemo(() => {
    if (atBottom || leftAtKey === null) return 0
    const at = merged.findIndex((m) => keyOf(m) === leftAtKey)
    if (at < 0) return 0
    return merged.slice(at + 1).filter((m) => !m.isSystem).length
  }, [atBottom, leftAtKey, merged])

  // ── Sending ───────────────────────────────────────────────────────────────

  function send() {
    const text = input.trim()
    if (!text || !canChat) return
    stickRef.current = true
    onSend(text)
    setInput('')
  }

  function sendQuick(key: ChatQuickKey) {
    if (!canChat) return
    stickRef.current = true
    getVersusSocket().emit('send_chat', { quick: key })
  }

  function sendSticker(id: string) {
    if (!canChat) return
    stickRef.current = true
    getVersusSocket().emit('send_chat', { sticker: id })
    setStickersOpen(false)
  }

  function toggleStickers() {
    const next = !stickersOpen
    setStickersOpen(next)
    if (next && owned === null) {
      setStickerError(false)
      fetch('/api/profile/stickers', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: { owned?: unknown }) => setOwned(Array.isArray(d.owned) ? d.owned.filter((x): x is string => typeof x === 'string') : []))
        .catch(() => setStickerError(true))
    }
  }

  function react(id: string, reaction: ChatReactionKey) {
    if (!canChat) return
    getVersusSocket().emit('chat_react', { id, reaction })
  }

  function toggleActions(id: string) {
    setConfirmReport(null)
    setActiveId((cur) => (cur === id ? null : id))
  }

  function report(id: string) {
    if (reporting) return
    setReporting(true)
    getVersusSocket().timeout(8000).emit('chat_report', { id }, (err, res) => {
      setReporting(false)
      setConfirmReport(null)
      setActiveId(null)
      if (err || !res) return toast.error('Nie udało się wysłać zgłoszenia')
      if (!res.ok) return toast.error(res.error)
      toast.success(res.already ? 'Zgłoszenie na tego gracza już czeka' : 'Zgłoszone. Moderator to sprawdzi.')
    })
  }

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
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          onScroll={onScroll}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setActiveId(null)
              setConfirmReport(null)
            }
          }}
          role="log"
          aria-live="polite"
          aria-label="Wiadomości na czacie"
          className="absolute inset-0 flex flex-col gap-3 overflow-y-auto overscroll-contain p-3.5"
        >
          {groups.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-2.5 py-8 opacity-70">
              <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden draggable={false} className="w-12" />
              <span className="gg-meta">Napisz coś pierwszy!</span>
            </div>
          )}

          {groups.map((g) =>
            g.isSystem ? (
              <p key={g.key} className="m-0 font-mono text-[11px] text-[var(--gg-meta)]">
                {g.msgs[0].text}
              </p>
            ) : (
              <div key={g.key} className={`flex flex-col gap-1 ${g.isOwn ? 'items-end' : 'items-start'}`}>
                {g.isOwn ? (
                  <span className={`${META} text-[var(--gg-meta)]`}>
                    Ty · <time dateTime={new Date(g.msgs[0].timestamp).toISOString()}>{hhmm(g.msgs[0].timestamp)}</time>
                  </span>
                ) : (
                  <span className="flex min-w-0 max-w-full items-center gap-2" title={g.label !== g.sender ? g.sender : undefined}>
                    <PlayerChip
                      player={{
                        username: g.sender,
                        displayName: g.label,
                        avatarUrl: g.look.avatarUrl ?? null,
                        cosmetics: cosmeticsFromSeat(g.look),
                      }}
                      size="sm"
                      avatarSize={22}
                      href={null}
                      className="min-w-0"
                    />
                    <time
                      dateTime={new Date(g.msgs[0].timestamp).toISOString()}
                      className="flex-none font-mono text-[11px] text-[var(--gg-meta)]"
                    >
                      {hhmm(g.msgs[0].timestamp)}
                    </time>
                  </span>
                )}

                {g.msgs.map((m) => {
                  const id = m.id ?? null
                  const fresh = id !== null && !historyIds.has(id)
                  const lineReactions = (id !== null ? reactions[id] : undefined) ?? m.reactions ?? NO_REACTIONS
                  const canAct = canChat && id !== null
                  const open = id !== null && activeId === id
                  return (
                    <div key={keyOf(m)} className={`flex max-w-full flex-col gap-1 ${g.isOwn ? 'items-end' : 'items-start'}`}>
                      <LineBody
                        m={m}
                        own={g.isOwn}
                        accent={accentOf(g.sender)}
                        fresh={fresh}
                        open={open}
                        onToggle={canAct && id ? () => toggleActions(id) : undefined}
                      />
                      <ReactionChips
                        reactions={lineReactions}
                        me={username}
                        onReact={canAct && id ? (k) => react(id, k) : undefined}
                      />
                      {open && id && (
                        <div ref={actionsRef} className="flex max-w-full flex-col gap-1.5">
                          <div role="group" aria-label="Reakcje" className="flex flex-wrap items-center gap-1.5">
                            {CHAT_REACTION_KEYS.map((k) => {
                              const mine = (lineReactions[k] ?? []).includes(username)
                              return (
                                <button
                                  key={k}
                                  type="button"
                                  aria-pressed={mine}
                                  aria-label={CHAT_REACTIONS[k].label}
                                  title={CHAT_REACTIONS[k].label}
                                  onClick={() => react(id, k)}
                                  className={`${ROW_BTN} w-11 ${mine ? 'border-[var(--gg-pink)] bg-[var(--gg-pink)]/15' : ''}`}
                                >
                                  <GGIcon group={CHAT_REACTIONS[k].icon.group} name={CHAT_REACTIONS[k].icon.name} size={24} />
                                </button>
                              )
                            })}
                            {!g.isOwn && confirmReport !== id && (
                              <button
                                type="button"
                                onClick={() => setConfirmReport(id)}
                                className={`${ROW_BTN} px-3 ${META} text-[var(--gg-pink)]`}
                              >
                                Zgłoś
                              </button>
                            )}
                          </div>
                          {confirmReport === id && (
                            <div className="flex flex-wrap items-center gap-2 border-2 border-dashed border-[var(--gg-pink)] bg-[var(--gg-paper)] px-2.5 py-2">
                              <span className="font-ui text-[13px] text-[var(--gg-ink)]">Zgłosić tę wiadomość moderatorom?</span>
                              <span className="flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={reporting}
                                  onClick={() => report(id)}
                                  className={`${ROW_BTN} bg-[var(--gg-pink)] px-3 ${META} text-white`}
                                >
                                  {reporting ? 'Wysyłam…' : 'Zgłoś'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmReport(null)}
                                  className={`${ROW_BTN} px-3 ${META}`}
                                >
                                  Anuluj
                                </button>
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ),
          )}
        </div>

        {!atBottom && unseen > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <button
              type="button"
              onClick={jumpDown}
              className="gg-chat-pill gg-press pointer-events-auto flex min-h-11 cursor-pointer items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-shadow)]"
            >
              Nowe wiadomości
              <span className="border-2 border-white/80 px-1.5 font-num text-[11px] leading-[16px]">{unseen}</span>
              <span aria-hidden>↓</span>
            </button>
          </div>
        )}
      </div>

      {canChat ? (
        <div className="shrink-0 border-t-[3px] border-[var(--gg-edge)]">
          {stickersOpen && CHAT_STICKERS_LIVE && (
            <StickerTray owned={owned} error={stickerError} onPick={sendSticker} />
          )}
          <div className="gg-chat-strip flex gap-1.5 overflow-x-auto px-3 pt-2.5" role="group" aria-label="Szybkie odpowiedzi">
            {CHAT_QUICK_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => sendQuick(k)}
                className={`${ROW_BTN} px-3 font-ui text-[13px] font-bold`}
              >
                {CHAT_QUICK[k]}
              </button>
            ))}
          </div>
          <div className="flex gap-2 p-3">
            {CHAT_STICKERS_LIVE && (
              <button
                type="button"
                onClick={toggleStickers}
                aria-expanded={stickersOpen}
                aria-label={stickersOpen ? 'Schowaj naklejki' : 'Naklejki'}
                className={`gg-press flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center border-2 p-0 ${
                  stickersOpen ? 'border-[var(--gg-pink)] bg-[var(--gg-pink)]/15' : 'border-[var(--gg-edge)] bg-[var(--gg-paper)]'
                }`}
              >
                <img src={chatStickerSrc('gg') ?? ''} alt="" aria-hidden draggable={false} width={30} height={30} className="block -rotate-6" />
              </button>
            )}
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && send()}
              onFocus={() => setStickersOpen(false)}
              placeholder="Napisz wiadomość…"
              aria-label="Wiadomość na czacie"
              maxLength={200}
              className="min-h-11 min-w-0 flex-1 border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[13px] text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
            />
            <button
              type="button"
              onClick={send}
              aria-label="Wyślij"
              className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform duration-150 hover:translate-x-[3px]"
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
        </div>
      ) : (
        <div className="shrink-0 border-t-[3px] border-[var(--gg-edge)] px-3 py-3 text-center">
          <span className="gg-meta">Goście nie mogą pisać na czacie</span>
        </div>
      )}
    </div>
  )
}

// ── One line: typed text, a quick line or a sticker ─────────────────────────

function LineBody({
  m,
  own,
  accent,
  fresh,
  open,
  onToggle,
}: {
  m: ChatMsg
  own: boolean
  accent: string
  fresh: boolean
  open: boolean
  /** Opens the reactions and report row. Absent for guests and system lines. */
  onToggle?: () => void
}) {
  const sticker = m.sticker ? getChatSticker(m.sticker) : null
  const src = sticker ? chatStickerSrc(sticker.id) : null

  let body: ReactNode
  let shell: string
  if (sticker && src) {
    body = (
      <img
        src={src}
        alt={`Naklejka: ${sticker.label}`}
        width={88}
        height={88}
        draggable={false}
        className={`block ${fresh ? 'gg-chat-slap' : ''}`}
        style={{ '--gg-chat-tilt': tiltOf(m.id ?? m.text), rotate: 'var(--gg-chat-tilt)' } as CSSProperties}
      />
    )
    shell = 'p-1'
  } else if (m.quick) {
    body = (
      <span className="inline-block -rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1 font-num text-[13px] uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
        {m.text}
      </span>
    )
    shell = 'py-1'
  } else {
    body = m.text
    shell = own
      ? 'min-h-11 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-2 shadow-[2px_2px_0_var(--gg-shadow)]'
      : 'min-h-11 border-2 border-l-[5px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-2.5 py-2'
  }

  const cls = `max-w-[240px] break-words text-left font-ui text-[13px] leading-relaxed text-[var(--gg-ink)] ${shell} ${
    fresh && !sticker ? 'gg-chat-pop' : ''
  } ${open ? 'outline-2 outline-offset-2 outline-dashed outline-[var(--gg-pink)]' : ''}`
  const style = !own && !sticker && !m.quick ? { borderLeftColor: accent } : undefined

  if (!onToggle) {
    return (
      <div className={cls} style={style}>
        {body}
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      title="Reakcje i zgłoszenie"
      className={`${cls} block cursor-pointer ${sticker || m.quick ? 'min-h-11 border-0 bg-transparent' : ''}`}
      style={style}
    >
      {body}
    </button>
  )
}

// ── Reaction counts under a line ────────────────────────────────────────────

function ReactionChips({
  reactions,
  me,
  onReact,
}: {
  reactions: ChatReactions
  me: string
  onReact?: (key: ChatReactionKey) => void
}) {
  const shown = CHAT_REACTION_KEYS.filter((k) => (reactions[k]?.length ?? 0) > 0)
  if (shown.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5 py-0.5">
      {shown.map((k) => {
        const users = reactions[k] ?? []
        const mine = users.includes(me)
        const def = CHAT_REACTIONS[k]
        return (
          <button
            key={k}
            type="button"
            disabled={!onReact}
            aria-pressed={mine}
            aria-label={`${def.label}: ${users.length}`}
            title={users.join(', ')}
            onClick={() => onReact?.(k)}
            className={`gg-chat-hit flex h-[30px] cursor-pointer items-center gap-1 border-2 px-1.5 disabled:cursor-default ${
              mine ? 'border-[var(--gg-pink)] bg-[var(--gg-pink)]/15' : 'border-[var(--gg-edge)] bg-[var(--gg-paper)]'
            }`}
          >
            <GGIcon group={def.icon.group} name={def.icon.name} size={18} />
            <span className="font-num text-[12px] leading-none text-[var(--gg-ink)]">{users.length}</span>
          </button>
        )
      })}
    </div>
  )
}

// ── Sticker picker ──────────────────────────────────────────────────────────

function StickerTray({
  owned,
  error,
  onPick,
}: {
  owned: string[] | null
  error: boolean
  onPick: (id: string) => void
}) {
  const have = new Set(owned ?? [])
  // Owned first (catalog order within each group): the grid scrolls after two
  // rows, and an owned sticker parked under ten locked ones reads as missing.
  const list = [...CHAT_STICKERS].sort((a, b) => Number(have.has(b.id)) - Number(have.has(a.id)))
  return (
    <div className="border-b-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={`${META} text-[var(--gg-meta)]`}>
          {owned === null && !error ? 'Ładuję naklejki…' : error ? 'Nie udało się wczytać naklejek' : `Twoje naklejki: ${have.size}`}
        </span>
        <Link
          href="/shop"
          className={`flex min-h-11 items-center ${META} text-[var(--gg-pink)] underline decoration-2 underline-offset-4`}
        >
          Więcej w sklepie
        </Link>
      </div>
      <div className="grid max-h-[176px] grid-cols-4 gap-1.5 overflow-y-auto">
        {list.map((s) => {
          const mine = have.has(s.id)
          return (
            <button
              key={s.id}
              type="button"
              disabled={!mine}
              onClick={() => onPick(s.id)}
              aria-label={mine ? `Wyślij naklejkę ${s.label}` : `${s.label}: do kupienia w sklepie`}
              title={mine ? s.label : `${s.label} (w sklepie)`}
              className="gg-press flex aspect-square min-h-11 cursor-pointer items-center justify-center border-2 border-transparent bg-transparent p-0.5 hover:border-[var(--gg-edge)] disabled:cursor-not-allowed"
            >
              <img
                src={chatStickerSrc(s.id) ?? ''}
                alt=""
                aria-hidden
                draggable={false}
                width={56}
                height={56}
                className={`block ${mine ? '' : 'opacity-35 grayscale'}`}
              />
            </button>
          )
        })}
      </div>
      {owned !== null && have.size === 0 && (
        <p className="m-0 mt-2 font-ui text-[13px] text-[var(--gg-muted)]">
          Nie masz jeszcze naklejek. Kupisz je w sklepie, a wpadają też z przepustki sezonowej.
        </p>
      )}
    </div>
  )
}
