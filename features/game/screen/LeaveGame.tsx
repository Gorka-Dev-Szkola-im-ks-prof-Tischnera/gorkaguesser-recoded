'use client'

import { SoundLink } from '@/components/redesign/Sound'
import { Btn } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'

/** Leaving in the middle of a game cannot be taken back, so it asks. The one place in a round with the switch for sounds. */
export function LeaveGame({ onStay, onLeave, onSettings }: { onStay: () => void; onLeave: () => void; /** a game without settings leaves it out */ onSettings?: () => void }) {
  const ref = useDialog(onStay)
  return (
    <>
      <div className="shade" onClick={onStay} style={{ zIndex: 60 }} />
      <div ref={ref} className="wp2-ask" role="alertdialog" aria-modal="true" aria-labelledby="wp2-ask" aria-describedby="wp2-ask-why">
        <div className="card2">
          <h2 id="wp2-ask">Opuścić grę?</h2>
          <p id="wp2-ask-why">Ta gra się nie zapisze, a runda przepadnie.</p>
          <div className="wp2-askb">
            <Btn tone="l" data-focus onClick={onStay}>Zostaję</Btn>
            <Btn tone="c" className="wp2-line" onClick={onLeave}>Wychodzę</Btn>
          </div>
          <div className="wp2-askl">
            <SoundLink />
            {onSettings && <button type="button" className="lnk" onClick={onSettings}>Zmień ustawienia</button>}
          </div>
        </div>
      </div>
    </>
  )
}
