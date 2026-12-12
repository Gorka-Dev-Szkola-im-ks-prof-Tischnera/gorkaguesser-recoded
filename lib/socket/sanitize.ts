import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { containsProfanity } from '@/lib/profanity'
import {
  DEFAULT_START_HP,
  GAMEMODES,
  MAX_START_HP,
  MIN_START_HP,
  isEliminationMode,
  isGamemode,
  type RoomSettings,
} from '@/lib/versusTypes'

// ── Constants ──────────────────────────────────────────────────────────────────

/** Every mode the server plays (lib/versusTypes.ts GAMEMODES). */
export const VALID_GAMEMODES = GAMEMODES
export const VALID_RESTRICTIONS = ['none', 'no_zoom', 'no_move', 'no_move_no_zoom'] as const
export const VALID_MODIFIERS = new Set(Object.keys(MODIFIERS))

export const MAX_CHAT_LENGTH = 200
export const MAX_ROUND_SETTING = 20
export const MIN_TIME_PER_ROUND = 10
export const MAX_TIME_PER_ROUND = 300

// ── Chat ───────────────────────────────────────────────────────────────────────

/*
 * C0/C1 control characters, plus the bidi overrides and isolates that can
 * flip the visual order of a line ("RLO" spoofing). Newlines go too: a chat
 * line is one line. Zero-width joiners stay, emoji sequences need them.
 */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g

/**
 * Clean a chat line for the wire.
 *
 * No HTML-entity escaping here: the client renders `text` as a React text
 * node, which escapes on its own. Encoding it on the server as well is what
 * turned "<3" into "&lt;3" and "R&D" into "R&amp;D" on screen.
 */
export function sanitizeChat(raw: unknown): string {
  const text = String(raw ?? '')
    .replace(CONTROL_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // Slice by code point so an emoji at the cut is not left as half a pair.
  return Array.from(text).slice(0, MAX_CHAT_LENGTH).join('').trim()
}

/**
 * Mask whole words that `containsProfanity` (lib/profanity.ts, the same list
 * registration and renames use) flags: first letter kept, the rest starred.
 */
export function maskProfanity(text: string): string {
  return text.replace(/\S+/gu, (word) => {
    if (!containsProfanity(word)) return word
    const chars = Array.from(word)
    return chars[0] + '*'.repeat(Math.max(1, chars.length - 1))
  })
}

// ── Settings ───────────────────────────────────────────────────────────────────

function toFiniteNumber(raw: unknown): number | null {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN
  return Number.isFinite(n) ? n : null
}

export function sanitizeGamemode(raw: unknown): RoomSettings['gamemode'] {
  return isGamemode(raw) ? raw : 'standard'
}

export function sanitizeRestriction(raw: unknown): RoomSettings['restriction'] {
  return (VALID_RESTRICTIONS as readonly string[]).includes(String(raw)) ? raw as RoomSettings['restriction'] : 'none'
}

export function sanitizeModifiers(raw: unknown): ModifierKey[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return (raw as unknown[]).filter((m): m is ModifierKey => {
    if (typeof m !== 'string' || !VALID_MODIFIERS.has(m) || seen.has(m)) return false
    seen.add(m)
    return true
  })
}

/**
 * Seconds per round: 0 (no limit) or 10-300.
 *
 * `Math.max(0, x)` alone let NaN through as "no timeout", so the round hung
 * until everyone guessed, and anything over 2^31 ms overflowed setTimeout and
 * resolved the round the instant it started.
 */
export function sanitizeTimePerRound(raw: unknown, fallback = 60): number {
  const n = toFiniteNumber(raw)
  if (n === null) return fallback
  const s = Math.round(n)
  if (s <= 0) return 0
  return Math.min(MAX_TIME_PER_ROUND, Math.max(MIN_TIME_PER_ROUND, s))
}

/**
 * Round count for a mode. `standard` plays exactly this many (1-20); the
 * elimination modes treat it as a cap, where 0 means "until one is left".
 */
export function sanitizeRounds(raw: unknown, gamemode: RoomSettings['gamemode'], fallback = ROUNDS_PER_GAME): number {
  const n = toFiniteNumber(raw)
  const min = isEliminationMode(gamemode) ? 0 : 1
  if (n === null) return Math.max(min, fallback)
  return Math.min(MAX_ROUND_SETTING, Math.max(min, Math.round(n)))
}

export function sanitizeMaxPlayers(raw: unknown, fallback = 4): number {
  const n = toFiniteNumber(raw)
  return Math.min(16, Math.max(2, Math.round(n ?? fallback)))
}

export function sanitizeStartHp(raw: unknown, fallback = DEFAULT_START_HP): number {
  const n = toFiniteNumber(raw)
  if (n === null) return fallback
  return Math.min(MAX_START_HP, Math.max(MIN_START_HP, Math.round(n / 50) * 50))
}

export function sanitizeGuessStressPercent(raw: unknown, fallback = 25): number {
  const n = toFiniteNumber(raw)
  if (n === null) return fallback
  return Math.min(75, Math.max(5, Math.round(n)))
}

/** A room name: one line, 32 characters, no control characters. */
export function sanitizeRoomName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const clean = Array.from(raw.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim()).slice(0, 32).join('').trim()
  if (!clean || containsProfanity(clean)) return fallback
  return clean
}

// ── Utilities ──────────────────────────────────────────────────────────────────

export function sanitizeUsername(raw: unknown): string {
  return String(raw ?? '').replace(/[<>"'&]/g, '').trim().slice(0, 32) || 'Gracz'
}

export function isValidCoord(v: unknown): v is number {
  return typeof v === 'number' && isFinite(v) && v >= 0 && v <= 5000
}

export function fisherYates<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
