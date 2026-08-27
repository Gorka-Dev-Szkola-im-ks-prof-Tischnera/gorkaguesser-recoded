'use client'

import { useEffect, useState } from 'react'
import { ggIcon } from '@/lib/ggAssets'
import { GGCheckbox, GGSticker } from '@/components/gg'

interface Props {
  onAccepted: () => void
  onCancel: () => void
}

const RULES = [
  'Brak treści NSFW, obscenicznych lub obraźliwych',
  'Brak zdjęć innych osób bez ich zgody',
  'Moderatorzy mogą usunąć nieodpowiednie zdjęcia bez ostrzeżenia',
]

export default function UploadConsentModal({ onAccepted, onCancel }: Props) {
  const [checked, setChecked] = useState(false)

  // If already accepted before, skip modal immediately
  useEffect(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('uploadConsent') === '1') {
      onAccepted()
    }
  }, [onAccepted])

  function handleConfirm() {
    localStorage.setItem('uploadConsent', '1')
    onAccepted()
  }

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-[rgb(11_7_19_/_0.78)] px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Zanim prześlesz zdjęcie"
        className="relative w-full max-w-sm -rotate-[0.5deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]"
      >
        <div className="gg-panel-head">
          <span className="font-display text-lg uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}>
            Zanim prześlesz
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start gap-3">
            <GGSticker art="blobNervous" rotate={-6} float={4} className="w-[62px] flex-none" />
            <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
              Przesyłając zdjęcia akceptujesz poniższe zasady:
            </p>
          </div>

          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {RULES.map((rule) => (
              <li key={rule} className="flex items-start gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ggIcon('ui', 'shield')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="mt-px w-5 flex-none select-none"
                />
                <span className="font-ui text-[13px] leading-relaxed text-[var(--gg-ink)]">{rule}</span>
              </li>
            ))}
          </ul>

          <GGCheckbox
            checked={checked}
            onChange={setChecked}
            label="Rozumiem i akceptuję zasady"
            className="border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] p-3"
          />

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="gg-lift flex-1 cursor-pointer rounded-[3px] border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-4 py-2.5 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] shadow-[3px_3px_0_var(--gg-shadow)]"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!checked}
              className="flex-1 -rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-display text-sm uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
            >
              Potwierdź
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
