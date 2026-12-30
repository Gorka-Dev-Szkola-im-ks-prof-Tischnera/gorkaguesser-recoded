import { MODIFIERS } from '@/lib/gameSettings'
import { plural } from '@/lib/mapCoverage'
import { COOP_LEVELS, MODE_RULES } from '@/lib/versusModes'
import { hpThreshold, type Gamemode, type Restriction, type RoomSettings } from '@/lib/versusTypes'

/** A room's settings with nothing left out, as the form edits them. `rounds` 0 means no cap, `timePerRound` 0 no limit. */
export type RoomDraft = Required<RoomSettings>

/** The creation form asks for two more things. */
export interface RoomFormValues extends RoomSettings {
  name: string
  isPrivate: boolean
}

/** A new room of this mode, as the server would seat it. */
export const freshRoom = (gamemode: Gamemode): RoomDraft => ({
  gamemode,
  restriction: 'none',
  ...MODE_RULES[gamemode].defaults,
  modifiers: [],
  guessStress: false,
  guessStressPercent: 25,
  coopLevel: 'normal',
  powerUps: true,
})

/** The settings of a room that exists. */
export const draftOf = (settings: RoomSettings): RoomDraft => ({ ...settings, coopLevel: settings.coopLevel ?? 'normal', powerUps: settings.powerUps === true })

/**
 * Another mode keeps what the two have in common. `rounds` is what the player last had in that mode: "10 rounds" in Klasyk and "no cap" in
 * an elimination mode are different answers. A fixed clock does not stay behind, and neither do a duel's two seats.
 */
export function inMode(draft: RoomDraft, next: Gamemode, rounds = MODE_RULES[next].defaults.rounds): RoomDraft {
  const [was, now] = [MODE_RULES[draft.gamemode], MODE_RULES[next]]
  return {
    ...draft,
    gamemode: next,
    rounds,
    timePerRound: now.fixedTime ?? (was.fixedTime === undefined ? draft.timePerRound : DEFAULT_TIME),
    maxPlayers: was.maxPlayers <= 2 || now.maxPlayers <= 2 ? now.defaults.maxPlayers : Math.min(draft.maxPlayers, now.maxPlayers),
    guessStress: draft.guessStress && now.settings.includes('guessStress'),
  }
}
const DEFAULT_TIME = 60

/* ---------------------------------------------------------------- what differs, and how to say it */

export type SettingKey = keyof RoomDraft
const ORDER: readonly SettingKey[] = ['gamemode', 'rounds', 'timePerRound', 'startHp', 'coopLevel', 'maxPlayers', 'powerUps', 'restriction', 'modifiers', 'guessStress', 'guessStressPercent']

const same = (a: unknown, b: unknown) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x) => b.includes(x)) : a === b)

/** The settings that are not the same, in the order the form shows them. */
export const changedKeys = (before: RoomSettings, after: RoomSettings): SettingKey[] => {
  const [a, b] = [draftOf(before), draftOf(after)]
  return ORDER.filter((k) => !same(a[k], b[k]))
}

/** Does this mode use the setting at all? What it does not use is neither shown nor worth a word. */
export function uses(gamemode: Gamemode, key: SettingKey): boolean {
  const rules = MODE_RULES[gamemode]
  if (key === 'startHp') return rules.hp
  if (key === 'coopLevel') return rules.coop
  if (key === 'maxPlayers') return rules.settings.includes('players')
  if (key === 'guessStress' || key === 'guessStressPercent') return rules.settings.includes('guessStress')
  return true
}

/** Only the changed fields, as `change_settings` wants them. A new mode carries its rounds, seats and clock: the server reads a missing field as "keep". */
export function changeOf(before: RoomSettings, after: RoomDraft): Partial<RoomSettings> {
  const keys = new Set(changedKeys(before, after))
  if (keys.has('gamemode')) {
    for (const k of ['rounds', 'maxPlayers', 'timePerRound'] as const) keys.add(k)
    if (MODE_RULES[after.gamemode].coop) keys.add('coopLevel')
  }
  return Object.fromEntries([...keys].map((k) => [k, after[k]]))
}

/** What somebody who is not the host may ask for; the server drops the rest. */
export const SUGGESTED = ['gamemode', 'rounds', 'timePerRound', 'modifiers', 'startHp', 'coopLevel'] as const satisfies readonly SettingKey[]

export const RESTRICTIONS: readonly { id: Restriction; name: string; hint: string; gems: number }[] = [
  { id: 'none', name: 'Brak', hint: 'Rozglądasz się i przybliżasz do woli', gems: 0 },
  { id: 'no_zoom', name: 'Bez zoomu', hint: 'Nie przybliżysz obrazu', gems: 20 },
  { id: 'no_move', name: 'Bez ruchu', hint: 'Nie obrócisz się', gems: 25 },
  { id: 'no_move_no_zoom', name: 'Hardcore', hint: 'Ani ruchu, ani zoomu', gems: 50 },
]

export const roundsText = (n: number) => (n > 0 ? `${n} ${plural(n, 'runda', 'rundy', 'rund')}` : 'bez limitu')
export const timeText = (s: number) => (s > 0 ? `${s} s` : 'bez limitu')

