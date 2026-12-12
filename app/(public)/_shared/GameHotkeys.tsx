import { GAME_HOTKEY_GROUPS, GAME_HOTKEYS } from '@/lib/gameHotkeys'

/*
 * The game's keys as page content, shared by /dostepnosc and /jak-grac.
 * Rendered from lib/gameHotkeys.ts, the same table the game listens with and
 * the in-game `?` overlay shows, so neither page can drift from the keys.
 */

/** A keyboard shortcut rendered as a key cap. */
export function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="mx-0.5 inline-block border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-1.5 py-px font-mono text-[11px] font-bold text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
      {children}
    </kbd>
  )
}

/** Every game key, grouped the way the in-game help overlay groups them. */
export function GameHotkeysTable() {
  return (
    // tabIndex: on a phone the table scrolls sideways, and a keyboard user
    // has to be able to focus the box to scroll it.
    <div
      tabIndex={0}
      role="region"
      aria-label="Tabela klawiszy"
      className="my-4 overflow-x-auto border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
    >
      <table className="w-full border-collapse text-left">
        <caption className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2 text-left font-mono text-[11px] font-bold uppercase tracking-[2px] text-white">
          Klawisze w grze: solo, bez konta i online
        </caption>
        <thead>
          <tr className="border-b-2 border-[var(--gg-edge)]">
            <th scope="col" className="px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Klawisz</th>
            <th scope="col" className="px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Działanie</th>
          </tr>
        </thead>
        {GAME_HOTKEY_GROUPS.map((group) => (
          <tbody key={group}>
            <tr>
              <th scope="colgroup" colSpan={2} className="bg-[var(--gg-track)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-ink)]">
                {group}
              </th>
            </tr>
            {GAME_HOTKEYS.filter((h) => h.group === group).map((h) => (
              <tr key={h.action} className="border-t-2 border-dashed border-[var(--gg-rule)]">
                <td className="whitespace-nowrap px-3 py-2 align-top">
                  {h.caps.map((c) => (
                    <Key key={c}>{c}</Key>
                  ))}
                </td>
                <td className="px-3 py-2 align-top font-ui text-[14px] text-[var(--gg-ink)]">
                  {h.label}
                  {h.note && <span className="text-[var(--gg-muted)]"> ({h.note})</span>}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}
