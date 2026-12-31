'use client'

import { useEffect } from 'react'
import { sfx, useSfx, watchClicks } from '@/lib/redesign/sfx'

/** The quiet click under every button, tab and switch of the new screens. Render once in app/layout.tsx. */
export function SoundRoot() {
  useEffect(() => watchClicks(), [])
  return null
}

/** "Dźwięk: włączony": the switch from Settings in the places where somebody needs it now, under the chest and the juice and in "Opuścić grę?". `lt` in className for a dark background. */
export function SoundLink({ className = '' }: { className?: string }) {
  const { on, setOn } = useSfx()
  return (
    <button
      type="button"
      className={`lnk ${className}`}
      data-sfx="none"
      aria-pressed={on}
      onClick={() => {
        setOn(!on)
        if (!on) sfx.play('on')
      }}
    >
      {on ? 'Dźwięk: włączony' : 'Dźwięk: wyłączony'}
    </button>
  )
}

const LOUD = [0.35, 0.8, 1.25]
const nearest = (v: number) => LOUD.reduce((best, x, k) => (Math.abs(x - v) < Math.abs(LOUD[best] - v) ? k : best), 0)

/** The group "Dźwięk" of the Settings page: the switch, and three volumes that play a coin so one hears what was picked. */
export function SoundSettings() {
  const { on, volume, setOn, setVolume } = useSfx()
  return (
    <section aria-label="Dźwięk" style={{ breakInside: 'avoid' }}>
      <div className="sec"><span className="stks"><h2 className="tp">Dźwięk</h2></span><small>Ta przeglądarka</small></div>
      <div className="slist">
        <div className="rww"><div className="set">
          <span aria-hidden className="ic k-bell" />
          <div className="gg-grow"><b>Dźwięki gry</b><p>Kliki, monety, dzwonek na koniec czasu. Telefon z wyciszonym dzwonkiem i tak milczy.</p></div>
          <button
            type="button"
            className={`tog ${on ? 'on' : ''}`}
            role="switch"
            aria-checked={on}
            aria-label="Dźwięki gry"
            onClick={() => {
              setOn(!on)
              if (!on) sfx.play('on')
            }}
          ><i /></button>
        </div></div>
        <div className="rww"><div className="set">
          <span aria-hidden className="ic i-battery" />
          <div className="gg-grow">
            <b>Głośność</b><p>{on ? 'Kliknij, a usłyszysz próbkę.' : 'Najpierw włącz dźwięki.'}</p>
            <div className="seg" role="radiogroup" aria-label="Głośność">
              {['Cicho', 'Normalnie', 'Głośno'].map((name, k) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={nearest(volume) === k}
                  className={nearest(volume) === k ? 'on' : ''}
                  onClick={() => {
                    setVolume(LOUD[k])
                    sfx.play('claim')
                  }}
                >{name}</button>
              ))}
            </div>
          </div>
        </div></div>
      </div>
    </section>
  )
}
