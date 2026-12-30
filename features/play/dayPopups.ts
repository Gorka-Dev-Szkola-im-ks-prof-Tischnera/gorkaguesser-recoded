import { useCallback, useEffect, useState } from 'react'
import { dialogOpen } from '@/components/redesign/useDialog'
import type { PopupsAnswer, PopupsClosed, TodayPopup } from '@/lib/apiTypes'

/** The pop-ups wait until nothing has happened on the screen for this long. */
const QUIET_MS = 1500
/** The day as the server counts it, in UTC. */
const today = () => Math.floor(Date.now() / 86_400_000)
/** The day this tab knows the answer for: closed, or nothing to show. The play screen comes back many times a day and does not have to ask again. */
let settled = -1

async function ask(signal: AbortSignal): Promise<TodayPopup[] | null> {
  try {
    const r = await fetch('/api/popups', { cache: 'no-store', signal })
    return r.ok ? ((await r.json()) as PopupsAnswer).popups : null
  } catch {
    return null
  }
}

/** Today's pop-ups, once the page is quiet. `close` ends them for today, on every device. */
export function useDayPopups(quiet: boolean): { popups: TodayPopup[]; close: (closed: PopupsClosed) => void } {
  const [popups, setPopups] = useState<TodayPopup[]>([])
  useEffect(() => {
    if (!quiet || settled === today()) return
    const stop = new AbortController()
    let timer = 0
    const look = async () => {
      // a sheet, a chest or a ceremony that belongs to another part of the app
      if (dialogOpen() || document.visibilityState !== 'visible') {
        timer = window.setTimeout(look, QUIET_MS)
        return
      }
      const got = await ask(stop.signal)
      if (stop.signal.aborted || !got) return
      if (got.length) setPopups(got)
      else settled = today()
    }
    timer = window.setTimeout(look, QUIET_MS)
    return () => {
      stop.abort()
      window.clearTimeout(timer)
    }
  }, [quiet])

  const close = useCallback((closed: PopupsClosed) => {
    settled = today()
    setPopups([])
    // keepalive: the button of a card leaves the page in the same moment
    void fetch('/api/popups', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(closed), keepalive: true }).catch(() => {})
  }, [])
  return { popups, close }
}
