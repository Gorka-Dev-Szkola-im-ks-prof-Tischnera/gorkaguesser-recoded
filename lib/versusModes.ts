/**
 * The versus modes as data: who can play them, which settings they take,
 * what they pay, and how to explain them in one line.
 *
 * Shared by the server (sanitising settings, lobby start rules, gem bonus)
 * and the client (the mode cards in CreateRoomModal, the lobby header, the
 * results copy), so the two can never disagree about what a mode is. Pure:
 * no React, no Prisma, safe to import anywhere.
 *
 * The scoring itself (how a round is scored, who goes out, who wins) is a
 * strategy per mode in lib/socket/modes/<mode>.ts, registered in
 * lib/socket/modes/index.ts.
 */

import {
  DEFAULT_START_HP,
  GAMEMODES,
  isGamemode,
  type CoopLevel,
  type Gamemode,
  type QuickMatchMode,
  type RoomSettings,
} from '@/lib/versusTypes'

/** A setting a mode shows in the create/edit form. */
export type ModeSetting =
  | 'players'
  | 'rounds'
  | 'roundCap'
  | 'startHp'
  | 'time'
  | 'coopLevel'
  | 'guessStress'

export interface ModeRules {
  key: Gamemode
  /** The mode's name on cards, chips and the podium. */
  label: string
  /** Two or three words for the card under the name. */
  short: string
  /** The whole rule in one Polish sentence or two. */
  rule: string
  /** Seats needed to start, a bot seat included. */
  minPlayers: number
  /** Most seats a room may set (`maxPlayers`), a bot seat excluded. */
  maxPlayers: number
  /** Playable as a rated 1v1 against a roster bot. */
  botMatch: boolean
  /** Offered in quick match. */
  quickMatch: boolean
  /** Seats play in classes (`class_teams`). */
  teams: boolean
  /** All humans against one roster bot (`coop`). */
  coop: boolean
  /** `rounds` is a cap (0 = none) and the match runs to the last seat. */
  roundsAreCap: boolean
  /** Seats have HP bars. */
  hp: boolean
  /** Round length is fixed by the mode, in seconds. */
  fixedTime?: number
  /** Extra gems, in percent of the base. */
  gemBonus: number
  /** The bonus goes to the winners only (team modes). */
  gemBonusWinnersOnly: boolean
  /** The settings the form shows for this mode, in order. */
  settings: ModeSetting[]
  defaults: Pick<RoomSettings, 'rounds' | 'timePerRound' | 'maxPlayers' | 'startHp'>
}

const STANDARD_DEFAULTS = { rounds: 5, timePerRound: 60, maxPlayers: 10, startHp: DEFAULT_START_HP }

