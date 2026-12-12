'use client'

import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { formatDistance } from '@/lib/scoreUtils'
import { gameGrade } from './grade'
import { panoramaThumbUrl } from './panoramaVariant'
import { GGCurrencyIcon, GGGrain, GGSticker } from '@/components/gg'
import type { RoundResult } from './useGameStore'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'
import AdSlot from '@/components/ads/AdSlot'
import BoostBadge from '@/components/BoostBadge'
import XPCountUp from './XPCountUp'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { flyToTarget, type FlyKind } from '@/features/rewards/flyToTarget'
import { burstFromElement } from '@/features/rewards/burstAt'

/** One currency's slice of the `boost` block on `POST /api/game/finish`. */
export interface SummaryBoost {
  active: boolean
  multiplier: number
  /** Reward before the bought boost. `base + bonus === <currency>Earned`. */
  base: number
  bonus: number
}

interface Props {
  totalScore: number
  totalRounds: number
  coinsEarned: number
  gemsEarned: number
  xpEarned: number
  levelsGained: number
  rounds: RoundResult[]
  sessionId: number | null
  onPlayAgain: () => void
  /**
   * Username behind the "Udostępnij wynik" link, so the share text points at
   * the player's public profile. Optional on purpose: this component also
   * renders on the public /guest-game route, which sits outside the
   * `SessionProvider` mounted by the (app) layout. Reading the session with
   * `useSession()` here threw there ("must be wrapped in a <SessionProvider />"),
   * and the thrown error surfaced as the segment's "coś poszło nie tak" screen
   * the moment a guest finished their last round. The caller that has a session
   * passes the name in; the guest one leaves it out and shares the site root.
   */
  shareUsername?: string | null
  /**
   * The `boost` block straight off the finish response. Optional: when it is
   * missing the summary falls back to the live app state (see below), and when
   * neither is there it simply shows no bonus line.
   */
  boost?: { xp?: SummaryBoost; coins?: SummaryBoost }
  /** What this game gave the player's class. Null: no class yet. Undefined: not reported (guest). */
  clan?: { name: string; points: number } | null
}

function scoreInk(score: number) {
  if (score >= 400) return 'var(--gg-lime)'
  if (score >= 200) return 'var(--gg-yellow)'
  return 'var(--gg-pink)'
}

/** What the round strip says under the place name. */
function roundMiss(r: RoundResult): { text: string; bad: boolean } {
  if (r.timedOut || r.skipped) return { text: 'za późno', bad: true }
  if (r.wrongFloor) return { text: 'złe piętro', bad: true }
  if (r.distance === null) return { text: 'brak pomiaru', bad: false }
  return { text: `${formatDistance(r.distance)} od celu`, bad: false }
}

/**
 * The grade stamp beside the total: a die-cut letter on its splotch,
 * slammed in once (CSS, so reduced motion simply shows it).
 */
function GradeStamp({ totalScore, totalRounds }: { totalScore: number; totalRounds: number }) {
  const g = gameGrade(totalScore, totalRounds)
  return (
    <div className="flex flex-col items-center gap-1" style={{ animation: 'ggslam 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) 0.5s backwards' }}>
      <div className="relative grid h-[92px] w-[92px] place-items-center sm:h-[112px] sm:w-[112px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ggArt(g.splat)} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full select-none object-contain" />
        <span
          aria-hidden
          className="relative -rotate-6 font-display text-[64px] leading-none sm:text-[78px]"
          style={{
            color: g.ink,
            WebkitTextStroke: '3px #141118',
            paintOrder: 'stroke fill',
            filter: 'drop-shadow(0 0 0 #F3ECDE) drop-shadow(3px 4px 0 rgb(0 0 0 / 0.45))',
          }}
        >
          {g.grade}
        </span>
      </div>
      <span className="sr-only">Ocena gry: {g.grade}. {g.label}.</span>
      <span aria-hidden className="max-w-[150px] text-center font-hand text-[17px] leading-tight text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>
        {g.label}
      </span>
    </div>
  )
}

