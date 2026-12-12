'use client'

import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName, PlayerTag } from '@/components/player'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { ggIcon } from '@/lib/ggAssets'
import { ArenaGridBG } from '@/features/versus/VersusDecor'
import { ReconnectOverlay } from '@/features/versus/ReconnectOverlay'
import { RoundResultsMap } from '@/features/versus/RoundResultsMap'
import { HpBar } from '@/features/versus/HpBar'
import { CARD, PINK, SKETCH, TAPE, YELLOW, scoreColor } from '@/features/versus/versusTheme'
import { DEFAULT_START_HP, type Gamemode, type RoundModeInfo } from '@/lib/versusTypes'
import { modeRules } from '@/lib/versusModes'
import type { PlayerRoundResult } from '@/features/versus/versusTypes'
import { RoundModeBanner, RoundRowNote } from '@/features/versus/ModeBoards'
import { formatDistance } from '@/lib/scoreUtils'
import GGCountdown from '@/components/gg/GGCountdown'
import { PowerUpGrantPop, PowerUpUsedTag } from '@/features/versus/PowerUpTray'
import { usePowerUpStore } from '@/features/versus/powerUpStore'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Round Results screen ──────────────────────────────────────────────────────

interface VersusRoundResultsScreenProps {
  username: string
  socketDisconnected: boolean
  /** Leave for the room list from the reconnect overlay. */
  onGiveUp?: () => void
  roundNumber: number
  /** The round cap, or null in an elimination match without one. */
  totalRounds: number | null
  /** HP the match started with, for the bars. */
  startHp?: number
  /** The score this round had to beat (`health_loss`). */
  hpThreshold?: number | null
  roundPanorama: { floor: number; x: number; y: number } | null
  roundResults: PlayerRoundResult[]
  nextRoundIn: number | null
  showHp: boolean
  /** The room's mode, for the row notes and the ordering. */
  gamemode?: Gamemode
  /** The round in the mode's terms (`round_results.mode`). */
  mode?: RoundModeInfo | null
}