export const MODE_RULES: Record<Gamemode, ModeRules> = {
  standard: {
    key: 'standard',
    label: 'Klasyk',
    short: 'Suma punktów',
    rule: 'Wszyscy grają każdą rundę, wygrywa najwyższa suma punktów.',
    minPlayers: 2,
    maxPlayers: 16,
    botMatch: true,
    quickMatch: true,
    teams: false,
    coop: false,
    roundsAreCap: false,
    hp: false,
    gemBonus: 0,
    gemBonusWinnersOnly: false,
    settings: ['players', 'rounds', 'time', 'guessStress'],
    defaults: STANDARD_DEFAULTS,
  },
  health_loss: {
    key: 'health_loss',
    label: 'Utrata HP',
    short: 'Próg co rundę',
    rule: 'Wynik poniżej progu rundy zabiera brakujące punkty z HP, a próg rośnie co rundę. Wygrywa ostatni z HP.',
    minPlayers: 2,
    maxPlayers: 16,
    botMatch: false,
    quickMatch: false,
    teams: false,
    coop: false,
    roundsAreCap: true,
    hp: true,
    gemBonus: 25,
    gemBonusWinnersOnly: false,
    settings: ['players', 'roundCap', 'startHp', 'time', 'guessStress'],
    defaults: { ...STANDARD_DEFAULTS, rounds: 10 },
  },
  best_score: {
    key: 'best_score',
    label: 'Najlepszy wynik',
    short: 'Eliminacja po rundzie',
    rule: 'Po każdej rundzie odpada najsłabszy wynik. Wygrywa ostatni w grze.',
    minPlayers: 2,
    maxPlayers: 16,
    botMatch: false,
    quickMatch: false,
    teams: false,
    coop: false,
    roundsAreCap: true,
    hp: false,
    gemBonus: 20,
    gemBonusWinnersOnly: false,
    settings: ['players', 'roundCap', 'time', 'guessStress'],
    defaults: { ...STANDARD_DEFAULTS, rounds: 0 },
  },
  duel: {
    key: 'duel',
    label: 'Pojedynek',
    short: '1 na 1 na HP',
    rule: 'Jeden na jednego, każdy zaczyna z 1000 HP. Słabszy w rundzie traci różnicę punktów, od 4. rundy razy rosnący mnożnik.',
    minPlayers: 2,
    maxPlayers: 2,
    botMatch: true,
    quickMatch: false,
    teams: false,
    coop: false,
    roundsAreCap: true,
    hp: true,
    gemBonus: 20,
    gemBonusWinnersOnly: false,
    settings: ['roundCap', 'startHp', 'time', 'guessStress'],
    defaults: { rounds: 0, timePerRound: 60, maxPlayers: 2, startHp: DEFAULT_START_HP },
  },
  blitz: {
    key: 'blitz',
    label: 'Blitz',
    short: '20 s, liczy się tempo',
    rule: 'Rundy po 20 sekund. Im szybciej strzelisz, tym więcej zostaje: wynik razy od 0,5 do 1 według czasu.',
    minPlayers: 2,
    maxPlayers: 16,
    botMatch: false,
    quickMatch: true,
    teams: false,
    coop: false,
    roundsAreCap: false,
    hp: false,
    fixedTime: 20,
    gemBonus: 10,
    gemBonusWinnersOnly: false,
    settings: ['players', 'rounds'],
    defaults: { ...STANDARD_DEFAULTS, timePerRound: 20 },
  },
  class_teams: {
    key: 'class_teams',
    label: 'Klasa na klasę',
    short: 'Drużyny klasowe',
    rule: 'Grasz za swoją klasę. W każdej rundzie liczy się średnia klasy, wygrywa klasa z większą sumą.',
    minPlayers: 2,
    maxPlayers: 16,
    botMatch: false,
    quickMatch: false,
    teams: true,
    coop: false,
    roundsAreCap: false,
    hp: false,
    gemBonus: 25,
    gemBonusWinnersOnly: true,
    settings: ['players', 'rounds', 'time', 'guessStress'],
    defaults: STANDARD_DEFAULTS,
  },
  coop: {
    key: 'coop',
    label: 'Razem na Węglarza',
    short: 'Drużyna kontra bot',
    rule: 'Wszyscy razem przeciw Węglarzowi. W każdej rundzie średnia drużyny staje do jego wyniku, wygrywa większa suma.',
    // Two people and the bot: one person against a bot is a bot match.
    minPlayers: 3,
    maxPlayers: 8,
    botMatch: false,
    quickMatch: false,
    teams: false,
    coop: true,
    roundsAreCap: false,
    hp: false,
    gemBonus: 30,
    gemBonusWinnersOnly: true,
    settings: ['players', 'coopLevel', 'rounds', 'time', 'guessStress'],
    defaults: { ...STANDARD_DEFAULTS, maxPlayers: 6 },
  },
  sudden_death: {
    key: 'sudden_death',
    label: 'Nagła śmierć',
    short: 'Złe piętro odpada',
    rule: 'Złe piętro albo brak strzału i odpadasz, dalej oglądasz jako widz. Wygrywa ostatni w grze.',
    minPlayers: 2,
    maxPlayers: 16,
    botMatch: false,
    quickMatch: false,
    teams: false,
    coop: false,
    roundsAreCap: true,
    hp: false,
    gemBonus: 25,
    gemBonusWinnersOnly: false,
    settings: ['players', 'roundCap', 'time', 'guessStress'],
    defaults: { ...STANDARD_DEFAULTS, rounds: 10 },
  },
}

