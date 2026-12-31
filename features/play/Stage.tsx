'use client'

import type { ReactNode } from 'react'
import { WordArt } from '@/components/redesign/WordArt'
import { needsAccount, type Mode } from './modes'
import { letGo, type Play } from './usePlay'

interface StageProps {
  play: Play
  guest: boolean
  /** what the strip of tape under the name says */
  tape: string
  /** the yellow NOWE next to the icon */
  fresh?: boolean
  /** the game has settings of its own: the tape opens them */
  onSettings?: () => void
}

/** A padlock for the modes that need an account, only on a guest's screen. */
const look = (m: Mode, guest: boolean) => `m-${m.id} ${guest && needsAccount(m.id) ? 'lk' : ''}`
const named = (m: Mode, guest: boolean) => (guest && needsAccount(m.id) ? `${m.name}, po zalogowaniu` : m.name)
/** Under the icons of a phone stands a short name. Somebody who speaks to their phone says what they see, so it belongs to the button's name when the full one lacks it. */
const picked = (m: Mode, guest: boolean) => `${m.name.toUpperCase().includes(m.short) ? '' : `${m.short}: `}${named(m, guest)}`

/** Three slanted bars over the change of the mode. It ends outside its box, so it can stay there until the next one. */
const Wipe = ({ play, inset }: { play: Play; inset: string }) => play.n > 0 && (
  <div key={play.n} aria-hidden className={`wipe ${play.dir < 0 ? 'rev' : ''}`} style={{ inset }}>
    <i style={{ background: '#141118' }} />
    <i style={{ background: '#fff8ec', animationDelay: '.06s' }} />
    <i style={{ background: 'var(--acc)', animationDelay: '.12s' }} />
  </div>
)

const Name = ({ play, one, two, width }: { play: Play; one: number; two: number; width: number }) => {
  const { title, name } = play.mode
  return (
    <div role="img" aria-label={name} className="plname">
      {title.map((word, k) => <WordArt key={k} text={word} max={title.length > 1 ? two : one} width={width} enter={`in-${play.n % 2 ? 'b' : 'a'}`} delay={170 + k * 150} seed={k * 3} />)}
    </div>
  )
}

const Tape = ({ text, onSettings }: { text: string; onSettings?: () => void }) => onSettings
  ? <button type="button" className="pltape plset" aria-label={`${text}. Zmień ustawienia`} aria-haspopup="dialog" onClick={(e) => { letGo(e); onSettings() }}><span className="stks"><span className="tp">{text}</span></span><span aria-hidden className="ic i-gear" /></button>
  : <div className="stks pltape"><span className="tp">{text}</span></div>

export function PhoneStage({ play, guest, tape, fresh, onSettings, hint }: StageProps & { /** that there are more modes to the sides, until somebody has been there */ hint?: boolean }) {
  const { mode, modes, n, prev, next } = play
  return (
    <>
      <div role="group" aria-label="Tryb gry" className="plstage" {...play.swipe}>
        <div className="plcol">
          <div aria-hidden className="rays2" style={{ top: 100, width: 660, height: 660, margin: '-330px 0 0 -330px' }} />
          <span aria-hidden className="spl" style={{ left: '50%', top: -52, width: 310, height: 310, marginLeft: -155 }} />
          <div className={`hero hin-${n % 2 ? 'b' : 'a'}`} style={{ width: guest ? 168 : 190, height: guest ? 168 : 190, marginTop: 2 }}>
            <span className={`ic ${mode.icon}`} />
            {fresh && <span className="nw" style={{ right: -34, top: -4, width: 78, height: 78 }}><b>NOWE</b></span>}
          </div>
          <Name play={play} one={guest ? 104 : 112} two={80} width={300} />
          <Tape text={tape} onSettings={onSettings} />
        </div>
        <button type="button" className={`peek l ${look(prev, guest)}`} aria-label={`Poprzedni tryb: ${named(prev, guest)}`} onClick={() => play.step(-1)}><span className={`ic ${prev.icon}`} /></button>
        <button type="button" className={`peek r ${look(next, guest)}`} aria-label={`Następny tryb: ${named(next, guest)}`} onClick={() => play.step(1)}><span className={`ic ${next.icon}`} /></button>
        {hint && n === 0 && <div aria-hidden className="swh"><i /><b>przesuń, są inne tryby</b><i /></div>}
        <Wipe play={play} inset="-10px 0" />
      </div>
      <div role="group" aria-label="Wybór trybu" className="plpicks">
        {modes.map((m, k) => (
          <button key={m.id} type="button" data-sfx="none" className={`pk ${look(m, guest)} ${k === play.index ? 'on' : ''}`} aria-label={picked(m, guest)} aria-pressed={k === play.index} onClick={() => play.pick(k)} style={{ width: 56, height: 56 }}>
            <span className={`ic ${m.icon}`} style={{ width: 36, height: 36 }} /><small aria-hidden>{m.short}</small>
          </button>
        ))}
      </div>
    </>
  )
}