export function VersusRoundResultsScreen({
  username, socketDisconnected, onGiveUp, roundNumber, totalRounds, startHp = DEFAULT_START_HP, hpThreshold = null,
  roundPanorama, roundResults, nextRoundIn, showHp, gamemode = 'standard', mode = null,
}: VersusRoundResultsScreenProps) {
  const myResult = roundResults.find((r) => r.username === username)
  const rules = modeRules(gamemode)
  // Your own Tarcza (power-ups) took this round's HP hit: only you hear it.
  const shieldBlock = usePowerUpStore((s) => s.block)
  const shieldBlocked = shieldBlock && shieldBlock.round === roundNumber ? shieldBlock.blocked : null
  // The round's points first; seats out before this round go to the bottom.
  const sortedResults = [...roundResults].sort((a, b) =>
    (Number(a.eliminated && !a.eliminatedNow) - Number(b.eliminated && !b.eliminatedNow)) || (b.score - a.score))
  const nextRoundFmt = nextRoundIn != null && nextRoundIn > 0
    ? `${String(Math.floor(nextRoundIn / 60)).padStart(2, '0')}:${String(nextRoundIn % 60).padStart(2, '0')}`
    : null
  const PLACE_BG = [YELLOW, '#D9DEE8', '#D69A5B']

  return (
    <div className="gg-swap-in relative flex flex-col bg-[var(--gg-paper)]" style={{ height: 'var(--gg-stage-h)' }}>
      <ArenaGridBG />

      {socketDisconnected && <ReconnectOverlay onGiveUp={onGiveUp} />}
      {/* 3, 2, 1 as the next round closes in. START is the round's own. */}
      {!socketDisconnected && <GGCountdown seconds={nextRoundIn} />}
      {/* "Dostajesz power-up!", when this round earned one. */}
      <PowerUpGrantPop />

      <div className="relative z-10 h-full overflow-y-auto">
        <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8">

          {/* Header */}
          <div className="mb-5 flex flex-wrap items-center gap-3.5">
            <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>
              {totalRounds !== null ? `Wyniki rundy ${roundNumber}/${totalRounds}` : `Wyniki rundy ${roundNumber}`}
            </span>
            {gamemode === 'health_loss' && hpThreshold !== null && (
              <span className={`${TAPE} rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                Próg: {hpThreshold} pkt
              </span>
            )}
            <h1
              className="m-0 font-display text-[clamp(1.4rem,3.4vw,2.25rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
            >
              Piętro {roundPanorama?.floor ?? '?'}
            </h1>
            <span className="flex-1" />
            {nextRoundFmt ? (
              <span
                className="border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3.5 py-1.5 font-mono text-[13px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]"
                style={{ animation: 'ggtick 1s ease-in-out infinite' }}
              >
                Następna za <span className="font-num text-base">{nextRoundFmt}</span>
              </span>
            ) : (
              <span className="gg-meta" style={{ animation: 'ggpulse 1.5s ease-in-out infinite' }}>
                Następna za chwilę…
              </span>
            )}
          </div>

          <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(300px,1.2fr)_minmax(300px,1fr)]">
            {/* Map */}
            <div className="relative min-h-[380px] -rotate-[0.4deg]">
              <span className={`${TAPE} absolute -top-3 left-3 z-20 bg-[var(--gg-cyan)] text-[#141118]`}>
                Pinezki wszystkich graczy
              </span>
              {myResult && myResult.distance !== null && !myResult.wrongFloor && (
                <span
                  className={`${TAPE} absolute -bottom-3 left-3 z-20 bg-[var(--gg-pink)] text-white`}
                  style={{ animation: 'ggfadeinup 0.4s ease-out' }}
                >
                  Ty · {formatDistance(myResult.distance)} od celu
                </span>
              )}
              {myResult?.wrongFloor && (
                <span
                  className={`${TAPE} absolute -bottom-3 left-3 z-20 bg-[var(--gg-pink)] text-white`}
                  style={{ animation: 'ggfadeinup 0.4s ease-out' }}
                >
                  Ty · złe piętro
                </span>
              )}
              {roundPanorama && (
                <RoundResultsMap
                  results={roundResults}
                  panorama={roundPanorama}
                  selfUsername={username}
                />
              )}
            </div>

            {/* Scoreboard */}
            <div className="flex flex-col gap-3">
              <RoundModeBanner mode={mode} results={roundResults} username={username} shieldBlocked={shieldBlocked} />
              <div className="flex items-center gap-3">
                <span className="gg-meta">Tablica wyników</span>
                <span className={`${TAPE} -rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                  {rules.fixedTime ? 'Punkty razy tempo' : '+XP za dokładność'}
                </span>
                <span className="gg-rule flex-1" />
              </div>

              {sortedResults.map((r, i) => {
                const look = cosmeticsFromSeat(r)
                return (
                <div
                  key={r.username}
                  className={`flex items-center gap-3 px-3.5 py-3 ${CARD} ${i % 2 === 0 ? '-rotate-[0.4deg]' : 'rotate-[0.3deg]'}`}
                  style={{
                    borderColor: r.username === username ? PINK : undefined,
                    opacity: r.eliminated && !r.eliminatedNow ? 0.6 : 1,
                    animation: `ggfadeinup 0.35s ${i * 0.07}s both ease-out`,
                  }}
                >
                  <span
                    className="flex h-8 w-8 flex-none items-center justify-center border-2 border-[var(--gg-edge)] font-num text-[15px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
                    style={{ background: PLACE_BG[i] ?? 'var(--gg-paper)', color: PLACE_BG[i] ? '#141118' : 'var(--gg-muted)' }}
                  >
                    {i + 1}
                  </span>
                  <span className="flex-none" style={{ filter: 'drop-shadow(2px 3px 0 var(--gg-shadow))' }}>
                    <UserAvatar username={r.username} avatarUrl={r.avatarUrl} frameEffect={r.frameEffect} size={38} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <PlayerName
                        name={r.displayName || r.username}
                        nameEffect={look.nameEffect}
                        fontName={look.fontName}
                        className="font-ui text-sm font-bold text-[var(--gg-ink)]"
                      />
                      {r.username === username && <span className="gg-meta">(ty)</span>}
                      <PlayerTag title={look.title} />
                      {r.eliminated && (
                        <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-1.5 py-px font-mono text-[11px] font-bold uppercase tracking-[1px] text-white">
                          {r.eliminatedNow ? 'Odpada' : gamemode === 'sudden_death' ? 'Widz' : 'Wyel.'}
                        </span>
                      )}
                      {r.usedPowerUp && r.username !== username && <PowerUpUsedTag />}
                    </span>
                    <span
                      className="mt-0.5 block font-mono text-[11px] uppercase tracking-[1px]"
                      style={{ color: r.wrongFloor ? PINK : 'var(--gg-meta)' }}
                    >
                      {r.eliminated && !r.eliminatedNow
                        ? `poza grą od rundy ${r.eliminatedAtRound ?? '?'}`
                        : r.wrongFloor ? 'złe piętro, bez punktów' : r.distance !== null ? `${formatDistance(r.distance)} od celu` : 'brak strzału'}
                    </span>
                    <RoundRowNote r={r} gamemode={gamemode} />
                    {r.username === username && shieldBlocked !== null && (
                      <span className="mt-1 block font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-lime-ink)] dark:text-[var(--gg-lime)]">
                        Tarcza: zablokowane {shieldBlocked} HP
                      </span>
                    )}
                    {showHp && !r.eliminated && (
                      <span className="mt-1.5 block max-w-[120px]"><HpBar hp={r.hp} max={startHp} /></span>
                    )}
                  </span>
                  <span className="flex flex-none flex-col items-end gap-1">
                    <span
                      className="font-num text-lg leading-none"
                      style={{ color: scoreColor(r.score), animation: `ggslideup 0.45s ${i * 0.07 + 0.1}s both` }}
                    >
                      +{r.score}
                    </span>
                    <span className="font-num text-[13px] leading-none text-[var(--gg-muted)]">
                      {r.totalScore.toLocaleString('pl-PL')}
                    </span>
                  </span>
                </div>
                )
              })}

              {sortedResults.length === 0 && (
                <div className={`flex flex-col items-center gap-2 px-5 py-9 ${SKETCH} bg-[var(--gg-card)]`}>
                  <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden draggable={false} className="w-12 opacity-70" />
                  <span className="gg-meta">Wyniki wejdą z socketa</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
