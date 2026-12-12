/*
 * The versus room chat: typed lines, quick lines, stickers, reactions,
 * reports and the short history a (re)joining player gets.
 *
 * Everything here is in memory and per room. The log hangs off the room
 * object in a WeakMap, so it goes when the room does and costs nothing to
 * clean up. It keeps the last CHAT_HISTORY_MAX lines, each with the sender's
 * account id (never sent to clients; a report needs it) and its reactions.
 *
 * Database reads, against a pool of three:
 *   - the moderator mute, at most once a minute per socket (unchanged),
 *   - sticker ownership, one read per player per STICKER_CACHE_MS,
 *   - a report: one lookup and one insert, rate-limited per account.
 * A typed line, a quick line and a reaction never touch the database.
 */
import { prisma } from '@/lib/prisma'
import { seatLook } from '@/lib/playerCosmetics'
import { CHAT_STICKERS_LIVE, STICKER_CATEGORY, getChatSticker } from '@/lib/chatStickers'
import {
  CHAT_HISTORY_MAX,
  CHAT_QUICK,
  CHAT_REACTIONS_PER_USER,
  isChatQuickKey,
  isChatReactionKey,
} from '@/lib/versusChat'
import type { ChatMessage, ChatReactions, ChatReportResult } from '@/lib/versusTypes'
import { io, type VersusSocket } from './io'
import { rooms } from './roomState'
import { blockedBetween } from './presenceStore'
import { maskProfanity, sanitizeChat } from './sanitize'
import type { PlayerState, RoomData } from './types'

// ── Limits ──────────────────────────────────────────────────────────────────

/** How stale the cached moderator mute may get before a send re-reads it. */
const MUTE_RECHECK_MS = 60_000
/** Every kind of line together: 3 per 3 s, as before stickers existed. */
const LINE_WINDOW_MS = 3_000
const LINE_MAX = 3
/** Stickers on top of that: 2 per 10 s, a picture fills more of the panel. */
const STICKER_WINDOW_MS = 10_000
const STICKER_MAX = 2
/** Reactions: 8 toggles per 5 s. */
const REACT_WINDOW_MS = 5_000
const REACT_MAX = 8
/** Reports: 3 per 10 minutes per account. */
const REPORT_WINDOW_MS = 10 * 60_000
const REPORT_MAX = 3
/** How long a player's owned-sticker set is trusted before a re-read. */
const STICKER_CACHE_MS = 60_000
/** A miss is re-checked sooner: the player may have just bought it. */
const STICKER_MISS_RECHECK_MS = 5_000
/** Report details cap (the /api/reports limit). */
const REPORT_DETAILS_MAX = 1000

// ── Per-room log ────────────────────────────────────────────────────────────

interface LogEntry {
  msg: ChatMessage
  /** The sender's account; a report is filed against it. */
  senderUserId: number | null
  reactions: Map<string, Set<string>>
  /** Reactor username -> account, so a viewer never sees a blocked player's reaction. */
  reactorIds: Map<string, number>
}

interface ChatLog {
  entries: LogEntry[]
  seq: number
}

const logs = new WeakMap<RoomData, ChatLog>()

function logFor(room: RoomData): ChatLog {
  let log = logs.get(room)
  if (!log) {
    log = { entries: [], seq: 0 }
    logs.set(room, log)
  }
  return log
}

/**
 * The reactions on a line as `viewerId` may see them: a reactor the viewer
 * blocked, or who blocked the viewer, is left out (their lines are, too).
 */
function reactionsOf(entry: LogEntry, viewerId?: number | null): ChatReactions {
  const out: ChatReactions = {}
  for (const [key, users] of entry.reactions) {
    const shown = Array.from(users).filter((u) => {
      const id = entry.reactorIds.get(u)
      return !viewerId || !id || id === viewerId || !blockedBetween(viewerId, id)
    })
    if (shown.length > 0) out[key] = shown
  }
  return out
}

