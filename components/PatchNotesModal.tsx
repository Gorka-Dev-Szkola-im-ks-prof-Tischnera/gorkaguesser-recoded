'use client'

import { useEffect, useState } from 'react'
import { X, Sparkles, AlertCircle, Bug, Wrench } from 'lucide-react'
import Link from 'next/link'

const CURRENT_VERSION = '1.0.0'

const PATCH_NOTES = {
  version: '1.0.0',
  date: '22 Maja 2026',
  title: 'Oficjalna Premiera – Lato 2026',
  entries: [
    {
      type: 'new' as const,
      label: 'Nowości',
      items: [
        'GórkaGuesser wychodzi z Bety – witaj w oficjalnej wersji!',
        'Sezon Lato 2026 – nowy karnet z 25 nagrodami',
        '5 nowych ramek profilowych z motywem letnim',
        '5 nowych motywów tła profilu (letnie)',
        'Boostery XP i Coinów są teraz w pełni funkcjonalne',
        'Nowy, zbalansowany system poziomów – level 50 jest teraz osiągalny',
        'Migracja postępu – twoje poziomy zostały przeliczone według nowego systemu',
      ]
    },
    {
      type: 'info' as const,
      label: 'Zmiany balansu',
      items: [
        'Mnożnik XP na poziom zmieniony z 1.5× na 1.07× – znacznie łatwiejsza progresja',
        'XP za coin podwojone – więcej XP za każdą rozgrywkę',
        'Osiągnięcie poziomu 50 wymaga teraz ok. 250 gier (wcześniej matematycznie niemożliwe)',
        'Istniejący postęp graczy został przeliczony na nową skalę',
      ]
    },
    {
      type: 'new' as const,
      label: 'Boostery',
      items: [
        'XP Boost x2 (24h) – aktywuj z ekwipunku na profilu',
        'Coins Boost x1.5 (12h) – aktywuj z ekwipunku na profilu',
        'Darmowy XP Boost (2h) – codziennie za darmo w sklepie',
        'Aktywne boostery są teraz wyświetlane z licznikiem czasu',
      ]
    },
  ]
}

export default function PatchNotesModal() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const seen = localStorage.getItem('gg_patch_version')
    if (seen !== CURRENT_VERSION) {
      setVisible(true)
    }
  }, [])

  function dismiss() {
    localStorage.setItem('gg_patch_version', CURRENT_VERSION)
    setVisible(false)
  }

  if (!visible) return null

  const typeIcons = {
    new: <Sparkles className="h-3.5 w-3.5 text-violet-400" />,
    info: <AlertCircle className="h-3.5 w-3.5 text-amber-400" />,
    bug: <Bug className="h-3.5 w-3.5 text-rose-400" />,
  }

  const typeColors = {
    new: 'text-violet-300',
    info: 'text-amber-300',
    bug: 'text-rose-300',
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl w-full max-w-lg shadow-2xl max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-slate-800/60">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-violet-500/20 border border-violet-500/30 text-violet-300">
                v{PATCH_NOTES.version}
              </span>
              <span className="text-xs text-slate-500 font-medium">{PATCH_NOTES.date}</span>
            </div>
            <h2 className="font-display text-xl uppercase tracking-[1px] text-slate-100">{PATCH_NOTES.title}</h2>
            <p className="text-sm text-slate-400 mt-1">Witaj w oficjalnej wersji GórkaGuesser!</p>
          </div>
          <button onClick={dismiss} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors mt-0.5 shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {PATCH_NOTES.entries.map((entry) => (
            <div key={entry.type}>
              <div className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider mb-2.5 ${typeColors[entry.type]}`}>
                {typeIcons[entry.type]}
                {entry.label}
              </div>
              <ul className="space-y-1.5">
                {entry.items.map((item, i) => (
                  <li key={i} className="text-sm text-slate-300 flex items-start gap-2 leading-relaxed">
                    <span className="mt-1.5 w-1 h-1 rounded-full bg-slate-600 shrink-0 block" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800/60 flex items-center justify-between gap-4">
          <Link href="/changelog" className="text-xs text-slate-500 hover:text-slate-300 transition-colors font-medium flex items-center gap-1 group">
            <Wrench className="h-3 w-3" />
            <span>Pełny changelog</span>
          </Link>
          <button onClick={dismiss} className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm transition-colors">
            Rozumiem!
          </button>
        </div>
      </div>
    </div>
  )
}
