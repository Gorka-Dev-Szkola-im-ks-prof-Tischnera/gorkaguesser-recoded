/**
 * Versus power-ups as data: what each one does, where it is allowed, how it
 * is earned, and the Polish copy for all of it.
 *
 * Shared by the server (lib/socket/powerUps.ts decides who earns what and
 * validates every use) and the client (features/versus/PowerUpTray.tsx).
 * Pure: no React, no Prisma, safe to import anywhere.
 *
 * Versus only, for now (PLAN.md, approved decision 6). Solo has none.
 *
 * ── Which mode allows which ─────────────────────────────────────────────────
 *
 *   Power-up             Allowed where
 *   +15 s                every mode with a round clock, except Blitz (its
 *                        fixed 20 s clock is the whole mode) and rooms with
 *                        no time limit (nothing to extend)
 *   Podpowiedź piętra    every mode
 *   Zawężenie            every mode
 *   Tarcza               the HP modes only: Utrata HP and Pojedynek
 *   Czysty obraz         any mode, when the room plays at least one modifier
 *                        it can take away (CLEAR_VIEW_MODIFIERS)
 *
 * A room hands out only what it allows, so nobody holds a dead power-up.
 * Rated bot matches never have power-ups; quick match starts with them off.
 *
 * ── Earning ─────────────────────────────────────────────────────────────────
 *
 * Checked once per round, after it is scored, for every person still in the
 * match (never a bot, never a seat whose account switched them off):
 *   - a round of GREAT_ROUND_SCORE (400) points or more, or
 *   - STREAK_ROUNDS (2) rounds in a row at STREAK_SCORE (300) or more, or
 *   - the comeback charge: COMEBACK_ROUNDS (2) rounds finished in last place.
 * At most one per round. A seat holding POWER_UP_MAX_HELD (2) earns nothing
 * more until it uses one. Nothing is earned off the last round.
 */

import type { ModifierKey } from '@/lib/gameSettings'
import { ggIcon } from '@/lib/ggAssets'
import {
  POWER_UP_KEYS,
  isGamemode,
  type Gamemode,
  type PowerUpGrantReason,
  type PowerUpKey,
  type RoomSettings,
} from '@/lib/versusTypes'

export interface PowerUpDef {
  key: PowerUpKey
  /** Name on the slot and the stamp. */
  label: string
  /** Two or three words under the name. */
  short: string
  /** The whole effect in one Polish sentence. */
  desc: string
  /** Die-cut icon art (public/gg/icons). */
  icon: string
  /** Sticker colour, and the ink that reads on it. */
  color: string
  ink: string
}

export const POWER_UPS: Record<PowerUpKey, PowerUpDef> = {
  extra_time: {
    key: 'extra_time',
    label: '+15 s',
    short: 'Więcej czasu',
    desc: 'Dostajesz 15 sekund więcej na tę rundę. Pozostali grają na zwykłym zegarze.',
    icon: ggIcon('fun', 'hourglass'),
    color: 'var(--gg-yellow)',
    ink: '#141118',
  },
  floor_hint: {
    key: 'floor_hint',
    label: 'Podpowiedź piętra',
    short: 'Które piętro',
    desc: 'Pokazuje, na którym piętrze jest cel tej rundy.',
    icon: ggIcon('ui', 'arrow-up'),
    color: 'var(--gg-cyan)',
    ink: '#141118',
  },
  narrow: {
    key: 'narrow',
    label: 'Zawężenie',
    short: 'Koło na mapie',
    desc: 'Rysuje na mapie koło, w którym na pewno jest cel. Piętra nie zdradza.',
    icon: ggIcon('fun', 'target'),
    color: 'var(--gg-pink)',
    ink: '#ffffff',
  },
  shield: {
    key: 'shield',
    label: 'Tarcza',
    short: 'Blok na HP',
    desc: 'Następna utrata HP (próg albo cios w pojedynku) nic ci nie zabierze.',
    icon: ggIcon('ui', 'shield'),
    color: 'var(--gg-lime)',
    ink: '#141118',
  },
  clear_view: {
    key: 'clear_view',
    label: 'Czysty obraz',
    short: 'Bez efektów',
    desc: 'Zdejmuje modyfikatory obrazu z twojej panoramy do końca rundy.',
    icon: ggIcon('nature', 'sun'),
    color: 'var(--gg-orange)',
    ink: '#141118',
  },
}