/** Modes in the order the picker shows them. */
export const MODE_ORDER: readonly Gamemode[] = GAMEMODES

export function modeRules(gamemode: unknown): ModeRules {
  return isGamemode(gamemode) ? MODE_RULES[gamemode] : MODE_RULES.standard
}

/** The rule line with the room's own numbers in it (start HP). */
export function modeRule(gamemode: Gamemode, settings?: Partial<RoomSettings>): string {
  const rules = MODE_RULES[gamemode]
  const hp = settings?.startHp
  if (gamemode === 'duel' && hp && hp !== DEFAULT_START_HP) {
    return rules.rule.replace('1000 HP', `${hp} HP`)
  }
  return rules.rule
}

export const QUICK_MATCH_MODES: readonly QuickMatchMode[] = ['standard', 'blitz']

export function sanitizeQuickMatchMode(raw: unknown): QuickMatchMode {
  return raw === 'blitz' ? 'blitz' : 'standard'
}

/** Seats the room may hold: in `coop` Węglarz takes one on top of `maxPlayers`. */
export function seatLimit(settings: Pick<RoomSettings, 'gamemode' | 'maxPlayers'>): number {
  return settings.maxPlayers + (MODE_RULES[settings.gamemode]?.coop ? 1 : 0)
}

/* ── Pojedynek ────────────────────────────────────────────────────────────── */

/** Damage multiplier: 1.0 in rounds 1-3, then +0.5 every two rounds (4-5: 1.5, 6-7: 2.0, ...). */
export function duelMultiplier(round: number): number {
  if (round < 4) return 1
  return 1 + 0.5 * (Math.floor((round - 4) / 2) + 1)
}

/** "1", "1,5", "2": the duel multiplier as the HUD prints it. */
export function formatMultiplier(m: number): string {
  return Number.isInteger(m) ? String(m) : m.toFixed(1).replace('.', ',')
}

/* ── Blitz ────────────────────────────────────────────────────────────────── */

/** The speed factor: 1 for an instant guess, 0.5 at the buzzer. */
export function blitzFactor(timeLeftMs: number, roundMs: number): number {
  if (roundMs <= 0) return 1
  const share = Math.min(1, Math.max(0, timeLeftMs / roundMs))
  return 0.5 + 0.5 * share
}

/** "0,85" for the factor, Polish decimal comma. */
export function formatFactor(f: number): string {
  return f.toFixed(2).replace('.', ',')
}

/* ── Razem na Węglarza ────────────────────────────────────────────────────── */

export const COOP_LEVELS: Record<CoopLevel, { label: string; hint: string }> = {
  easy: { label: 'Na luzie', hint: 'Węglarz często pudłuje. Dobre na rozgrzewkę.' },
  normal: { label: 'Normalnie', hint: 'Mniej więcej tyle, co solidny gracz. Wygrywa zgrana drużyna.' },
  hard: { label: 'O 7:00', hint: 'Prawdziwy Węglarz z drabinki botów. Prawie nie pudłuje.' },
}

export const COOP_LEVEL_ORDER: readonly CoopLevel[] = ['easy', 'normal', 'hard']

export function sanitizeCoopLevel(raw: unknown, fallback: CoopLevel = 'normal'): CoopLevel {
  return raw === 'easy' || raw === 'normal' || raw === 'hard' ? raw : fallback
}

/* ── Klasa na klasę ───────────────────────────────────────────────────────── */

/** The longest class label a seat can play for ("3TL"). */
export const TEAM_MAX_CHARS = 6

/**
 * A class label as teams compare it: trimmed, spaces and dashes dropped,
 * upper case, letters and digits only. "2b" and " 2 B" are the same class.
 * Returns null for anything that is not a plausible class.
 */
export function normalizeTeam(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const clean = raw.normalize('NFC').replace(/[\s._-]+/g, '').toUpperCase()
  if (clean.length === 0 || clean.length > TEAM_MAX_CHARS) return null
  if (!/^[0-9A-ZĄĆĘŁŃÓŚŹŻ]+$/u.test(clean)) return null
  // A class starts with its year: "2B", "1TL", "4D".
  if (!/^[0-9]/.test(clean)) return null
  return clean
}
