'use client'

import React, { useState, useEffect } from 'react'
import { GGCurrencyIcon, GGIcon } from '@/components/gg'
import { ggIcon } from '@/lib/ggAssets'
import {
  type GameSettings, type ModifierKey,
  MODIFIERS, DEFAULT_SETTINGS,
  calcXpBoost, calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime,
} from '@/lib/gameSettings'

/** Design icon art for every modifier — one flat PNG per switch. */
export const MODIFIER_ART: Record<ModifierKey, string> = {
  pixelated:     ggIcon('emoji', 'robot'),
  grayscale:     ggIcon('nature', 'moon'),
  fog_of_war:    ggIcon('nature', 'cloud'),
  cropped_view:  ggIcon('object', 'scissors'),
  zoomed_in:     ggIcon('fun', 'target'),
  mirror:        ggIcon('fun', 'arrow'),
  inverted:      ggIcon('nature', 'sun'),
  tighter_guess: ggIcon('nature', 'lightning'),
}

const ROUNDS_OPTIONS = [1, 3, 5, 7, 10]
const TIME_OPTIONS: { label: string; value: number }[] = [
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
  { label: '∞', value: 0 },
]

const GAMEMODE_OPTIONS: { key: GameSettings['gamemode']; label: string; description: string; gemBonus: number }[] = [
  { key: 'standard',        label: 'Standard',       description: 'Bez ograniczeń',         gemBonus: 0  },
  { key: 'no_zoom',         label: 'Bez zoomu',      description: 'Scrollowanie wyłączone',  gemBonus: 20 },
  { key: 'no_move',         label: 'Nie ruszaj się', description: 'Brak obracania kamery',   gemBonus: 25 },
  { key: 'no_move_no_zoom', label: 'Hardcore',       description: 'Brak ruchu i zoomu',      gemBonus: 50 },
]

const LS_KEY = 'soloGameSettings'

function loadSaved(): GameSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/** Section label — Space Mono micro-caps, the design's only section marker. */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="gg-meta mb-2.5">{children}</p>
}

/** Rounds / time selector chip: solid lime when picked, dashed sketch when not. */
const CHIP_BASE =
  'flex-1 min-w-[58px] cursor-pointer rounded-[3px] px-4 py-2.5 font-display text-[15px] uppercase tracking-[1px] transition-all duration-150'
const CHIP_ON =
  'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_4px_0_var(--gg-edge)] -rotate-1'
const CHIP_OFF =
  'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-ink)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'

interface Props {
  userCoins?: number
  onStart: (settings: GameSettings) => void
  onClose?: () => void
}

