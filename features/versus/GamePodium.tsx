'use client'

import { useEffect, useRef, useState } from 'react'
import { UserAvatar } from '@/components/UserAvatar'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGGrain, GGSticker, GGVideoTexture, ggStagger } from '@/components/gg'
import { burstFromElement } from '@/features/rewards/burstAt'
import { useReducedMotion } from '@/lib/reducedMotion'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'
import { CARD, PINK, PINK_TEXT_SHADOW, SOLID_BTN, YELLOW } from '@/features/versus/versusTheme'
import type { BotSettlement, PodiumEntry } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Post-game Podium ──────────────────────────────────────────────────────────

export function GamePodium({ results, onPlayAgain, onLeave, username, gameId, botSettlement }: {
  results: PodiumEntry[]
  onPlayAgain: () => void
  onLeave: () => void
  username: string
  gameId: string
  /** Present only for a match against a roster bot — the rating change. */
  botSettlement?: BotSettlement | null
}) {
  const sorted = [...results].sort((a, b) => b.totalScore - a.totalScore)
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
  const top3 = sorted.slice(0, 3)
  const podiumOrder = [top3[1], top3[0], top3[2]]
  const podiumRanks = [2, 1, 3]
  const podiumPlinths = [
    { height: 110, bg: '#D9DEE8', numSize: 38, inset: 'inset -6px -8px 12px rgb(70 80 105 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.7)' },
    { height: 150, bg: YELLOW, numSize: 48, inset: 'inset -6px -8px 12px rgb(150 100 0 / 0.45), inset 6px 8px 12px rgb(255 255 255 / 0.65), 0 0 22px rgb(255 208 46 / 0.55)' },
    { height: 82, bg: '#D69A5B', numSize: 34, inset: 'inset -6px -8px 12px rgb(90 50 10 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.55)' },
  ]
  // The multiplier the server actually paid, not one re-derived from how many
  // rows happen to be in this array — a dropped seat still has a row.
  const xpMultiplier = myEntry?.crowdMultiplier ?? 1

  return (
    <div ref={rootRef} className="gg-swap-in fixed inset-0 z-50 overflow-y-auto bg-[#140B20]">
      <GGGrain className="fixed inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.5} />
      <GGVideoTexture name="foil" opacity={0.28} className="fixed inset-0" />

      <GGSticker art="blobCool" rotate={8} float={4} className="absolute right-[6%] top-[7%] hidden w-[120px] lg:block" />
      <GGSticker art="star" rotate={-12} float={3.4} delay={0.4} className="absolute left-[6%] top-[12%] hidden w-[70px] lg:block" />
      <GGSticker art="butterfly" rotate={10} float={4.6} delay={0.8} className="absolute bottom-[14%] right-[12%] hidden w-[90px] lg:block" />

      <div className="relative mx-auto flex max-w-[640px] flex-col items-center gap-5 px-4 py-10">
        <span
          className="-rotate-3 border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-5 py-2 font-hand text-[30px] leading-none text-[#141118] shadow-[0_0_0_3px_#F3ECDE,5px_6px_0_rgb(0_0_0_/_0.4)]"
        >
          Koniec gry!
        </span>
        <img
          src={ggArt('winStamp')}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute right-[2%] top-[110px] hidden w-[150px] rotate-[9deg] md:block"
          style={{ filter: 'drop-shadow(4px 6px 0 rgb(0 0 0 / 0.35))' }}
        />
        <span className="font-mono text-[11px] font-bold uppercase tracking-[3px] text-[#CDB9F2]">
          Wyniki końcowe · pokój {gameId}
        </span>
        {sorted.length > 1 && (
          <span className="inline-flex items-center gap-2 border-2 border-[#141118] bg-[var(--gg-purple)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
            <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-3.5" />
            {sorted.length} graczy · ×{xpMultiplier.toFixed(1)} XP
          </span>
        )}

        {/* Podium */}
        <div className="flex w-full items-end justify-center gap-3">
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
                className="gg-pop-in flex max-w-[190px] flex-1 flex-col items-center gap-2.5"
              >
                {rank === 1 && (
                  <img
                    ref={trophyRef}
                    src={ggIcon('fun', 'trophy')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="w-[78px]"
                    style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.4))', animation: 'ggfloat 3s ease-in-out infinite' }}
                  />
                )}
                <span style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}>
                  <UserAvatar username={player.username} avatarUrl={player.avatarUrl} frameEffect={player.frameEffect} size={rank === 1 ? 88 : 68} />
                </span>
                <span
                  className="max-w-full truncate px-1 text-center font-ui text-sm font-bold"
                  style={{ color: rank === 1 ? YELLOW : '#ffffff' }}
                >
                  {player.displayName || player.username}
                </span>
                <span
                  className="font-num text-[19px] leading-none"
                  style={{ color: plinth.bg === YELLOW ? YELLOW : plinth.bg, textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}
                >
                  {player.totalScore.toLocaleString('pl-PL')}
                </span>
                <div
                  className="flex w-full items-center justify-center border-[3px] border-[#141118]"
                  style={{
                    height: plinth.height,
                    borderRadius: '14px 14px 0 0',
                    background: plinth.bg,
                    boxShadow: `${plinth.inset}, 0 0 0 3px #F3ECDE`,
                  }}
                >
                  <span className="font-num leading-none text-[#141118]" style={{ fontSize: plinth.numSize }}>{rank}</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Rest of results */}
        {sorted.length > 3 && (
          <div className="flex w-full flex-col gap-2.5">
            {sorted.slice(3).map((p, i) => (
              <div
                key={p.username}
                className={`gg-stagger flex items-center gap-3 px-4 py-2.5 ${CARD} ${i % 2 === 0 ? '-rotate-[0.3deg]' : 'rotate-[0.3deg]'}`}
                style={ggStagger(i)}
              >
                <span className="w-6 text-center font-num text-[15px] text-[var(--gg-meta)]">{i + 4}</span>
                <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={34} />
                <span
                  className="flex-1 truncate font-ui text-sm font-bold"
                  style={{ color: p.username === username ? PINK : 'var(--gg-ink)' }}
                >
                  {p.displayName || p.username}
                </span>
                <span className="font-num text-base text-[var(--gg-muted)]">{p.totalScore.toLocaleString('pl-PL')}</span>
              </div>
            ))}
          </div>
        )}

        {/* My rewards */}
        {/* Rating change, for a bot match. Shown above the currency chips because
            on this screen it is the result that actually matters — a bot match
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
              <span className="font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#9587AE]">
                Dzienny limit nagród wyczerpany — ranking dalej się liczy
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
              <span className="w-full text-center font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                {xpMultiplier > 1 && `Bonus za grę wieloosobową: ×${xpMultiplier.toFixed(1)} XP`}
                {xpMultiplier > 1 && myEntry.coinsFromBoost > 0 && ' · '}
                {myEntry.coinsFromBoost > 0 && `+${myEntry.coinsFromBoost} monet z boosta`}
              </span>
            )}
          </div>
        )}

        {/* Reward multiplier offer — in-flow, above action buttons */}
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
            onClick={onPlayAgain}
            className={`${SOLID_BTN} -rotate-[0.6deg] py-3.5 text-[17px] tracking-[1.5px]`}
            style={PINK_TEXT_SHADOW}
          >
            Zagraj ponownie
          </button>
          <button
            onClick={onLeave}
            className="cursor-pointer border-[3px] border-dashed border-[#9587AE] py-3.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[#F5EDFF] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Opuść pokój
          </button>
        </div>
      </div>
    </div>
  )
}
