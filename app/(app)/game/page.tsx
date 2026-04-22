'use client'

import React, { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useGameStore } from '@/features/game/useGameStore'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import GameSummary from '@/features/game/GameSummary'
import SoloSettingsModal from '@/components/SoloSettingsModal'
import { LeaveWarningModal, useLeaveWarning } from '@/features/game/LeaveWarningModal'
import { UserAvatar } from '@/components/UserAvatar'
import { FLOOR_MAP_IMAGES } from '@/lib/constants'
import type { Floor, Building } from '@/lib/constants'
import type { GameSettings } from '@/lib/gameSettings'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import {
  Map, Loader2, X, LogOut, Eye, EyeOff,
  Grid2x2, Contrast, CloudFog, Crop, ZoomIn as ZoomInIcon, FlipHorizontal, SunMoon,
} from 'lucide-react'
import { useRouter } from 'next/navigation'

const MODIFIER_ICONS: Record<string, React.ReactNode> = {
  Grid2x2:        <Grid2x2 className="h-3.5 w-3.5" />,
  Contrast:       <Contrast className="h-3.5 w-3.5" />,
  CloudFog:       <CloudFog className="h-3.5 w-3.5" />,
  Crop:           <Crop className="h-3.5 w-3.5" />,
  ZoomIn:         <ZoomInIcon className="h-3.5 w-3.5" />,
  FlipHorizontal: <FlipHorizontal className="h-3.5 w-3.5" />,
  SunMoon:        <SunMoon className="h-3.5 w-3.5" />,
}

const MAP_THUMBNAIL_SRC = FLOOR_MAP_IMAGES['WF-1'][1] ?? '/maps/gg_floor_1.png'

function formatTime(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return m > 0 ? `${m}:${sec.toString().padStart(2, '0')}` : `${sec}s`
}

function scoreColor(score: number) {
  if (score >= 400) return '#10b981'
  if (score >= 200) return '#f59e0b'
  return '#ef4444'
}

