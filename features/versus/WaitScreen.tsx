'use client'

import { AppIsland } from '@/components/redesign/app/AppIsland'
import { Screen } from '@/components/redesign/Screen'

/** Nothing to show yet: the seat is being taken back, or the session is on its way. */
export function WaitScreen({ text, out }: { text: string; /** the way out of waiting */ out?: { text: string; go: () => void } }) {
  return (
    <Screen cls="p-lobby" tint="lobby" label="Versus">
      <AppIsland />
      <main id="tresc" tabIndex={-1} className="wp7-hold">
        <span aria-hidden className="qradar"><i /><i /></span>
        <h1 className="stks" role="status"><span className="tp">{text}</span></h1>
        {out && <span className="btnw"><button type="button" className="btn c sm" onClick={out.go}>{out.text}</button></span>}
      </main>
    </Screen>
  )
}
