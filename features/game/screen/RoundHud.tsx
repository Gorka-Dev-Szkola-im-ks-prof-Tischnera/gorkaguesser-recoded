'use client'

import './gameScreen.css'

import type { ReactNode } from 'react'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/* eslint-disable @next/next/no-img-element -- flat art from /public at fixed
   sizes, as everywhere else in the game UI. */

/*
 * The round HUD shared by solo, guest and versus.
 *
 *   ┌ plate ─────────── timer ─────────── score · buttons ┐
 *   │                                                       │
 *   │                                                       │
 *   └ nudge / leave                               map ─────┘
 *
 * The top row is a three-column grid with equal outer columns, so the timer is
 * truly centred and the side plates can never slide under it, which is what
 * used to happen to "RUNDA 1/5" at 390 px. Everything pads for the notch and
 * the home indicator itself (gameScreen.css).
 */

/** Shared plate look: ink surface, hard edge, cream halo, hard shadow. */
export const HUD_PLATE =
  'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]'

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** A keyboard hint, `[M]`. Shown only to a mouse-and-keyboard player. */
export function KeyHint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      aria-hidden
      className={cn(
        'gg-keyhint items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1 font-mono text-[11px] font-bold leading-[16px] text-[var(--gg-ink)] not-italic',
        className,
      )}
    >
      {children}
    </kbd>
  )
}

export function RoundTopBar({
  left,
  center,
  right,
  mapOpen = false,
}: {
  left?: ReactNode
  center?: ReactNode
  right?: ReactNode
  /** The map drawer is open: on a wide screen the timer moves to the middle of the
      panorama that is still visible, instead of sitting under the drawer. */
  mapOpen?: boolean
}) {
  return (
    <div className="gg-round-top pointer-events-none absolute inset-x-0 top-0 z-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5 sm:gap-3">
      <div className="flex min-w-0 flex-col items-start gap-2 justify-self-start [&>*]:pointer-events-auto">{left}</div>
      {/* Half the drawer's width, `sm:w-[min(640px,62vw)]` in FloorPlanCanvas.
          Below 1100 px the visible strip is too narrow for the timer next to the
          round plate, so there it stays where it is. */}
      <div
        className={cn(
          'justify-self-center [&>*]:pointer-events-auto',
          mapOpen && 'min-[1100px]:-translate-x-[calc(min(640px,62vw)/2)]',
        )}
      >
        {center}
      </div>
      <div className="flex min-w-0 items-center justify-end gap-1.5 justify-self-end sm:gap-2.5 [&>*]:pointer-events-auto">{right}</div>
    </div>
  )
}

export function RoundPlate({ round, total }: { round: number; total: number | null }) {
  return (
    <span className={cn('-rotate-[1.5deg] whitespace-nowrap px-2.5 py-1.5 max-[379px]:px-2 sm:px-3.5 sm:py-2', HUD_PLATE)}>
      <span className="font-num text-[13px] tracking-[1.5px] text-white max-[379px]:tracking-[0.5px] sm:text-[16px] sm:tracking-[2px]">
        <span className="sr-only">Runda {round}{total !== null ? ` z ${total}` : ''}</span>
        <span aria-hidden>
          Runda {round}
          {total !== null && `/${total}`}
        </span>
      </span>
    </span>
  )
}

export interface RoundTimerProps {
  seconds: number
  /** The clock is ticking (not frozen behind the curtain or countdown). */
  running: boolean
  /** Inside the low-time window: pink, faster tick. Always shown, not a setting. */
  low: boolean
  /** The last 3 seconds with the low-time effect on: a harder double beat. */
  beat?: boolean
}

export function RoundTimer({ seconds, running, low, beat = false }: RoundTimerProps) {
  return (
    <span
      role="timer"
      aria-label={`Pozostały czas: ${formatClock(seconds)}`}
      className="gg-round-timer inline-block -rotate-2 border-[3px] border-[var(--gg-edge)] px-3 py-1 font-mono text-[18px] font-bold tabular-nums leading-tight shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] sm:px-4 sm:py-1.5 sm:text-[22px]"
      data-running={running && !low ? '' : undefined}
      data-low={running && low && !beat ? '' : undefined}
      data-beat={running && beat ? '' : undefined}
      style={{
        background: low ? 'var(--gg-pink)' : 'var(--gg-yellow)',
        color: low ? '#fff' : '#141118',
      }}
    >
      {formatClock(seconds)}
    </span>
  )
}

