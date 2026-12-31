import { GAME_HOTKEY_GROUPS, GAME_HOTKEYS } from '@/lib/gameHotkeys'

/** Arrows are read out as words, the rest as it is printed. */
const SPOKEN: Record<string, string> = { '←': 'strzałka w lewo', '↑': 'strzałka w górę', '→': 'strzałka w prawo', '↓': 'strzałka w dół', '+': 'plus', '-': 'minus', '?': 'znak zapytania' }

/** Every key of a round, from the table the game itself listens with, so the page cannot drift from the keys. */
export function GameKeys() {
  return (
    <div className="gkeys">
      {GAME_HOTKEY_GROUPS.map((group) => (
        <div key={group}>
          <b>{group}</b>
          <dl>
            {GAME_HOTKEYS.filter((h) => h.group === group).map((h) => (
              <div key={h.action} className="wp12-key">
                <dt>{h.caps.map((c) => (SPOKEN[c] ? <kbd key={c}><span aria-hidden>{c}</span><span className="sr-only">{SPOKEN[c]}</span></kbd> : <kbd key={c}>{c}</kbd>))}</dt>
                <dd>{h.label}{h.note && <small> ({h.note})</small>}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  )
}
