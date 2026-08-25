'use client'

import { useEffect, useState } from 'react'
import { ShieldCheck, X } from 'lucide-react'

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
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-sm bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 space-y-5 shadow-2xl">

        <button
          onClick={onCancel}
          className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div>
          <h2 className="text-lg font-bold text-slate-50">Zanim prześlesz zdjęcie</h2>
          <p className="text-slate-400 text-sm mt-1">Przesyłając zdjęcia akceptujesz poniższe zasady:</p>
        </div>

        <ul className="space-y-2.5">
          {RULES.map((rule) => (
            <li key={rule} className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-indigo-400 mt-0.5 shrink-0" />
              <span className="text-sm text-slate-300">{rule}</span>
            </li>
          ))}
        </ul>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-slate-600 bg-slate-800 accent-indigo-500 shrink-0 cursor-pointer"
          />
          <span className="text-sm text-slate-300 select-none">Rozumiem i akceptuję zasady</span>
        </label>

        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors"
          >
            Anuluj
          </button>
          <button
            onClick={handleConfirm}
            disabled={!checked}
            className="flex-1 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
          >
            Potwierdź
          </button>
        </div>
      </div>
    </div>
  )
}
