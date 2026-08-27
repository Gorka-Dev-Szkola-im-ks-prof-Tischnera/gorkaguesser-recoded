'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ggIcon } from '@/lib/ggAssets'
import { GGButton, GGChip, GGHeading } from '@/components/gg'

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

  /* Each entry kind gets a piece of the design's icon art instead of a lucide
     glyph, and a flat accent block behind its label. */
  const TYPE_ART = {
    new: ggIcon('nature', 'shooting-star'),
    info: ggIcon('ui', 'bubble-alert'),
    bug: ggIcon('emoji', 'ladybug'),
  }

  const TYPE_TONE = {
    new: 'bg-[var(--gg-purple)] text-white',
    info: 'bg-[var(--gg-yellow)] text-[#141118]',
    bug: 'bg-[var(--gg-pink)] text-white',
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgb(11_7_19_/_0.78)] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={PATCH_NOTES.title}
        className="flex max-h-[85vh] w-full max-w-lg -rotate-[0.5deg] flex-col overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]"
      >

        {/* Title bar */}
        <div className="gg-panel-head flex-none">
          <span
            className="font-display text-lg uppercase tracking-[1px] text-white"
            style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}
          >
            Lista zmian
          </span>
          <button
            onClick={dismiss}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold leading-none text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>

        {/* Header */}
        <div className="flex-none border-b-[3px] border-[var(--gg-edge)] px-6 py-5">
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <GGChip tone="purple" tilt>v{PATCH_NOTES.version}</GGChip>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              {PATCH_NOTES.date}
            </span>
          </div>
          <GGHeading level={2} className="m-0 text-xl" style={{ textShadow: '3px 3px 0 var(--gg-yellow)' }}>
            {PATCH_NOTES.title}
          </GGHeading>
          <p className="m-0 mt-2 font-ui text-sm text-[var(--gg-muted)]">
            Witaj w oficjalnej wersji GórkaGuesser!
          </p>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
          {PATCH_NOTES.entries.map((entry, entryIndex) => (
            <div key={`${entry.type}-${entryIndex}`}>
              <span
                className={`mb-3 inline-flex -rotate-1 items-center gap-2 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1.5px] shadow-[2px_2px_0_var(--gg-shadow)] ${TYPE_TONE[entry.type]}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={TYPE_ART[entry.type]} alt="" aria-hidden draggable={false} className="w-4" />
                {entry.label}
              </span>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {entry.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 font-ui text-sm leading-relaxed text-[var(--gg-ink)]">
                    <span
                      aria-hidden
                      className="mt-[7px] h-2 w-2 flex-none rotate-45 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)]"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="gg-graph flex flex-none flex-wrap items-center justify-between gap-4 border-t-[3px] border-[var(--gg-edge)] px-6 py-4">
          <Link
            href="/changelog"
            className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] no-underline decoration-dashed underline-offset-4 hover:underline"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('ui', 'arrow-right')} alt="" aria-hidden draggable={false} className="w-4" />
            Pełny changelog
          </Link>
          <GGButton size="sm" onClick={dismiss}>
            Rozumiem!
          </GGButton>
        </div>
      </div>
    </div>
  )
}
