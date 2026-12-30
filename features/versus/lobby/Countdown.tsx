import { useEffect } from 'react'
import { WordArt } from '@/components/redesign/WordArt'
import { sfx } from '@/lib/redesign/sfx'

/** The last seconds are counted over everything. */
export const COUNT_FROM = 3

/**
 * 3, 2, 1. Whoever is not ready after all can still get out. The round comes with a START! of its own, so this one shows up only when the
 * server takes its time between the last number and the first photo.
 */
export function Countdown({ secs, all, phone, onCancel }: { secs: number; /** everybody is ready, not only enough people */ all: boolean; phone: boolean; onCancel?: () => void }) {
  useEffect(() => {
    if (secs > 0) sfx.play('beep', { rate: 1.24 - secs * 0.08 })
  }, [secs])
  const line = all ? 'Wszyscy gotowi, startujemy.' : 'Startujemy, grają wszyscy.'
  return (
    <div className="ov wp7-last">
      <div aria-hidden className="ovrays" />
      <p className="sr-only" role="status">{line}</p>
      {secs > 0 ? (
        <div className="count">
          <WordArt key={secs} text={String(secs)} max={phone ? 220 : 300} tones={['c1']} enter={secs % 2 ? 'in-a' : 'in-b'} />
          <div aria-hidden className="stks wp7-countt"><span className="tp">{line}</span></div>
          {onCancel && <div className="scrw"><button type="button" className="scr wp7-no" data-sfx="none" onClick={onCancel}>JEDNAK NIE</button></div>}
        </div>
      ) : (
        <div className="shake wp7-late">
          <div aria-hidden className="burstw"><div className="burst" /></div>
          <span className="wp7-start"><WordArt text="START!" max={phone ? 100 : 170} width={phone ? 330 : 620} tones={['c3', 'c0', 'c2', 'c0', 'c3', 'c2']} step={45} /></span>
        </div>
      )}
    </div>
  )
}
