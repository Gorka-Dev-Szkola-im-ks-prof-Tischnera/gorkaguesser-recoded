'use client'

import { useAccessibility } from '@/components/AccessibilityProvider'
import { A11Y_ZOOM_STEPS, type A11ySettings, type A11yZoom } from '@/lib/accessibility'

/**
 * A row is a `role="switch"` button rather than a checkbox: these settings take
 * effect the moment they are pressed, there is no form to submit, and a switch
 * is what a screen reader should announce for a live on/off control.
 */
function SwitchRow({
  title,
  hint,
  checked,
  onToggle,
}: {
  title: string
  hint: string
  checked: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent p-0 text-left"
    >
      <span className="min-w-0">
        <span className="block font-ui text-[14px] font-bold text-[var(--gg-ink)]">{title}</span>
        <span className="mt-0.5 block font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">{hint}</span>
      </span>
      <span
        aria-hidden
        className={`flex h-[26px] w-[48px] flex-none items-center border-[3px] border-[var(--gg-edge)] px-[3px] shadow-[2px_2px_0_var(--gg-shadow)] transition-colors duration-100 ${
          checked ? 'justify-end bg-[var(--gg-lime)]' : 'justify-start bg-[var(--gg-track)]'
        }`}
      >
        <span className="h-[14px] w-[14px] bg-[var(--gg-edge)]" />
      </span>
    </button>
  )
}

const TOGGLES: Array<{ key: keyof Omit<A11ySettings, 'zoom'>; title: string; hint: string }> = [
  {
    key: 'reduceMotion',
    title: 'Mniej ruchu',
    hint: 'Zatrzymuje animacje, przewijające się taśmy i unoszące się naklejki. Włącza się też automatycznie, jeśli Twój system ma ustawione ograniczenie animacji.',
  },
  {
    key: 'highContrast',
    title: 'Wysoki kontrast',
    hint: 'Ciemniejszy tekst pomocniczy, pełne krawędzie zamiast szkicowanych i wyraźna obwódka wokół zaznaczonego elementu.',
  },
  {
    key: 'noTilt',
    title: 'Wyprostowany układ',
    hint: 'Ustawia proste wszystkie przekrzywione karty, naklejki i przyciski.',
  },
  {
    key: 'underlineLinks',
    title: 'Podkreślone linki',
    hint: 'Podkreśla linki w treści, żeby nie były rozpoznawalne wyłącznie po kolorze.',
  },
]

/**
 * The controls behind the accessibility statement at /dostepnosc.
 *
 * Everything is stored locally and applied by CSS keyed on `<html>` data
 * attributes, so there is no save button and nothing to wait for: press a
 * switch and the page under it changes. See lib/accessibility.ts.
 */
export default function AccessibilitySettings() {
  const { settings, set, reset } = useAccessibility()

  return (
    <div className="mt-2 flex flex-col gap-5 border-[3px] border-dashed border-[var(--gg-sketch)] p-4">
      <span className="font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">
        Twoje ustawienia dostępności
      </span>

      <div className="flex flex-col gap-4">
        {TOGGLES.map((t) => (
          <SwitchRow
            key={t.key}
            title={t.title}
            hint={t.hint}
            checked={settings[t.key]}
            onToggle={() => set(t.key, !settings[t.key])}
          />
        ))}
      </div>

      {/* Zoom is a scale, not an on/off, so it gets a radio group. */}
      <div role="radiogroup" aria-labelledby="a11y-zoom-label" className="flex flex-col gap-2">
        <span id="a11y-zoom-label" className="font-ui text-[14px] font-bold text-[var(--gg-ink)]">
          Powiększenie interfejsu
        </span>
        <span className="font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">
          Skaluje całą stronę, tak samo jak powiększenie w przeglądarce, ale zapamiętane na stałe.
        </span>
        <div className="mt-1 flex flex-wrap gap-2">
          {A11Y_ZOOM_STEPS.map((step: A11yZoom) => {
            const active = settings.zoom === step
            return (
              <button
                key={step}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set('zoom', step)}
                className={`cursor-pointer border-[3px] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors ${
                  active
                    ? 'border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
                    : 'border-dashed border-[var(--gg-sketch)] bg-transparent text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
                }`}
              >
                {step}%
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
        <button
          type="button"
          onClick={reset}
          className="cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          Przywróć domyślne
        </button>
        <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          Zmiany zapisują się od razu
        </span>
      </div>
    </div>
  )
}
