'use client'

import { useEffect, useState } from 'react'
import { useGuestGameStore } from '@/features/game/useGuestGameStore'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import RoundResult from '@/features/game/RoundResult'
import GameSummary from '@/features/game/GameSummary'
import type { Floor } from '@/lib/constants'
import { Map, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function GuestGamePage() {
  const store = useGuestGameStore()
  const [showMap, setShowMap] = useState(false)

  useEffect(() => {
    if (store.phase === 'idle') {
      store.startGame()
    }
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
          <Link href="/" className="text-slate-500 text-sm hover:text-slate-300">
            Wróć do strony głównej
          </Link>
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

  function handleGuess(x: number, y: number, floor: Floor) {
    store.submitGuess(x, y, floor)
    setShowMap(true)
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

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-950">
      {/* Panorama — full screen */}
      <div className="absolute inset-0">
        <PanoramaViewer panoramaPath={store.currentPanorama.panoramaPath} className="h-full w-full" />
      </div>

      {/* Top HUD */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/70 to-transparent">
        <Link href="/login">
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/20">
            <X className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex items-center gap-3 text-white text-sm font-medium">
          <span className="bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-semibold px-2 py-0.5 rounded-full">
            Gość
          </span>
          <span>Runda {store.currentRound}/{store.totalRounds}</span>
          <span className="text-indigo-300 font-bold">{store.totalScore} pkt</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowMap(!showMap)}
          className="text-white hover:bg-white/20 gap-1.5"
        >
          <Map className="h-4 w-4" />
          <span className="hidden sm:inline">Mapa</span>
        </Button>
      </div>

      {/* Map panel */}
      {showMap && (
        <div className="absolute bottom-0 right-0 z-20
          sm:bottom-4 sm:right-4 sm:w-80 sm:h-80 sm:rounded-lg
          w-full h-full sm:border sm:border-slate-700">
          <FloorPlanMap
            onGuess={handleGuess}
            hasGuessed={hasGuessed}
            result={currentResult}
            className="h-full"
          />
          <button
            className="absolute top-2 right-2 sm:hidden z-30 rounded-full bg-slate-800 p-1.5 text-slate-300"
            onClick={() => setShowMap(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile map toggle FAB */}
      {!showMap && !hasGuessed && (
        <button
          onClick={() => setShowMap(true)}
          className="absolute bottom-6 right-6 z-20 sm:hidden rounded-full bg-indigo-600 p-4 shadow-lg text-white"
        >
          <Map className="h-5 w-5" />
        </button>
      )}

      {/* Round result */}
      {hasGuessed && currentResult && (
        <RoundResult
          result={currentResult}
          currentRound={store.currentRound}
          totalRounds={store.totalRounds}
          onNext={handleNext}
        />
      )}
    </div>
  )
}