export function ScorePlate({ score, label = 'pkt', children }: { score: number; label?: string; children?: ReactNode }) {
  return (
    <span className={cn('inline-flex min-w-0 rotate-[1.5deg] items-center gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-3.5 sm:py-2', HUD_PLATE)}>
      {children ?? (
        <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} width={18} height={18} className="w-3.5 flex-none select-none max-[379px]:hidden sm:w-[18px]" />
      )}
      <span className="whitespace-nowrap font-num text-[14px] leading-none text-[var(--gg-yellow)] tabular-nums sm:text-[16px]">
        {score.toLocaleString('pl-PL')}
      </span>
      <span className="hidden font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE] sm:inline">{label}</span>
    </span>
  )
}

export interface HudButtonProps {
  label: string
  onClick: () => void
  children: ReactNode
  pressed?: boolean
  keyHint?: string
  tone?: 'card' | 'deep' | 'pink'
  className?: string
}

/** A 44 px square HUD button. */
export function HudButton({ label, onClick, children, pressed, keyHint, tone = 'card', className }: HudButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={keyHint ? `${label} [${keyHint}]` : label}
      className={cn(
        'gg-press relative flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] font-mono text-lg font-bold text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-[translate,color] duration-150 hover:-translate-y-0.5 hover:text-[var(--gg-pink)]',
        tone === 'pink' ? 'bg-[var(--gg-pink)] text-white hover:text-white' : tone === 'deep' ? 'bg-[var(--gg-deep)] text-white' : 'bg-[var(--gg-card)]',
        className,
      )}
    >
      {children}
      {keyHint && <KeyHint className="absolute -bottom-2 -right-2 min-w-[18px]">{keyHint}</KeyHint>}
    </button>
  )
}

/** The graph-paper map button, bottom right. */
export function MapLauncher({ onOpen, hasPin, thumbnail }: { onOpen: () => void; hasPin: boolean; thumbnail?: string }) {
  return (
    <div className="gg-round-bottom pointer-events-none absolute bottom-0 right-0 z-10">
      <button
        type="button"
        onClick={onOpen}
        aria-label={hasPin ? 'Otwórz mapę, pinezka postawiona' : 'Otwórz mapę'}
        title="Mapa [M]"
        className="gg-graph pointer-events-auto relative flex h-[78px] w-[78px] cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] p-0 shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_rgb(0_0_0_/_0.5)] transition-[rotate,scale] duration-150 hover:-rotate-2 hover:scale-105 sm:h-[104px] sm:w-[104px]"
      >
        {thumbnail && <img src={thumbnail} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <img src={ggArt('crosshair')} alt="" aria-hidden draggable={false} className="relative w-9 select-none sm:w-[46px]" />
        {hasPin && (
          <span aria-hidden className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center">
            <span className="gg-round-ping absolute inset-0 rounded-full bg-[var(--gg-pink)]" />
            <span className="relative h-3 w-3 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]" />
          </span>
        )}
        <span className="absolute -bottom-[11px] left-1/2 inline-flex -translate-x-1/2 -rotate-2 items-center gap-1 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-[2px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
          Mapa
          <KeyHint className="border-[1.5px] px-0.5 leading-[13px]">M</KeyHint>
        </span>
      </button>
    </div>
  )
}

/**
 * The desktop reminder while the map sheet is open: which keys guess and
 * close. Lives on the panorama's side of the screen, which the sheet leaves
 * uncovered from `sm` up. Not rendered for touch.
 */
export function MapKeysChip({ canGuess }: { canGuess: boolean }) {
  return (
    <div aria-hidden className="gg-round-bottom pointer-events-none absolute bottom-0 left-0 z-10 hidden sm:block">
      <span className="gg-keyhint flex-wrap items-center gap-x-2 gap-y-1 border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.78)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white">
        {canGuess && (
          <>
            <KeyHint>Spacja</KeyHint>
            <span>zgadnij</span>
            <span className="text-[#9587AE]">·</span>
          </>
        )}
        <KeyHint>1-5</KeyHint>
        <span>piętro</span>
        <span className="text-[#9587AE]">·</span>
        <KeyHint>Esc</KeyHint>
        <span>zamknij mapę</span>
      </span>
    </div>
  )
}

/** Handwritten nudge, bottom left, until the map has been opened once. */
export function MapNudge() {
  return (
    <span
      className="max-w-[52vw] -rotate-2 border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.6)] px-3 py-1 font-hand text-[17px] text-white sm:max-w-none sm:text-[22px]"
      style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
    >
      <span className="hidden sm:inline">rozejrzyj się i otwórz mapę!</span>
      <span className="sm:hidden">otwórz mapę!</span>
    </span>
  )
}

/** Bottom-left slot: nudges, status tapes, the versus leave link. */
export function RoundBottomLeft({ children }: { children: ReactNode }) {
  return (
    <div className="gg-round-bottom pointer-events-none absolute bottom-0 left-0 z-10 flex max-w-[calc(100%-120px)] flex-col items-start gap-2 [&>*]:pointer-events-auto">
      {children}
    </div>
  )
}
