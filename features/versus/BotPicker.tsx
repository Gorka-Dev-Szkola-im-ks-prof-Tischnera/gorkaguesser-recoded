'use client'

import { useState } from 'react'
import { ggArt, ggBotAvatar } from '@/lib/ggAssets'
import { BOT_ROSTER, botTier, closestBot, type BotDefinition } from '@/lib/bots/roster'
import { eloChevron, expectedScore } from '@/lib/bots/elo'
import { MODE_ORDER, MODE_RULES } from '@/lib/versusModes'
import type { Gamemode } from '@/lib/versusTypes'
import { ModeBadge } from '@/features/versus/versusMeta'

/** The modes a roster bot plays: Klasyk and Pojedynek. */
const BOT_MODES: readonly Gamemode[] = MODE_ORDER.filter((m) => MODE_RULES[m].botMatch)

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per portrait for no benefit. */

/**
 * Choose a bot to play against.
 *
 * Shown from two places: the "graj z botem" entry in the versus browser, and the
 * quick-match timeout, where nobody turned up and the alternative used to be
 * being dumped into a solo game.
 *
 * Every row states the odds honestly. A ladder where the numbers are decoration
 * is not a ladder, and a player who picks węglarz o 7:00 should know exactly
 * what they are choosing.
 */

interface Props {
  /** The player's current rating, for the odds column and the suggestion. */
  playerElo: number
  /** Pre-selected key, e.g. the bot the server suggested after a timeout. */
  suggestedKey?: string | null
  /** Explains why the sheet opened, when it opened by itself. */
  reason?: string
  busy?: boolean
  /** The bot and the mode: Klasyk (sum of points) or Pojedynek (HP). */
  onPick: (botKey: string, gamemode: Gamemode) => void
  onClose: () => void
}

const CARD =
  'relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),8px_10px_0_rgb(0_0_0_/_0.45)]'

/** Ring colour per ELO tier — how the variants of one face are told apart. */
const TIER_RING = [
  '#9587AE',
  'var(--gg-lime)',
  'var(--gg-cyan)',
  'var(--gg-orange)',
  'var(--gg-pink)',
]

/** Rounded so it reads as a claim rather than a false precision. */
function winChanceLabel(playerElo: number, bot: BotDefinition): string {
  const pct = Math.round(expectedScore(playerElo, bot.elo) * 100)
  if (pct >= 97) return 'Prawie pewna wygrana'
  if (pct <= 3) return 'Prawie bez szans'
  return `Twoje szanse: ~${pct}%`
}

export default function BotPicker({
  playerElo,
  suggestedKey,
  reason,
  busy = false,
  onPick,
  onClose,
}: Props) {
  const [selected, setSelected] = useState<string>(
    suggestedKey ?? closestBot(playerElo).key,
  )
  const chosen = BOT_ROSTER.find((b) => b.key === selected) ?? BOT_ROSTER[0]
  const [gamemode, setGamemode] = useState<Gamemode>('standard')

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center overflow-y-auto bg-[rgb(10_6_18_/_0.82)] p-4">
      <div className={`${CARD} w-full max-w-[560px] -rotate-[0.4deg]`}>
        <span className="absolute -top-3 left-4 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          Zagraj z botem
        </span>

        <div className="flex items-start justify-between gap-3 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-3">
          <div className="min-w-0">
            <p className="m-0 font-display text-[17px] uppercase tracking-[1px] text-white">
              Wybierz przeciwnika
            </p>
            <p className="m-0 mt-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">
              Twój ranking: {playerElo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="shrink-0 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-2 py-0.5 font-mono text-[12px] font-bold text-[var(--gg-ink)]"
          >
            ✕
          </button>
        </div>

        {reason && (
          <p className="m-0 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-2.5 font-ui text-[13px] text-[var(--gg-muted)]">
            {reason}
          </p>
        )}

        <div className="max-h-[46vh] overflow-y-auto">
          {BOT_ROSTER.map((bot) => {
            const active = bot.key === selected
            return (
              <button
                key={bot.key}
                type="button"
                onClick={() => setSelected(bot.key)}
                className={`flex w-full cursor-pointer items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 text-left last:border-b-0 ${
                  active ? 'bg-[var(--gg-paper)]' : 'bg-transparent'
                }`}
              >
                {/* No filter on the portrait. A hue-rotate did distinguish the
                    tier variants, but it also recoloured a real person's face —
                    the ring below carries the tier instead, and the ELO is
                    printed on the right. */}
                <img
                  src={ggBotAvatar(bot.avatar)}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="h-11 w-11 flex-none rounded-full object-cover"
                  style={{
                    border: `3px solid ${TIER_RING[eloChevron(bot.elo) - 1]}`,
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-ui text-[14px] font-bold text-[var(--gg-ink)]">
                    {bot.name}
                  </span>
                  <span className="block truncate font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                    {botTier(bot.elo)} · {winChanceLabel(playerElo, bot)}
                  </span>
                </span>
                <span className="flex-none font-num text-[15px] leading-none text-[var(--gg-purple)]">
                  {bot.elo}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-2.5 border-t-[3px] border-[var(--gg-edge)] p-4">
          <p className="m-0 font-hand text-[17px] leading-tight text-[var(--gg-muted)]">
            {chosen.premise}
          </p>

          {/* Klasyk or Pojedynek: the two modes a bot plays. The rating
              moves the same way in both; only how the match is decided
              changes, so the rule sits right under the choice. */}
          <div role="radiogroup" aria-label="Tryb meczu z botem" className="grid grid-cols-2 gap-2">
            {BOT_MODES.map((m) => {
              const active = m === gamemode
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={busy}
                  onClick={() => setGamemode(m)}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 px-2.5 py-2 text-left transition-colors duration-150 disabled:opacity-50 ${
                    active
                      ? 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] shadow-[2px_3px_0_var(--gg-edge)]'
                      : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent hover:border-[var(--gg-pink)]'
                  }`}
                >
                  <ModeBadge gamemode={m} size={26} />
                  <span className="min-w-0">
                    <span className="block font-ui text-[13px] font-bold text-[var(--gg-ink)]">{MODE_RULES[m].label}</span>
                    <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--gg-meta)]">{MODE_RULES[m].short}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="m-0 font-ui text-xs text-[var(--gg-muted)]">{MODE_RULES[gamemode].rule}</p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(selected, gamemode)}
              className="flex-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
            >
              {busy ? '…' : `Graj z ${chosen.name}`}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setSelected(closestBot(playerElo).key)}
              className="cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:opacity-50"
            >
              Dobierz sam
            </button>
          </div>

          <p className="m-0 font-mono text-[11px] font-bold uppercase leading-relaxed tracking-[1px] text-[var(--gg-meta)]">
            Gra z botem zmienia ranking i daje trochę monet. Nie liczy się do
            statystyk pojedynków z graczami.
          </p>
        </div>

        <img
          src={ggArt('vs')}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute -right-4 -top-6 hidden w-[62px] rotate-12 sm:block"
        />
      </div>
    </div>
  )
}
