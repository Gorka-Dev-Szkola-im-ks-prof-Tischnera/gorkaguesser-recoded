'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { ggArt } from '@/lib/ggAssets'
import { burstFromElement } from '@/features/rewards/burstAt'
import { GGGrain, GGMeta, GGNum, GGSticker } from '@/components/gg'
import { PlayerChip } from '@/components/player'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import ScatterBoard from '@/features/puzzle/ScatterBoard'
import PuzzleClock from '@/features/puzzle/PuzzleClock'
import PuzzleReveal, { type RevealDTO, type RevealGuess } from '@/features/puzzle/PuzzleReveal'
import { useChestStore } from '@/features/chests/chestStore'
import { formatPuzzleTime, type PuzzlePieceMeta, type XY } from '@/lib/puzzle'
import type { Floor } from '@/lib/constants'
import type { RoundResult } from '@/features/game/useGameStore'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per sticker for no benefit. */

/**
 * Codzienne puzzle.
 *
 * A crop of a real panorama, cut into ragged pieces and scattered across a
 * whiteboard, plus the question of where in the school it was taken.
 *
 * ── One phase, two tabs ────────────────────────────────────────────────────
 * The board and the map are both live from the first second. Assembling is how
 * you work out what you are looking at — and it pays a bonus — but it is not a
 * gate: a player who recognises the corridor from two pieces has earned the
 * right to say so. The clock and the guess counter sit above the tabs so they
 * are readable from either.
 *
 * The guess half reuses `FloorPlanMap` rather than growing a second map: it
 * already owns the pan/zoom/pin behaviour, the floor switcher and the
 * natural-pixel coordinate space that scoring is defined in.
 */

interface ScoreRow {
  username: string
  displayName: string
  avatarUrl: string | null
  cosmetics?: PlayerCosmetics | null
  isMe: boolean
  totalMs: number | null
  bestScore: number
  solved: boolean
  guessesUsed: number
  assembled: boolean
}

interface PuzzleMeta {
  available: boolean
  date: string
  mode?: string
  pieceCount?: number
  building?: string
  nextAt: string
  maxGuesses?: number
  rerollAvailable?: boolean
  attempt?: {
    startedAt: string
    assembledAt: string | null
    settledAt: string | null
    assembleMs: number | null
    totalMs: number | null
    guessesUsed: number
    bestScore: number
    solved: boolean
    coinsEarned: number
    gemsEarned: number
    xpEarned: number
    piecesPlaced: number
  } | null
  /** The panorama and the answer. Server-side null until the attempt settles. */
  reveal?: RevealDTO | null
  bestGuess?: RevealGuess | null
  scoreboard?: ScoreRow[]
  todayBoard?: ScoreRow[]
}

/** What `/start` and `/reroll` both return. */
interface Board {
  variant: number
  atlasUrl: string
  atlasWidth: number
  atlasHeight: number
  sheetSize: number
  pieces: PuzzlePieceMeta[]
  startedAt: string
  serverNow: string
  rerollUsed: boolean
  rerollAvailable: boolean
}

type Phase = 'loading' | 'unavailable' | 'intro' | 'playing' | 'done'
type Tab = 'board' | 'map'
type BoardTab = 'friends' | 'today'

const CARD =
  'relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'

const PRIMARY =
  'cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'

/* py-2.5 rather than py-2: a tab is the control this page is switched with most
   often, and on a phone it has to be a thumb-sized target. */
const TAB =
  'flex-1 cursor-pointer border-[3px] border-[var(--gg-edge)] px-3 py-2.5 font-display text-[14px] uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150'

