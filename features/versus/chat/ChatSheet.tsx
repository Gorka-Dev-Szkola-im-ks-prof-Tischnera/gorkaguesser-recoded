import type { ReactNode } from 'react'
import { useDialog } from '@/components/redesign/useDialog'

/** The chat on a phone: a torn sheet over the lobby that stands on the keyboard while somebody types. */
export function ChatSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useDialog(onClose)
  return (
    <>
      <div className="shade" onClick={onClose} />
      <div ref={ref} className="sheetup wp7-chatup" role="dialog" aria-modal="true" aria-label="Czat">
        <button type="button" className="xbtn" aria-label="Zamknij czat" onClick={onClose}>X</button>
        <div className="try"><b aria-hidden className="wp7-chath">Czat</b>{children}</div>
      </div>
    </>
  )
}
