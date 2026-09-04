'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useGuestGameStore } from '@/features/game/useGuestGameStore'
import PanoramaViewer, { type PanoramaViewerHandle } from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import GameSummary from '@/features/game/GameSummary'
import type { Floor } from '@/lib/constants'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'

function scoreColor(score: number) {
  if (score >= 400) return 'var(--gg-lime)'
  if (score >= 200) return 'var(--gg-yellow)'
  return 'var(--gg-pink)'
}

function scoreBlob(score: number, wrongFloor: boolean) {
  if (wrongFloor) return ggArt('blobShocked')
  if (score >= 400) return ggArt('blobCelebrate')
  if (score >= 200) return ggArt('blobThinking')
  return ggArt('blobSad')
}

/** The yellow "GOŚĆ" tape that marks every guest surface. */
function GuestTape({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-block -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-[2px] font-mono text-[9px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] ${className}`}>
      Gość
    </span>
  )
}

/** Full-bleed dark wall with the halftone dot grid. */
function GameWall({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1B1524] px-4">
      <span aria-hidden className="gg-dots pointer-events-none fixed inset-0" />
      <div className="relative">{children}</div>
    </div>
  )
}

export default function GuestGamePage() {
  const store = useGuestGameStore()
  const [showMap, setShowMap] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const resultPanoRef = useRef<PanoramaViewerHandle>(null)

  useEffect(() => {
    if (store.phase === 'idle') store.startGame()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (store.phase === 'finished') {
    return (
      <div className="min-h-screen bg-[#140B20]">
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
        <div className="fixed inset-x-0 bottom-0 z-[120] border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Link
            href="/register"
            className="mx-auto flex max-w-sm -rotate-[0.6deg] items-center justify-center rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-pink)] px-4 py-3 font-display text-[16px] uppercase tracking-[1.5px] text-white no-underline shadow-[0_0_0_2px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-y-0.5"
            style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
          >
            Zarejestruj się i zapisz wyniki
          </Link>
        </div>
      </div>
    )
  }

  if (store.loadError) {
    return (
      <GameWall>
        <div className="gg-surface flex max-w-sm -rotate-1 flex-col items-center gap-3 p-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('blobBroken')}
            alt=""
            aria-hidden
            draggable={false}
            width={80}
            height={80}
            className="w-20 select-none object-contain"
            style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.3))' }}
          />
          <p className="m-0 font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">Nie można załadować gry</p>
          <p className="m-0 font-mono text-[11px] text-[var(--gg-meta)]">{store.loadError}</p>
          <button type="button" onClick={() => store.startGame()} className="gg-submit px-5 py-2.5 text-sm">
            Spróbuj ponownie
          </button>
          <Link href="/" className="font-mono text-[11px] text-[var(--gg-link)] no-underline hover:text-[var(--gg-pink)]">
            ← wróć do strony głównej
          </Link>
        </div>
      </GameWall>
    )
  }

  if (store.phase === 'loading' || store.phase === 'idle' || !store.currentPanorama) {
    return (
      <GameWall>
        <div className="gg-surface flex -rotate-1 flex-col items-center gap-3 px-8 py-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('blobThinking')}
            alt=""
            aria-hidden
            draggable={false}
            width={72}
            height={72}
            className="w-[72px] select-none object-contain"
            style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.3))' }}
          />
          <Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" />
          <p className="m-0 font-hand text-[22px] text-[var(--gg-muted)]">Ładowanie gry...</p>
        </div>
      </GameWall>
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

  // ── Round result ─────────────────────────────────────────────────────────────

  if (hasGuessed && currentResult) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#1B1524]">

        {/* Panorama — takes every pixel the paper panel below doesn't need */}
        <section aria-label="Panorama rundy" className="relative min-h-[190px] flex-1 overflow-hidden">
          <PanoramaViewer
            ref={resultPanoRef}
            panoramaPath={store.currentPanorama.imageUrl}
            className="h-full w-full"
          />

          <div className="pointer-events-none absolute left-4 top-4 z-10 flex max-w-[60%] flex-col items-start gap-2">
            <GuestTape />
            <span
              className="max-w-full truncate border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
              style={{ animation: 'ggfadeinup 0.4s ease-out' }}
            >
              {currentResult.correctName} · piętro {currentResult.correctFloor}
            </span>
          </div>

          {/* Reset view — flies the camera back to where the round started */}
          <button
            type="button"
            onClick={() => resultPanoRef.current?.resetView()}
            aria-label="Wróć do pozycji startowej"
            title="Wróć do pozycji startowej"
            className="group absolute right-4 top-4 z-10 flex h-12 w-12 gg-press cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-y-0.5 hover:-rotate-3 active:translate-y-[2px] active:shadow-[0_0_0_3px_var(--gg-halo),1px_1px_0_rgb(0_0_0_/_0.45)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggIcon('nature', 'compass')}
              alt=""
              aria-hidden
              draggable={false}
              width={30}
              height={30}
              className="w-[30px] select-none object-contain transition-transform duration-300 group-hover:rotate-[-20deg]"
            />
          </button>
        </section>

        {/* Paper panel — content-sized, pinned to the bottom edge */}
        <div
          className="relative max-h-[62dvh] shrink-0 overflow-y-auto border-t-4 border-[var(--gg-edge)] bg-[var(--gg-paper)]"
          style={{ boxShadow: '0 -8px 0 rgb(0 0 0 / 0.3)', animation: 'ggslideup 0.28s ease-out' }}
        >
          <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:gap-6 sm:p-6 md:grid-cols-2 md:items-stretch">

            {/* Answer map */}
            <div className="h-[254px] -rotate-[0.5deg] shadow-[0_0_0_3px_var(--gg-halo),7px_8px_0_var(--gg-shadow)] sm:h-[272px] md:h-auto md:min-h-[264px]">
              <FloorPlanMap onGuess={() => {}} hasGuessed result={currentResult} className="h-full" />
            </div>

            {/* Score card */}
            <div className="relative overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-5 shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] rotate-[0.5deg]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggArt('splotchMagenta')}
                alt=""
                aria-hidden
                draggable={false}
                className="pointer-events-none absolute -right-[16%] -top-[14%] w-[70%] select-none opacity-70"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={scoreBlob(currentResult.score, currentResult.wrongFloor)}
                alt=""
                aria-hidden
                draggable={false}
                className="pointer-events-none absolute bottom-3 right-3 w-[72px] select-none"
                style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.35))' }}
              />

              <span
                className={`relative inline-block -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)] ${
                  currentResult.wrongFloor ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-lime)] text-[#141118]'
                }`}
              >
                {currentResult.wrongFloor ? 'Złe piętro!' : 'Runda zaliczona'}
              </span>

              <div className="relative mt-3.5 flex items-baseline gap-2.5">
                <span
                  className="font-num text-[52px] leading-none tabular-nums"
                  style={{ color: scoreColor(currentResult.score), textShadow: '3px 3px 0 var(--gg-purple)' }}
                >
                  +{currentResult.score}
                </span>
                <span className="font-hand text-[22px] text-[var(--gg-pink)]">pkt!</span>
              </div>

              <p className="relative mt-1.5 mb-0 font-mono text-[12px] text-[var(--gg-muted)]">
                {currentResult.wrongFloor
                  ? 'pinezka na złym piętrze — runda bez punktów'
                  : currentResult.distance !== null
                    ? `odległość: ${Math.round(currentResult.distance)} px od celu`
                    : 'odległość: — px'}
              </p>

              <div
                className="relative my-4 h-[3px]"
                style={{ background: 'repeating-linear-gradient(90deg, var(--gg-sketch) 0 10px, transparent 10px 18px)' }}
              />

              <div className="relative flex flex-wrap gap-2.5">
                <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-[5px] font-mono text-[12px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} width={15} height={15} className="w-[15px] select-none" />
                  {store.totalScore.toLocaleString('pl-PL')} pkt łącznie
                </span>
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="relative mt-5 w-full gg-press cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-3 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--gg-halo),1px_1px_0_var(--gg-edge)]"
                style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
              >
                {store.currentRound >= store.totalRounds ? 'Koniec gry →' : 'Następna runda →'}
              </button>

              <p className="relative mb-0 mt-3.5 font-mono text-[10px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
                Runda {store.currentRound}/{store.totalRounds}
              </p>

              <Link
                href="/register"
                className="relative mt-3 block text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] no-underline hover:text-[var(--gg-pink)]"
              >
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
    <div className="fixed inset-0 z-[100] overflow-hidden bg-[#1B1524]">
      <PanoramaViewer panoramaPath={store.currentPanorama.imageUrl} className="h-full w-full" />

      {/* TOP LEFT: round tape */}
      <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-2 sm:left-[18px] sm:top-4">
        <span className="-rotate-[1.5deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-2.5 py-1.5 font-num text-[13px] tracking-[2px] text-white shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] sm:px-3.5 sm:py-2 sm:text-[16px]">
          Runda {store.currentRound}/{store.totalRounds}
        </span>
        <GuestTape />
      </div>

      {/* TOP RIGHT: score tape + exit */}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-2 sm:right-[18px] sm:top-4 sm:gap-3">
        <span className="inline-flex rotate-[1.5deg] items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-2.5 py-1.5 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] sm:px-3.5 sm:py-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} width={18} height={18} className="w-4 select-none sm:w-[18px]" />
          <span className="font-num text-[14px] leading-none text-[var(--gg-yellow)] sm:text-[16px]">
            {store.totalScore.toLocaleString('pl-PL')}
          </span>
          <span className="hidden font-mono text-[9px] font-bold tracking-[1px] text-[#9587AE] sm:inline">PKT</span>
        </span>
        <Link
          href="/login"
          aria-label="Wyjdź z gry"
          title="Wyjdź z gry"
          className="flex h-10 w-10 items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-lg font-bold text-[var(--gg-ink)] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:rotate-90 hover:text-[var(--gg-pink)]"
        >
          ×
        </Link>
      </div>

      {/* BOTTOM RIGHT: the graph-paper map button */}
      {!showMap && (
        <button
          type="button"
          onClick={openMap}
          aria-label="Otwórz mapę"
          className="gg-graph absolute bottom-5 right-4 z-10 flex h-[78px] w-[78px] cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150 hover:-rotate-2 hover:scale-105 sm:bottom-[18px] sm:right-[18px] sm:h-[104px] sm:w-[104px]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggArt('crosshair')} alt="" aria-hidden draggable={false} className="w-9 select-none sm:w-[46px]" />
          <span className="absolute -bottom-[11px] left-1/2 -translate-x-1/2 -rotate-2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-[2px] font-mono text-[9px] font-bold tracking-[1px] text-[#141118]">
            Mapa
          </span>
        </button>
      )}

      {/* Map drawer */}
      {showMap && (
        <aside
          className="absolute inset-x-0 bottom-0 z-20 flex h-[min(72dvh,540px)] flex-col border-t-4 border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_-10px_0_rgb(0_0_0_/_0.35)] sm:inset-y-0 sm:left-auto sm:right-0 sm:h-auto sm:w-[min(400px,92vw)] sm:border-l-4 sm:border-t-0 sm:shadow-[-10px_0_0_rgb(0_0_0_/_0.35)]"
          style={{ animation: 'ggslideup 0.2s ease-out' }}
          aria-label="Plan szkoły"
        >
          <div className="flex shrink-0 items-center justify-between gap-2.5 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-3">
            <span className="font-display text-[17px] uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>
              Plan szkoły
            </span>
            <button
              type="button"
              onClick={() => setShowMap(false)}
              aria-label="Zamknij mapę"
              className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
            >
              ×
            </button>
          </div>

          <div className="min-h-0 flex-1 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <FloorPlanMap
              onGuess={handleGuess}
              hasGuessed={false}
              className="h-full"
              persistKey={`guest-${store.sessionId}-${store.currentRound}`}
            />
          </div>
        </aside>
      )}

      {/* BOTTOM LEFT: handwritten nudge */}
      {!hasOpenedMap && !showMap && (
        <span
          className="absolute bottom-5 left-4 z-10 max-w-[52vw] -rotate-2 border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.6)] px-3 py-1 font-hand text-[17px] text-white sm:max-w-none sm:text-[22px]"
          style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
        >
          <span className="hidden sm:inline">rozejrzyj się i otwórz mapę!</span>
          <span className="sm:hidden">otwórz mapę!</span>
        </span>
      )}
    </div>
  )
}
