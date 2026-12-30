import { PERFECT_RADIUS_PX } from '@/lib/scoreUtils'
import { MODE_RULES } from '@/lib/versusModes'
import { COMEBACK_ROUNDS, GREAT_ROUND_SCORE, POWER_UPS, STREAK_ROUNDS, STREAK_SCORE } from '@/lib/versusPowerUps'
import { DEFAULT_START_HP, POWER_UP_MAX_HELD, type Gamemode } from '@/lib/versusTypes'

/**
 * What the lobby of a room tells people while they gather (features/versus/lobby/TipBar.tsx).
 *
 * Every tip describes something the game does today. A number that belongs to a rule comes from the module that owns the rule, so a tip
 * cannot drift from the game. Keep one to one or two short sentences: about 120 characters fit the strip on a phone.
 */

const M = MODE_RULES
const P = POWER_UPS

/** How the mode of the room is won. */
export const MODE_TIPS: Record<Gamemode, string> = {
  standard: `${M.standard.label}: wszyscy grają każdą rundę, wygrywa najwyższa suma. Prosto i uczciwie.`,
  health_loss: `${M.health_loss.label}: wynik pod progiem rundy zjada ci HP, a próg rośnie co rundę. Zostaje ostatni z HP.`,
  best_score: `${M.best_score.label}: po każdej rundzie odpada najsłabszy wynik. Bądź gdziekolwiek, byle nie na dnie.`,
  duel: `${M.duel.label}: jeden na jednego, po ${DEFAULT_START_HP} HP. Słabszy w rundzie traci różnicę punktów, a później boli coraz mocniej.`,
  blitz: `${M.blitz.label}: rundy po ${M.blitz.fixedTime ?? 20} sekund. Im szybciej strzelisz, tym więcej punktów zostaje.`,
  class_teams: `${M.class_teams.label}: grasz za swoją klasę. W każdej rundzie liczy się średnia klasy, więc nie odpuszczaj ani jednego strzału.`,
  coop: `${M.coop.label}: cała ekipa kontra bot. Średnia drużyny staje do jego wyniku w każdej rundzie.`,
  sudden_death: `${M.sudden_death.label}: złe piętro albo brak strzału i odpadasz. Dalej oglądasz jako widz.`,
}

export const HOST_TIP = 'Prywatny pokój wpuszcza tylko po kodzie. Wyślij go ekipie i grajcie po swojemu.'
export const PLAYER_TIP = 'Nie jesteś hostem? Kliknij „Zaproponuj zmianę” i podeślij mu swoje ustawienia rundy.'

/** Only in a room that plays with them. */
export const POWER_UP_TIPS = [
  `Power-upy wpadają w trakcie meczu: za ${GREAT_ROUND_SCORE}+ pkt w rundzie, ${STREAK_ROUNDS} rundy z rzędu po ${STREAK_SCORE}+ albo ${COMEBACK_ROUNDS} razy na ostatnim miejscu.`,
  `Power-upa odpalasz klawiszem Q albo E, na telefonie stuknięciem. Jeden na rundę, w kieszeni najwyżej ${POWER_UP_MAX_HELD}.`,
  `${P.shield.label} blokuje następną utratę HP, ${P.narrow.label} rysuje koło z celem, a ${P.floor_hint.label} zdradza piętro.`,
  'Rywale widzą tylko, że użyłeś power-upa. Którego, nie wiedzą. Niech zgadują.',
]

/** For everybody, in every mode. */
export const ROUND_TIPS = [
  'Złe piętro to twarde zero, nawet jeśli pinezka stoi idealnie. Najpierw ustal piętro, potem celuj.',
  'Nie strzelaj z marszu, obróć się dookoła. Numery sal, gabloty i tablice zdradzają więcej niż sam korytarz.',
  `Wokół celu masz ${PERFECT_RADIUS_PX} px zapasu na komplet 500 punktów.`,
  'Zegar dobił do zera? Runda leci za 0. Pinezka na czuja zawsze bije brak pinezki.',
]