export default function PuzzlePage() {
  const router = useRouter()
  const [meta, setMeta] = useState<PuzzleMeta | null>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const solvedArtRef = useRef<HTMLImageElement>(null)
  const [tab, setTab] = useState<Tab>('board')
  const [boardTab, setBoardTab] = useState<BoardTab>('friends')

  const [board, setBoard] = useState<Board | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [assembleMs, setAssembleMs] = useState<number | null>(null)
  const [guessResult, setGuessResult] = useState<RoundResult | null>(null)
  const [guessesLeft, setGuessesLeft] = useState(3)
  const [chestReady, setChestReady] = useState(false)
  const [settled, setSettled] = useState<{
    bestScore: number
    solved: boolean
    totalMs: number
    assembled: boolean
    reward: { coins: number; gems: number; xp: number }
    answer: { x: number; y: number; floor: number; name: string }
    reveal: RevealDTO | null
    bestGuess: RevealGuess | null
  } | null>(null)

  // Solving the daily puzzle is a once-a-day event, so it earns the same fan
  // the gift and the chest get. Missing it does not.
  useEffect(() => {
    if (phase !== 'done') return
    const solved = settled?.solved ?? meta?.attempt?.solved
    if (!solved) return
    const id = setTimeout(() => burstFromElement(solvedArtRef.current, { count: 14 }), 260)
    return () => clearTimeout(id)
  }, [phase, settled, meta])

  const openChest = useChestStore((s) => s.openChest)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/puzzle')
      if (res.status === 401) { router.push('/login?callbackUrl=/puzzle'); return }
      const data: PuzzleMeta = await res.json()
      setMeta(data)
      if (!data.available) { setPhase('unavailable'); return }
      if (data.attempt?.settledAt) { setPhase('done'); setChestReady(true); return }
      setGuessesLeft((data.maxGuesses ?? 3) - (data.attempt?.guessesUsed ?? 0))
      setPhase('intro')
    } catch {
      setError('Nie udało się wczytać puzzli.')
      setPhase('unavailable')
    }
  }, [router])

  useEffect(() => { void load() }, [load])

  async function begin() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/puzzle/start', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Nie udało się zacząć.'); return }
      setBoard(data as Board)
      setAssembleMs(data.assembleMs ?? null)
      setGuessesLeft((meta?.maxGuesses ?? 3) - (data.guessesUsed ?? 0))
      setPhase('playing')
    } finally {
      setBusy(false)
    }
  }

  /** Obróć kamerę — swap to the day's second crop. Once, and the clock runs on. */
  async function reroll() {
    if (busy || !board?.rerollAvailable) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/puzzle/reroll', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error === 'NO_SECOND_VIEW'
          ? 'Ta panorama nie ma drugiego ujęcia.'
          : 'Nie udało się obrócić kamery.')
        return
      }
      // Keep the clock: the reroll costs the seconds already spent, which is the
      // only thing stopping everyone from opening with it.
      setBoard((b) => (b ? { ...b, ...data } : b))
      setAssembleMs(null)
      setTab('board')
    } finally {
      setBusy(false)
    }
  }

  const handleSolved = useCallback(async (positions: XY[], moveCount: number) => {
    const res = await fetch('/api/puzzle/assemble', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        placements: positions.map((p, i) => ({ i, x: p.x, y: p.y })),
        moveCount,
      }),
    })
    const data = await res.json()
    if (res.ok) setAssembleMs(data.assembleMs)
  }, [])

  async function handleGuess(x: number, y: number, floor: Floor) {
    if (busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/puzzle/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x, y, floor }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Nie udało się wysłać strzału.'); return }

      setGuessResult({
        roundNumber: 1,
        score: data.score,
        distance: data.distance,
        wrongFloor: data.wrongFloor,
        correctX: data.answer?.x ?? x,
        correctY: data.answer?.y ?? y,
        correctFloor: data.answer?.floor ?? floor,
        correctName: data.answer?.name ?? '',
        guessedX: x,
        guessedY: y,
        guessedFloor: floor,
      } as RoundResult)
      setGuessesLeft(data.guessesLeft)

      if (data.settled) {
        setSettled({
          bestScore: data.bestScore,
          solved: data.solved,
          totalMs: data.totalMs,
          assembled: data.assembled,
          reward: data.reward,
          answer: data.answer,
          reveal: data.reveal ?? null,
          bestGuess: data.bestGuess ?? null,
        })
        setChestReady(Boolean(data.chestAvailable))
        setPhase('done')
        void load()
      }
    } finally {
      setBusy(false)
    }
  }

  /* ── Render ─────────────────────────────────────────────────────────────── */

  if (phase === 'loading') {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        <GGMeta>Wczytywanie puzzli…</GGMeta>
      </div>
    )
  }

  if (phase === 'unavailable') {
    return (
      <div className="mx-auto flex max-w-[520px] flex-col items-center gap-3 px-4 py-16 text-center">
        <img src={ggArt('blobSad')} alt="" aria-hidden draggable={false} className="w-28" />
        <span className="font-hand text-[26px] text-[var(--gg-muted)]">dziś bez puzzli</span>
        <GGMeta>{error ?? 'Dzisiejsza układanka jeszcze nie powstała'}</GGMeta>
        <Link href="/home" className="mt-2 font-mono text-[11px] text-[var(--gg-link)]">
          ← strona główna
        </Link>
      </div>
    )
  }

  const activeBoard = boardTab === 'friends' ? meta?.scoreboard : meta?.todayBoard
  // The settling guess answers first; `meta` catches the reload of a finished day.
  const reveal = settled?.reveal ?? meta?.reveal ?? null
  const revealGuess = settled?.bestGuess ?? meta?.bestGuess ?? null

  return (
    <div className="gg-bleed-bottom relative min-h-[calc(100dvh-var(--gg-hud-h))] overflow-hidden">
      <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.35} />
      <GGSticker art="puzzlePiece" rotate={-10} float={4} className="absolute right-[6%] top-[8%] hidden w-[90px] lg:block" />

      {/* Tighter on a phone, which is where this is played: every row of chrome
          above the board comes straight off the size of the picture. */}
      <div className="relative z-10 mx-auto flex max-w-[900px] flex-col items-center gap-3 px-3 py-4 sm:gap-4 sm:px-4 sm:py-8">
        <div className="flex flex-col items-center gap-1 text-center sm:gap-1.5">
          <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">Codzienne puzzle</span>
          <h1
            className="dark m-0 font-display text-[clamp(1.4rem,5vw,2.6rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
            style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
          >
            {meta?.date}
          </h1>
        </div>

        {phase === 'intro' && (
          <div className={`${CARD} w-full max-w-[520px] -rotate-[0.4deg] text-center`}>
            <img src={ggArt('puzzleScattered')} alt="" aria-hidden draggable={false} className="mx-auto w-[120px]" />
            <p className="m-0 mt-3 font-ui text-[15px] leading-snug text-[var(--gg-ink)]">
              Poukładaj rozsypane kawałki zdjęcia i zgadnij, gdzie w Górce je zrobiono.
            </p>
            <p className="m-0 mt-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              Trzy strzały · zgadywać możesz od razu · czas liczy się od startu
            </p>
            <button type="button" disabled={busy} onClick={begin} className={`${PRIMARY} mt-4 w-full`} style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}>
              {busy ? '…' : 'Zaczynamy'}
            </button>
          </div>
        )}

        {phase === 'playing' && board && (
          <div className="flex w-full flex-col gap-3">
            {/* The strip both tabs read from. */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="gg-tape bg-[var(--gg-yellow)] text-[#141118]">
                <PuzzleClock startedAt={board.startedAt} serverNow={board.serverNow} />
              </span>
              <span className="gg-tape bg-[var(--gg-cyan)] text-[#141118]">Strzały: {guessesLeft}</span>
              {assembleMs !== null && (
                <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">
                  Ułożone w {formatPuzzleTime(assembleMs)}
                </span>
              )}
              <button
                type="button"
                onClick={reroll}
                disabled={busy || !board.rerollAvailable}
                title="Zmienia ujęcie panoramy i rozsypuje zdjęcie od nowa. Raz na rundę, czas leci dalej."
                className="inline-flex min-h-11 cursor-pointer -rotate-1 items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-orange)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {board.rerollUsed ? 'Kamera obrócona' : '↻ Obróć kamerę'}
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab('board')}
                className={`${TAB} ${tab === 'board' ? 'bg-[var(--gg-lime)]' : 'bg-[var(--gg-paper)] opacity-70'}`}
              >
                Układanka
              </button>
              <button
                type="button"
                onClick={() => setTab('map')}
                className={`${TAB} ${tab === 'map' ? 'bg-[var(--gg-lime)]' : 'bg-[var(--gg-paper)] opacity-70'}`}
              >
                Mapa
              </button>
            </div>

            {/* Both stay mounted: switching tabs must not throw away a
                half-assembled board or a pin the player has already dropped.
                No 440px ceiling any more either — on a tall phone that cap threw
                away a fifth of the screen and shrank the photo for nothing. */}
            <div className={tab === 'board' ? 'block' : 'hidden'}>
              <ScatterBoard
                key={board.atlasUrl}
                atlasUrl={board.atlasUrl}
                atlasWidth={board.atlasWidth}
                atlasHeight={board.atlasHeight}
                sheetSize={board.sheetSize}
                pieces={board.pieces}
                onSolved={handleSolved}
                className="h-[min(60vh,560px)] w-full shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)]"
              />
              <GGMeta className="dark mt-1 block text-center">
                Przeciągaj kawałki · dwa palce albo kółko myszy, żeby przybliżyć
              </GGMeta>
            </div>

            <div className={tab === 'map' ? 'block' : 'hidden'}>
              {guessResult && guessResult.score >= 0 && guessesLeft > 0 && (
                <p className="m-0 mb-2 text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">
                  {guessResult.wrongFloor ? 'Złe piętro!' : `${guessResult.score} pkt, spróbuj bliżej`}
                </p>
              )}
              <div className="h-[min(60vh,560px)] w-full">
                <FloorPlanMap onGuess={handleGuess} hasGuessed={false} className="h-full w-full" />
              </div>
            </div>
          </div>
        )}

        {phase === 'done' && (
          <div className={`gg-pop-in ${CARD} w-full max-w-[520px] -rotate-[0.4deg]`}>
            <img
              ref={solvedArtRef}
              src={ggArt((settled?.solved ?? meta?.attempt?.solved) ? 'puzzleGrid' : 'blobThinking')}
              alt=""
              aria-hidden
              draggable={false}
              className="mx-auto w-[110px]"
            />
            <p className="m-0 mt-3 text-center font-display text-[19px] uppercase tracking-[1px] text-[var(--gg-ink)]">
              {(settled?.solved ?? meta?.attempt?.solved) ? 'Rozwiązane!' : 'Koniec prób'}
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-2.5">
              <span className="gg-tape bg-[var(--gg-yellow)] text-[#141118]">
                {settled?.bestScore ?? meta?.attempt?.bestScore ?? 0} pkt
              </span>
              <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">
                {formatPuzzleTime(settled?.totalMs ?? meta?.attempt?.totalMs)}
              </span>
              {(settled?.assembled ?? meta?.attempt?.assembledAt != null) && (
                <span className="gg-tape bg-[var(--gg-cyan)] text-[#141118]">Ułożone +20%</span>
              )}
            </div>

            {/* `reveal` is the fallback for a reload: the settling response
                carries the name, a re-fetched attempt does not. */}
            {(settled?.answer?.name || reveal?.name) && (
              <p className="m-0 mt-3 text-center font-ui text-[13px] text-[var(--gg-muted)]">
                To było: <strong className="text-[var(--gg-ink)]">{settled?.answer?.name || reveal?.name}</strong>
              </p>
            )}

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {[
                { art: 'coin' as const, value: settled?.reward.coins ?? meta?.attempt?.coinsEarned ?? 0 },
                { art: 'gem' as const, value: settled?.reward.gems ?? meta?.attempt?.gemsEarned ?? 0 },
                { art: 'xpOrb' as const, value: settled?.reward.xp ?? meta?.attempt?.xpEarned ?? 0 },
              ]
                .filter((r) => r.value > 0)
                .map((r) => (
                  <span key={r.art} className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1">
                    <img src={ggArt(r.art)} alt="" aria-hidden draggable={false} style={{ width: 18, height: 'auto' }} />
                    <GGNum className="text-[14px] text-[var(--gg-ink)]">+{r.value}</GGNum>
                  </span>
                ))}
            </div>

            {/* The crate. Opened through the shared ceremony rather than paid
                out silently, so it lands where every other chest lands. */}
            {chestReady && (
              <button
                type="button"
                onClick={() => { setChestReady(false); void openChest('puzzle') }}
                className={`${PRIMARY} mt-4 w-full`}
                style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
              >
                Odbierz skrzynkę
              </button>
            )}
          </div>
        )}

        {/* What it actually was. Shown from either route into `done`: the guess
            that settled the run carries it, and so does a reload of a day that
            is already over. */}
        {phase === 'done' && reveal && (
          <PuzzleReveal reveal={reveal} bestGuess={revealGuess} className="max-w-[640px]" />
        )}

        {/* Scoreboards. Friends is the small, real audience you compete with;
            today is the whole field, which is the point of a daily. */}
        {((meta?.scoreboard?.length ?? 0) > 0 || (meta?.todayBoard?.length ?? 0) > 0) && (
          <div className={`${CARD} w-full max-w-[520px] rotate-[0.3deg]`}>
            <div className="mb-2 flex gap-1.5">
              {([['friends', 'Znajomi'], ['today', 'Dzisiaj']] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBoardTab(key)}
                  aria-pressed={boardTab === key}
                  className={`min-h-11 flex-1 cursor-pointer border-2 border-[var(--gg-edge)] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] ${
                    boardTab === key ? 'bg-[var(--gg-cyan)] text-[#141118]' : 'bg-[var(--gg-paper)] text-[var(--gg-ink)] opacity-70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(activeBoard?.length ?? 0) === 0 ? (
              <GGMeta className="block py-3 text-center">
                {boardTab === 'friends' ? 'Nikt ze znajomych jeszcze nie grał' : 'Nikt jeszcze nie skończył'}
              </GGMeta>
            ) : (
              activeBoard!.map((row, i) => (
                <div
                  key={`${boardTab}-${row.username}`}
                  className={`flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] py-2 last:border-b-0 ${
                    row.isMe ? 'bg-[var(--gg-paper)]' : ''
                  }`}
                >
                  <GGNum className="w-5 flex-none text-[13px] text-[var(--gg-meta)]">{i + 1}</GGNum>
                  <PlayerChip player={row} size="sm" you={row.isMe} className="flex-1" />
                  {row.assembled && (
                    <span role="img" aria-label="Ułożył całe zdjęcie" title="Ułożył całe zdjęcie" className="flex-none text-[13px]">
                      🧩
                    </span>
                  )}
                  <span className="flex-none font-mono text-[11px] font-bold text-[var(--gg-meta)]">
                    {formatPuzzleTime(row.totalMs)}
                  </span>
                  <GGNum className="w-10 flex-none text-right text-[14px] text-[var(--gg-yellow)]">
                    {row.bestScore}
                  </GGNum>
                </div>
              ))
            )}
          </div>
        )}

        {error && <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-pink)]">{error}</p>}

        <Link href="/home" className="dark inline-flex min-h-11 items-center font-mono text-[11px] text-[var(--gg-link)] no-underline">
          ← strona główna
        </Link>
      </div>
    </div>
  )
}
