'use client'

import { useAccessibility } from '@/components/AccessibilityProvider'
import { say } from '@/components/redesign/app/say'
import { useLowTimeFx, writeLowTimeFx } from '@/components/settings/lowTimeFx'
import { A11Y_DEFAULTS, A11Y_ZOOM_STEPS, type A11ySettings } from '@/lib/accessibility'
import { sfx, useSfx } from '@/lib/redesign/sfx'

const KEYS = Object.keys(A11Y_DEFAULTS) as (keyof A11ySettings)[]

const LOOKS: { key: Exclude<keyof A11ySettings, 'zoom'>; name: string; note: string }[] = [
  { key: 'reduceMotion', name: 'Mniej ruchu', note: 'Zatrzymuje animacje, przejścia i drgania. Włącza się sam, gdy Twój system ma ograniczenie animacji.' },
  { key: 'highContrast', name: 'Wysoki kontrast', note: 'Mocniejszy tekst pomocniczy, wyraźne ramki pól i grubsza obwódka wokół zaznaczonego elementu.' },
  { key: 'noTilt', name: 'Wyprostowany układ', note: 'Prostuje przekrzywione karty, naklejki i przyciski.' },
  { key: 'underlineLinks', name: 'Podkreślone linki', note: 'Żeby link w tekście było widać nie tylko po kolorze.' },
]

function Switch({ name, note, on, flip, quiet }: { name: string; note: string; on: boolean; flip: () => void; /** makes its own sound */ quiet?: boolean }) {
  return (
    <div className="gswr">
      <span className="gg-grow"><b>{name}</b><small>{note}</small></span>
      <button type="button" className={`tog ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={name} data-sfx={quiet ? 'none' : undefined} onClick={flip}><i /></button>
    </div>
  )
}

/**
 * The switches the accessibility statement talks about, on the page itself: a guest has no Settings, and whoever needs them should not have to look.
 * They write the same stores as Settings, so the two always show the same.
 */
export function Switches() {
  const { settings, set, reset } = useAccessibility()
  const sound = useSfx()
  const lowTime = useLowTimeFx()
  const changed = KEYS.some((k) => settings[k] !== A11Y_DEFAULTS[k])

  const back = () => {
    reset()
    say('Wygląd jest taki jak na początku', { undo: () => KEYS.forEach((k) => set(k, settings[k])) })
  }

  return (
    <div className="gsw">
      {LOOKS.map(({ key, name, note }) => <Switch key={key} name={name} note={note} on={settings[key]} flip={() => set(key, !settings[key])} />)}
      <Switch name="Efekt kończącego się czasu" note="Czerwone brzegi i bicie serca w ostatnich sekundach rundy. Zegar zostaje." on={lowTime} flip={() => writeLowTimeFx(!lowTime)} />
      <Switch
        name="Dźwięki gry"
        note="Kliki, monety, dzwonek na koniec czasu. Bez nich niczego nie przegapisz, wszystko widać też na ekranie."
        on={sound.on}
        quiet
        flip={() => {
          sound.setOn(!sound.on)
          if (!sound.on) sfx.play('on')
        }}
      />
      <div className="gswr wp12-size">
        <span className="gg-grow"><b id="wp12-size">Powiększenie</b><small>Skaluje cały interfejs, a przeglądarka pamięta to na stałe.</small></span>
        <div className="seg four" role="group" aria-labelledby="wp12-size">
          {A11Y_ZOOM_STEPS.map((step) => <button key={step} type="button" className={settings.zoom === step ? 'on' : ''} aria-pressed={settings.zoom === step} onClick={() => set('zoom', step)}>{step}%</button>)}
        </div>
      </div>
      {changed && <button type="button" className="lnk" onClick={back}>Przywróć domyślny wygląd</button>}
    </div>
  )
}
