'use client'

import { ggArt } from '@/lib/ggAssets'
import { GGGrain, GGSticker } from '@/components/gg'
import HideShellChrome from '@/components/shell/HideShellChrome'
import { MODE_RULES, QUICK_MATCH_MODES } from '@/lib/versusModes'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { GHOST_BTN } from '@/features/versus/versusTheme'
import { ModeBadge } from '@/features/versus/versusMeta'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Quick Match Waiting Panel ─────────────────────────────────────────────────

/** What each quick queue plays, in one line under the title. */
const QUEUE_LINE: Record<QuickMatchMode, string> = {
  standard: 'Klasyk 1v1 · 5 rund · suma punktów',
  blitz: 'Blitz 1v1 · 5 rund po 20 s · liczy się tempo',
}

export function QuickMatchPanel({
  queueCount,
  mode = 'standard',
  onSwitchMode,
  onCancel,
  onPlayBot,
}: {
  queueCount: number
  /** The queue this tab is waiting in. Klasyk and Blitz never meet. */
  mode?: QuickMatchMode
  /** Move to the other queue (to the back of its line). */
  onSwitchMode?: (mode: QuickMatchMode) => void
  onCancel: () => void
  /** Leave the queue and open the bot sheet now, instead of sitting out the
      25s server timeout that offers the same thing. */
  onPlayBot: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#140B20] p-4">
      {/* Full screen over the shell: the HUD and dock step aside rather than
          sit under it, still focusable. "Anuluj" is the way out. */}
      <HideShellChrome hud dock />
      <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.55} />
      <img
        src={ggArt('clashBoom')}
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute right-[6%] top-[6%] hidden w-[220px] opacity-90 lg:block"
      />
      <GGSticker art="vs" rotate={10} float={4} className="absolute right-[10%] top-[13%] hidden w-[120px] lg:block" />
      <GGSticker art="knot" rotate={-6} float={4.8} delay={0.5} className="absolute bottom-[16%] left-[8%] hidden w-[86px] lg:block" />

      <div
        className="gg-pop-in relative flex w-full max-w-[430px] -rotate-[0.8deg] flex-col items-center gap-4 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-6 py-8 shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.5)]"
      >
        <span className="gg-tape absolute -top-3.5 left-4 bg-[var(--gg-yellow)] text-[#141118]">Szybka gra</span>

        {/* Sonar rings behind the disc. `ggring` already exists for exactly
            this and was written for the matchmaking queue; two staggered
            copies read as "still looking" without adding a single keyframe. */}
        <div className="relative flex h-[110px] w-[110px] items-center justify-center" aria-hidden>
          <span
            className="pointer-events-none absolute h-[88px] w-[88px] rounded-full border-[3px] border-[var(--gg-pink)]"
            style={{ animation: 'ggring 2s ease-out infinite' }}
          />
          <span
            className="pointer-events-none absolute h-[88px] w-[88px] rounded-full border-[3px] border-[var(--gg-yellow)]"
            style={{ animation: 'ggring 2s ease-out 0.7s infinite' }}
          />
          <img
            src={ggArt('cd')}
            alt=""
            aria-hidden
            draggable={false}
            className="relative w-[88px]"
            style={{ animation: 'ggspin 1.7s linear infinite' }}
          />
        </div>
        <span
          className="text-center font-display text-2xl uppercase tracking-[1px] text-[var(--gg-ink)]"
          style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}
        >
          Szukam rywali…
        </span>
        <span className="gg-meta text-center" style={{ animation: 'ggpulse 1.8s infinite' }}>{QUEUE_LINE[mode]}</span>

        {/* The queue in use, and a way across. A real radio group: the
            two queues are exclusive, and switching is leaving one line for
            the back of the other. */}
        {onSwitchMode && (
          <div role="radiogroup" aria-label="Kolejka" className="grid w-full grid-cols-2 gap-2">
            {QUICK_MATCH_MODES.map((m) => {
              const active = m === mode
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => { if (!active) onSwitchMode(m) }}
                  className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors duration-150 ${
                    active
                      ? 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] text-[var(--gg-ink)] shadow-[2px_3px_0_var(--gg-edge)]'
                      : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
                  }`}
                >
                  <ModeBadge gamemode={m} size={22} />
                  {MODE_RULES[m].label}
                </button>
              )
            })}
          </div>
        )}

        <div className="flex justify-center gap-3 py-2" aria-hidden>
          {[0, 0.4, 0.8].map((delay) => (
            <img
              key={delay}
              src={ggArt('pixelHeart')}
              alt=""
              draggable={false}
              className="w-[26px]"
              style={{ animation: `ggpulse 1.2s steps(1) ${delay}s infinite` }}
            />
          ))}
        </div>

        <span className="inline-flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]">
          {mode === 'blitz' ? 'W kolejce Blitz' : 'W kolejce Klasyk'}
          <span className="font-num text-base leading-none">{queueCount}</span>
        </span>

        <p className="m-0 text-center font-ui text-[13px] text-[var(--gg-muted)]">
          Kiedy ktoś wskoczy, wrzucimy Was od razu do wspólnego pokoju.
          <br />
          Nie chce ci się czekać? Bot jest gotowy od razu.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={onPlayBot}
            className="cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-5 py-3 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
          >
            <img src={ggArt('vs')} alt="" aria-hidden draggable={false} className="mr-2 inline-block w-4 align-[-2px]" />
            Graj z botem
          </button>
          <button onClick={onCancel} className={`${GHOST_BTN} px-5 py-3`}>
            Anuluj
          </button>
        </div>
      </div>
    </div>
  )
}
