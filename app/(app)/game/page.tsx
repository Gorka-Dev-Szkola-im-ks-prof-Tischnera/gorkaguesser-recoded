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
import type { Floor, Building } from '@/lib/constants'
import type { GameSettings } from '@/lib/gameSettings'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import {
  Map, Loader2, X, LogOut,
  Grid2x2, Contrast, CloudFog, Crop, ZoomIn, FlipHorizontal, SunMoon,
} from 'lucide-react'
import { useRouter } from 'next/navigation'

const MODIFIER_ICONS: Record<string, React.ReactNode> = {
  Grid2x2:        <Grid2x2 className="h-3.5 w-3.5" />,
  Contrast:       <Contrast className="h-3.5 w-3.5" />,
  CloudFog:       <CloudFog className="h-3.5 w-3.5" />,
  Crop:           <Crop className="h-3.5 w-3.5" />,
  ZoomIn:         <ZoomIn className="h-3.5 w-3.5" />,
  FlipHorizontal: <FlipHorizontal className="h-3.5 w-3.5" />,
  SunMoon:        <SunMoon className="h-3.5 w-3.5" />,
}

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

  function handleNext() {
    if (store.phase !== 'round-result') return
    if (store.currentRound >= store.totalRounds) {
      store.finishGame()
    } else {
      store.advanceRound()
      setShowMap(false)
    }
  }

  // ── Round Results ─────────────────────────────────────────────────────────────

  if (hasGuessed && currentResult) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col" style={{ background: '#030712' }}>
        <style>{`
          @keyframes scoreFlyIn { 0% { opacity: 0; transform: translateX(24px) scale(1.2); } 60% { transform: translateX(-2px) scale(0.95); } 100% { opacity: 1; transform: translateX(0) scale(1); } }
          @keyframes fadeInUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes slideInScore { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        `}</style>

        {/* Top bar */}
        <div
          className="shrink-0 px-4 py-2.5 flex items-center justify-between gap-3"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(12px)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-slate-300">Runda {store.currentRound}</span>
            <span className="text-slate-600 text-sm">·</span>
            <span className="text-sm font-bold text-slate-500">Wyniki</span>
          </div>
          <div className="text-xs font-bold text-slate-500">
            {store.currentRound} / {store.totalRounds}
          </div>
        </div>

        {/* Desktop: side by side | Mobile: stacked */}
        <div className="flex flex-col sm:flex-row flex-1 overflow-hidden">

          {/* Map panel */}
          <div
            className="relative flex-1 sm:flex-initial"
            style={{ minHeight: 'min(55dvh, 360px)', borderRight: '1px solid rgba(255,255,255,0.06)' }}
          >
            <FloorPlanMap onGuess={() => {}} hasGuessed result={currentResult} className="h-full" />

            {/* Distance badge */}
            {!currentResult.wrongFloor && currentResult.distance !== null && (
              <div
                className="absolute top-3 left-3 z-10 px-3 py-2 rounded-xl"
                style={{ background: 'rgba(0,0,0,0.75)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', animation: 'fadeInUp 0.4s ease-out' }}
              >
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Twój strzał</p>
                <p className="text-sm font-black text-white">
                  {Math.round(currentResult.distance)} px <span className="text-slate-500 font-normal text-xs">od celu</span>
                </p>
              </div>
            )}
            {currentResult.wrongFloor && (
              <div
                className="absolute top-3 left-3 z-10 px-3 py-2 rounded-xl"
                style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.35)', animation: 'fadeInUp 0.4s ease-out' }}
              >
                <p className="text-xs font-bold text-rose-400">Złe piętro</p>
              </div>
            )}

            {/* Correct location badge */}
            <div
              className="absolute top-3 right-3 z-10 px-3 py-2 rounded-xl"
              style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', backdropFilter: 'blur(8px)', animation: 'fadeInUp 0.4s 0.1s ease-out both' }}
            >
              <p className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest mb-0.5">Prawidłowa lokalizacja</p>
              <p className="text-xs font-bold text-emerald-300">{currentResult.correctName}</p>
              <p className="text-[10px] text-emerald-600">Piętro {currentResult.correctFloor}</p>
            </div>
          </div>

          {/* Score panel */}
          <div className="sm:w-80 xl:w-96 shrink-0 flex flex-col overflow-hidden">
            <div
              className="px-4 py-3 shrink-0 flex items-center justify-between"
              style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
            >
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Twój wynik</span>
              <span className="text-xs text-slate-600">{username}</span>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center p-6 gap-5">
              {/* Round score */}
              <div className="text-center" style={{ animation: 'scoreFlyIn 0.45s ease-out both' }}>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Zdobyte punkty</p>
                <p className="text-6xl font-black tabular-nums" style={{ color: scoreColor(currentResult.score) }}>
                  +{currentResult.score}
                </p>
              </div>

              <div className="w-full h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />

              {/* Total score */}
              <div className="text-center" style={{ animation: 'slideInScore 0.35s 0.15s both ease-out' }}>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Łączny wynik</p>
                <p className="text-3xl font-black text-white tabular-nums">{store.totalScore.toLocaleString('pl-PL')}</p>
              </div>

              {/* Next button */}
              <button
                onClick={handleNext}
                className="w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white transition-all hover:scale-105 active:scale-95"
                style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)', boxShadow: '0 4px 20px rgba(99,102,241,0.4)' }}
              >
                {store.currentRound >= store.totalRounds ? 'Koniec gry →' : 'Następna runda →'}
              </button>

              <button
                onClick={requestLeave}
                className="text-xs text-slate-600 hover:text-slate-400 transition-colors"
              >
                Wyjdź z gry
              </button>
            </div>
          </div>
        </div>

        <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />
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

      {/* TOP LEFT: Round + Timer */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <div
          className="px-3 py-2 rounded-xl flex flex-col gap-0.5"
          style={{ background: 'rgba(0,0,0,0.72)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)' }}
        >
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none">Runda</span>
          <div className="flex items-baseline gap-1 leading-none">
            <span className="text-xl font-black text-white">{store.currentRound}</span>
            <span className="text-slate-500 text-sm font-medium">/ {store.totalRounds}</span>
          </div>
        </div>
        {timeLeft !== null && (
          <div
            className="px-3 py-2 rounded-xl flex flex-col gap-0.5 transition-colors duration-300"
            style={{
              background: isLowTime ? 'rgba(239,68,68,0.2)' : 'rgba(0,0,0,0.72)',
              border: `1px solid ${isLowTime ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.1)'}`,
              backdropFilter: 'blur(10px)',
            }}
          >
            <span className="text-[9px] font-bold uppercase tracking-widest leading-none" style={{ color: isLowTime ? '#f87171' : '#64748b' }}>Czas</span>
            <span className="text-xl font-black leading-none font-mono" style={{ color: isLowTime ? '#f87171' : '#fff' }}>{formatTime(timeLeft)}</span>
          </div>
        )}
      </div>

      {/* TOP CENTER: Active modifiers */}
      {mods.length > 0 && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 pointer-events-none">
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
      )}

      {/* TOP RIGHT: Score pill */}
      <div className="absolute top-3 right-3 z-10">
        <div
          className="flex items-center gap-2.5 px-3 py-2 rounded-2xl"
          style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)', backdropFilter: 'blur(10px)' }}
        >
          <div className="rounded-full overflow-hidden ring-2 ring-indigo-500/50 shrink-0">
            <UserAvatar username={username} size={30} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-slate-400 leading-none mb-0.5 truncate max-w-[80px]">Wynik</p>
            <p className="text-base font-black text-white leading-none">{store.totalScore.toLocaleString('pl-PL')}</p>
          </div>
        </div>
      </div>

      {/* BOTTOM RIGHT: Map thumbnail button */}
      {!showMap && (
        <div className="absolute bottom-4 right-4 z-10">
          <button
            onClick={() => setShowMap(true)}
            className="flex flex-col items-center gap-1.5 p-3 rounded-2xl min-w-[120px] transition-all hover:scale-105 active:scale-95"
            style={{ background: 'rgba(0,0,0,0.75)', border: '1px solid rgba(255,255,255,0.12)', backdropFilter: 'blur(10px)' }}
          >
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Otwórz mapę</span>
            <div
              className="w-24 h-14 rounded-lg overflow-hidden flex items-center justify-center"
              style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)' }}
            >
              <Map className="h-6 w-6 text-indigo-600/60" />
            </div>
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(99,102,241,0.8)', boxShadow: '0 4px 16px rgba(99,102,241,0.4)' }}
            >
              <Map className="h-4 w-4 text-white" />
            </div>
          </button>
        </div>
      )}

      {/* Map panel */}
      {showMap && (
        <div
          className="absolute z-20 bottom-0 right-0 w-full sm:bottom-4 sm:right-4 sm:w-[360px] sm:rounded-2xl overflow-hidden"
          style={{ height: 'min(66dvh, 480px)', border: '1px solid rgba(255,255,255,0.12)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}
        >
          <FloorPlanMap onGuess={handleGuess} hasGuessed={false} className="h-full" />
          <button
            className="absolute top-3 right-3 z-30 p-2 rounded-xl transition-colors"
            style={{ background: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}
            onClick={() => setShowMap(false)}
          >
            <X className="h-4 w-4 text-white" />
          </button>
        </div>
      )}

      {/* BOTTOM LEFT: Hint + Leave */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-col items-start gap-2">
        <div
          className="px-3 py-2 rounded-full text-xs text-slate-300"
          style={{ background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)' }}
        >
          Przeciągnij panoramę · Otwórz mapę aby wskazać
        </div>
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
