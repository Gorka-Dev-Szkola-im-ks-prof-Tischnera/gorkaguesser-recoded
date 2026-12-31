'use client'

import { useDialog } from '@/components/redesign/useDialog'
import { HOTKEY_HELP_ATTR } from '@/features/game/useGameHotkeys'
import { GAME_HOTKEY_GROUPS, GAME_HOTKEYS, type GameHotkeyAction } from '@/lib/gameHotkeys'

/** The `?` sheet: every key of the game, from the same table the listener reads. Put it in a Screen. */
export default function HotkeyHelp({
  open,
  onClose,
  hide = [],
}: {
  open: boolean
  onClose: () => void
  /** what this screen does not have: a match has no `next` */
  hide?: GameHotkeyAction[]
}) {
  return open && <Keys onClose={onClose} hide={hide} />
}

function Keys({ onClose, hide }: { onClose: () => void; hide: GameHotkeyAction[] }) {
  const ref = useDialog(onClose)
  const rows = GAME_HOTKEYS.filter((h) => !hide.includes(h.action))
  return (
    <>
      <div className="shade" onClick={onClose} style={{ zIndex: 62 }} />
      <div ref={ref} className="setsh wp2-keysh" role="dialog" aria-modal="true" aria-label="Klawisze" {...{ [HOTKEY_HELP_ATTR]: '' }}>
        <div className="setshc">
          <div className="setshh"><div className="gg-grow"><b>Klawisze</b><small>Wszystko da się też kliknąć</small></div><button type="button" className="xbtn" aria-label="Zamknij" onClick={onClose} style={{ position: 'static' }}>X</button></div>
          <div className="setsb">
            {GAME_HOTKEY_GROUPS.map((group) => {
              const own = rows.filter((h) => h.group === group)
              return own.length > 0 && (
                <section key={group} aria-label={group}>
                  <div className="sec"><span className="stks"><h2 className="tp">{group}</h2></span></div>
                  <dl className="wp2-keyl">
                    {own.map((h) => (
                      <div key={h.action}>
                        <dt>{h.label}{h.note && <small>{h.note}</small>}</dt>
                        <dd>{h.caps.map((c) => <kbd key={c} className="kc">{c}</kbd>)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )
            })}
            <p className="wp2-keyn">Klawisze nie działają, gdy piszesz w polu tekstowym, na przykład na czacie.</p>
          </div>
        </div>
      </div>
    </>
  )
}
