import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import type { RoomSettings } from '@/lib/versusTypes'

// ── Constants ──────────────────────────────────────────────────────────────────

export const VALID_GAMEMODES = ['standard', 'health_loss', 'best_score'] as const
export const VALID_RESTRICTIONS = ['none', 'no_zoom', 'no_move', 'no_move_no_zoom'] as const
export const VALID_MODIFIERS = new Set(Object.keys(MODIFIERS))

export function sanitizeChat(raw: unknown): string {
  return String(raw ?? '').replace(/[<>&"'`]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c] ?? c)).trim().slice(0, 200)
}

export function sanitizeGamemode(raw: unknown): RoomSettings['gamemode'] {
  return (VALID_GAMEMODES as readonly string[]).includes(String(raw)) ? raw as RoomSettings['gamemode'] : 'standard'
}

export function sanitizeRestriction(raw: unknown): RoomSettings['restriction'] {
  return (VALID_RESTRICTIONS as readonly string[]).includes(String(raw)) ? raw as RoomSettings['restriction'] : 'none'
}

export function sanitizeModifiers(raw: unknown): ModifierKey[] {
  if (!Array.isArray(raw)) return []
  return (raw as unknown[]).filter((m): m is ModifierKey => typeof m === 'string' && VALID_MODIFIERS.has(m))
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
