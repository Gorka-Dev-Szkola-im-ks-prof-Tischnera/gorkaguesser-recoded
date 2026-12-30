'use client'

import { useAccessibility } from '@/components/AccessibilityProvider'
import { A11Y_ZOOM_STEPS, type A11ySettings } from '@/lib/accessibility'
import { Choice, Row, Switch } from './parts'

const SWITCHES: readonly { key: keyof Omit<A11ySettings, 'zoom'>; icon: string; title: string; hint: string }[] = [
  { key: 'reduceMotion', icon: 'i-wind', title: 'Mniej ruchu', hint: 'Zatrzymuje animacje, przewijające się taśmy i unoszące się naklejki. Włącza się samo, gdy tak ma ustawione Twój system.' },
  { key: 'noTilt', icon: 'ic-check', title: 'Wyprostowany układ', hint: 'Ustawia proste wszystkie przekrzywione karty, naklejki i przyciski.' },
  { key: 'highContrast', icon: 'i-glasses', title: 'Wysoki kontrast', hint: 'Ciemniejszy tekst pomocniczy, pełne krawędzie zamiast szkicowanych i wyraźna obwódka wokół zaznaczonego elementu.' },
  { key: 'underlineLinks', icon: 'ic-compass', title: 'Podkreślone linki', hint: 'Podkreśla linki w treści, żeby nie były rozpoznawalne wyłącznie po kolorze.' },
]
const ZOOMS = A11Y_ZOOM_STEPS.map((step) => ({ id: step, name: `${step}%` }))

/** How the game looks and moves in this browser: lib/accessibility.ts puts it on the whole page at once. A guest has the same switches on /dostepnosc. */
export function LookRows() {
  const { settings, set } = useAccessibility()
  return (
    <>
      {SWITCHES.map(({ key, icon, title, hint }) => <Row key={key} icon={icon} title={title} hint={hint} end={<Switch name={title} on={settings[key]} onFlip={(on) => set(key, on)} />} />)}
      <Row icon="i-target" title="Powiększenie interfejsu" hint="Skaluje całą grę i zapamiętuje to na stałe. Większy ekran przesuwasz palcem albo myszką.">
        <Choice name="Powiększenie interfejsu" options={ZOOMS} value={settings.zoom} onPick={(zoom) => set('zoom', zoom)} />
      </Row>
    </>
  )
}
