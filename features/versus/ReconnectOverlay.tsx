'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Over } from '@/components/redesign/app/Over'
import { useDialog } from '@/components/redesign/useDialog'
import { sfx } from '@/lib/redesign/sfx'

/** How long before a way out is offered: a short drop mends itself. */
const OFFER_EXIT_MS = 10_000

/**
 * The connection is gone: over everything, in the lobby and in the match alike, until it is back. It says that the seat waits (the server
 * keeps it, see lib/socket/roomLifecycleHandlers.ts) and after ten seconds lets go for whoever gives up.
 */
export function ReconnectOverlay({ onGiveUp }: { onGiveUp?: () => void }) {
  const [long, setLong] = useState(false)
  useEffect(() => {
    sfx.play('gone')
    const t = setTimeout(() => setLong(true), OFFER_EXIT_MS)
    return () => clearTimeout(t)
  }, [])
  return createPortal(<Over layer="ceremony" solid><Lost onGiveUp={long ? onGiveUp : undefined} /></Over>, document.body)
}

function Lost({ onGiveUp }: { onGiveUp?: () => void }) {
  const ref = useDialog()
  return (
    <>
      <div className="shade" style={{ zIndex: 60 }} />
      <div ref={ref} className="popw" role="alertdialog" aria-modal="true" aria-labelledby="wp8-lost" aria-describedby="wp8-lost-txt" style={{ zIndex: 61 }}>
        <div className="popc" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span aria-hidden className="ic i-wifi wp8-wifi" />
          <h2 id="wp8-lost" className="wp8-h2">Utracono połączenie</h2>
          <p id="wp8-lost-txt" className="gtxt">Łączę ponownie. Twoje miejsce w pokoju czeka.</p>
          <span className="pgd wp8-dots" aria-hidden><i /><i /><i /></span>
          {onGiveUp && <button type="button" className="lnk" onClick={onGiveUp}>Wróć do listy pokoi</button>}
        </div>
      </div>
    </>
  )
}
