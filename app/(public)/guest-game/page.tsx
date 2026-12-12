'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useGuestGameStore } from '@/features/game/useGuestGameStore'
import PanoramaViewer, { type PanoramaViewerHandle } from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import GameSummary from '@/features/game/GameSummary'
import type { Floor } from '@/lib/constants'
import { formatDistance } from '@/lib/scoreUtils'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import GGCountdown from '@/components/gg/GGCountdown'
import { useGameHotkeys } from '@/features/game/useGameHotkeys'
import { roundHotkeys, useRoundMap } from '@/features/game/screen/useRoundMap'
import {
  HudButton,
  KeyHint,
  MapKeysChip,
  MapLauncher,
  MapNudge,
  RoundBottomLeft,
  RoundPlate,
  RoundTopBar,
  ScorePlate,
} from '@/features/game/screen/RoundHud'
import HotkeyHelp from '@/features/game/screen/HotkeyHelp'
import GameLoadError from '@/features/game/screen/GameLoadError'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

/*
 * /guest-game: the full game without an account. Same round screen as /game
 * (features/game/screen/), same keys, no clock, no settings, no rewards. The
 * next round's sphere is downloaded while the result is on screen, since the
 * guess response already names it and there is no clock to protect.
 */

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
    <span className={`inline-block -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-[2px] font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] ${className}`}>
      Gość
    </span>
  )
}

/** Full-bleed dark wall with the halftone dot grid. */
function GameWall({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1B1524] px-4 py-8">
      <span aria-hidden className="gg-dots pointer-events-none fixed inset-0" />
      <div className="relative flex w-full justify-center">{children}</div>
    </div>
  )
}

