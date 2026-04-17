'use client'

import React, { useState, useEffect } from 'react'
import { X, Grid2x2, Contrast, CloudFog, Crop, ZoomIn, FlipHorizontal, SunMoon, ChevronRight } from 'lucide-react'
import {
  type GameSettings, type ModifierKey,
  MODIFIERS, DEFAULT_SETTINGS,
  calcModifierCost, calcXpBoost, calcCoinsBoost,
} from '@/lib/gameSettings'
import Image from 'next/image'

const LUCIDE_ICONS: Record<string, React.ReactNode> = {
  Grid2x2:        <Grid2x2 className="h-4 w-4" />,
  Contrast:       <Contrast className="h-4 w-4" />,
  CloudFog:       <CloudFog className="h-4 w-4" />,
  Crop:           <Crop className="h-4 w-4" />,
  ZoomIn:         <ZoomIn className="h-4 w-4" />,
  FlipHorizontal: <FlipHorizontal className="h-4 w-4" />,
  SunMoon:        <SunMoon className="h-4 w-4" />,
}

const ROUNDS_OPTIONS = [1, 3, 5, 7, 10]
const TIME_OPTIONS: { label: string; value: number }[] = [
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
  { label: '∞', value: 0 },
]

const GAMEMODE_OPTIONS: { key: GameSettings['gamemode']; label: string; description: string }[] = [
  { key: 'standard',        label: 'Standard',       description: 'Bez ograniczeń' },
  { key: 'no_move',         label: 'Nie ruszaj się', description: 'Brak obracania kamery' },
  { key: 'no_zoom',         label: 'Bez zoomu',      description: 'Scrollowanie wyłączone' },
  { key: 'no_move_no_zoom', label: 'Hardcore',       description: 'Brak ruchu i zoomu' },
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

interface Props {
  userCoins: number
  onStart: (settings: GameSettings) => void
  onClose?: () => void
}

export default function SoloSettingsModal({ userCoins, onStart, onClose }: Props) {
  const [settings, setSettings] = useState<GameSettings>(loadSaved)

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(settings)) } catch {}
  }, [settings])

  const cost = calcModifierCost(settings.modifiers, settings.rounds)
  const xpBoost = calcXpBoost(settings.modifiers)
  const coinsBoost = calcCoinsBoost(settings.modifiers)
  const canAfford = userCoins >= cost
  const canStart = canAfford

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
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4">
      <div className="bg-slate-900 border border-slate-700/60 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg flex flex-col max-h-[92dvh] overflow-hidden shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/60">
          <h2 className="font-bold text-lg text-slate-100">Ustawienia gry</h2>
          {onClose && (
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">

          {/* Rounds */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Rundy</p>
            <div className="flex gap-2">
              {ROUNDS_OPTIONS.map((r) => (
                <button
                  key={r}
                  onClick={() => set('rounds', r)}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    settings.rounds === r
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Time per round */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Czas na rundę</p>
            <div className="flex gap-2">
              {TIME_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  onClick={() => set('timePerRound', t.value)}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    settings.timePerRound === t.value
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Gamemode */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Tryb gry</p>
            <div className="grid grid-cols-2 gap-2">
              {GAMEMODE_OPTIONS.map((g) => (
                <button
                  key={g.key}
                  onClick={() => set('gamemode', g.key)}
                  className={`p-3 rounded-xl text-left transition-colors border ${
                    settings.gamemode === g.key
                      ? 'bg-indigo-600/20 border-indigo-500/60 text-indigo-300'
                      : 'bg-slate-800/60 border-slate-700/40 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <p className="text-sm font-semibold">{g.label}</p>
                  <p className="text-xs opacity-70 mt-0.5">{g.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Modifiers */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Modyfikatory</p>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(MODIFIERS) as [ModifierKey, typeof MODIFIERS[ModifierKey]][]).map(([key, conf]) => {
                const active = settings.modifiers.includes(key)
                const hasCost = conf.coinCost > 0
                return (
                  <button
                    key={key}
                    onClick={() => toggleModifier(key)}
                    className={`relative p-3 rounded-xl text-left transition-colors border ${
                      active
                        ? 'bg-indigo-600/20 border-indigo-500/60'
                        : 'bg-slate-800/60 border-slate-700/40 hover:bg-slate-800'
                    }`}
                  >
                    <div className={`flex items-center gap-2 mb-1 ${active ? 'text-indigo-300' : 'text-slate-300'}`}>
                      {LUCIDE_ICONS[conf.icon] ?? null}
                      <span className="text-sm font-semibold">{conf.label}</span>
                    </div>
                    <p className={`text-xs ${active ? 'text-indigo-400/70' : 'text-slate-500'}`}>{conf.description}</p>
                    <p className={`text-xs mt-1 font-semibold ${active ? 'text-indigo-300' : 'text-slate-400'}`}>
                      +{Math.round(conf.xpBoost * 100)}% XP
                    </p>
                    {hasCost && (
                      <div className="absolute top-2 right-2 flex items-center gap-0.5 bg-amber-500/20 border border-amber-500/30 rounded-md px-1.5 py-0.5">
                        <span className="text-[10px] font-bold text-amber-400">{conf.coinCost}</span>
                        <Image src="/icons/Coins_money.png" alt="" width={10} height={10} className="w-2.5 h-2.5" />
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

        </div>

        {/* Sticky footer */}
        <div className="border-t border-slate-700/60 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
          {/* Boosts */}
          {settings.modifiers.length > 0 && (
            <div className="flex items-center gap-3 text-xs">
              {xpBoost > 0 && (
                <span className="bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 rounded-full px-2.5 py-1 font-semibold">
                  +{Math.round(xpBoost * 100)}% XP
                </span>
              )}
              {coinsBoost > 0 && (
                <span className="bg-amber-500/15 text-amber-400 border border-amber-500/20 rounded-full px-2.5 py-1 font-semibold">
                  +{Math.round(coinsBoost * 100)}% 🪙
                </span>
              )}
            </div>
          )}

          {/* Cost + start */}
          <div className="flex items-center gap-3">
            {cost > 0 && (
              <div className={`flex items-center gap-1.5 text-sm font-semibold ${canAfford ? 'text-amber-400' : 'text-rose-400'}`}>
                <Image src="/icons/Coins_money.png" alt="" width={14} height={14} className="w-3.5 h-3.5" />
                <span>-{cost}</span>
              </div>
            )}
            {!canAfford && cost > 0 && (
              <span className="text-xs text-rose-400">Za mało monet</span>
            )}
            <button
              disabled={!canStart}
              onClick={() => onStart(settings)}
              className="ml-auto flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-colors
                disabled:opacity-40 disabled:cursor-not-allowed
                enabled:bg-indigo-600 enabled:hover:bg-indigo-500 enabled:text-white"
            >
              Zagraj
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