export default function SoloSettingsModal({ onStart, onClose }: Props) {
  const [settings, setSettings] = useState<GameSettings>(loadSaved)

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(settings)) } catch {}
  }, [settings])

  const xpBoost = calcXpBoost(settings.modifiers)
  const coinsBoost = calcCoinsBoost(settings.modifiers)
  const gemsBoost = calcGemsBoostFromRestriction(settings.gamemode) + calcGemsBoostFromTime(settings.timePerRound)

  function toggleModifier(key: ModifierKey) {
    setSettings((s) => {
      const next = s.modifiers.includes(key)
        ? s.modifiers.filter((m) => m !== key)
        : [...s.modifiers, key]
      return { ...s, modifiers: next }
    })
  }

  function set<K extends keyof GameSettings>(k: K, v: GameSettings[K]) {
    setSettings((s) => ({ ...s, [k]: v }))
  }

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#1B1524]">
      {/* Dot wall + ink scrim — the design's settings backdrop */}
      <span aria-hidden className="gg-dots pointer-events-none fixed inset-0" />
      <span aria-hidden className="pointer-events-none fixed inset-0 bg-[rgb(11_7_19_/_0.72)]" />

      <div className="relative flex justify-center px-4 py-6 sm:py-10">
        {/* Capped column: the body scrolls inside the card so the "Zagraj" CTA
            in the footer stays on screen instead of sitting a screen or two
            below the modifier grid on a phone. */}
        <div className="flex max-h-[92dvh] w-full max-w-[640px] -rotate-[0.5deg] flex-col overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_var(--gg-shadow)]">

          {/* Header — dark bar, Zupiter title, hex gear, SOLO tape */}
          <div className="relative flex shrink-0 items-center justify-between gap-2.5 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-5 py-3.5">
            <h2
              className="m-0 font-display text-[19px] uppercase tracking-[1px] text-white sm:text-[22px]"
              style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}
            >
              Ustawienia gry
            </h2>
            <span className="absolute -top-[13px] left-4 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-[3px] font-mono text-[11px] font-bold tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
              SOLO
            </span>
            <div className="flex items-center gap-3">
              <GGIcon group="hexbtn" name="gear" size={34} className="hidden sm:block" />
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Zamknij ustawienia"
                  className="cursor-pointer border-0 bg-transparent font-mono text-xl font-bold leading-none text-white transition-colors hover:text-[var(--gg-pink)]"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Body */}
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">

            {/* Rounds */}
            <div>
              <SectionLabel>Rundy</SectionLabel>
              <div className="flex flex-wrap gap-2.5">
                {ROUNDS_OPTIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={settings.rounds === r}
                    onClick={() => set('rounds', r)}
                    className={`${CHIP_BASE} ${settings.rounds === r ? CHIP_ON : CHIP_OFF}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Time per round */}
            <div>
              <SectionLabel>Czas na rundę</SectionLabel>
              <div className="flex flex-wrap gap-2.5">
                {TIME_OPTIONS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={settings.timePerRound === t.value}
                    onClick={() => set('timePerRound', t.value)}
                    className={`${CHIP_BASE} ${settings.timePerRound === t.value ? CHIP_ON : CHIP_OFF}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Gamemode */}
            <div>
              <SectionLabel>Tryb gry</SectionLabel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {GAMEMODE_OPTIONS.map((g, i) => {
                  const on = settings.gamemode === g.key
                  return (
                    <button
                      key={g.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set('gamemode', g.key)}
                      className={`cursor-pointer rounded-[4px] px-3.5 py-3 text-left transition-all duration-150 ${
                        i % 2 ? 'rotate-[0.5deg]' : '-rotate-[0.5deg]'
                      } ${
                        on
                          ? 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),5px_5px_0_var(--gg-edge)]'
                          : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-ink)] hover:border-[var(--gg-pink)]'
                      }`}
                    >
                      <span className="block font-ui text-[15px] font-bold">{g.label}</span>
                      <span className="mt-0.5 block font-ui text-[11px] opacity-75">{g.description}</span>
                      <span
                        className={`mt-1.5 inline-block border-2 px-[7px] py-[2px] font-mono text-[11px] font-bold tracking-[1px] ${
                          on
                            ? 'border-[var(--gg-edge)] bg-[var(--gg-cyan)] text-[#141118]'
                            : 'border-[var(--gg-sketch)] bg-transparent text-[var(--gg-meta)]'
                        }`}
                      >
                        {g.gemBonus > 0 ? `+${g.gemBonus}% GEMÓW` : 'BAZOWO'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Modifiers */}
            <div>
              <SectionLabel>Modyfikatory · kliknij, aby przełączyć</SectionLabel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(Object.entries(MODIFIERS) as [ModifierKey, typeof MODIFIERS[ModifierKey]][]).map(([key, conf], i) => {
                  const active = settings.modifiers.includes(key)
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleModifier(key)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-[4px] px-3 py-2.5 text-left transition-all duration-150 ${
                        i % 2 ? 'rotate-[0.5deg]' : '-rotate-[0.5deg]'
                      } ${
                        active
                          ? 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),5px_5px_0_var(--gg-edge)]'
                          : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-ink)] opacity-90 hover:border-[var(--gg-pink)] hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={MODIFIER_ART[key]}
                        alt=""
                        aria-hidden
                        draggable={false}
                        width={34}
                        height={34}
                        className={`h-[34px] w-[34px] flex-none select-none object-contain ${active ? '' : 'opacity-55'}`}
                        style={{ filter: 'drop-shadow(1px 2px 0 rgb(0 0 0 / 0.25))' }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-ui text-[14px] font-bold">{conf.label}</span>
                        <span className="block font-ui text-[11px] opacity-70">{conf.description}</span>
                        <span className="mt-[3px] block font-mono text-[11px] font-bold opacity-90">
                          +{Math.round(conf.xpBoost * 100)}% XP · +{Math.round(conf.coinsBoost * 100)}% MONET
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Footer — graph paper, boost tape, pink CTA */}
          <div className="gg-graph flex shrink-0 flex-wrap items-center gap-2.5 border-t-[3px] border-[var(--gg-edge)] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {/* A boost tape only appears once it is actually worth something —
                "+0% GEMÓW" is noise, not information. */}
            {xpBoost > 0 && (
              <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[#B18FE0] px-2.5 py-[5px] font-mono text-[12px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="xp" size={15} />
                +{Math.round(xpBoost * 100)}% XP
              </span>
            )}
            {coinsBoost > 0 && (
              <span className="inline-flex rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-[5px] font-mono text-[12px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="coins" size={15} />
                +{Math.round(coinsBoost * 100)}% MONET
              </span>
            )}
            {gemsBoost > 0 && (
              <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2.5 py-[5px] font-mono text-[12px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="gems" size={14} />
                +{Math.round(gemsBoost * 100)}% GEMÓW
              </span>
            )}
            <button
              type="button"
              onClick={() => onStart(settings)}
              className="ml-auto -rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-7 py-3 font-display text-[18px] uppercase tracking-[1.5px] text-white shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_var(--gg-edge)] transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-[3px] hover:shadow-[0_0_0_3px_var(--gg-halo),8px_10px_0_var(--gg-edge)] active:translate-x-[3px] active:translate-y-1 active:shadow-[0_0_0_3px_var(--gg-halo),1px_2px_0_var(--gg-edge)]"
              style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
            >
              Zagraj →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