export function settingName(key: SettingKey, gamemode: Gamemode): string {
  switch (key) {
    case 'gamemode': return 'Tryb'
    case 'rounds': return MODE_RULES[gamemode].roundsAreCap ? 'Limit rund' : 'Rundy'
    case 'timePerRound': return 'Czas'
    case 'startHp': return 'Start HP'
    case 'coopLevel': return 'Węglarz'
    case 'maxPlayers': return 'Miejsca'
    case 'powerUps': return 'Power-upy'
    case 'restriction': return 'Utrudnienie'
    case 'modifiers': return 'Modyfikatory'
    case 'guessStress':
    case 'guessStressPercent': return 'Guess Stress'
  }
}

export function settingText(key: SettingKey, s: RoomDraft): string {
  switch (key) {
    case 'gamemode': return MODE_RULES[s.gamemode].label
    case 'rounds': return s.rounds > 0 ? String(s.rounds) : 'bez limitu'
    case 'timePerRound': return timeText(s.timePerRound)
    case 'startHp': return String(s.startHp)
    case 'coopLevel': return COOP_LEVELS[s.coopLevel].label
    case 'maxPlayers': return String(s.maxPlayers)
    case 'powerUps': return s.powerUps ? 'włączone' : 'wyłączone'
    case 'restriction': return RESTRICTIONS.find((r) => r.id === s.restriction)?.name ?? 'Brak'
    case 'modifiers': return s.modifiers.length ? s.modifiers.map((m) => MODIFIERS[m].label).join(', ') : 'brak'
    case 'guessStress':
    case 'guessStressPercent': return s.guessStress ? `-${s.guessStressPercent}% czasu` : 'wyłączony'
  }
}

/** What a mode pays on top. */
export function modeHint(gamemode: Gamemode): string | undefined {
  const { gemBonus, gemBonusWinnersOnly } = MODE_RULES[gamemode]
  return gemBonus ? `+${gemBonus}% diamentów${gemBonusWinnersOnly ? ' dla wygranych' : ''}` : undefined
}

/** When the match ends, and who has won then. */
export function roundsHint({ gamemode, rounds }: Pick<RoomDraft, 'gamemode' | 'rounds'>): string {
  const { roundsAreCap, hp } = MODE_RULES[gamemode]
  if (!roundsAreCap) return 'każdy gra wszystkie'
  if (rounds === 0) return gamemode === 'duel' ? 'gracie, aż komuś skończy się HP' : 'gracie, aż zostanie jeden'
  return hp ? 'gdy nikt nie odpadnie, wygrywa więcej HP' : 'gdy zostanie kilku, liczy się suma punktów'
}

export const hpHint = (gamemode: Gamemode) => (gamemode === 'duel' ? 'od 4. rundy traci się coraz więcej' : `próg to ${hpThreshold(1)} pkt i rośnie co rundę`)

/* ---------------------------------------------------------------- the values a setting can take, and the ones worth a button of their own */

const upTo = (from: number, to: number, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, k) => from + k * step)

export interface Stops {
  /** everything the setting can be, in order; 0 at the end stands for "no limit" */
  all: readonly number[]
  /** the ones with a button */
  quick: readonly number[]
}

/** `bot`: a rated match against a bot goes up to ten rounds. */
export const roundStops = (gamemode: Gamemode, bot: boolean): Stops =>
  MODE_RULES[gamemode].roundsAreCap
    ? { all: [...upTo(bot ? 1 : 3, bot ? 10 : 20), 0], quick: [5, 10, 0] }
    : { all: upTo(1, bot ? 10 : 20), quick: [3, 5, 7, 10] }
export const TIME_STOPS: Stops = { all: [...upTo(15, 180, 15), 0], quick: [15, 30, 60, 90, 0] }
export const HP_STOPS: Stops = { all: upTo(500, 3000, 250), quick: [500, 1000, 1500, 2000] }
export const STRESS_STOPS: Stops = { all: upTo(5, 75, 5), quick: [10, 25, 50, 75] }
/** More than ten seats are possible on the server, but no screen of the game was drawn for them. */
export const seatStops = (gamemode: Gamemode): Stops => {
  const most = Math.min(10, MODE_RULES[gamemode].maxPlayers)
  return { all: upTo(2, most), quick: [2, 4, 6, 8, 10].filter((n) => n <= most) }
}

/** The next value up (1) or down (-1), or null at the end. A value from outside the list goes to its nearest neighbour. */
export function stepFrom({ all }: Stops, value: number, by: 1 | -1): number | null {
  const at = all.indexOf(value)
  if (at >= 0) return all[at + by] ?? null
  const limits = all.filter((n) => n > 0)
  return (by > 0 ? limits.find((n) => n > value) : limits.filter((n) => n < value).pop()) ?? null
}

/** Ready-made sets: how many rounds of how long. */
export function presets(gamemode: Gamemode): { name: string; rounds: number; timePerRound: number }[] {
  const { fixedTime, roundsAreCap } = MODE_RULES[gamemode]
  const set = roundsAreCap ? [5, 10, 0] : [3, 5, 10]
  return [
    { name: 'Szybka', rounds: set[0], timePerRound: fixedTime ?? 30 },
    { name: 'Standard', rounds: set[1], timePerRound: fixedTime ?? 60 },
    { name: roundsAreCap ? 'Do końca' : 'Maraton', rounds: set[2], timePerRound: fixedTime ?? 60 },
  ]
}