/** On a computer the stage is a column in the middle of the window, with the modes to the left and to the right written out and everything else under it: `children` is the dock with GRAJ. */
export function DeskStage({ play, guest, tape, fresh, onSettings, children }: StageProps & { children: ReactNode }) {
  const { mode, modes, n, cap, prev, next } = play
  const side = (m: Mode, by: 1 | -1) => (
    <button type="button" className={`side ${by < 0 ? 'nl' : 'nr'} ${look(m, guest)}`} aria-label={`${by < 0 ? 'Poprzedni' : 'Następny'} tryb: ${named(m, guest)}`} onClick={(e) => { letGo(e); play.step(by) }} style={{ [by < 0 ? 'left' : 'right']: 'calc(50% - 480px)', top: '7%', rotate: `${by * 8}deg` }}>
      <span className={`ic ${m.icon}`} style={{ width: 100, height: 100 }} />
      <span className="stks"><span className="tp" style={{ fontSize: 15, padding: '6px 12px 3px' }}>{m.name}</span></span>
      <span aria-hidden className={`kc ${cap === (by < 0 ? 'left' : 'right') ? 'dn' : ''}`}>{by < 0 ? 'A' : 'D'}</span>
      <span aria-hidden className="tipx">kliknij, żeby zmienić tryb</span>
    </button>
  )
  return (
    <div role="group" aria-label="Tryb gry" className="plstage" {...play.swipe}>
      <div aria-hidden className="rays2" style={{ top: '30%', width: 1000, height: 1000, margin: '-500px 0 0 -500px' }} />
      {side(prev, -1)}
      {side(next, 1)}
      <div style={{ position: 'relative', flex: 'none' }}>
        <span aria-hidden className="spl" style={{ left: '50%', top: -60, width: 320, height: 320, marginLeft: -160 }} />
        <div className={`hero hin-${n % 2 ? 'b' : 'a'}`} style={{ width: 190, height: 190 }}>
          <span className={`ic ${mode.icon}`} />
          {fresh && <span className="nw" style={{ right: -70, top: -4, width: 96, height: 96 }}><b style={{ fontSize: 19 }}>NOWE</b></span>}
        </div>
      </div>
      <Name play={play} one={150} two={96} width={540} />
      <Tape text={tape} onSettings={onSettings} />
      <div role="group" aria-label="Wybór trybu" className="plpicks">
        {modes.map((m, k) => (
          <div key={m.id}>
            <button type="button" data-sfx="none" className={`pk ${look(m, guest)} ${k === play.index ? 'on' : ''}`} aria-label={named(m, guest)} aria-pressed={k === play.index} onClick={(e) => { letGo(e); play.pick(k) }} style={{ width: 58, height: 58 }}>
              <span className={`ic ${m.icon}`} style={{ width: 38, height: 38 }} />
            </button>
            <span aria-hidden className={`kc ${cap === `n${k + 1}` ? 'dn' : ''}`} style={{ minWidth: 22, height: 22, fontSize: 12 }}>{k + 1}</span>
          </div>
        ))}
      </div>
      {children}
      <Wipe play={play} inset="-10px 0 150px" />
    </div>
  )
}