export default function GuestGamePage() {
  const store = useGuestGameStore()
  const router = useRouter()
  const [showMap, setShowMap] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const panoRef = useRef<PanoramaViewerHandle>(null)
  const resultPanoRef = useRef<PanoramaViewerHandle>(null)
  // A START flash once the round's sphere is on screen. No clock here, so
  // nothing waits on it and it never blocks the pointer.
  const [panoReady, setPanoReady] = useState(false)
  const [startShown, setStartShown] = useState(false)
  const [round, setRound] = useState(store.currentRound)
  if (round !== store.currentRound) {
    setRound(store.currentRound)
    setPanoReady(false)
    setStartShown(false)
    setShowMap(false)
  }

  const roundKey = `guest-${store.sessionId}-${store.currentRound}`
  const map = useRoundMap(roundKey)

  useEffect(() => {
    if (store.phase === 'idle') store.startGame()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function openMap() {
    setShowMap(true)
    setHasOpenedMap(true)
  }

  function handleGuess(x: number, y: number, floor: Floor) {
    if (store.phase !== 'playing') return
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

  const inRound = store.phase === 'playing' && Boolean(store.currentPanorama)
  const inResult = store.phase === 'round-result'
  useGameHotkeys(
    () => roundHotkeys({
      mapAvailable: inRound,
      mapOpen: inRound && showMap,
      setMapOpen: (open) => (open ? openMap() : setShowMap(false)),
      map,
      canGuess: inRound && !store.submitting,
      onGuess: (pin) => handleGuess(pin.x, pin.y, pin.floor),
      pano: () => (inResult ? resultPanoRef.current : panoRef.current),
      helpOpen,
      setHelpOpen,
      onNext: inResult ? handleNext : undefined,
    }),
    { enabled: inRound || inResult },
  )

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
        <GameLoadError
          title="Nie można załadować gry"
          message={
            /brak|panoram/i.test(store.loadError)
              ? 'Nie ma teraz panoram do gry bez konta. Zajrzyj za chwilę.'
              : 'Serwer nie wystartował gry. Sprawdź internet i spróbuj jeszcze raz.'
          }
          onRetry={() => store.startGame()}
          onBack={() => router.push('/')}
          backLabel="Strona główna"
        />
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
  const viewerUrl = store.currentPanorama.viewerUrl ?? store.currentPanorama.imageUrl

  // ── Round result ─────────────────────────────────────────────────────────────

  if (hasGuessed && currentResult) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#1B1524]">
        <HotkeyHelp open={helpOpen} onClose={() => setHelpOpen(false)} />

        {/* Panorama: takes every pixel the paper panel below doesn't need */}
        <section aria-label="Panorama rundy" className="relative min-h-[190px] flex-1 overflow-hidden">
          <PanoramaViewer
            ref={resultPanoRef}
            panoramaPath={viewerUrl}
            className="h-full w-full"
            keysEnabled={!helpOpen}
          />

          <div className="gg-round-top pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3">
            <div className="flex min-w-0 max-w-[60%] flex-col items-start gap-2">
              <GuestTape />
              <span
                className="max-w-full truncate border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
                style={{ animation: 'ggfadeinup 0.4s ease-out' }}
              >
                {currentResult.correctName} · piętro {currentResult.correctFloor}
              </span>
            </div>

            {/* Reset view: flies the camera back to where the round started */}
            <button
              type="button"
              onClick={() => resultPanoRef.current?.resetView()}
              aria-label="Wróć do pozycji startowej"
              title="Wróć do pozycji startowej [R]"
              className="group pointer-events-auto relative flex h-12 w-12 flex-none gg-press cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] transition-[translate,rotate] duration-150 hover:-translate-y-0.5 hover:-rotate-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggIcon('nature', 'compass')}
                alt=""
                aria-hidden
                draggable={false}
                width={30}
                height={30}
                className="w-[30px] select-none object-contain transition-[rotate] duration-300 group-hover:rotate-[-20deg]"
              />
              <KeyHint className="absolute -bottom-2 -right-2 min-w-[18px]">R</KeyHint>
            </button>
          </div>
        </section>

        {/* Paper panel: content-sized, pinned to the bottom edge */}
        <div
          className="relative max-h-[62dvh] shrink-0 overflow-y-auto border-t-4 border-[var(--gg-edge)] bg-[var(--gg-paper)]"
          style={{ boxShadow: '0 -8px 0 rgb(0 0 0 / 0.3)', animation: 'ggslideup 0.28s ease-out' }}
        >
          <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:gap-6 sm:p-6 md:grid-cols-2 md:items-stretch">

            {/* Answer map */}
            <div className="h-[254px] -rotate-[0.5deg] shadow-[0_0_0_3px_var(--gg-halo),7px_8px_0_var(--gg-shadow)] sm:h-[272px] md:h-auto md:min-h-[264px]">
              <FloorPlanMap onGuess={() => {}} hasGuessed result={currentResult} className="h-full" hotkeys={false} />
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
                className={`relative inline-block -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)] ${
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
                  ? 'pinezka na złym piętrze, runda bez punktów'
                  : currentResult.distance !== null
                    ? `odległość: ${formatDistance(currentResult.distance)} od celu`
                    : 'odległość: brak pomiaru'}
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
                aria-keyshortcuts="N"
                className="relative mt-5 flex min-h-11 w-full gg-press cursor-pointer items-center justify-center gap-2.5 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-3 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-[translate,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--gg-halo),1px_1px_0_var(--gg-edge)]"
                style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
              >
                {store.currentRound >= store.totalRounds ? 'Koniec gry →' : 'Następna runda →'}
                <KeyHint>N</KeyHint>
              </button>

              <p className="relative mb-0 mt-3.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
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
      {/* The stage. No clock in the guest game, so it never shakes; the
          structure matches /game so the map sheet and dialogs sit beside it. */}
      <div className="absolute inset-0" data-gg-stage>
        <div className="gg-round-pano">
          <PanoramaViewer
            ref={panoRef}
            panoramaPath={viewerUrl}
            className="h-full w-full"
            onReady={() => setPanoReady(true)}
            keysEnabled={!showMap && !helpOpen}
          />
        </div>

        <RoundTopBar
          left={
            <>
              <RoundPlate round={store.currentRound} total={store.totalRounds} />
              <GuestTape />
            </>
          }
          right={
            <>
              <ScorePlate score={store.totalScore} />
              <HudButton label="Klawisze" onClick={() => setHelpOpen(true)} keyHint="?" className="hidden [@media(hover:hover)_and_(pointer:fine)]:flex">
                ?
              </HudButton>
              <Link
                href="/login"
                aria-label="Wyjdź z gry"
                title="Wyjdź z gry"
                className="gg-press flex h-11 w-11 flex-none items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-lg font-bold text-[var(--gg-ink)] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-[rotate,color] duration-150 hover:rotate-90 hover:text-[var(--gg-pink)]"
              >
                ×
              </Link>
            </>
          }
        />

        {!showMap && <MapLauncher onOpen={openMap} hasPin={Boolean(map.pin)} />}
        {showMap && <MapKeysChip canGuess={Boolean(map.pin)} />}

        {!hasOpenedMap && !showMap && (
          <RoundBottomLeft>
            <MapNudge />
          </RoundBottomLeft>
        )}
      </div>

      <FloorPlanMap
        key={roundKey}
        presentation="sheet"
        open={showMap}
        onOpenChange={(open) => (open ? openMap() : setShowMap(false))}
        onGuess={handleGuess}
        hasGuessed={store.submitting}
        persistKey={roundKey}
        floor={map.floor}
        onFloorChange={map.setFloor}
        viewCommand={map.viewCommand}
        onPinChange={map.setPin}
        hotkeys={false}
      />

      {panoReady && !startShown && <GGCountdown auto from={0} blocking={false} onDone={() => setStartShown(true)} />}

      <HotkeyHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