/** One of the three reward tiles under the total. */
function RewardTile({
  value,
  label,
  ink,
  tilt,
  icon,
}: {
  value: React.ReactNode
  label: string
  ink: string
  tilt: string
  icon: React.ReactNode
}) {
  return (
    <div
      className={`border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-2 py-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] ${tilt}`}
    >
      <div className="font-num text-[24px] leading-none tabular-nums" style={{ color: ink }}>
        {value}
      </div>
      <div className="mt-1 flex items-center justify-center gap-1.5">
        {icon}
        <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">{label}</span>
      </div>
    </div>
  )
}

export default function GameSummary({ totalScore, totalRounds, coinsEarned, gemsEarned, xpEarned, levelsGained, rounds, sessionId, onPlayAgain, boost, clan, shareUsername = null }: Props) {
  const maxScore = totalRounds * MAX_ROUND_SCORE
  const pct = Math.round((totalScore / maxScore) * 100)
  const [multiplierUsedToday, setMultiplierUsedToday] = useState(3)
  const [bonusCoins, setBonusCoins] = useState(0)
  const [bonusGems, setBonusGems] = useState(0)

  // Send the reward pips into the navbar currency pills, so it is obvious
  // where what was just earned actually went.
  //
  // This screen is the right place for it and the versus podium is not: it
  // renders as `relative min-h-screen` in normal flow, so the pills are on
  // screen above it. `flyToTarget` is decoration and self-guards for reduced
  // motion, an off-screen target and a missing flight layer, so there is
  // nothing to check here beyond firing it once.
  const flewRef = useRef(false)
  const levelUpRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (flewRef.current) return
    flewRef.current = true
    const kinds: FlyKind[] = []
    if (coinsEarned > 0) kinds.push('coins', 'coins', 'coins')
    if (gemsEarned > 0) kinds.push('gems', 'gems')
    if (xpEarned > 0) kinds.push('xp', 'xp', 'xp')
    // After the entry animation, or the pips launch from a card that is still
    // sliding into place.
    const id = setTimeout(() => flyToTarget(kinds), 700)
    return () => clearTimeout(id)
  }, [coinsEarned, gemsEarned, xpEarned])

  // Sparks off the rocket, timed to land with the banner's slam.
  useEffect(() => {
    if (levelsGained <= 0) return
    const id = setTimeout(() => burstFromElement(levelUpRef.current, { count: 10, distance: 70 }), 500)
    return () => clearTimeout(id)
  }, [levelsGained])


  // Null on the public /guest-game route, which has no provider above it, and
  // no boosts either, so the fallback below correctly resolves to nothing.
  const app = useAppStateOptional()

  /**
   * How much of the XP on screen came from the bought boost.
   *
   * Exact when the caller passes the `boost` block from `/api/game/finish`.
   * Otherwise it is reconstructed from the live multiplier the app state is
   * already holding: `finalXp = round(baseXp × factor)`, so `base` inverts to
   * within a unit. That fallback only misses if the boost happened to expire
   * between the finish call and this render.
   */
  const xpBoost = (() => {
    if (boost?.xp?.active && boost.xp.bonus > 0) {
      return { bonus: boost.xp.bonus, multiplier: boost.xp.multiplier }
    }
    if (boost?.xp) return null // authoritative: no boost ran
    const live = app?.xpBoost
    if (!live?.active || live.multiplier <= 1) return null
    const base = Math.round(xpEarned / live.multiplier)
    const bonus = xpEarned - base
    return bonus > 0 ? { bonus, multiplier: live.multiplier } : null
  })()

  const hasLiveBoost = Boolean(app?.xpBoost.active || app?.coinsBoost.active)

  // The game just paid coins and XP and may have levelled the player up. The
  // HUD reads AppStateProvider, which the layout only re-seeds when it re-runs
  // (not on a client navigation back to the menu), so ask it to re-read the
  // authoritative numbers once: coins, level and the XP inside it arrive
  // together and the level ring never mixes an old percentage with a new level.
  // `sync` is stable and a no-op for guests.
  const syncAppState = app?.sync
  useEffect(() => {
    if (sessionId !== null) void syncAppState?.()
  }, [sessionId, syncAppState])

  // Guests (sessionId === null) never see the multiplier button below, and the
  // endpoint is 401 for them anyway, so there is nothing to ask for.
  useEffect(() => {
    if (sessionId === null) return
    fetch('/api/ads/status')
      .then((r) => r.json())
      .then((d) => setMultiplierUsedToday(d?.multiplier?.usedToday ?? 3))
      .catch(() => {})
  }, [sessionId])

  /**
   * Share the result as something that actually previews.
   *
   * This used to copy a bare sentence with no URL at all, so pasting it into
   * Discord produced text and nothing else. It now carries a link to the
   * player's public profile, which has its own generated OpenGraph card
   * (app/(app)/profile/[username]/opengraph-image.tsx), and falls back to the
   * site root for a player whose username is not to hand.
   */
  const [shared, setShared] = useState(false)

  async function handleShare() {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const username = shareUsername
    const url = username ? `${origin}/profile/${encodeURIComponent(username)}` : origin
    const text = `Zdobyłem ${totalScore}/${maxScore} punktów w GórkaGuesser! 🏫
${url}`

    // navigator.share is the better affordance on a phone, which is where most
    // of these are sent from; it throws on cancel, hence the catch.
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'GórkaGuesser', text, url })
        return
      } catch {
        /* dismissed: fall through to the clipboard */
      }
    }

    try {
      await navigator.clipboard.writeText(text)
      setShared(true)
      setTimeout(() => setShared(false), 2500)
    } catch {
      /* clipboard blocked: nothing useful to say, and nothing broken */
    }
  }

  return (
    <div className="gg-bleed-bottom relative min-h-screen overflow-hidden bg-[#140B20]">
      {/* Grainy gradient wall: the design's summary backdrop */}
      <GGGrain colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" speed={1} softness={0.85} intensity={0.5} grain={0.6} />

      {/* Floating die-cut art */}
      <GGSticker art="blobCelebrate" rotate={8} float={4} className="absolute right-[6%] top-[6%] w-[104px] sm:w-[160px]" />
      <GGSticker art="star" rotate={-12} float={3.4} delay={0.4} className="absolute left-[5%] top-[15%] w-[54px] sm:w-[76px]" />
      <GGSticker art="checkerHeart" rotate={6} float={4.6} delay={0.8} className="absolute bottom-[10%] left-[8%] hidden w-[84px] sm:block" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 px-4 py-10 pb-24"
      >
        {/* Koniec gry! */}
        <span
          className="-rotate-3 border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-5 py-2 font-hand text-[26px] text-[#141118] shadow-[0_0_0_3px_#F3ECDE,5px_6px_0_rgb(0_0_0_/_0.4)] sm:text-[30px]"
        >
          Koniec gry!
        </span>

        {/* Total, with the grade stamped beside it */}
        <div className="flex items-center justify-center gap-4 sm:gap-6">
          <div className="text-center">
            <motion.p
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, delay: 0.15 }}
              className="m-0 font-num text-[56px] leading-none tabular-nums text-white sm:text-[88px]"
              style={{ textShadow: '4px 4px 0 var(--gg-purple)' }}
            >
              {totalScore.toLocaleString('pl-PL')}
            </motion.p>
            <p className="mt-1.5 mb-0 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
              / {maxScore.toLocaleString('pl-PL')} punktów ({pct}%)
            </p>
          </div>
          <GradeStamp totalScore={totalScore} totalRounds={totalRounds} />
        </div>

        {/* Level-up banner.
            The rarest thing on this screen, so it is the one that gets to
            slam in and throw sparks. Kept as a banner rather than promoted to
            a full `GGCeremony`: the summary is already counting XP up and
            flying pips into the navbar, and a scrim over all of that would be
            three celebrations arguing. */}
        {levelsGained > 0 && (
          <div
            className="flex -rotate-[1.5deg] items-center gap-3 border-[3px] border-[#141118] bg-[var(--gg-lime)] px-4 py-2.5 shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.4)]"
            style={{ animation: 'ggslam 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) 0.35s backwards' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={levelUpRef} src={ggIcon('fun', 'rocket')} alt="" aria-hidden draggable={false} width={30} height={30} className="w-[30px] select-none" />
            <span className="font-ui text-[15px] font-bold text-[#141118] sm:text-base">
              Awansowałeś o {levelsGained} {levelsGained === 1 ? 'poziom' : 'poziomy'}!
            </span>
          </div>
        )}

        {/* Reward tiles */}
        <div className="grid w-full grid-cols-3 gap-3">
          <RewardTile
            value={`+${coinsEarned + bonusCoins}`}
            label="Monety"
            ink="var(--gg-yellow)"
            tilt="-rotate-1"
            icon={<GGCurrencyIcon kind="coins" size={14} />}
          />
          <RewardTile
            value={`+${gemsEarned + bonusGems}`}
            label="Gemy"
            ink="var(--gg-cyan)"
            tilt="rotate-[0.8deg]"
            icon={<GGCurrencyIcon kind="gems" size={13} />}
          />
          <RewardTile
            value={
              <XPCountUp
                total={xpEarned}
                bonus={xpBoost?.bonus ?? 0}
                multiplier={xpBoost?.multiplier}
                numberClassName="text-[24px]"
              />
            }
            label="XP"
            ink="#B18FE0"
            tilt="-rotate-[0.7deg]"
            icon={<GGCurrencyIcon kind="xp" size={13} />}
          />
        </div>

        {/* The class this game played for. A player without one gets the door
            to the class screen instead, which is where most of them will
            first hear that classes exist. */}
        {clan !== undefined && (
          <Link
            href="/klasy"
            className="flex -rotate-[0.8deg] items-center gap-2.5 border-[3px] border-[#141118] bg-[#241B33] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#F5EDFF] no-underline shadow-[0_0_0_2px_#F3ECDE,3px_4px_0_rgb(0_0_0_/_0.4)] transition-transform hover:-translate-y-0.5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('object', 'backpack')} alt="" aria-hidden draggable={false} width={22} height={22} className="w-[22px] select-none" />
            {clan === null
              ? 'Dołącz do klasy i graj dla niej →'
              : clan.points > 0
                ? `+${clan.points} pkt dla klasy ${clan.name} →`
                : `Ta gra nie dała punktów dla ${clan.name} →`}
          </Link>
        )}

        {/* Boosts still running: the summary is where a player is most likely
            to line up another round, so it is worth saying the clock is ticking.
            Gated so the flex column gains no stray gap when nothing is live. */}
        {hasLiveBoost && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <BoostBadge />
          </div>
        )}

        {(bonusCoins > 0 || bonusGems > 0) && (
          <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">Bonus ×1,5 doliczony</span>
        )}

        {/* Reward multiplier offer */}
        {sessionId !== null && bonusCoins === 0 && bonusGems === 0 && (
          <div className="gg-ad-slot w-full">
            <RewardMultiplierButton
              baseCoins={coinsEarned}
              baseGems={gemsEarned}
              gameId={String(sessionId)}
              gameType="solo"
              multiplierUsedToday={multiplierUsedToday}
              onMultiplied={(bc, bg) => { setBonusCoins(bc); setBonusGems(bg) }}
            />
          </div>
        )}

        {/* Round breakdown */}
        <div className="w-full -rotate-[0.4deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
          <div className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-2.5">
            <span className="font-num text-[13px] tracking-[2px] text-white">SZCZEGÓŁY RUND</span>
          </div>

          {rounds.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('emoji', 'ghost')} alt="" aria-hidden draggable={false} width={44} height={44} className="w-11 select-none opacity-70" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Brak danych rund</span>
            </div>
          ) : (
            <ol className="m-0 list-none p-0">
              {rounds.map((r) => {
                const miss = roundMiss(r)
                return (
                  <li
                    key={r.roundNumber}
                    className="flex items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-3 py-2.5 last:border-b-0 sm:px-4"
                  >
                    {/* The round's own sphere, small: the 640 px copy from the
                        panorama route, cropped to its middle band. */}
                    <span className="relative h-[52px] w-[84px] flex-none overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-deep)] shadow-[2px_2px_0_var(--gg-shadow)] sm:h-[58px] sm:w-[96px]">
                      {r.imageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={panoramaThumbUrl(r.imageUrl)}
                          alt=""
                          aria-hidden
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="h-full w-full select-none object-cover"
                        />
                      ) : (
                        <span aria-hidden className="gg-graph absolute inset-0" />
                      )}
                      <span className="absolute left-0 top-0 border-b-2 border-r-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-1 font-mono text-[11px] font-bold leading-[15px] text-[#141118]">
                        {r.roundNumber}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{r.correctName}</span>
                      <span
                        className="block font-mono text-[11px] font-bold uppercase tracking-[1px]"
                        style={{ color: miss.bad ? 'var(--gg-pink)' : 'var(--gg-meta)' }}
                      >
                        {miss.text}
                      </span>
                    </span>
                    <span className="flex flex-none flex-col items-end">
                      <span className="font-num text-[18px] leading-none tabular-nums" style={{ color: scoreInk(r.score) }}>
                        {r.score}
                      </span>
                      <span className="font-mono text-[11px] font-bold uppercase text-[var(--gg-meta)]">pkt</span>
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
        </div>

        {/* ── AD ───────────────────────────────────────────────────────────
            Below the per-round breakdown, which is the page's real content, and
            above the actions. Deliberately NOT mid-round: nothing may sit on the
            panorama, the map drawer or the guess→result transition.
            `hasContent` follows the round list, so a summary with no rounds (a
            session that errored) carries no unit.
            See components/ads/AdBanner.tsx for the policy this satisfies. */}
        <AdSlot placement="gameSummary" hasContent={rounds.length > 0} className="w-full" />

        {/* Actions */}
        <div className="mt-1 flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex w-full -rotate-[0.6deg] gg-press cursor-pointer items-center justify-center gap-2.5 rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-pink)] px-4 py-3.5 font-display text-[19px] uppercase tracking-[1.5px] text-white shadow-[0_0_0_3px_#F3ECDE,5px_7px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-[3px] active:translate-x-0.5 active:translate-y-[3px]"
            style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('ui', 'refresh')} alt="" aria-hidden draggable={false} width={20} height={20} className="w-5 select-none" />
            Zagraj ponownie
          </button>

          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/leaderboard"
              className="gg-chrome flex items-center justify-center gap-2 px-4 py-3 font-display text-[14px] uppercase tracking-[2px] no-underline"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} width={16} height={16} className="w-4 select-none" />
              Ranking
            </Link>
            <button
              type="button"
              onClick={handleShare}
              className="cursor-pointer border-[3px] border-dashed border-[#9587AE] bg-transparent px-4 py-3 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[#F5EDFF] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
            >
              {shared ? 'Skopiowano!' : 'Udostępnij wynik'}
            </button>
          </div>

          {/* '/' so the guest summary does not bounce to /login; the landing
              page forwards a signed-in player to /home. */}
          <Link href="/" className="self-center font-mono text-[11px] text-[#C9A6FF] no-underline hover:text-[var(--gg-pink)]">
            ← strona główna
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
