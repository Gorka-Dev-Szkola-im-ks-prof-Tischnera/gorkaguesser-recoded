'use client'

import React, { useEffect, useState } from 'react'
import { useGuestGameStore } from '@/features/game/useGuestGameStore'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import GameSummary from '@/features/game/GameSummary'
import { FLOOR_MAP_IMAGES } from '@/lib/constants'
import type { Floor } from '@/lib/constants'
import { Map, Loader2, X, LogOut, Info } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

const MAP_THUMBNAIL_SRC = FLOOR_MAP_IMAGES['WF-1'][1]

function scoreColor(score: number) {
  if (score >= 400) return '#10b981'
  if (score >= 200) return '#f59e0b'
  return '#ef4444'
}

export default function GuestGamePage() {
  const store = useGuestGameStore()
  const [showMap, setShowMap] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)

  useEffect(() => {
    if (store.phase === 'idle') store.startGame()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (store.phase === 'finished') {
    return (
      <div className="min-h-screen bg-slate-950">
        <GameSummary
          totalScore={store.totalScore}
          totalRounds={store.totalRounds}
          coinsEarned={0}
          gemsEarned={0}
          xpEarned={0}
          levelsGained={0}
          rounds={store.rounds}
          sessionId={null}
          onPlayAgain={() => { store.reset(); store.startGame() }}
        />
        <div className="fixed bottom-0 left-0 right-0 p-4 flex flex-col gap-2 max-w-sm mx-auto">
          <Link href="/register" className="w-full">
            <Button className="w-full bg-indigo-600 hover:bg-indigo-500 text-white">
              Zarejestruj się i zapisz wyniki
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  if (store.loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-rose-400 font-semibold">Nie można załadować gry</p>
          <p className="text-slate-500 text-sm">{store.loadError}</p>
          <Button onClick={() => store.startGame()} className="bg-indigo-600 hover:bg-indigo-500">
            Spróbuj ponownie
          </Button>
          <Link href="/" className="text-slate-500 text-sm hover:text-slate-300">Wróć do strony głównej</Link>
        </div>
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

  function openMap() {
    setShowMap(true)
    setHasOpenedMap(true)
  }

  function handleGuess(x: number, y: number, floor: Floor) {
    store.submitGuess(x, y, floor)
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
            <span className="bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">Gość</span>
            <span className="text-sm font-bold text-slate-300">Runda {store.currentRound}</span>
            <span className="text-slate-600 text-sm">·</span>
            <span className="text-sm font-bold text-slate-500">Wyniki</span>
          </div>
          <div className="text-xs font-bold text-slate-500">{store.currentRound} / {store.totalRounds}</div>
        </div>

        {/* Desktop: side by side | Mobile: stacked */}
        <div className="flex flex-col sm:flex-row flex-1 overflow-hidden">

          {/* Map panel */}
          <div
            className="relative flex-1 sm:flex-initial"
            style={{ minHeight: 'min(55dvh, 360px)', borderRight: '1px solid rgba(255,255,255,0.06)' }}
          >
            <FloorPlanMap onGuess={() => {}} hasGuessed result={currentResult} className="h-full" />

            {!currentResult.wrongFloor && currentResult.distance !== null && (
              <div
                className="absolute top-3 left-3 z-10 px-3 py-2 rounded-xl"
                style={{ background: 'rgba(0,0,0,0.75)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', animation: 'fadeInUp 0.4s ease-out' }}
              >
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Twój strzał</p>
                <p className="text-sm font-black text-white">{Math.round(currentResult.distance)} px <span className="text-slate-500 font-normal text-xs">od celu</span></p>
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
              <span className="bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full">Gość</span>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center p-6 gap-5">
              <div className="text-center" style={{ animation: 'scoreFlyIn 0.45s ease-out both' }}>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Zdobyte punkty</p>
                <p className="text-4xl sm:text-6xl font-black tabular-nums" style={{ color: scoreColor(currentResult.score) }}>+{currentResult.score}</p>
              </div>

              <div className="w-full h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />

              <div className="text-center" style={{ animation: 'slideInScore 0.35s 0.15s both ease-out' }}>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Łączny wynik</p>
                <p className="text-3xl font-black text-white tabular-nums">{store.totalScore.toLocaleString('pl-PL')}</p>
              </div>

              <button
                onClick={handleNext}
                className="w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white transition-all hover:scale-105 active:scale-95"
                style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)', boxShadow: '0 4px 20px rgba(99,102,241,0.4)' }}
              >
                {store.currentRound >= store.totalRounds ? 'Koniec gry →' : 'Następna runda →'}
              </button>

              <Link href="/register" className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors">
                Zarejestruj się i zapisz wyniki →
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Playing ───────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-slate-950">
      <PanoramaViewer panoramaPath={store.currentPanorama.panoramaPath} className="h-full w-full" />

      {/* TOP LEFT: Round pill — compact on mobile */}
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
      </div>

      {/* TOP RIGHT: Score + Guest badge — compact on mobile */}
      <div className="absolute top-3 right-3 z-10">
        <div
          className="flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl"
          style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)', backdropFilter: 'blur(10px)' }}
        >
          <span className="hidden sm:inline bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">Gość</span>
          <div className="min-w-0">
            <p className="hidden sm:block text-[10px] text-slate-400 leading-none mb-0.5">Wynik</p>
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
            className="hidden sm:flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all hover:scale-105 active:scale-95"
            style={{ background: 'rgba(3,7,18,0.85)', border: '1px solid rgba(100,116,139,0.35)', backdropFilter: 'blur(10px)' }}
          >
            <div className="w-24 h-14 rounded-lg overflow-hidden relative">
              <img src={MAP_THUMBNAIL_SRC} alt="" className="w-full h-full object-cover opacity-50" />
              <div className="absolute inset-0 bg-indigo-950/40" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Map className="h-5 w-5 text-indigo-400/80" />
              </div>
            </div>
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Otwórz mapę</span>
          </button>
        </div>
      )}

      {/* Map panel */}
      {showMap && (
        <div
          className="absolute z-20 bottom-0 right-0 w-full sm:bottom-4 sm:right-4 sm:w-[360px] sm:rounded-2xl overflow-hidden"
          style={{ height: 'min(66dvh, 480px)', border: '1px solid rgba(100,116,139,0.3)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)', animation: 'mapSlideIn 0.2s ease-out' }}
        >
          <style>{`@keyframes mapSlideIn { from { opacity: 0; transform: translateY(12px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }`}</style>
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

      {/* BOTTOM LEFT: Hint + Exit */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-col items-start gap-2">
        {!hasOpenedMap ? (
          <div
            className="px-3 py-2 rounded-full text-xs text-slate-300"
            style={{ background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)' }}
          >
            <span className="hidden sm:inline">Przeciągnij panoramę · Otwórz mapę aby wskazać</span>
            <span className="sm:hidden">Otwórz mapę aby wskazać</span>
          </div>
        ) : (
          <button
            title="Przeciągnij panoramę · Otwórz mapę aby wskazać"
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)' }}
          >
            <Info className="h-4 w-4 text-slate-400" />
          </button>
        )}
        <Link
          href="/login"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-400/70 hover:text-rose-300 transition-colors"
          style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)' }}
        >
          <LogOut className="h-3.5 w-3.5" />
          Wyjdź
        </Link>
      </div>
    </div>
  )
}
