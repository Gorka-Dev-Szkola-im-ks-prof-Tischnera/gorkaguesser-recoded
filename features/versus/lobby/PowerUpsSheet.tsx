'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { Btn, Sheet } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import { sfx } from '@/lib/redesign/sfx'
import { EARN_RULES, NARROW_RADIUS_PX, POWER_UPS, POWER_UP_ORDER, allowedPowerUps } from '@/lib/versusPowerUps'
import type { PowerUpKey, RoomKind, RoomSettings } from '@/lib/versusTypes'
import { POWER_UP_LOOK } from '../match/usePowerUps'

/** 25 px of the plan are a metre. */
const NARROW_M = NARROW_RADIUS_PX / 25

/** Short enough for a card, and the thing worth knowing before a match. What a power-up does is in lib/versusPowerUps.ts. */
const CARDS: Record<PowerUpKey, { name: string; short: string; tip: string }> = {
  extra_time: { name: '+15 s', short: 'Więcej czasu', tip: 'Nie ma go w Blitzu ani w pokojach bez limitu czasu.' },
  floor_hint: { name: 'Piętro', short: 'Które piętro', tip: 'W Nagłej śmierci ratuje skórę, bo złe piętro to koniec.' },
  narrow: { name: 'Zawężenie', short: 'Koło na mapie', tip: `Koło ma ${NARROW_M} metrów promienia.` },
  shield: { name: 'Tarcza', short: 'Blok na HP', tip: 'Tylko w Utracie HP i w Pojedynku.' },
  clear_view: { name: 'Czysty obraz', short: 'Bez efektów', tip: 'Pojawia się, gdy pokój gra z modyfikatorem obrazu, który da się zdjąć.' },
}

const shade = (color: string) => ({ '--c': color }) as CSSProperties

/** What every power-up does, how they are earned, and the switch of this room. */
export function PowerUpsSheet({ settings, kind = 'custom', onToggle, onClose }: { settings: RoomSettings; kind?: RoomKind; /** the host's: on or off in this room */ onToggle?: (on: boolean) => void; onClose: () => void }) {
  const { phone } = useLayout()
  const [open, setOpen] = useState<PowerUpKey | null>(null)
  const optedOut = useOwnPowerUpsOff()
  const on = settings.powerUps === true
  const allowed = allowedPowerUps({ ...settings, powerUps: true })
  const picked = open ?? (phone ? null : POWER_UP_ORDER[0])
  const pick = (key: PowerUpKey) => {
    setOpen(key)
    sfx.play(POWER_UP_LOOK[key].sound)
  }
  const state = kind === 'bot' ? 'Mecz rankingowy z botem gra się bez power-upów.' : kind === 'quick' ? 'Szybki mecz gra się bez power-upów.' : on ? 'Włączone w tym pokoju' : 'W tym pokoju wyłączone'

  return (
    <Sheet name="Power-upy" note={`${state} · trzymasz najwyżej dwa`} onClose={onClose} width={1040} footer={<><small>{optedOut ? 'Masz power-upy wyłączone w Ustawieniach, więc w meczu ich nie zdobywasz.' : 'Używasz jednego na rundę. Na komputerze klawisze Q i E.'}</small><Btn tone="y" data-sfx="close" onClick={onClose}>Jasne</Btn></>}>
      <div className="wp7-wide wp7-power">
        <div className="gg-grow">
          <div className="pwg">
            {POWER_UP_ORDER.map((key) => {
              const here = allowed.includes(key)
              return (
                <button key={key} type="button" className={`pwc ${key === picked ? 'on' : ''}`} style={shade(here ? POWER_UP_LOOK[key].color : 'var(--ql,#b9aed0)')} aria-pressed={key === picked} data-sfx="none" onClick={() => pick(key)}>
                  <i /><span aria-hidden className={`ic ${POWER_UP_LOOK[key].icon}`} /><b>{CARDS[key].name}</b><small>{here ? CARDS[key].short : 'Nie w tym trybie'}</small>
                </button>
              )
            })}
          </div>
          <div className="wp7-earn">
            <b>Jak wpadają</b>
            <ul className="drops">{EARN_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>
            <p>Najwyżej jeden po rundzie, a z dwoma w ręce nie dostajesz kolejnych, dopóki czegoś nie użyjesz.</p>
          </div>
          {onToggle && kind === 'custom' && <div className="set"><span className="gg-grow"><b>Power-upy w tym pokoju</b><p>Zmieniasz dla wszystkich.</p></span><button type="button" className={`tog ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label="Power-upy w tym pokoju" onClick={() => onToggle(!on)}><i /></button></div>}
        </div>
        {picked && !phone && <aside className="pwa" aria-live="polite"><Card id={picked} /></aside>}
      </div>
      {open && phone && <Detail id={open} onClose={() => setOpen(null)} />}
    </Sheet>
  )
}

function Card({ id }: { id: PowerUpKey }) {
  return (
    <>
      <i className="pwab" style={shade(POWER_UP_LOOK[id].color)} />
      <span key={id} aria-hidden className={`ic ${POWER_UP_LOOK[id].icon} pwj`} />
      <h2>{POWER_UPS[id].label}</h2>
      <p>{POWER_UPS[id].desc}</p>
      <p className="pwt">{CARDS[id].tip}</p>
    </>
  )
}

function Detail({ id, onClose }: { id: PowerUpKey; onClose: () => void }) {
  const ref = useDialog(onClose)
  return (
    <>
      <div className="shade" onClick={onClose} />
      <div ref={ref} className="sheetup" role="dialog" aria-modal="true" aria-label={POWER_UPS[id].label}>
        <button type="button" className="xbtn" aria-label="Zamknij" onClick={onClose}>X</button>
        <div className="pwa"><Card id={id} /></div>
      </div>
    </>
  )
}

/** Has this account switched power-ups off (Ustawienia)? False until known. */
function useOwnPowerUpsOff(): boolean {
  const [off, setOff] = useState(false)
  useEffect(() => {
    let alive = true
    fetch('/api/profile/power-ups', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { enabled?: unknown } | null) => {
        if (alive && data && typeof data.enabled === 'boolean') setOff(!data.enabled)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return off
}
