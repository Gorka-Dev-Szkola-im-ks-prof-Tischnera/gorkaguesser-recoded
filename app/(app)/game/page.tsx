'use client'

import { useEffect, useState } from 'react'
import { useGameStore } from '@/features/game/useGameStore'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import RoundResult from '@/features/game/RoundResult'
import GameSummary from '@/features/game/GameSummary'
import type { Floor } from '@/lib/constants'
import { Map, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function GamePage() {
  const store = useGameStore()
  const [showMap, setShowMap] = useState(false)

  useEffect(() => {
    if (store.phase === 'idle') {
      store.startGame()
    }
  }, [])

  if (store.phase === 'finished') {
    return (
      <GameSummary
        totalScore={store.totalScore}
        coinsEarned={store.coinsEarned}
        xpEarned={store.xpEarned}
        levelsGained={store.levelsGained}
        rounds={store.rounds}
        onPlayAgain={() => { store.reset(); store.startGame() }}
      />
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
    if (store.phase === 'round-result') {
      if (store.currentRound < store.totalRounds) {
        store.advanceRound()
        setShowMap(false)
      }
    }
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Panorama — full screen */}
      <div className="absolute inset-0">
        <PanoramaViewer panoramaPath={store.currentPanorama.panoramaPath} className="h-full w-full" />
      </div>

      {/* Top HUD */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/70 to-transparent">
        <Link href="/home">
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/20">
            <X className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex items-center gap-4 text-white text-sm font-medium">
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

      {/* Map panel — desktop: bottom-right overlay; mobile: full overlay */}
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
          {/* Mobile close map */}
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