export const POWER_UP_ORDER: readonly PowerUpKey[] = POWER_UP_KEYS

/* ── Earning ─────────────────────────────────────────────────────────────── */

export const GREAT_ROUND_SCORE = 400
export const STREAK_SCORE = 300
export const STREAK_ROUNDS = 2
export const COMEBACK_ROUNDS = 2

export const GRANT_REASON_TEXT: Record<PowerUpGrantReason, string> = {
  great_round: `${GREAT_ROUND_SCORE}+ pkt w rundzie`,
  streak: `${STREAK_ROUNDS} rundy z rzędu po ${STREAK_SCORE}+`,
  comeback: 'Na odrobienie strat',
}

/** The earning rules as three short lines, for the lobby and the tray's help. */
export const EARN_RULES: readonly string[] = [
  `${GREAT_ROUND_SCORE}+ pkt w jednej rundzie`,
  `${STREAK_ROUNDS} rundy z rzędu po ${STREAK_SCORE}+ pkt`,
  `${COMEBACK_ROUNDS} razy na ostatnim miejscu`,
]

/* ── Zawężenie ───────────────────────────────────────────────────────────── */

/** The circle's radius in plan pixels (25 px = 1 m, so 12 m). */
export const NARROW_RADIUS_PX = 300
/** How far the circle's centre may sit from the answer, as a share of the radius. */
export const NARROW_MAX_OFFSET = 0.8

/* ── Czysty obraz ────────────────────────────────────────────────────────── */

/**
 * The modifiers Czysty obraz takes off the panorama: everything that changes
 * the picture. Precyzja stays, because it is scoring, not an image effect.
 */
export const CLEAR_VIEW_MODIFIERS: readonly ModifierKey[] = [
  'pixelated',
  'grayscale',
  'fog_of_war',
  'inverted',
  'cropped_view',
  'zoomed_in',
  'mirror',
]

/** The modifiers this seat's panorama keeps under Czysty obraz. */
export function clearViewModifiers(modifiers: readonly ModifierKey[]): ModifierKey[] {
  return modifiers.filter((m) => !CLEAR_VIEW_MODIFIERS.includes(m))
}

/* ── Where they are allowed ──────────────────────────────────────────────── */

/** HP modes, where Tarcza has something to block. */
const HP_MODES: readonly Gamemode[] = ['health_loss', 'duel']

/**
 * Whether one power-up makes sense in a mode at all, settings aside. The
 * room-level answer (time limit, modifiers, the switch) is `allowedPowerUps`.
 */
export function powerUpFitsMode(key: PowerUpKey, gamemode: Gamemode): boolean {
  switch (key) {
    case 'extra_time':
      return gamemode !== 'blitz'
    case 'shield':
      return HP_MODES.includes(gamemode)
    default:
      return true
  }
}

/**
 * The power-ups a room hands out and accepts: none with the switch off,
 * else the ones that fit its mode and settings.
 */
export function allowedPowerUps(
  settings: Pick<RoomSettings, 'gamemode' | 'timePerRound' | 'modifiers' | 'powerUps'>,
): PowerUpKey[] {
  if (!settings.powerUps) return []
  const gamemode: Gamemode = isGamemode(settings.gamemode) ? settings.gamemode : 'standard'
  return POWER_UP_ORDER.filter((key) => {
    if (!powerUpFitsMode(key, gamemode)) return false
    if (key === 'extra_time') return settings.timePerRound > 0
    if (key === 'clear_view') return settings.modifiers.some((m) => CLEAR_VIEW_MODIFIERS.includes(m))
    return true
  })
}

/** Why a power-up cannot be used, from the server's refusal codes. Polish. */
export const POWER_UP_REFUSALS = {
  off: 'Power-upy są w tym pokoju wyłączone.',
  optedOut: 'Masz power-upy wyłączone w Ustawieniach.',
  notPlaying: 'Power-upa używa się w trakcie rundy.',
  notHeld: 'Nie masz tego power-upa.',
  notAllowed: 'Ten power-up nie działa w tym trybie.',
  usedThisRound: 'W jednej rundzie możesz użyć jednego power-upa.',
  guessed: 'Po strzale ten power-up nic już nie da.',
  eliminated: 'Jesteś poza grą.',
  timeUp: 'Czas tej rundy już minął.',
  shieldArmed: 'Tarcza już czeka na cios.',
  failed: 'Nie udało się, spróbuj jeszcze raz.',
} as const
