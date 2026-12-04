'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useGameStore } from '@/features/game/useGameStore'
import PanoramaViewer, { type PanoramaViewerHandle } from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import GameSummary from '@/features/game/GameSummary'
import SoloSettingsModal, { MODIFIER_ART } from '@/components/SoloSettingsModal'
import { LeaveWarningModal, useLeaveWarning } from '@/features/game/LeaveWarningModal'
import TipRotator from '@/features/tips/TipRotator'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import type { Floor, Building } from '@/lib/constants'
import type { GameSettings } from '@/lib/gameSettings'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { GGMatchIntro } from '@/components/gg'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'

/*
 * /game: the logged-in solo game. The logged-out version is
 * app/(public)/guest-game with useGuestGameStore; the two are kept apart
 * because only this one has settings, timers, modifiers and rewards.
 *
 * All game state lives in features/game/useGameStore.ts, which talks to
 * /api/game/start, /guess and /finish (the flow is described at the top of
 * app/api/game/start/route.ts). This page only renders the store's `phase`:
 *   idle / loading   SoloSettingsModal (rounds, timer, modifiers), then load
 *   playing          PanoramaViewer + FloorPlanMap; the timer auto-submits
 *   round-result     the answer pin and this round's score
 *   finished         GameSummary with coins, XP and level-ups from /finish
 * Restrictions such as no-move / no-zoom and visual modifiers are applied in
 * the viewer; the bonuses for them are paid from what /start stored in the
 * GameSession row, not from anything the client sends at the end.
 */

function formatTime(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return m > 0 ? `${m}:${sec.toString().padStart(2, '0')}` : `0:${sec.toString().padStart(2, '0')}`
}

function scoreColor(score: number) {
  if (score >= 400) return 'var(--gg-lime)'
  if (score >= 200) return 'var(--gg-yellow)'
  return 'var(--gg-pink)'
}

/** Which blob reacts to the round the player just played. */
function scoreBlob(score: number, wrongFloor: boolean) {
  if (wrongFloor) return ggArt('blobShocked')
  if (score >= 400) return ggArt('blobCelebrate')
  if (score >= 200) return ggArt('blobThinking')
  return ggArt('blobSad')
}

/** Full-bleed dark wall with the halftone dot grid — every gameplay screen. */
function GameWall({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1B1524] px-4">
      <span aria-hidden className="gg-dots pointer-events-none fixed inset-0" />
      <div className="relative">{children}</div>
    </div>
  )
}