/**
 * A line's reactions to everyone in the room: one broadcast, plus a filtered
 * copy to each seat that has a block (either way) with one of the reactors.
 */
function emitReactions(code: string, room: RoomData, entry: LogEntry): void {
  const reactors = new Set(entry.reactorIds.values())
  const own: string[] = []
  for (const [socketId, p] of room.players) {
    if (p.bot || !p.userId) continue
    let hit = false
    for (const r of reactors) if (r !== p.userId && blockedBetween(p.userId, r)) { hit = true; break }
    if (!hit) continue
    own.push(socketId)
    io!.to(socketId).emit('chat_reactions', { id: entry.msg.id, reactions: reactionsOf(entry, p.userId) })
  }
  const all = { id: entry.msg.id, reactions: reactionsOf(entry) }
  if (own.length > 0) io!.to(code).except(own).emit('chat_reactions', all)
  else io!.to(code).emit('chat_reactions', all)
}

/**
 * The lines this room replays, oldest first. Lines from a player the host
 * muted are left out, as their live lines are, and so are lines from anyone
 * the viewer blocked or who blocked the viewer (`viewerId`, when given).
 */
export function chatHistory(room: RoomData, viewerId?: number | null): ChatMessage[] {
  const log = logs.get(room)
  if (!log) return []
  return log.entries
    .filter((e) => !room.mutedUsernames.has(e.msg.username))
    .filter((e) => !viewerId || !e.senderUserId || !blockedBetween(viewerId, e.senderUserId))
    .map((e) => ({ ...e.msg, reactions: reactionsOf(e, viewerId) }))
}

/** Send the room's history to one socket: after a join, a rejoin or a sync. */
export function emitChatHistory(socket: VersusSocket, room: RoomData): void {
  socket.emit('chat_history', { roomCode: room.code, messages: chatHistory(room, socket.data.userId as number | undefined) })
}

/**
 * Seats in the room that must not get this sender's line: a block either way
 * (lib/friends.ts; the presence store holds every connected player's
 * blocks). Returned as socket ids, for `io.to(code).except(ids)`.
 */
function blockedSeats(room: RoomData, senderUserId: number | null | undefined): string[] {
  if (!senderUserId) return []
  const out: string[] = []
  for (const [socketId, p] of room.players) {
    if (p.userId && p.userId !== senderUserId && blockedBetween(senderUserId, p.userId)) out.push(socketId)
  }
  return out
}

// ── Per-account counters ────────────────────────────────────────────────────

/*
 * Keyed by account (or socket for the odd seat without one), so a second tab
 * does not double the allowance. Swept now and then; an entry is a few
 * numbers.
 */
const hitLog = new Map<string, number[]>()
let lastSweep = 0

function sweepHits(now: number): void {
  if (now - lastSweep < 60_000) return
  lastSweep = now
  for (const [key, times] of hitLog) {
    if (times.length === 0 || now - times[times.length - 1] > REPORT_WINDOW_MS) hitLog.delete(key)
  }
}

/** Record a hit and say whether it is inside the limit. */
function allow(key: string, windowMs: number, max: number, now: number): boolean {
  sweepHits(now)
  const times = (hitLog.get(key) ?? []).filter((t) => now - t < windowMs)
  if (times.length >= max) {
    hitLog.set(key, times)
    return false
  }
  times.push(now)
  hitLog.set(key, times)
  return true
}

function who(socket: VersusSocket): string {
  const userId = socket.data.userId as number | undefined
  return userId ? `u${userId}` : `s${socket.id}`
}

// ── Moderator mute ──────────────────────────────────────────────────────────

/**
 * Is this account under a moderator's chat mute (User.mutedUntil)?
 *
 * The handshake loads the value (socket/auth.ts). It is re-read at most once
 * a minute while the player chats, so a mute set during a match still lands
 * without a DB read per message against a pool of three.
 */
