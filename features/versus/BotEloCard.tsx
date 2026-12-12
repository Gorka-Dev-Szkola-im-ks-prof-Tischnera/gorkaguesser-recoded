'use client'

import { ggArt, ggBotAvatar } from '@/lib/ggAssets'
import { closestBot, botTier } from '@/lib/bots/roster'
import { eloChevron, eloTitle, ELO_START } from '@/lib/bots/elo'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per glyph for no benefit. */

/**
 * The bot-ladder rating, on a profile.
 *
 * Kept visually distinct from the versus statistics beside it, because they
 * measure different things: `versusWins` is people beaten, this is a rating
 * against a fixed set of machines. Conflating the two is exactly what the
 * separate columns exist to prevent.
 */

export interface BotEloStats {
  botElo: number
  botPeakElo: number
  botMatchesPlayed: number
  botMatchesWon: number
}

export default function BotEloCard({
  stats,
  className = '',
}: {
  stats: BotEloStats
  className?: string
}) {
  const { botElo, botPeakElo, botMatchesPlayed, botMatchesWon } = stats

  // Nothing to show for a player who has never played the ladder — an untouched
  // 1000 with 0 games is noise, not information.
  if (botMatchesPlayed === 0 && botElo === ELO_START) return null

  const next = closestBot(botElo)
  const winRate = botMatchesPlayed > 0 ? Math.round((botMatchesWon / botMatchesPlayed) * 100) : 0

  return (
    <div
      className={`relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${className}`}
    >
      <span className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-white shadow-[2px_2px_0_var(--gg-shadow)]">
        Drabinka botów
      </span>

      <div className="flex items-center gap-3.5 pt-1.5">
        <div className="flex flex-none flex-col items-center">
          <span className="font-num text-[30px] leading-none text-[var(--gg-purple)]">{botElo}</span>
          <span className="mt-1 flex gap-0.5" aria-hidden>
            {Array.from({ length: eloChevron(botElo) }).map((_, i) => (
              <img
                key={i}
                src={ggArt('sparkleStar')}
                alt=""
                draggable={false}
                style={{ width: 9, height: 'auto' }}
              />
            ))}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="m-0 font-display text-[16px] uppercase tracking-[1px] text-[var(--gg-ink)]">
            {eloTitle(botElo)}
          </p>
          <p className="m-0 mt-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Rekord {botPeakElo} · {botMatchesWon}/{botMatchesPlayed} wygranych ({winRate}%)
          </p>
        </div>

        <div className="flex flex-none flex-col items-center gap-1">
          <img
            src={ggBotAvatar(next.avatar)}
            alt=""
            aria-hidden
            draggable={false}
            className="h-10 w-10 rounded-full border-2 border-[var(--gg-edge)] object-cover"
          />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            {botTier(next.elo)}
          </span>
        </div>
      </div>
    </div>
  )
}
