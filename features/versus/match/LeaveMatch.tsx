import { SoundLink } from '@/components/redesign/Sound'
import { Btn } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'

/** Leaving in the middle of a match cannot be taken back, so it asks. A rated match against a bot counts as lost then (lib/bots/elo.ts). */
export function LeaveMatch({ rated, onStay, onLeave }: { rated: boolean; onStay: () => void; onLeave: () => void }) {
  const ref = useDialog(onStay)
  return (
    <>
      <div className="shade" style={{ zIndex: 60 }} onClick={onStay} />
      <div ref={ref} className="popw" role="alertdialog" aria-modal="true" aria-labelledby="wp8-leave" aria-describedby="wp8-leave-txt" style={{ zIndex: 61, rotate: '-1.5deg' }}>
        <div className="card2" style={{ alignItems: 'center', textAlign: 'center' }}>
          <h2 id="wp8-leave" style={{ fontSize: 26 }}>Opuścić mecz?</h2>
          <p id="wp8-leave-txt">{rated ? 'To mecz rankingowy: wyjście liczy się jak przegrana.' : 'Mecz potoczy się dalej bez ciebie, a twoje miejsce w pokoju przepadnie.'}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Btn tone="l" data-focus onClick={onStay}>Zostaję</Btn>
            <Btn tone="c" onClick={onLeave} style={{ boxShadow: 'inset 0 0 0 3px #141118' }}>Wychodzę</Btn>
          </div>
          <SoundLink />
        </div>
      </div>
    </>
  )
}