async function chatMutedUntil(socket: VersusSocket): Promise<number | null> {
  const now = Date.now()
  const userId = socket.data.userId as number | undefined
  if (userId && (socket.data.muteCheckedAt === undefined || now - socket.data.muteCheckedAt > MUTE_RECHECK_MS)) {
    socket.data.muteCheckedAt = now
    try {
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { mutedUntil: true } })
      socket.data.mutedUntil = u?.mutedUntil ? u.mutedUntil.getTime() : null
    } catch { /* keep the last known value */ }
  }
  const until = (socket.data.mutedUntil as number | null | undefined) ?? null
  return until !== null && until > now ? until : null
}

// ── Sticker ownership ───────────────────────────────────────────────────────

const ownedStickers = new Map<number, { ids: Set<string>; at: number }>()

/**
 * Does this account own the sticker? A sticker is a ShopItem of category
 * 'sticker' with that `stickerId`, in the player's inventory. The whole set
 * is read in one query and cached; a miss re-reads after a few seconds, so a
 * sticker bought mid-match works almost at once.
 */
async function ownsSticker(userId: number, stickerId: string): Promise<boolean> {
  const now = Date.now()
  const cached = ownedStickers.get(userId)
  if (cached && now - cached.at < STICKER_CACHE_MS) {
    if (cached.ids.has(stickerId)) return true
    if (now - cached.at < STICKER_MISS_RECHECK_MS) return false
  }
  const rows = await prisma.userInventory.findMany({
    where: { userId, quantity: { gt: 0 }, item: { category: STICKER_CATEGORY, stickerId: { not: null } } },
    select: { item: { select: { stickerId: true } } },
  })
  const ids = new Set(rows.map((r) => r.item.stickerId).filter((s): s is string => Boolean(s)))
  ownedStickers.set(userId, { ids, at: now })
  if (ownedStickers.size > 2000) {
    for (const [id, v] of ownedStickers) if (now - v.at > STICKER_CACHE_MS) ownedStickers.delete(id)
  }
  return ids.has(stickerId)
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const isGuest = (username: string) => /#guest$/.test(username)

/** The seat this socket chats from, or null. */
function seatOf(socket: VersusSocket): { code: string; room: RoomData; player: PlayerState } | null {
  const code = socket.data.roomCode as string | undefined
  if (!code) return null
  const room = rooms.get(code)
  const player = room?.players.get(socket.id)
  if (!room || !player) return null
  return { code, room, player }
}

/** What the client sent, as one of the three kinds of line, or null. */
function readPayload(raw: unknown):
  | { kind: 'text'; text: string }
  | { kind: 'quick'; key: keyof typeof CHAT_QUICK }
  | { kind: 'sticker'; id: string }
  | null {
  if (typeof raw === 'string') return { kind: 'text', text: raw }
  if (!raw || typeof raw !== 'object') return null
  const p = raw as { text?: unknown; sticker?: unknown; quick?: unknown }
  if (p.sticker !== undefined) return typeof p.sticker === 'string' ? { kind: 'sticker', id: p.sticker } : null
  if (p.quick !== undefined) return isChatQuickKey(p.quick) ? { kind: 'quick', key: p.quick } : null
  if (typeof p.text === 'string') return { kind: 'text', text: p.text }
  return null
}

function clip(text: string, max: number): string {
  const chars = Array.from(text)
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : text
}

// ── Handlers ────────────────────────────────────────────────────────────────

export function registerChatHandlers(socket: VersusSocket): void {
  // ── A line: typed, quick or a sticker ─────────────────────────────────────

  socket.on('send_chat', async (raw: unknown) => {
    const seat = seatOf(socket)
    if (!seat) return
    const { code, room, player } = seat
    if (room.mutedUsernames.has(player.username)) return
    if (isGuest(player.username) || player.bot) return

    const payload = readPayload(raw)
    if (!payload) return

    const now = Date.now()
    // The original per-socket window, kept so a reconnect does not reset it,
    // and the same window per account across tabs.
    const stamps = ((socket.data.chatTimestamps as number[] | undefined) ?? []).filter((t) => now - t < LINE_WINDOW_MS)
    if (stamps.length >= LINE_MAX || !allow(`line:${who(socket)}`, LINE_WINDOW_MS, LINE_MAX, now)) {
      socket.data.chatTimestamps = stamps
      socket.emit('chat_rejected', { reason: 'rate_limited' })
      return
    }
    stamps.push(now)
    socket.data.chatTimestamps = stamps

    let text: string
    let sticker: string | null = null
    let quick: string | null = null
    if (payload.kind === 'text') {
      text = maskProfanity(sanitizeChat(payload.text))
      if (!text) return
    } else if (payload.kind === 'quick') {
      quick = payload.key
      text = CHAT_QUICK[payload.key]
    } else {
      const def = getChatSticker(payload.id)
      if (!CHAT_STICKERS_LIVE || !def || !player.userId) return
      if (!allow(`sticker:${who(socket)}`, STICKER_WINDOW_MS, STICKER_MAX, now)) {
        socket.emit('chat_rejected', { reason: 'rate_limited' })
        return
      }
      let owned = false
      try {
        owned = await ownsSticker(player.userId, def.id)
      } catch (e) {
        console.error('[chat] sticker check failed', e)
      }
      // Not owned: silently dropped. The picker only offers owned ones, so
      // this is a stale client or a forged event.
      if (!owned) return
      sticker = def.id
      text = def.label
    }

    const mutedUntil = await chatMutedUntil(socket)
    if (mutedUntil !== null) {
      socket.emit('chat_rejected', { reason: 'muted', until: mutedUntil })
      return
    }
    // The seat may have moved on during the awaits above.
    if (socket.data.roomCode !== code || rooms.get(code) !== room || room.players.get(socket.id) !== player) return

    // The sender's look rides on the line, read off the seat: the seat was
    // filled from lib/cosmetics.ts when the player sat down, so chat costs no
    // database read. The guess pin is left off: a chat line never draws it.
    const { frameEffect, title, titleIcon, titleEffect, nameEffect, fontName } = seatLook(player)
    const log = logFor(room)
    log.seq += 1
    const msg: ChatMessage = {
      id: `${now.toString(36)}-${log.seq}`,
      username: player.username,
      displayName: player.displayName || player.username,
      text,
      timestamp: now,
      avatarUrl: player.avatarUrl ?? null,
      frameEffect, title, titleIcon, titleEffect, nameEffect, fontName,
      sticker,
      quick,
    }
    log.entries.push({ msg, senderUserId: player.userId ?? null, reactions: new Map(), reactorIds: new Map() })
    if (log.entries.length > CHAT_HISTORY_MAX) log.entries.splice(0, log.entries.length - CHAT_HISTORY_MAX)
    // A block either way: the line never reaches that seat.
    const skip = blockedSeats(room, player.userId)
    if (skip.length > 0) io!.to(code).except(skip).emit('chat_message', msg)
    else io!.to(code).emit('chat_message', msg)
  })

  // ── Reactions ─────────────────────────────────────────────────────────────

  socket.on('chat_react', async (data: unknown) => {
    const seat = seatOf(socket)
    if (!seat) return
    const { code, room, player } = seat
    if (isGuest(player.username) || player.bot || !player.userId) return
    if (room.mutedUsernames.has(player.username)) return
    const id = (data as { id?: unknown } | null)?.id
    const reaction = (data as { reaction?: unknown } | null)?.reaction
    if (typeof id !== 'string' || !isChatReactionKey(reaction)) return
    const entry = logs.get(room)?.entries.find((e) => e.msg.id === id)
    if (!entry) return
    // A line the reactor cannot see (a block either way) takes no reaction.
    if (entry.senderUserId && blockedBetween(player.userId, entry.senderUserId)) return
    if (!allow(`react:${who(socket)}`, REACT_WINDOW_MS, REACT_MAX, Date.now())) return
    if ((await chatMutedUntil(socket)) !== null) return
    if (socket.data.roomCode !== code || rooms.get(code) !== room) return

    const users = entry.reactions.get(reaction) ?? new Set<string>()
    if (users.has(player.username)) {
      users.delete(player.username)
    } else {
      let mine = 0
      for (const set of entry.reactions.values()) if (set.has(player.username)) mine += 1
      if (mine >= CHAT_REACTIONS_PER_USER) return
      users.add(player.username)
    }
    entry.reactions.set(reaction, users)
    // Still reacting anywhere on the line: keep the account, else forget it.
    let still = false
    for (const set of entry.reactions.values()) if (set.has(player.username)) { still = true; break }
    if (still) entry.reactorIds.set(player.username, player.userId)
    else entry.reactorIds.delete(player.username)
    emitReactions(code, room, entry)
  })

  // ── Report a line ─────────────────────────────────────────────────────────

  socket.on('chat_report', async (data: unknown, cb: unknown) => {
    const ack = typeof cb === 'function' ? (cb as (r: ChatReportResult) => void) : () => {}
    const seat = seatOf(socket)
    if (!seat) return ack({ ok: false, error: 'Nie jesteś w tym pokoju' })
    const { code, room, player } = seat
    const reporterId = socket.data.userId as number | undefined
    if (!reporterId || isGuest(player.username)) return ack({ ok: false, error: 'Zaloguj się, żeby zgłaszać' })
    const id = (data as { id?: unknown } | null)?.id
    if (typeof id !== 'string') return ack({ ok: false, error: 'Nie ma takiej wiadomości' })
    const log = logs.get(room)
    const index = log ? log.entries.findIndex((e) => e.msg.id === id) : -1
    const entry = index >= 0 ? log!.entries[index] : undefined
    if (!entry || !entry.senderUserId) return ack({ ok: false, error: 'Tej wiadomości już nie ma' })
    if (entry.senderUserId === reporterId) return ack({ ok: false, error: 'Nie możesz zgłosić siebie' })
    if (!allow(`report:${reporterId}`, REPORT_WINDOW_MS, REPORT_MAX, Date.now())) {
      return ack({ ok: false, error: 'Za dużo zgłoszeń. Spróbuj za kilka minut.' })
    }

    const line = (e: LogEntry) =>
      `${e.msg.displayName || e.msg.username}: ${e.msg.sticker ? `[naklejka ${e.msg.text}]` : e.msg.text}`
    const before = log!.entries.slice(Math.max(0, index - 2), index).map(line)
    const details = clip(
      `Czat, pokój ${code}. Wiadomość: ${line(entry)}` +
        (before.length > 0 ? `. Wcześniej: ${before.join(' / ')}` : ''),
      REPORT_DETAILS_MAX,
    )

    try {
      const existing = await prisma.report.findFirst({
        where: { reporterId, reportedId: entry.senderUserId, status: 'pending' },
        select: { id: true },
      })
      if (existing) return ack({ ok: true, already: true })
      await prisma.report.create({
        data: { reporterId, reportedId: entry.senderUserId, reason: 'chat', details },
      })
      ack({ ok: true })
    } catch (e) {
      console.error('[chat_report] failed', e)
      ack({ ok: false, error: 'Nie udało się wysłać zgłoszenia' })
    }
  })

  // ── Pull the history ──────────────────────────────────────────────────────

  socket.on('chat_sync', (cb: unknown) => {
    if (typeof cb !== 'function') return
    const seat = seatOf(socket)
    ;(cb as (m: ChatMessage[] | null) => void)(seat ? chatHistory(seat.room, socket.data.userId as number | undefined) : null)
  })
}