export default function GamePage() {
  const store = useGameStore()
  const { data: session, status } = useSession()
  const [showMap, setShowMap] = useState(false)
  const [showSettings, setShowSettings] = useState(true)
  const [showOriginal, setShowOriginal] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const [userCoins, setUserCoins] = useState(0)
  const [activeSettings, setActiveSettings] = useState<GameSettings | null>(null)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  // Match intro. `panoReady` is fed by PanoramaViewer's `onReady`; `introDone`
  // is what unmounts the curtain. Both are keyed off the round below.
  const [panoReady, setPanoReady] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  const [introRound, setIntroRound] = useState(store.currentRound)
  // A new round means a new panorama and a new viewer, so the curtain comes
  // back down. This is React's documented "adjust state when a prop changes"
  // pattern rather than an effect: resetting in an effect renders the stale
  // state once first, and the repo's lint rule rejects it for that reason.
  if (introRound !== store.currentRound) {
    setIntroRound(store.currentRound)
    setPanoReady(false)
    setIntroDone(false)
  }
  const resultPanoRef = useRef<PanoramaViewerHandle>(null)
  const router = useRouter()

  const isPlaying = store.phase === 'playing' || store.phase === 'round-result'
  const { showModal: showLeaveModal, requestLeave, handleCancel: handleLeaveCancel, handleConfirm: handleLeaveConfirm } = useLeaveWarning(
    isPlaying,
    () => { store.reset(); router.push('/home') }
  )

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/guest-game')
  }, [status, router])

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

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <GameWall>
        <Loader2 className="h-9 w-9 animate-spin text-[var(--gg-pink)]" />
      </GameWall>
    )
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
        sessionId={store.sessionId}
        shareUsername={session?.user?.name ?? null}
        boost={store.boost ?? undefined}
        clan={store.clan}
        onPlayAgain={() => { store.reset(); setShowSettings(true) }}
      />
    )
  }

  if (showSettings) {
    return (
      <div className="min-h-screen bg-[#1B1524]">
        <SoloSettingsModal userCoins={userCoins} onStart={handleStart} onClose={() => router.push('/home')} />
      </div>
    )
  }

  if (store.phase === 'loading' || store.phase === 'idle' || !store.currentPanorama) {
    return (
      <GameWall>
        <div className="flex flex-col items-center gap-6">
          <div className="gg-surface gg-pop-in flex -rotate-1 flex-col items-center gap-3 px-8 py-7">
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

          {/* Dead time while the panorama downloads — fill it with something useful. */}
          <TipRotator />
        </div>
      </GameWall>
    )
  }

  const currentResult = store.rounds.find((r) => r.roundNumber === store.currentRound) ?? null
  const hasGuessed = store.phase === 'round-result'
  const mods: ModifierKey[] = activeSettings?.modifiers ?? []
  const isLowTime = timeLeft !== null && timeLeft <= 10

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
    if (store.currentRound >= store.totalRounds) {
      store.finishGame()
    } else {
      store.advanceRound()
      setShowMap(false)
    }
  }

  // ── Round result — panorama fills the screen, paper panel sits at the bottom ──

  if (hasGuessed && currentResult) {
    const isLast = store.currentRound >= store.totalRounds

    return (
      <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#1B1524]">
        <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />

        {/* Panorama — takes every pixel the paper panel below doesn't need */}
        <section aria-label="Panorama rundy" className="relative min-h-[190px] flex-1 overflow-hidden">
          <PanoramaViewer
            ref={resultPanoRef}
            panoramaPath={store.currentPanorama.imageUrl}
            className="h-full w-full"
            modifiers={showOriginal ? [] : mods}
            gamemode="standard"
          />

          <span className="pointer-events-none absolute left-4 top-4 z-10 max-w-[60%] truncate border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.65)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[3px] text-white">
            Panorama · {currentResult.correctName}
          </span>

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

          {mods.length > 0 && (
            <div
              role="group"
              aria-label="Podgląd panoramy"
              className="absolute bottom-4 left-1/2 z-10 inline-flex -translate-x-1/2 border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]"
            >
              <button
                type="button"
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal(true)}
                className={`min-h-[42px] cursor-pointer px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors ${
                  showOriginal ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-muted)] hover:text-[var(--gg-yellow)]'
                }`}
              >
                Oryginał
              </button>
              <button
                type="button"
                aria-pressed={!showOriginal}
                onClick={() => setShowOriginal(false)}
                className={`min-h-[42px] cursor-pointer border-l-[3px] border-[var(--gg-edge)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors ${
                  !showOriginal ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-muted)] hover:text-[var(--gg-yellow)]'
                }`}
              >
                Zmodyfikowana
              </button>
            </div>
          )}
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
                className="pointer-events-none absolute bottom-3 right-3 w-[76px] select-none sm:w-[92px]"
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
                  className="font-num text-[54px] leading-none tabular-nums sm:text-[60px]"
                  style={{ color: scoreColor(currentResult.score), textShadow: '3px 3px 0 var(--gg-purple)' }}
                >
                  {currentResult.score}
                </span>
                <span className="font-hand text-[24px] text-[var(--gg-pink)]">pkt!</span>
              </div>

              <p className="relative mt-1.5 mb-0 font-mono text-[12px] text-[var(--gg-muted)]">
                {currentResult.wrongFloor
                  ? 'pinezka na złym piętrze — runda bez punktów'
                  : currentResult.distance !== null
                    ? `odległość: ${Math.round(currentResult.distance)} px od celu`
                    : 'odległość: — px'}
              </p>
              <p className="relative mt-1 mb-0 flex items-center gap-1.5 font-ui text-[13px] text-[var(--gg-ink)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ggIcon('nature', 'map-pin')} alt="" aria-hidden draggable={false} width={14} height={14} className="w-3.5 select-none" />
                <span className="truncate">{currentResult.correctName} · piętro {currentResult.correctFloor}</span>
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
                <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-[5px] font-mono text-[12px] font-bold text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
                  max {MAX_ROUND_SCORE} / rundę
                </span>
              </div>

              <div className="relative mt-5">
                <button
                  type="button"
                  onClick={handleNext}
                  className="gg-press cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2.5 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[0_0_0_2px_var(--gg-halo),6px_7px_0_var(--gg-edge)] active:translate-x-0.5 active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--gg-halo),1px_1px_0_var(--gg-edge)]"
                  style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
                >
                  {isLast ? 'Pokaż wyniki →' : 'Następna runda →'}
                </button>
                <p className="mb-0 mt-3.5 font-mono text-[10px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
                  Runda {store.currentRound}/{store.totalRounds}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Playing ───────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-[#1B1524]">
      <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />

      <PanoramaViewer
        panoramaPath={store.currentPanorama.imageUrl}
        className="h-full w-full"
        modifiers={mods}
        gamemode={activeSettings?.gamemode ?? 'standard'}
        onReady={() => setPanoReady(true)}
      />

      {/* The curtain over the panorama while it downloads. Round one gets the
          full beat; later rounds get half of it, or five in a row starts to
          feel like waiting rather than like arriving. */}
      {!introDone && (
        <GGMatchIntro
          title={`Runda ${store.currentRound}`}
          subtitle={`z ${store.totalRounds}`}
          chips={mods.map((m) => MODIFIERS[m].label)}
          ready={panoReady}
          minMs={store.currentRound === 1 ? 900 : 450}
          onDone={() => setIntroDone(true)}
        />
      )}

      {/* TOP LEFT: round tape + active modifiers */}
      <div className="absolute left-3 top-3 z-10 flex max-w-[46vw] flex-col items-start gap-2 sm:left-[18px] sm:top-4 sm:max-w-[340px]">
        <span className="-rotate-[1.5deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-2.5 py-1.5 font-num text-[13px] tracking-[2px] text-white shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] sm:px-3.5 sm:py-2 sm:text-[16px]">
          Runda {store.currentRound}/{store.totalRounds}
        </span>
        {mods.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {mods.map((m) => (
              <span
                key={m}
                className="inline-flex rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] sm:text-[10px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={MODIFIER_ART[m]} alt="" aria-hidden draggable={false} width={14} height={14} className="w-3.5 select-none" />
                {MODIFIERS[m]?.label ?? m}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* TOP CENTRE: the ticking clock */}
      {timeLeft !== null && (
        <div className="absolute left-1/2 top-3 z-10 -translate-x-1/2 sm:top-4">
          <span
            className="inline-block border-[3px] border-[var(--gg-edge)] px-3 py-1 font-mono text-[17px] font-bold tabular-nums shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] sm:px-4 sm:py-1.5 sm:text-[22px]"
            style={{
              background: isLowTime ? 'var(--gg-pink)' : 'var(--gg-yellow)',
              color: isLowTime ? '#fff' : '#141118',
              animation: 'ggtick 1s ease-in-out infinite',
            }}
            aria-label={`Pozostały czas: ${formatTime(timeLeft)}`}
          >
            {formatTime(timeLeft)}
          </span>
        </div>
      )}

      {/* TOP RIGHT: score tape + leave */}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-2 sm:right-[18px] sm:top-4 sm:gap-3">
        <span className="inline-flex rotate-[1.5deg] items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-2.5 py-1.5 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] sm:px-3.5 sm:py-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} width={18} height={18} className="w-4 select-none sm:w-[18px]" />
          <span className="font-num text-[14px] leading-none text-[var(--gg-yellow)] sm:text-[16px]">
            {store.totalScore.toLocaleString('pl-PL')}
          </span>
          <span className="hidden font-mono text-[9px] font-bold tracking-[1px] text-[#9587AE] sm:inline">PKT</span>
        </span>
        <button
          type="button"
          onClick={requestLeave}
          aria-label="Opuść grę"
          title="Opuść grę"
          className="flex h-10 w-10 cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-lg font-bold text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:rotate-90 hover:text-[var(--gg-pink)]"
        >
          ×
        </button>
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
            Mapa<span className="hidden sm:inline"> [M]</span>
          </span>
        </button>
      )}

      {/* Map drawer — bottom sheet on a phone, right-hand drawer on desktop */}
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

          <div className="min-h-0 flex-1 p-3">
            <FloorPlanMap
              onGuess={handleGuess}
              hasGuessed={false}
              className="h-full"
              persistKey={`solo-${store.sessionId}-${store.currentRound}`}
            />
          </div>

          <p className="mb-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Wciśnij [M], aby schować mapę
          </p>
        </aside>
      )}

      {/* BOTTOM LEFT: handwritten nudge, gone once the map has been opened */}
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
