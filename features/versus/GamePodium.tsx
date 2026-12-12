'use client'

import './podium.css'

import { useEffect, useRef, useState } from 'react'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName, PlayerTag } from '@/components/player'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGSticker, ggStagger } from '@/components/gg'
import HideShellChrome from '@/components/shell/HideShellChrome'
import { burstFromElement } from '@/features/rewards/burstAt'
import { useReducedMotion } from '@/lib/reducedMotion'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'
import { CARD, PINK, PINK_TEXT_SHADOW, SOLID_BTN, YELLOW } from '@/features/versus/versusTheme'
import type { BotSettlement, PodiumEntry } from '@/features/versus/versusTypes'
import type { GGArtKey } from '@/lib/ggAssets'
import type { Gamemode, MatchSummary } from '@/lib/versusTypes'
import { modeRules } from '@/lib/versusModes'
import { ModeBadge, gamemodeMeta } from '@/features/versus/versusMeta'
import { CoopBoard, TeamTable } from '@/features/versus/ModeBoards'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Post-game Podium ──────────────────────────────────────────────────────────

/*
 * A stadium at night: the school yard (bg-versus) behind, a crowd along the
 * bottom of the stage, three spotlights sweeping over the plinths, and the
 * plinths themselves stepped 1 > 2 > 3 with a medal on each face. Motion is
 * CSS (podium.css), so reduced motion stills all of it; the staged reveal
 * below is timers and handles reduced motion itself.
 */

