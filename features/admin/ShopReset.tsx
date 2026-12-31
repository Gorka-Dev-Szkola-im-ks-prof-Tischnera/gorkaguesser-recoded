'use client'

import { useCallback, useState } from 'react'
import { Dialog, Note } from './parts'
import { send } from './send'
import StepUpField, { EMPTY_STEP_UP, type StepUpValue } from './StepUpField'
import { STEP_UP_PHRASES } from './stepUpPhrases'
import { tabHref } from './tabs'
import { useDo } from './useDo'

/** Throws today's shelf away, so the shop draws another one. */
export function ShopReset({ onClose }: { onClose: () => void }) {
  const { busy, note, setNote, run } = useDo()
  const [stepUp, setStepUp] = useState<StepUpValue>(EMPTY_STEP_UP)
  const [round, setRound] = useState(0)
  const type = useCallback((value: StepUpValue) => {
    setStepUp(value)
    setNote(null)
  }, [setNote])

  const draw = async () => {
    const { password, phrase } = stepUp
    const done = await run('draw', () => send('/api/admin/shop-reset', 'POST', { password, phrase }), 'Gotowe. Nowa półka już stoi w sklepie.')
    if (!done) return
    setStepUp(EMPTY_STEP_UP)
    setRound(round + 1)
  }

  return (
    <Dialog name="Wylosuj nową półkę" note="Dzisiejsza rotacja i przeceny dnia idą do kosza i losują się od nowa. Stała oferta zostaje. Starej półki nie da się przywrócić." onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (stepUp.ready) void draw() }}>
        <div className="wp13-line">
          <StepUpField key={round} phrase={STEP_UP_PHRASES.shopReset} value={stepUp} onChange={type} errorId={note?.bad ? 'shelf-refused' : undefined} returnTo={tabHref('/admin', 'kosmetyki')} />
          <button type="submit" className="b r" disabled={!stepUp.ready || busy !== null}>{busy ? 'Losuję…' : 'Wylosuj od nowa'}</button>
        </div>
        <Note id="shelf-refused" note={note} />
      </form>
    </Dialog>
  )
}
