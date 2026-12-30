'use client'

import { useEffect, useRef } from 'react'
import { WordArt } from '@/components/redesign/WordArt'
import type { Play } from './usePlay'

const SPARKS = [[15, '#ffd02e'], [62, '#fff8ec'], [110, '#22c9e0'], [158, '#ffd02e'], [205, '#fff8ec'], [250, '#8fd41f'], [298, '#ffd02e'], [340, '#fff8ec']] as const
const LOUD = ['c3', 'c0', 'c2', 'c0', 'c3', 'c2', 'c0']

/** For a screen reader: the mode after every change, then what is being looked for and that it is there. */
const said = ({ phase, mode, n }: Play, tape: string) => {
  if (phase === 'search') return `${mode.search}. ${mode.doing}`
  if (phase === 'found') return `${mode.found} ${mode.bye}`
  return n > 0 ? `${mode.name}. ${tape}` : ''
}

/** What covers the screen after GRAJ. Goes into `overlay`; the screen under it is `inert` in the meantime. */
export function Moment({ play, phone, tape }: { play: Play; phone: boolean; tape: string }) {
  return (
    <>
      <p className="sr-only" role="status">{said(play, tape)}</p>
      {play.phase !== 'idle' && <Cover play={play} phone={phone} />}
    </>
  )
}

/** What is being looked for, with a way out, and then that it is there. The next page opens under the second one, which a tap anywhere cuts short. */
function Cover({ play: { phase, mode, cap, cancel, skip }, phone }: { play: Play; phone: boolean }) {
  const cover = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement
    cover.current?.focus({ preventScroll: true })
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])
  const width = phone ? 330 : 620
  const tape = phone ? undefined : { fontSize: 18 }
  return (
    <div ref={cover} tabIndex={-1} className="ov" onClick={phase === 'found' ? skip : undefined}>
      <div aria-hidden className="ovrays" style={phone ? undefined : { width: 3200, height: 3200, margin: -1600 }} />
      {phase === 'search' ? (
        <div className="plsearch">
          <div aria-hidden className="plring"><span className="gg-ring" style={{ inset: 0 }} /><span className="hero"><span className={`ic ${mode.icon}`} /></span></div>
          <div aria-hidden className="plwords">
            {mode.search.split(' ').map((word, k) => <WordArt key={k} cut text={word} max={phone ? 52 : 76} width={width} enter="wave" step={90} delay={k * 220} seed={k * 2} lifts={[0]} />)}
          </div>
          <div aria-hidden className="stks" style={{ marginTop: phone ? 10 : 12, rotate: '-2deg' }}><span className="tp" style={tape}>{mode.doing}</span></div>
          <div className="scrw" style={{ flex: 'none', marginTop: 14, rotate: '1.5deg' }}>
            <button type="button" className="scr plstop" data-sfx="none" aria-keyshortcuts={phone ? undefined : 'Escape'} onClick={cancel}>
              Anuluj{!phone && <span aria-hidden className={`kc ${cap === 'esc' ? 'dn' : ''}`} style={{ background: '#141118', color: '#fff8ec', boxShadow: 'none' }}>ESC</span>}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="shake">
            <div aria-hidden className="burstw" style={phone ? { width: 600, height: 600, margin: -300 } : { width: 960, height: 960, margin: -480 }}><div className="burst" /></div>
            <div aria-hidden>{SPARKS.map(([turn, colour]) => <span key={turn} className="fx" style={{ rotate: `${turn}deg`, background: colour }} />)}</div>
            <div aria-hidden className="plfound">
              {mode.found?.split(' ').map((word, k) => <WordArt key={k} text={word} max={phone ? 104 : 168} width={width} tones={LOUD} step={45} delay={120 + k * 200} seed={k * 3} />)}
            </div>
            <div aria-hidden className="stks" style={{ position: 'relative', marginTop: phone ? 22 : 26, rotate: '2deg' }}><span className="tp" style={tape}>{mode.bye}</span></div>
            <div aria-hidden className="stks" style={{ position: 'relative', marginTop: 14 }}><div className="join" style={phone ? { width: 220, height: 20 } : { width: 300, height: 22 }}><i /></div></div>
          </div>
          <div aria-hidden className="flash" />
        </>
      )}
    </div>
  )
}
