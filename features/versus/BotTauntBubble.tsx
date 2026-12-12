'use client'

import { ggBotAvatar } from '@/lib/ggAssets'
import { getBot } from '@/lib/bots/roster'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

/**
 * The bot's speech bubble.
 *
 * Anchored bottom-left rather than over the panorama: the panorama is the thing
 * being guessed, and nothing may cover it mid-round.
 */
export function BotTauntBubble({ botKey, text }: { botKey: string; text: string }) {
  const bot = getBot(botKey)
  if (!bot) return null
  return (
    <div className="pointer-events-none fixed bottom-24 left-3 z-40 flex max-w-[min(320px,calc(100vw-1.5rem))] items-end gap-2 lg:bottom-6 lg:left-6">
      <img
        src={ggBotAvatar(bot.avatar)}
        alt=""
        aria-hidden
        draggable={false}
        className="h-10 w-10 flex-none rounded-full border-2 border-[var(--gg-edge)] object-cover"
      />
      <div className="relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
        <span className="block font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">
          {bot.name}
        </span>
        <span className="block font-ui text-[13px] leading-snug text-[var(--gg-ink)]">{text}</span>
      </div>
    </div>
  )
}
