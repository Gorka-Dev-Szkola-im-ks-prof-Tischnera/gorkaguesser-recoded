/**
 * Game keyboard shortcuts: the one table that the game screens (solo, guest,
 * versus), the in-game help overlay (`?`) and the /dostepnosc page all read.
 *
 * A plain module on purpose: no React and no 'use client', so a server
 * component can import the real table and render it. The listener lives in
 * features/game/useGameHotkeys.ts.
 *
 * Matching rules (see `matchGameHotkey`):
 *   - Ctrl, Cmd and Alt combinations are never game keys. That also leaves
 *     AltGr alone, which Polish keyboards use for ą, ę, ł and friends.
 *   - Letters (M mapa, N następna, R reset, W A S D) match the character, so
 *     they follow the layout; W A S D must, because the panorama viewer reads
 *     them by character too (features/game/PanoramaViewer.tsx). Q and E (the
 *     versus power-ups) match the physical key, so they stay under the left hand.
 *   - Shift+Tab is never taken: it always moves focus backwards.
 */

export type GameHotkeyAction =
  | 'toggleMap'
  | 'guess'
  | 'floor'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomReset'
  | 'rotate'
  | 'resetView'
  | 'next'
  | 'powerUp1'
  | 'powerUp2'
  | 'chat'
  | 'close'
  | 'help'

export type GameHotkeyGroup = 'Mapa' | 'Panorama' | 'Runda' | 'Pomoc'

export interface GameHotkeyDef {
  action: GameHotkeyAction
  /** Key caps as the player sees them, in the order they are listed. */
  caps: readonly string[]
  /** What the key does, in Polish, as one short line. */
  label: string
  group: GameHotkeyGroup
  /** A short qualifier shown after the label. */
  note?: string
  /** Listed for discoverability but does nothing yet. */
  reserved?: boolean
}

export const GAME_HOTKEY_GROUPS: readonly GameHotkeyGroup[] = ['Mapa', 'Panorama', 'Runda', 'Pomoc']

export const GAME_HOTKEYS: readonly GameHotkeyDef[] = [
  {
    action: 'toggleMap',
    caps: ['M', 'Tab'],
    label: 'Otwórz lub schowaj mapę',
    group: 'Mapa',
    note: 'Tab, gdy nic nie jest zaznaczone',
  },
  { action: 'floor', caps: ['1', '2', '3', '4', '5'], label: 'Pokaż piętro na mapie', group: 'Mapa' },
  { action: 'zoomIn', caps: ['+'], label: 'Przybliż mapę (przy zamkniętej: panoramę)', group: 'Mapa' },
  { action: 'zoomOut', caps: ['-'], label: 'Oddal mapę (przy zamkniętej: panoramę)', group: 'Mapa' },
  { action: 'zoomReset', caps: ['0'], label: 'Pokaż cały budynek', group: 'Mapa' },
  { action: 'rotate', caps: ['←', '↑', '→', '↓', 'W', 'A', 'S', 'D'], label: 'Obracaj panoramę', group: 'Panorama' },
  { action: 'resetView', caps: ['R'], label: 'Wróć do widoku startowego', group: 'Panorama' },
  { action: 'guess', caps: ['Spacja', 'Enter'], label: 'Zgadnij, gdy pinezka stoi na mapie', group: 'Runda' },
  { action: 'next', caps: ['N'], label: 'Następna runda', group: 'Runda', note: 'solo i gra bez konta' },
  { action: 'powerUp1', caps: ['Q'], label: 'Użyj pierwszego power-upa', group: 'Runda', note: 'Versus, gdy pokój ma power-upy' },
  { action: 'powerUp2', caps: ['E'], label: 'Użyj drugiego power-upa', group: 'Runda', note: 'Versus, gdy pokój ma power-upy' },
  { action: 'chat', caps: ['C'], label: 'Pisz na czacie', group: 'Runda', note: 'Versus' },
  { action: 'close', caps: ['Esc'], label: 'Zamknij mapę albo okno', group: 'Pomoc' },
  { action: 'help', caps: ['?'], label: 'Pokaż listę klawiszy', group: 'Pomoc' },
]

/** The caps for one action, for the key hints printed on buttons. */
export function hotkeyCaps(action: GameHotkeyAction): readonly string[] {
  return GAME_HOTKEYS.find((h) => h.action === action)?.caps ?? []
}

export type RotateDirection = 'left' | 'right' | 'up' | 'down'

export interface GameHotkeyMatch {
  action: GameHotkeyAction
  /** 1 to 5, for `floor`. */
  floor?: number
  /** For `rotate`. */
  direction?: RotateDirection
}

/** The slice of a KeyboardEvent the matcher reads, so it can be unit-checked. */
export interface HotkeyEventLike {
  key: string
  code?: string
  shiftKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
}

const FLOOR_CODES: Record<string, number> = {
  Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5,
  Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4, Numpad5: 5,
}

const ROTATE_BY_LETTER: Record<string, RotateDirection> = {
  w: 'up', a: 'left', s: 'down', d: 'right',
}

const ROTATE_BY_KEY: Record<string, RotateDirection> = {
  ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
}

/**
 * Which game action a key press means, or null. Pure: the focus and dialog
 * guards live in the hook, which knows about the document.
 */
export function matchGameHotkey(e: HotkeyEventLike): GameHotkeyMatch | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  const key = e.key
  const code = e.code ?? ''
  const lower = key.length === 1 ? key.toLowerCase() : key

  if (key === 'Tab') return e.shiftKey ? null : { action: 'toggleMap' }
  if (key === 'Escape') return { action: 'close' }
  if (key === '?') return { action: 'help' }
  if (key === ' ' || code === 'Space' || key === 'Enter' || code === 'NumpadEnter') return { action: 'guess' }

  if (key === '+' || key === '=' || code === 'NumpadAdd') return { action: 'zoomIn' }
  if (key === '-' || key === '_' || code === 'NumpadSubtract') return { action: 'zoomOut' }
  if (key === '0' || code === 'Digit0' || code === 'Numpad0') return { action: 'zoomReset' }

  const floorFromKey = /^[1-5]$/.test(key) ? Number(key) : undefined
  const floor = floorFromKey ?? FLOOR_CODES[code]
  if (floor) return { action: 'floor', floor }

  if (ROTATE_BY_KEY[key]) return { action: 'rotate', direction: ROTATE_BY_KEY[key] }
  if (ROTATE_BY_LETTER[lower]) return { action: 'rotate', direction: ROTATE_BY_LETTER[lower] }
  if (code === 'KeyQ') return { action: 'powerUp1' }
  if (code === 'KeyE') return { action: 'powerUp2' }

  if (lower === 'm') return { action: 'toggleMap' }
  if (lower === 'n') return { action: 'next' }
  if (lower === 'r') return { action: 'resetView' }
  return null
}
