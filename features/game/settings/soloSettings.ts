import { DEFAULT_SETTINGS, MODIFIERS, type GameSettings, type ModifierKey } from '@/lib/gameSettings'
import { plural } from '@/lib/mapCoverage'

/** What a solo game can be set to, and the choice this browser remembers. The server checks it all again (app/api/game/start). */

const KEY = 'soloGameSettings'

export const ROUNDS = [1, 3, 5, 7, 10] as const
/** seconds; 0 is no limit */
export const TIMES = [
  { value: 15, name: '15 s' },
  { value: 30, name: '30 s' },
  { value: 60, name: '1 min' },
  { value: 120, name: '2 min' },
  { value: 0, name: 'bez limitu' },
] as const
export const LIMITS: readonly { value: GameSettings['gamemode']; name: string; hint: string }[] = [
  { value: 'standard', name: 'Brak', hint: 'Rozglądasz się i przybliżasz do woli' },
  { value: 'no_zoom', name: 'Bez zoomu', hint: 'Nie przybliżysz zdjęcia' },
  { value: 'no_move', name: 'Bez ruchu', hint: 'Nie obrócisz się' },
  { value: 'no_move_no_zoom', name: 'Hardcore', hint: 'Ani ruchu, ani zoomu' },
]
export const MODIFIER_KEYS = Object.keys(MODIFIERS) as ModifierKey[]

const oneOf = <T,>(list: readonly T[], value: unknown, otherwise: T): T => (list.includes(value as T) ? (value as T) : otherwise)

type Kept = Partial<GameSettings> & { /** "Zapamiętaj mój wybór": a game starts without asking */ remember?: boolean }

function read(): Kept {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Kept | null) ?? {}
  } catch {
    return {}
  }
}

/** The settings of the last game. Whatever the storage holds that a game cannot be set to gives way to the usual game. */
export function savedSettings(): GameSettings {
  const kept = read()
  return {
    rounds: oneOf<number>(ROUNDS, kept.rounds, DEFAULT_SETTINGS.rounds),
    timePerRound: oneOf<number>(TIMES.map((t) => t.value), kept.timePerRound, DEFAULT_SETTINGS.timePerRound),
    gamemode: oneOf(LIMITS.map((l) => l.value), kept.gamemode, DEFAULT_SETTINGS.gamemode),
    modifiers: Array.isArray(kept.modifiers) ? MODIFIER_KEYS.filter((m) => kept.modifiers?.includes(m)) : [],
  }
}

/** Whether the player asked not to be shown the settings before every game. */
export const isRemembered = () => read().remember === true

/** What was picked after GRAJ, on its way from the play screen to /game. */
let picked: GameSettings | null = null
export const pickSettings = (settings: GameSettings) => {
  picked = settings
}

/** What the next game starts with: just picked, or remembered. Null when the player has to be asked first. */
export function readySettings(): GameSettings | null {
  const ready = picked ?? (isRemembered() ? savedSettings() : null)
  picked = null
  return ready
}

/** What GRAJ starts, for the strip of tape on the play screen: "5 rund · XP i monety", "10 rund · własne ustawienia". */
export function settingsLine(): string {
  const s = savedSettings()
  const own = s.timePerRound !== DEFAULT_SETTINGS.timePerRound || s.gamemode !== DEFAULT_SETTINGS.gamemode || s.modifiers.length > 0
  return `${s.rounds} ${plural(s.rounds, 'runda', 'rundy', 'rund')} · ${own ? 'własne ustawienia' : 'XP i monety'}`
}

export function keepSettings(settings: GameSettings, remember: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...settings, remember }))
  } catch {
    // a private window: they hold for the game that starts now
  }
}
