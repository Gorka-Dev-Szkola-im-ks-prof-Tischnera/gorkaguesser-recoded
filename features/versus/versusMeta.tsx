import type { Gamemode } from '@/lib/versusTypes'

/**
 * A mode as every screen before the match draws it: a white icon on the mode's colour, in the order of the pickers. What a mode does, seats
 * and pays is in MODE_RULES (lib/versusModes.ts), which the server reads too, so no card can promise a rule nobody plays.
 */
export const MODE_FACES: readonly { id: Gamemode; icon: string; color: string; /** where the whole name does not fit */ short?: string }[] = [
  { id: 'standard', icon: 'ic-trophy', color: '#ffd02e' },
  { id: 'duel', icon: 'ic-fist', color: '#ff3d9a' },
  { id: 'blitz', icon: 'ic-bolt', color: '#22c9e0' },
  { id: 'health_loss', icon: 'ic-fire', color: '#ff6b1a' },
  { id: 'best_score', icon: 'i-chart', color: '#8fd41f', short: 'Najlepszy' },
  { id: 'sudden_death', icon: 'i-cross', color: 'var(--ql,#e7dcf7)' },
  { id: 'class_teams', icon: 'i-flag', color: '#c9a6ff', short: 'Na klasy' },
  { id: 'coop', icon: 'i-robot', color: '#ffb21a', short: 'Na bota' },
]

/** The face for any wire value; unknown modes read as Klasyk. */
export const modeFace = (gamemode: unknown) => MODE_FACES.find((m) => m.id === gamemode) ?? MODE_FACES[0]