export default function GamePage() {
  const store = useGameStore()
  const { data: session } = useSession()
  const [showMap, setShowMap] = useState(false)
  const [showSettings, setShowSettings] = useState(true)
  const [showOriginal, setShowOriginal] = useState(false)
  const [showResultMap, setShowResultMap] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const [userCoins, setUserCoins] = useState(0)
  const [activeSettings, setActiveSettings] = useState<GameSettings | null>(null)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const router = useRouter()

  const isPlaying = store.phase === 'playing' || store.phase === 'round-result'
  const { showModal: showLeaveModal, requestLeave, handleCancel: handleLeaveCancel, handleConfirm: handleLeaveConfirm } = useLeaveWarning(
    isPlaying,
    () => { store.reset(); router.push('/home') }
  )

  useEffect(() => {
    if (store.phase === 'finished') store.reset()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!session) return
    fetch('/api/profile').then((r) => r.json()).then((d) => setUserCoins(d.coins ?? 0))
  }, [session])

  // Round countdown timer
  useEffect(() => {
    if (!activeSettings || activeSettings.timePerRound === 0 || store.phase !== 'playing') {
      setTimeLeft(null)
      return
    }
    setTimeLeft(activeSettings.timePerRound)
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t === null || t <= 1) { clearInterval(interval); return 0 }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [store.phase, store.currentRound, activeSettings])

  // Auto-submit when timer expires
  useEffect(() => {
    if (timeLeft === 0 && store.phase === 'playing') {
      store.submitGuess(0, 0, 1, 'WF-1', true)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft])

  // M key toggles map
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && store.phase === 'playing') {
        setShowMap((s) => !s)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [store.phase])

  function handleStart(settings: GameSettings) {
    setActiveSettings(settings)
    setShowSettings(false)
    store.startGame(settings)
  }

  if (store.phase === 'finished') {
    return (
      <GameSummary
        totalScore={store.totalScore}
        totalRounds={store.totalRounds}
        coinsEarned={store.coinsEarned}
        gemsEarned={store.gemsEarned}
        xpEarned={store.xpEarned}
        levelsGained={store.levelsGained}
        rounds={store.rounds}
        onPlayAgain={() => { store.reset(); setShowSettings(true) }}
      />
    )
  }

  if (showSettings) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <SoloSettingsModal userCoins={userCoins} onStart={handleStart} onClose={() => router.push('/home')} />
      </div>
    )
  }

  if (store.phase === 'loading' || store.phase === 'idle' || !store.currentPanorama) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p>Ładowanie gry...</p>
        </div>
      </div>
    )
  }

  const currentResult = store.rounds.find((r) => r.roundNumber === store.currentRound) ?? null
  const hasGuessed = store.phase === 'round-result'
  const mods: ModifierKey[] = activeSettings?.modifiers ?? []
  const isLowTime = timeLeft !== null && timeLeft <= 10
  const username = session?.user?.name ?? 'Gracz'

  function handleGuess(x: number, y: number, floor: Floor, building: Building) {
    store.submitGuess(x, y, floor, building)
    setShowMap(false)
  }

  function openMap() {
    setShowMap(true)
    if (!hasOpenedMap) setHasOpenedMap(true)
  }

  function handleNext() {
    if (store.phase !== 'round-result') return
    setShowOriginal(false)
    setShowResultMap(false)
    if (store.currentRound >= store.totalRounds) {
      store.finishGame()
    } else {
      store.advanceRound()
      setShowMap(false)
    }
  }

  // ── Round Results — panorama stays visible, bottom overlay for score/actions ──

  if (hasGuessed && currentResult) {
    const isLast = store.currentRound >= store.totalRounds
    return (
      <div className="fixed inset-0 z-[100] overflow-hidden bg-slate-950">
        <style>{`
          @keyframes resultSlideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes mapSlideIn { from { opacity: 0; transform: translateY(10px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
        `}</style>
        <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />

        {/* Panorama — still visible (same one the player was guessing) */}
        <PanoramaViewer
          panoramaPath={store.currentPanorama.panoramaPath}
          className="h-full w-full"
          modifiers={showOriginal ? [] : mods}
          gamemode="standard"
        />

        {/* Bottom result panel */}
        <div
          className="absolute bottom-0 left-0 right-0 z-10"
          style={{ background: 'rgba(3,7,18,0.93)', backdropFilter: 'blur(18px)', borderTop: '1px solid rgba(255,255,255,0.08)', animation: 'resultSlideUp 0.3s ease-out' }}
        >
          <div className="max-w-xl mx-auto px-4 py-4 flex flex-col gap-3">
            {/* Info row */}
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                  Runda {store.currentRound} / {store.totalRounds}
                </p>
                {currentResult.wrongFloor ? (
                  <p className="text-sm font-semibold text-rose-400">Złe piętro!</p>
                ) : currentResult.distance !== null ? (
                  <p className="text-sm text-slate-300">
                    <span className="font-bold text-white">{Math.round(currentResult.distance)} px</span>
                    <span className="text-slate-500"> od celu</span>
                  </p>
                ) : null}
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  📍 {currentResult.correctName} · piętro {currentResult.correctFloor}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-4xl font-black tabular-nums leading-none" style={{ color: scoreColor(currentResult.score) }}>
                  {currentResult.score}
                </p>
                <p className="text-[10px] text-slate-500 mt-1">
                  Łącznie: <span className="text-slate-300 font-bold">{store.totalScore.toLocaleString('pl-PL')}</span>
                </p>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2">
              {mods.length > 0 && (
                <button
                  onClick={() => setShowOriginal((v) => !v)}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors shrink-0"
                  style={{
                    background: showOriginal ? 'rgba(99,102,241,0.2)' : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${showOriginal ? 'rgba(99,102,241,0.45)' : 'rgba(255,255,255,0.1)'}`,
                    color: showOriginal ? '#a5b4fc' : '#94a3b8',
                  }}
                >
                  {showOriginal ? <EyeOff className="h-4 w-4 shrink-0" /> : <Eye className="h-4 w-4 shrink-0" />}
                  <span className="hidden sm:inline">{showOriginal ? 'Z modyfik.' : 'Oryginał'}</span>
                </button>
              )}
              <button
                onClick={() => setShowResultMap((v) => !v)}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors shrink-0"
                style={{
                  background: showResultMap ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${showResultMap ? 'rgba(16,185,129,0.4)' : 'rgba(255,255,255,0.1)'}`,
                  color: showResultMap ? '#34d399' : '#94a3b8',
                }}
              >
                <Map className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Mapa</span>
              </button>
              <button
                onClick={handleNext}
                className="flex-1 py-2.5 rounded-xl font-bold text-sm text-white transition-all hover:scale-[1.02] active:scale-[0.98]"
                style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)', boxShadow: '0 4px 16px rgba(99,102,241,0.35)' }}
              >
                {isLast ? 'Pokaż wyniki →' : 'Następna runda →'}
              </button>
            </div>

            {/* Result map panel — shows where you guessed vs. correct location */}
            {showResultMap && (
              <div className="h-[240px] sm:h-[300px]" style={{ animation: 'mapSlideIn 0.2s ease-out' }}>
                <FloorPlanMap onGuess={() => {}} hasGuessed result={currentResult} className="h-full" />
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ── Playing ───────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-slate-950">
      <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />

      <PanoramaViewer
        panoramaPath={store.currentPanorama.panoramaPath}
        className="h-full w-full"
        modifiers={mods}
        gamemode={activeSettings?.gamemode ?? 'standard'}
      />

      {/* TOP LEFT: Round + Timer — compact on mobile */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
        <div
          className="px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl flex flex-col gap-0.5"
          style={{ background: 'rgba(0,0,0,0.72)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)' }}
        >
          <span className="hidden sm:block text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none">Runda</span>
          <div className="flex items-baseline gap-0.5 leading-none">
            <span className="text-sm sm:text-xl font-black text-white">{store.currentRound}</span>
            <span className="text-slate-500 text-xs sm:text-sm font-medium">/{store.totalRounds}</span>
          </div>
        </div>
        {timeLeft !== null && (
          <div
            className="px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl flex flex-col gap-0.5 transition-colors duration-300"
            style={{
              background: isLowTime ? 'rgba(239,68,68,0.2)' : 'rgba(0,0,0,0.72)',
              border: `1px solid ${isLowTime ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.1)'}`,
              backdropFilter: 'blur(10px)',
            }}
          >
            <span className="hidden sm:block text-[9px] font-bold uppercase tracking-widest leading-none" style={{ color: isLowTime ? '#f87171' : '#64748b' }}>Czas</span>
            <span className="text-sm sm:text-xl font-black leading-none font-mono" style={{ color: isLowTime ? '#f87171' : '#fff' }}>{formatTime(timeLeft)}</span>
          </div>
        )}
      </div>

      {/* TOP CENTER: Active modifiers — full chips on sm+, single count pill on mobile */}
      {mods.length > 0 && (
        <>
          {/* Mobile: single compact pill */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 sm:hidden pointer-events-none">
            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap"
              style={{ background: 'rgba(99,102,241,0.25)', border: '1px solid rgba(99,102,241,0.45)', color: '#a5b4fc', backdropFilter: 'blur(10px)' }}
            >
              {mods.length === 1
                ? <>{MODIFIER_ICONS[MODIFIERS[mods[0]]?.icon ?? ''] ?? null}{MODIFIERS[mods[0]]?.label ?? mods[0]}</>
                : <>{mods.length} modyfik.</>
              }
            </div>
          </div>
          {/* Desktop: all chips */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-2 pointer-events-none">
            {mods.map((m) => {
              const mod = MODIFIERS[m]
              const IconEl = mod?.icon ? MODIFIER_ICONS[mod.icon] : null
              return (
                <div
                  key={m}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{ background: 'rgba(99,102,241,0.25)', border: '1px solid rgba(99,102,241,0.45)', color: '#a5b4fc', backdropFilter: 'blur(10px)' }}
                >
                  {IconEl}
                  {mod?.label ?? m}
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* TOP RIGHT: Score pill — compact on mobile */}
      <div className="absolute top-3 right-3 z-10">
        <div
          className="flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl"
          style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)', backdropFilter: 'blur(10px)' }}
        >
          <div className="hidden sm:block rounded-full overflow-hidden ring-2 ring-indigo-500/50 shrink-0">
            <UserAvatar username={username} size={30} />
          </div>
          <div className="min-w-0">
            <p className="hidden sm:block text-[10px] text-slate-400 leading-none mb-0.5 truncate max-w-[80px]">Wynik</p>
            <p className="text-sm sm:text-base font-black text-white leading-none">{store.totalScore.toLocaleString('pl-PL')}</p>
          </div>
        </div>
      </div>

      {/* BOTTOM RIGHT: Map button — compact icon on mobile, thumbnail on sm+ */}
      {!showMap && (
        <div className="absolute bottom-4 right-4 z-10">
          <button
            onClick={openMap}
            className="sm:hidden w-14 h-14 rounded-2xl flex items-center justify-center transition-all active:scale-95"
            style={{ background: 'rgba(99,102,241,0.85)', boxShadow: '0 4px 20px rgba(99,102,241,0.45)', border: '1px solid rgba(99,102,241,0.6)' }}
          >
            <Map className="h-6 w-6 text-white" />
          </button>
          <button
            onClick={openMap}
            className="hidden sm:flex flex-col items-center gap-1.5 p-2 rounded-2xl min-w-[100px] transition-all hover:scale-105 active:scale-95 overflow-hidden"
            style={{ background: 'rgba(3,7,18,0.85)', border: '1px solid rgba(100,116,139,0.35)', backdropFilter: 'blur(10px)' }}
          >
            <div className="w-24 h-14 rounded-lg overflow-hidden relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={MAP_THUMBNAIL_SRC} alt="" className="w-full h-full object-cover opacity-50" draggable={false} />
              <div className="absolute inset-0 bg-indigo-950/40" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Map className="h-5 w-5 text-indigo-400/80" />
              </div>
            </div>
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Otwórz mapę</span>
          </button>
        </div>
      )}

      {/* Map panel — slides in from bottom on mobile */}
      {showMap && (
        <div
          className="absolute z-20 bottom-0 right-0 w-full sm:bottom-4 sm:right-4 sm:w-[360px] sm:rounded-2xl overflow-hidden"
          style={{ height: 'min(66dvh, 480px)', border: '1px solid rgba(100,116,139,0.3)', boxShadow: '0 8px 32px rgba(0,0,0,0.6)', animation: 'mapSlideIn 0.2s ease-out' }}
        >
          <style>{`@keyframes mapSlideIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }`}</style>
          <FloorPlanMap onGuess={handleGuess} hasGuessed={false} className="h-full" />
          <button
            className="absolute top-3 right-3 z-30 p-2.5 rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}
            onClick={() => setShowMap(false)}
          >
            <X className="h-4 w-4 text-white" />
          </button>
        </div>
      )}

      {/* BOTTOM LEFT: Hint (hidden after first map open) + Leave */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-col items-start gap-2">
        {!hasOpenedMap && (
          <div
            className="px-3 py-2 rounded-full text-xs text-slate-300"
            style={{ background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)' }}
          >
            <span className="hidden sm:inline">Przeciągnij panoramę · Otwórz mapę aby wskazać</span>
            <span className="sm:hidden">Otwórz mapę aby wskazać</span>
          </div>
        )}
        <button
          onClick={requestLeave}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-400/70 hover:text-rose-300 transition-colors"
          style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)' }}
        >
          <LogOut className="h-3.5 w-3.5" />
          Wyjdź
        </button>
      </div>
    </div>
  )
}