/** Deterministic 0..1 noise, so the crowd is the same on every render. */
function noise(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** One row of the crowd as silhouettes: heads, shoulders, a few raised arms. */
function CrowdRow({ row }: { row: 'back' | 'front' }) {
  const back = row === 'back'
  const step = back ? 26 : 32
  const count = Math.ceil(640 / step) + 1
  const base = back ? 46 : 74
  // Near-black against the light spilling off the stage, with a purple rim
  // so the shapes still read on a dim phone screen.
  const fill = back ? '#1A0F2C' : '#0B0614'
  const rim = back ? '#4A2C7A' : '#7B4FC0'
  const people = Array.from({ length: count }, (_, i) => {
    const x = i * step + (noise(i, back ? 1 : 2) - 0.5) * 10 + (back ? step / 2 : 0)
    const h = base - noise(i, back ? 3 : 4) * 10
    const r = back ? 8 : 10
    const arm = noise(i, back ? 5 : 6) > 0.8 ? (noise(i, 7) > 0.5 ? 1 : -1) : 0
    const phone = !back && noise(i, 8) > 0.86
    return { x, h, r, arm, phone, i }
  })
  return (
    <svg
      viewBox="0 0 640 100"
      preserveAspectRatio="xMidYMax slice"
      className="gg-crowd-row absolute inset-x-0 bottom-0 h-full w-full"
      data-row={row}
      aria-hidden
    >
      {people.map((p) => (
        <g key={p.i} fill={fill} stroke={rim} strokeWidth={1.4} strokeLinejoin="round">
          {/* shoulders */}
          <path d={`M${p.x - p.r * 1.9} 100 Q${p.x - p.r * 1.9} ${p.h + p.r * 0.9} ${p.x} ${p.h + p.r * 0.8} Q${p.x + p.r * 1.9} ${p.h + p.r * 0.9} ${p.x + p.r * 1.9} 100 Z`} />
          {/* head */}
          <circle cx={p.x} cy={p.h} r={p.r} />
          {/* a raised arm, a cheer */}
          {p.arm !== 0 && (
            <path
              d={`M${p.x + p.arm * p.r * 1.2} ${p.h + p.r * 1.4} L${p.x + p.arm * p.r * 2.1} ${p.h - p.r * 2.2}`}
              stroke={rim}
              strokeWidth={p.r * 0.9 + 2.8}
              strokeLinecap="round"
            />
          )}
          {p.arm !== 0 && (
            <path
              d={`M${p.x + p.arm * p.r * 1.2} ${p.h + p.r * 1.4} L${p.x + p.arm * p.r * 2.1} ${p.h - p.r * 2.2}`}
              stroke={fill}
              strokeWidth={p.r * 0.9}
              strokeLinecap="round"
            />
          )}
          {p.phone && (
            <rect
              className="gg-crowd-phone"
              x={p.x + p.r * 1.2}
              y={p.h - p.r * 2.6}
              width={p.r * 0.9}
              height={p.r * 1.4}
              rx={1.5}
              fill="#FFF6C9"
              stroke="none"
              style={{ animationDelay: `${-noise(p.i, 9) * 2.6}s` }}
            />
          )}
        </g>
      ))}
    </svg>
  )
}

const MEDAL: Record<number, GGArtKey> = { 1: 'medalGold', 2: 'medalSilver', 3: 'medalBronze' }

/** "odpadł w r. 4" for a knocked-out seat, "620 HP" for an HP survivor, the class in class play. */
function standingNote(p: PodiumEntry, showHp: boolean, teams: boolean): string | null {
  if (typeof p.eliminatedAtRound === 'number') return `odpadł w r. ${p.eliminatedAtRound}`
  if (showHp && typeof p.hp === 'number') return `${p.hp} HP`
  if (teams && p.team) return `klasa ${p.team}`
  return null
}

/** The match result in the mode's words, for the team modes. */
function summaryHeadline(summary: MatchSummary | null, myTeam: string | null): string | null {
  if (!summary) return null
  if (summary.coop) {
    if (summary.coop.won) return `Drużyna pokonała ${summary.coop.botName}!`
    return summary.coop.teamTotal === summary.coop.botTotal
      ? `Remis, a remis wygrywa ${summary.coop.botName}.`
      : `${summary.coop.botName} tym razem lepszy.`
  }
  if (summary.teams) {
    if (summary.winners.length === 0) return 'Remis klas. Nikt nie bierze bonusu.'
    const top = summary.teams.find((t) => t.rank === 1)
    if (!top) return null
    return top.team === myTeam ? `Twoja klasa ${top.team} wygrywa!` : `Wygrywa klasa ${top.team}.`
  }
  return null
}

export function GamePodium({ results, onPlayAgain, onLeave, username, gameId, botSettlement, showHp = false, gamemode = 'standard', summary = null }: {
  results: PodiumEntry[]
  /** HP match: survivors show their HP left under the name. */
  showHp?: boolean
  /** The mode the match was played in. */
  gamemode?: Gamemode
  /** `game_finished`'s summary: the classes, or the team against Węglarz. */
  summary?: MatchSummary | null
  onPlayAgain: () => void
  onLeave: () => void
  username: string
  gameId: string
  /** Present only for a match against a roster bot: the rating change. */
  botSettlement?: BotSettlement | null
}) {
  // The server's rank is the truth: in the elimination modes a survivor
  // outranks a knocked-out player with more points, so sorting by score here
  // put the loser on the top step.
  const sorted = [...results].sort((a, b) => (a.rank - b.rank) || (b.totalScore - a.totalScore))
  const [staged, setStaged] = useState(0)
  const [multiplierUsedToday, setMultiplierUsedToday] = useState(3)
  const [bonusCoins, setBonusCoins] = useState(0)
  const [bonusGems, setBonusGems] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/ads/status')
      .then((r) => r.json())
      .then((d) => setMultiplierUsedToday(d?.multiplier?.usedToday ?? 3))
      .catch(() => {})
  }, [])

  // The staged reveal, third place first, and the burst that lands on top of
  // the winner.
  //
  // The stagger is `setTimeout`s, not CSS, so the global reduced-motion block
  // in globals.css cannot reach it. Hence the derived `visible`: a player who
  // asked for reduced motion gets the whole podium immediately rather than
  // sitting in front of an empty one for 1.4 s and then being shown all three
  // at once anyway.
  const reduced = useReducedMotion()
  const visible = reduced ? 3 : staged
  const trophyRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (reduced) return
    const timers = [
      setTimeout(() => setStaged(1), 400),
      setTimeout(() => setStaged(2), 900),
      setTimeout(() => setStaged(3), 1400),
      // Fired into the podium's own root rather than the flight layer: this
      // screen is `fixed inset-0 z-50` and covers it.
      setTimeout(() => burstFromElement(trophyRef.current, { count: 14, layer: rootRef.current }), 1500),
    ]
    return () => timers.forEach(clearTimeout)
  }, [reduced])

  const myEntry = sorted.find((r) => r.username === username)
  const rules = modeRules(gamemode)
  const modeMeta = gamemodeMeta(gamemode)
  const myTeam = myEntry?.team ?? null
  const headline = summaryHeadline(summary, myTeam)
  // Won in the mode's terms (a class, a team), falling back to first place.
  // A class draw has no winner, so it gets neither stamp.
  const classDraw = Boolean(summary?.teams) && summary?.winners.length === 0
  const iWon = myEntry ? (myEntry.won ?? myEntry.rank === 1) : false
  const winningTeams = summary?.teams && summary.winners.length > 0
    ? summary.teams.filter((t) => t.rank === 1).map((t) => t.team)
    : []
  const top3 = sorted.slice(0, 3)
  const podiumOrder = [top3[1], top3[0], top3[2]]
  const podiumRanks = [2, 1, 3]
  // Stepped 1 > 2 > 3, and tall enough on the lowest step for its medal.
  const podiumPlinths = [
    { height: 118, bg: '#D9DEE8', medal: 50, inset: 'inset -6px -8px 12px rgb(70 80 105 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.7)' },
    { height: 158, bg: YELLOW, medal: 60, inset: 'inset -6px -8px 12px rgb(150 100 0 / 0.45), inset 6px 8px 12px rgb(255 255 255 / 0.65), 0 0 22px rgb(255 208 46 / 0.55)' },
    { height: 90, bg: '#D69A5B', medal: 44, inset: 'inset -6px -8px 12px rgb(90 50 10 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.55)' },
  ]
  // The multiplier the server actually paid, not one re-derived from how many
  // rows happen to be in this array: a dropped seat still has a row.
  const xpMultiplier = myEntry?.crowdMultiplier ?? 1

  return (
    <div ref={rootRef} className="gg-swap-in fixed inset-0 z-50 overflow-y-auto bg-[#0E0818]">
      {/* Full screen over the shell: hide the HUD and dock instead of only
          painting over them, so they leave the tab order too. */}
      <HideShellChrome hud dock />
      {/* The stadium: the school at night, darkened toward the bottom. */}
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <img src={ggArt('bgVersus')} alt="" draggable={false} className="h-full w-full select-none object-cover opacity-60" />
        <span className="gg-stadium-wall absolute inset-0" />
      </div>

      <GGSticker art="star" rotate={-12} float={3.4} delay={0.4} className="absolute left-[6%] top-[12%] hidden w-[70px] lg:block" />
      <GGSticker art="butterfly" rotate={10} float={4.6} delay={0.8} className="absolute bottom-[14%] right-[12%] hidden w-[90px] lg:block" />

      <div className="relative mx-auto flex max-w-[640px] flex-col items-center gap-5 px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))]">
        <span
          className="-rotate-3 border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-5 py-2 font-hand text-[30px] leading-none text-[#141118] shadow-[0_0_0_3px_#F3ECDE,5px_6px_0_rgb(0_0_0_/_0.4)]"
        >
          Koniec gry!
        </span>
        <span className="font-mono text-[11px] font-bold uppercase tracking-[3px] text-[#CDB9F2]">
          Wyniki końcowe · pokój {gameId}
        </span>
        {gamemode !== 'standard' && (
          <span className="inline-flex items-center gap-2 border-2 border-[#141118] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]" style={{ background: modeMeta.color, color: modeMeta.ink }}>
            <ModeBadge gamemode={gamemode} size={20} />
            {modeMeta.label}
          </span>
        )}
        {headline && (
          <p role="status" className="m-0 text-center font-display text-[clamp(1.2rem,4.6vw,1.6rem)] uppercase leading-tight tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>
            {headline}
          </p>
        )}
        {sorted.length > 1 && (
          <span className="inline-flex items-center gap-2 border-2 border-[#141118] bg-[var(--gg-purple)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
            <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-3.5" />
            {sorted.length} graczy · ×{xpMultiplier.toFixed(1)} XP
          </span>
        )}

        {/* The places, for screen readers in reading order (the stage below
            is drawn 2-1-3 and hidden from them). */}
        <ol className="sr-only">
          {top3.map((p, i) => p && (
            <li key={p.username}>
              Miejsce {i + 1}: {p.displayName || p.username}, {p.totalScore} pkt
            </li>
          ))}
        </ol>

        {/* The stage: spotlights, crowd, plinths */}
        <div aria-hidden className="relative isolate w-full overflow-hidden pt-[120px]">
          {/* Spotlights, one per plinth, the winner's the strongest. The
              wrapper feathers the stage's side edges, so a beam that swings
              past them fades out instead of being cut off straight. */}
          <div className="gg-spots">
            <span className="gg-spot left-[-12%]" style={{ ['--gg-spot-rgb' as string]: '34 201 224', ['--gg-spot-from' as string]: '-14deg', ['--gg-spot-to' as string]: '4deg', ['--gg-spot-dur' as string]: '6.5s' }} />
            <span className="gg-spot left-[21%]" style={{ ['--gg-spot-rgb' as string]: '255 228 150', ['--gg-spot-from' as string]: '-6deg', ['--gg-spot-to' as string]: '6deg', ['--gg-spot-dur' as string]: '5s', ['--gg-spot-delay' as string]: '-2s' }} />
            <span className="gg-spot right-[-12%]" style={{ ['--gg-spot-rgb' as string]: '255 61 154', ['--gg-spot-from' as string]: '-4deg', ['--gg-spot-to' as string]: '14deg', ['--gg-spot-dur' as string]: '7.5s', ['--gg-spot-delay' as string]: '-4s' }} />
          </div>

          {/* WIN for the winner, LOSE for everyone else */}
          {myEntry && !classDraw && (
            <img
              src={ggArt(iWon ? 'winStamp' : 'loseStamp')}
              alt=""
              draggable={false}
              className="pointer-events-none absolute right-0 top-1 z-[3] w-[92px] rotate-[9deg] select-none sm:w-[130px]"
              style={{ filter: 'drop-shadow(4px 6px 0 rgb(0 0 0 / 0.35))', animation: 'ggslam 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) 1.6s backwards' }}
            />
          )}

          <div className="relative z-[2] flex w-full items-end justify-center gap-2.5 px-1 sm:gap-3">
            {podiumOrder.map((player, pi) => {
              const rank = podiumRanks[pi]
              const plinth = podiumPlinths[pi]
              if (!player || rank > visible) return <div key={pi} className="max-w-[170px] flex-1" />
              return (
                <div
                  key={pi}
                  /* `gg-pop-in` rather than the old `transition-all duration-500`,
                     which also transitioned the plinth's expensive inset shadow.
                     The overshoot is what makes a place land instead of fade. */
                  className="gg-pop-in flex min-w-0 max-w-[190px] flex-1 flex-col items-center gap-2"
                >
                  {rank === 1 && (
                    <img
                      ref={trophyRef}
                      src={ggIcon('fun', 'trophy')}
                      alt=""
                      draggable={false}
                      className="w-[64px] sm:w-[78px]"
                      style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.4))', animation: 'ggfloat 3s ease-in-out infinite' }}
                    />
                  )}
                  {/* A frame's decor reaches past the avatar box: room for it, so it
                      does not sit on the nick below. */}
                  <span
                    style={{
                      filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))',
                      marginBlock: player.frameEffect ? (rank === 1 ? 14 : 11) : undefined,
                    }}
                  >
                    <UserAvatar username={player.username} avatarUrl={player.avatarUrl} frameEffect={player.frameEffect} size={rank === 1 ? 80 : 60} />
                  </span>
                  <span
                    className="flex w-full min-w-0 max-w-full justify-center px-1 text-center font-ui text-sm font-bold"
                    style={{ color: rank === 1 ? YELLOW : '#ffffff', textShadow: '1px 1px 0 rgb(0 0 0 / 0.6)' }}
                  >
                    <PlayerName
                      name={player.displayName || player.username}
                      nameEffect={player.nameEffect}
                      fontName={player.fontName}
                    />
                  </span>
                  <PlayerTag title={cosmeticsFromSeat(player).title} className="justify-center" />
                  <span
                    className="font-num text-[18px] leading-none sm:text-[19px]"
                    style={{ color: plinth.bg, textShadow: '2px 2px 0 rgb(0 0 0 / 0.5)' }}
                  >
                    {player.totalScore.toLocaleString('pl-PL')}
                  </span>
                  {standingNote(player, showHp, rules.teams) && (
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                      {standingNote(player, showHp, rules.teams)}
                    </span>
                  )}
                  <div
                    className="flex w-full flex-col items-center justify-start gap-0.5 border-[3px] border-[#141118] pt-2.5"
                    style={{
                      height: plinth.height,
                      borderRadius: '14px 14px 0 0',
                      background: plinth.bg,
                      boxShadow: `${plinth.inset}, 0 0 0 3px #F3ECDE`,
                    }}
                  >
                    <img
                      src={ggArt(MEDAL[rank])}
                      alt=""
                      draggable={false}
                      className="gg-plinth-medal select-none"
                      style={{ width: plinth.medal, filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.35))' }}
                    />
                    <span className="font-num text-[20px] leading-none text-[#141118]">{rank}.</span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* The stage floor, with the beams' pools of light on it */}
          <div className="relative z-[2] h-[14px] border-y-[3px] border-[#141118] bg-[#2A1840] shadow-[0_0_0_3px_#F3ECDE]">
            <span className="gg-spot-pool left-[2%]" style={{ ['--gg-spot-rgb' as string]: '34 201 224' }} />
            <span className="gg-spot-pool left-[33%]" style={{ ['--gg-spot-rgb' as string]: '255 228 150' }} />
            <span className="gg-spot-pool right-[2%]" style={{ ['--gg-spot-rgb' as string]: '255 61 154' }} />
          </div>

          {/* The crowd in front of the stage, two rows deep, dark against the
              light spilling off it: we are standing in the stands. */}
          <div className="gg-stadium-spill relative z-[3] -mt-[2px] h-[72px] sm:h-[84px]">
            <CrowdRow row="back" />
            <CrowdRow row="front" />
          </div>
        </div>

        {/* The match in the mode's terms: classes, or the team against Węglarz */}
        {summary?.teams && summary.teams.length > 0 && (
          <div className="w-full">
            <TeamTable teams={summary.teams} myTeam={myTeam} winners={winningTeams} />
          </div>
        )}
        {summary?.coop && (
          <div className="w-full">
            <CoopBoard coop={summary.coop} won={summary.coop.won} />
          </div>
        )}

        {/* Rest of results */}
        {sorted.length > 3 && (
          <div className="flex w-full flex-col gap-2.5">
            {sorted.slice(3).map((p, i) => (
              <div
                key={p.username}
                className={`gg-stagger flex items-center gap-3 px-4 py-2.5 ${CARD} ${i % 2 === 0 ? '-rotate-[0.3deg]' : 'rotate-[0.3deg]'}`}
                style={ggStagger(i)}
              >
                <span className="w-6 text-center font-num text-[15px] text-[var(--gg-meta)]">{p.rank ?? i + 4}</span>
                <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={34} />
                <span
                  className="flex min-w-0 flex-1 items-center gap-1.5 font-ui text-sm font-bold"
                  style={{ color: p.username === username ? PINK : 'var(--gg-ink)' }}
                >
                  <PlayerName name={p.displayName || p.username} nameEffect={p.nameEffect} fontName={p.fontName} />
                  <PlayerTag title={cosmeticsFromSeat(p).title} className="max-w-[50%] flex-none" />
                </span>
                {standingNote(p, showHp, rules.teams) && (
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">{standingNote(p, showHp, rules.teams)}</span>
                )}
                <span className="font-num text-base text-[var(--gg-muted)]">{p.totalScore.toLocaleString('pl-PL')}</span>
              </div>
            ))}
          </div>
        )}

        {/* My rewards */}
        {/* Rating change, for a bot match. Shown above the currency chips because
            on this screen it is the result that actually matters: a bot match
            deliberately pays very little. */}
        {botSettlement && (
          <div className="flex w-full flex-col items-center gap-1.5">
            <span className="inline-flex items-center gap-2 border-[3px] border-[#141118] bg-[var(--gg-purple)] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[1px] text-white shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.45)]">
              Ranking
              <span className="font-num text-base leading-none">{botSettlement.eloBefore}</span>
              <span aria-hidden>→</span>
              <span className="font-num text-lg leading-none text-[var(--gg-yellow)]">{botSettlement.eloAfter}</span>
              <span className={botSettlement.eloDelta >= 0 ? 'text-[var(--gg-lime)]' : 'text-[var(--gg-pink)]'}>
                {botSettlement.eloDelta >= 0 ? `+${botSettlement.eloDelta}` : botSettlement.eloDelta}
              </span>
            </span>
            {!botSettlement.paid && (
              <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">
                Dzienny limit nagród wyczerpany, ranking dalej się liczy
              </span>
            )}
          </div>
        )}

        {myEntry && (
          <div className="flex w-full flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1.5 font-mono text-xs font-bold text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              <img src={ggArt('coin')} alt="" aria-hidden draggable={false} className="w-4" />
              +{myEntry.coinsEarned + bonusCoins} MONET
              {bonusCoins > 0 && <span className="opacity-70">(×1,5)</span>}
            </span>
            <span className="inline-flex rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[var(--gg-cyan)] px-2.5 py-1.5 font-mono text-xs font-bold text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-4" />
              +{myEntry.gemsEarned + bonusGems} GEMÓW
              {bonusGems > 0 && <span className="opacity-70">(×1,5)</span>}
            </span>
            <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[#B18FE0] px-2.5 py-1.5 font-mono text-xs font-bold text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              <img src={ggArt('xpOrb')} alt="" aria-hidden draggable={false} className="w-4" />
              +{myEntry.xpEarned} XP
              {myEntry.xpFromBoost > 0 && (
                <span className="opacity-70">(+{myEntry.xpFromBoost} z boosta)</span>
              )}
            </span>
            {(xpMultiplier > 1 || myEntry.coinsFromBoost > 0) && (
              <span className="w-full text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                {xpMultiplier > 1 && `Bonus za grę wieloosobową: ×${xpMultiplier.toFixed(1)} XP`}
                {xpMultiplier > 1 && myEntry.coinsFromBoost > 0 && ' · '}
                {myEntry.coinsFromBoost > 0 && `+${myEntry.coinsFromBoost} monet z boosta`}
              </span>
            )}
          </div>
        )}

        {/* Reward multiplier offer: in-flow, above action buttons */}
        {myEntry && bonusCoins === 0 && bonusGems === 0 && (
          <div className="w-full max-w-sm">
            <RewardMultiplierButton
              baseCoins={myEntry.coinsEarned}
              baseGems={myEntry.gemsEarned}
              gameId={gameId}
              gameType="versus"
              multiplierUsedToday={multiplierUsedToday}
              onMultiplied={(bc, bg) => { setBonusCoins(bc); setBonusGems(bg) }}
            />
          </div>
        )}

        <div className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className={`${SOLID_BTN} -rotate-[0.6deg] py-3.5 text-[17px] tracking-[1.5px]`}
            style={PINK_TEXT_SHADOW}
          >
            Zagraj ponownie
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="min-h-11 cursor-pointer border-[3px] border-dashed border-[#9587AE] py-3.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[#F5EDFF] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Opuść pokój
          </button>
        </div>
      </div>
    </div>
  )
}
