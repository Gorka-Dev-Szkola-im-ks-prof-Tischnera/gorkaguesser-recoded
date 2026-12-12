'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import DailyChestCard from '@/features/chests/DailyChestCard'
import { UserAvatar } from '@/components/UserAvatar'
import { ItemArt } from '@/components/ItemArt'
import { getProfileTheme } from '@/lib/profileThemes'
import {
  GGButton, GGCurrencyIcon, GGGrain, GGHeading, GGIcon, GGMeta, GGNum, GGQuestBar,
  GGSurface, GGVideoTexture, ggTabClass,
} from '@/components/gg'
import { ggRewardToast } from '@/components/gg/GGRewardToast'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { StyledName } from '@/components/names/StyledName'
import { CHAT_STICKERS_LIVE, chatStickerSrc } from '@/lib/chatStickers'

/*
 * /level-rewards: the season battle pass ("Karnet") and the quest board.
 *
 * Data: GET /api/level-rewards (the live season from the database, the
 * player's pass progress, and the track: one LevelReward per level, each with
 * claimed/claimable flags) and GET /api/quests. Claiming POSTs the reward id
 * to /api/level-rewards, which re-checks the pass tier and pays out once.
 *
 * The pass tier is not the account level: it comes from the season points
 * (User.seasonXp) earned next to every XP award and reset each season
 * (lib/seasonPass.ts passProgress). The account level is lifetime.
 *
 * Each tier card is in one of four states (getTierState):
 *   empty      no reward seeded for that level yet
 *   locked     the player's pass tier is below it
 *   claimable  unlocked and not taken
 *   claimed    already taken (each season has its own rows)
 *
 * The track length lives in lib/seasonPass.ts (SEASON_TRACK_LENGTH): MAX_TIER
 * here and the season seeds (prisma/seedSeasonPlanLekcji.ts) all read it.
 */

// ── Quest types ────────────────────────────────────────────────────
interface QuestData {
  id: number
  questId: number
  title: string
  description: string
  type: 'daily' | 'weekly' | 'permanent'
  difficulty: 'easy' | 'medium' | 'hard'
  requirementType: string
  requirementValue: number
  progress: number
  completed: boolean
  claimed: boolean
  rewardXp: number
  rewardCoins: number
  rewardGems: number
  expiresAt: string | null
}

interface QuestsResponse {
  quests: QuestData[]
  dailyResetsAt: string
  weeklyResetsAt: string
}

/** Difficulty reads as a strip of tape stuck to the quest card. */
const DIFFICULTY_CONFIG = {
  easy:   { label: 'Łatwe',   tape: 'bg-[var(--gg-lime)] text-[#141118]' },
  medium: { label: 'Średnie', tape: 'bg-[var(--gg-yellow)] text-[#141118]' },
  hard:   { label: 'Trudne',  tape: 'bg-[var(--gg-pink)] text-[#141118]' },
}

const QUEST_TYPE_CONFIG = {
  daily:     { label: 'Dzienne',    icon: ['ui', 'lightning-bolt'] as const },
  weekly:    { label: 'Tygodniowe', icon: ['fun', 'trophy'] as const },
  permanent: { label: 'Stałe',      icon: ['nature', 'star'] as const },
}

function useQuestCountdown(targetIso: string) {
  const [text, setText] = useState('')
  useEffect(() => {
    function tick() {
      const diff = new Date(targetIso).getTime() - Date.now()
      if (diff <= 0) { setText('Wygasło'); return }
      const h = Math.floor(diff / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [targetIso])
  return text
}

function QuestCard({ quest, onClaim, claiming }: { quest: QuestData; onClaim: (id: number) => void; claiming: number | null }) {
  const diff = DIFFICULTY_CONFIG[quest.difficulty]
  const pct = Math.min(100, Math.round((quest.progress / quest.requirementValue) * 100))
  const isClaiming = claiming === quest.id

  return (
    <GGSurface
      tilt={quest.id % 2 ? 'r' : 'l'}
      className={`flex flex-col p-4 ${quest.claimed ? 'opacity-60' : ''}`}
    >
      {/* Difficulty tape + task */}
      <div className="flex items-start gap-2.5">
        <span className={`gg-tape flex-none ${diff.tape}`}>{diff.label}</span>
        <span className="flex-1 font-ui text-sm font-bold leading-snug text-[var(--gg-ink)]">{quest.title}</span>
      </div>
      <p className="mt-1.5 font-ui text-xs text-[var(--gg-meta)]">{quest.description}</p>

      {/* Candy-striped meter */}
      <div className="mt-3 flex items-center gap-2.5">
        <GGQuestBar percent={pct} done={quest.completed} className="flex-1" />
        <GGNum className="flex-none text-sm text-[var(--gg-muted)]">
          {quest.progress.toLocaleString()}/{quest.requirementValue.toLocaleString()}
        </GGNum>
      </div>

      {/* Rewards + action */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {quest.rewardXp > 0 && (
          <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[#B18FE0] px-2 py-[3px] font-mono text-[11px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
            <GGIcon group="ui" name="lightning-bolt" size={13} />+{quest.rewardXp} XP
          </span>
        )}
        {quest.rewardCoins > 0 && (
          <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-[3px] font-mono text-[11px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
            <GGCurrencyIcon kind="coins" size={13} />+{quest.rewardCoins}
          </span>
        )}
        {quest.rewardGems > 0 && (
          <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2 py-[3px] font-mono text-[11px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
            <GGCurrencyIcon kind="gems" size={13} />+{quest.rewardGems}
          </span>
        )}

        <span className="flex-1" />

        {quest.claimed ? (
          <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-[3px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] -rotate-2">
            ✓ Odebrano
          </span>
        ) : quest.completed ? (
          <button
            onClick={() => onClaim(quest.id)}
            disabled={isClaiming}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3.5 py-[7px] font-display text-[13px] uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isClaiming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Odbierz
          </button>
        ) : (
          <span className="inline-flex items-center border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-[7px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            W trakcie · {pct}%
          </span>
        )}
      </div>
    </GGSurface>
  )
}

function QuestResetCountdown({ resetsAt, label }: { resetsAt: string; label: string }) {
  const countdown = useQuestCountdown(resetsAt)
  return (
    <span
      className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-[5px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
      title={`${label} resetuje się za ${countdown}`}
    >
      <GGIcon group="fun" name="hourglass" size={14} /> Reset za {countdown}
    </span>
  )
}

interface BattlePassReward {
  id: number
  requiredLevel: number
  name: string
  description: string
  icon: string
  rewardType: string
  rewardValue: number
  rewardItemId: number | null
  itemCategory: string | null
  frameEffect: string | null
  titleEffect: string | null
  pinEffect: string | null
  /** lib/nameStyles.ts id, for a nickname style reward. */
  nameEffect: string | null
  /** lib/chatStickers.ts id, for a chat sticker reward. */
  stickerId: string | null
  /** The granted item's own name/art; see the comment in the API route. */
  itemName: string | null
  itemIcon: string | null
  itemImageUrl: string | null
  themeName: string | null
  isMilestone: boolean
  isMajor: boolean
  claimed: boolean
  claimable: boolean
}

interface SeasonData {
  key: string
  name: string
  /** "Sezon „Plan lekcji”" */
  label: string
  startsAt: string
  /** Exclusive end; the last day is the day before. */
  endsAt: string | null
  daysLeft: number | null
  preview: boolean
}

interface PassData {
  level: number
  xpInLevel: number
  xpForNext: number
  pct: number
  seasonXp: number
  maxed: boolean
}

interface PageData {
  season: SeasonData
  pass: PassData
  rewards: BattlePassReward[]
  /** Pass tier (the number the track compares against). */
  userLevel: number
  /** Lifetime account level. */
  accountLevel: number
  userXP: number
}

type TierState = 'empty' | 'locked' | 'claimable' | 'claimed'

/** Same constant as TRACK_LENGTH in prisma/seedSummerRewards.ts. */
const MAX_TIER = SEASON_TRACK_LENGTH
/** The season's midpoint gets its own plate: it is a long way to 100. */
const HALF_TIER = MAX_TIER / 2
const TIERS = Array.from({ length: MAX_TIER }, (_, i) => i + 1)
/** The track is cut into chapters of ten so a hundred cards read as a route. */
const CHAPTER = 10
const CHAPTERS = Array.from({ length: MAX_TIER / CHAPTER }, (_, i) => i * CHAPTER + 1)

/** "1 sty 2027" in Polish, on the Warsaw calendar. */
function seasonDate(iso: string): string {
  return new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Warsaw' })
    .format(new Date(iso))
}

/** The season's span for the banner: start to last day (endsAt is exclusive). */
function seasonSpan(season: SeasonData): string | null {
  if (!season.endsAt) return `Od ${seasonDate(season.startsAt)}`
  const lastDay = new Date(new Date(season.endsAt).getTime() - 1).toISOString()
  return `${seasonDate(season.startsAt)} → ${seasonDate(lastDay)}`
}

/** "Zostało 12 dni" for the banner chip. */
function daysLeftText(days: number | null): string | null {
  if (days === null) return null
  if (days <= 0) return 'Sezon dobiega końca'
  if (days === 1) return 'Ostatni dzień sezonu'
  // "Zostały 3 dni", "Zostało 5 dni", "Zostały 22 dni".
  const n10 = days % 10
  const n100 = days % 100
  const verb = n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14) ? 'Zostały' : 'Zostało'
  return `${verb} ${days} dni`
}

function getTierState(reward: BattlePassReward | undefined): TierState {
  if (!reward) return 'empty'
  if (reward.claimed) return 'claimed'
  if (reward.claimable) return 'claimable'
  return 'locked'
}

/**
 * The tier-card recipes. Over a hundred cards the eye needs anchors, so a
 * card's weight goes up with what it is worth: an ordinary locked tier is a
 * dashed sketch, every tenth is inked, the midpoint and the finale are solid
 * plates. Claimed and claimable states still override all of it — what you can
 * take now must win over what is merely important.
 */
function tierCardClass(tier: number, state: TierState) {
  const base = 'relative flex w-[150px] min-h-[190px] flex-none flex-col items-center justify-center gap-[9px] rounded-[4px] px-2.5 py-3.5 text-center'
  if (state === 'claimed')
    return `${base} border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-muted)] opacity-75 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]`
  if (state === 'claimable')
    return `${base} gg-claimable border-[3px] border-[var(--gg-yellow)] bg-[var(--gg-card)] text-[var(--gg-ink)]`
  if (tier === MAX_TIER)
    return `${base} border-[3px] border-[var(--gg-yellow)] bg-[var(--gg-deep)] text-white shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]`
  if (tier === HALF_TIER)
    return `${base} border-[3px] border-[var(--gg-pink)] bg-[var(--gg-deep)] text-white shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]`
  if (tier % CHAPTER === 0)
    return `${base} border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] text-[var(--gg-ink)] shadow-[3px_4px_0_var(--gg-shadow)]`
  return `${base} border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)] opacity-80`
}

/** The two tiers that carry their own plate on the card. */
function tierBanner(tier: number): string | null {
  if (tier === MAX_TIER) return '★ MAX'
  if (tier === HALF_TIER) return '½ PÓŁMETEK'
  return null
}

function RewardIcon({ reward, tier, dim, size }: { reward: BattlePassReward; tier: number; dim: boolean; size?: number }) {
  // The reward art is the subject of the tier card — it has to read at a glance.
  const px = size ?? (tier === MAX_TIER || tier === HALF_TIER ? 68 : 56)
  if (reward.rewardType === 'coins' || reward.rewardType === 'gems') {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={ggArt(reward.rewardType === 'coins' ? 'coin' : 'gem')}
        alt=""
        aria-hidden
        draggable={false}
        width={px}
        height={px}
        className={`select-none object-contain ${dim ? 'opacity-45' : ''}`}
        style={{ filter: 'drop-shadow(2px 3px 0 var(--gg-shadow))' }}
      />
    )
  }

  // Cosmetic frame → the live avatar ring, decor and all.
  if (reward.frameEffect) {
    return (
      <div className={dim ? 'opacity-45' : ''}>
        <UserAvatar username="GG" size={px} frameEffect={reward.frameEffect} />
      </div>
    )
  }
  // Nickname style: a sample nick drawn in it.
  if (reward.itemCategory === 'name_style' && reward.nameEffect) {
    return (
      <span
        className={`flex items-center justify-center font-display uppercase leading-none ${dim ? 'opacity-45' : ''}`}
        style={{ height: px, fontSize: Math.round(px * 0.42) }}
      >
        <StyledName styleId={reward.nameEffect}>Nick</StyledName>
      </span>
    )
  }
  // Chat sticker: the sticker itself.
  if (reward.itemCategory === 'sticker' && reward.stickerId) {
    const src = chatStickerSrc(reward.stickerId)
    if (src) {
      return (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={src}
          alt=""
          aria-hidden
          draggable={false}
          width={px}
          height={px}
          className={`select-none object-contain ${dim ? 'opacity-45' : ''}`}
        />
      )
    }
  }
  // Cosmetic background → a swatch of the theme.
  if (reward.itemCategory === 'profile_theme' && reward.themeName) {
    const theme = getProfileTheme(reward.themeName)
    return (
      <div
        className={`border-2 border-[var(--gg-edge)] shadow-[2px_3px_0_var(--gg-shadow)] ${dim ? 'opacity-45' : ''}`}
        style={{ width: px, height: px, ...theme.backgroundStyle }}
      />
    )
  }
  /* Everything else the track can grant — a title, a font, a chest, a boost —
     draws with the same <ItemArt> the shop and the backpack use, so a font
     reward shows its letterforms and a title shows its badge instead of the
     row's placeholder emoji. */
  if (reward.itemCategory && reward.itemName) {
    return (
      <div className={dim ? 'opacity-45' : ''}>
        <ItemArt
          item={{
            name: reward.itemName,
            icon: reward.itemIcon ?? reward.icon,
            imageUrl: reward.itemImageUrl,
            category: reward.itemCategory,
            frameEffect: reward.frameEffect,
            titleEffect: reward.titleEffect,
            pinEffect: reward.pinEffect,
          }}
          size={px}
          /* A title is the one item that needs the width: its badge is a word,
             not a glyph, and the tier card has room for it. */
          wide={reward.itemCategory === 'title'}
        />
      </div>
    )
  }

  return <span className={`leading-none ${dim ? 'opacity-45' : ''}`} style={{ fontSize: Math.round(px * 0.92) }}>{reward.icon}</span>
}

function TierNode({
  tier, reward, userLevel, claiming, onClaim, onPreview, nodeRef,
}: {
  tier: number
  reward: BattlePassReward | undefined
  userLevel: number
  claiming: number | null
  onClaim: (r: BattlePassReward) => void
  onPreview: (tier: number, reward: BattlePassReward | undefined) => void
  /** Set on the one tier the page scrolls to on load — the next claimable. */
  nodeRef?: React.RefObject<HTMLDivElement | null>
}) {
  const state = getTierState(reward)
  const isMax = tier === MAX_TIER
  const banner = tierBanner(tier)
  const isCurrentLevel = tier === userLevel
  const tierHighlighted = state === 'claimable' || banner !== null

  const valueLabel =
    !reward ? 'Wkrótce' :
    reward.rewardType === 'coins' ? `+${reward.rewardValue} monet` :
    reward.rewardType === 'gems' ? `+${reward.rewardValue} gemów` :
    reward.name

  const captionSuffix =
    isMax ? ' · Finał sezonu' : tier === HALF_TIER ? ' · Półmetek sezonu' : ''

  return (
    <div
      ref={nodeRef}
      className={`${tierCardClass(tier, state)} ${tier % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'} ${
        isCurrentLevel && state !== 'claimed' ? 'outline-2 outline-offset-[5px] outline-dashed outline-[var(--gg-pink)]' : ''
      }`}
    >
      {/* Tier plate */}
      <span
        className={`border-2 border-[var(--gg-edge)] px-2 py-0.5 font-num text-[11px] tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${
          tierHighlighted ? 'bg-[var(--gg-purple)] text-white' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
        }`}
      >
        {banner ?? `Poziom ${tier}`}
      </span>

      {/* Art + name — the whole block opens the tier preview */}
      <button
        onClick={() => onPreview(tier, reward)}
        className="flex cursor-pointer flex-col items-center gap-2 border-0 bg-transparent p-0 text-inherit transition-transform duration-150 hover:-translate-y-0.5"
      >
        <span className="flex h-[72px] items-center justify-center">
          {reward
            ? <RewardIcon reward={reward} tier={tier} dim={state === 'locked'} />
            : <GGIcon group="object" name="lock" size={46} className="opacity-45" />}
        </span>
        <span className="font-ui text-xs font-bold leading-[1.25] text-inherit">
          {valueLabel}{captionSuffix}
        </span>
      </button>

      {/* State chip / claim control */}
      {state === 'claimable' && reward ? (
        <button
          onClick={(e) => { e.stopPropagation(); onClaim(reward) }}
          disabled={claiming === reward.id}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 py-[5px] font-display text-xs uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {claiming === reward.id ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
          Odbierz
        </button>
      ) : state === 'claimed' ? (
        <span className="-rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-[7px] py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
          ✓ Odebrano
        </span>
      ) : isMax ? (
        <span className="border-2 border-dashed border-[var(--gg-yellow)] px-[7px] py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-yellow)]">
          ★ Finał
        </span>
      ) : tier === HALF_TIER ? (
        <span className="border-2 border-dashed border-[var(--gg-pink)] px-[7px] py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">
          ½ Półmetek
        </span>
      ) : (
        <span className="border-2 border-dashed border-[var(--gg-sketch)] px-[7px] py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          Osiągnij poziom {tier}
        </span>
      )}
    </div>
  )
}

// Preview modal
function PreviewModal({
  tier, reward, onClose, onClaim, claiming,
}: {
  tier: number
  reward: BattlePassReward | undefined
  onClose: () => void
  onClaim: (r: BattlePassReward) => void
  claiming: number | null
}) {
  const state = getTierState(reward)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[rgb(11_7_19_/_0.78)]"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 8 }}
        transition={{ type: 'spring', damping: 22, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm -rotate-[0.5deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]"
      >
        {/* Title bar */}
        <div className="gg-panel-head">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className="font-display text-lg uppercase tracking-[1px] text-white"
              style={{ textShadow: `2px 2px 0 ${tier === MAX_TIER ? 'var(--gg-yellow)' : 'var(--gg-purple)'}` }}
            >
              Poziom {tier}
            </span>
            {tier === MAX_TIER && (
              <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] -rotate-2">
                ★ Max · finał sezonu
              </span>
            )}
            {tier === HALF_TIER && (
              <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] -rotate-2">
                ½ Półmetek sezonu
              </span>
            )}
          </span>
          <button
            onClick={onClose}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!reward ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <GGIcon group="object" name="lock" size={44} className="opacity-70" />
              <span className="font-hand text-[22px] text-[var(--gg-muted)]">nagroda w drodze</span>
              <GGMeta>Nagroda dla tego poziomu zostanie ogłoszona wkrótce</GGMeta>
            </div>
          ) : (
            <>
              {/* Reward art + name */}
              <div className="flex items-center gap-4">
                <div className="gg-graph flex h-[112px] w-[112px] flex-none items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[3px_4px_0_var(--gg-shadow)]">
                  <RewardIcon reward={reward} tier={tier} dim={false} size={84} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-ui text-base font-bold leading-tight text-[var(--gg-ink)]">{reward.name}</p>
                  <p className="mt-1 line-clamp-2 font-ui text-xs text-[var(--gg-meta)]">{reward.description}</p>
                </div>
              </div>

              {/* Reward value */}
              <div className="flex items-center gap-3 border-2 border-dashed border-[var(--gg-sketch)] px-4 py-3">
                {reward.rewardType === 'coins' && (
                  <>
                    <GGCurrencyIcon kind="coins" size={24} />
                    <GGNum className="text-2xl text-[var(--gg-yellow)]">+{reward.rewardValue}</GGNum>
                    <GGMeta className="inline">monet</GGMeta>
                  </>
                )}
                {reward.rewardType === 'gems' && (
                  <>
                    <GGCurrencyIcon kind="gems" size={24} />
                    <GGNum className="text-2xl text-[var(--gg-cyan)]">+{reward.rewardValue}</GGNum>
                    <GGMeta className="inline">gemów</GGMeta>
                  </>
                )}
                {reward.rewardType === 'item' && (
                  <span className="font-ui text-sm text-[var(--gg-muted)]">
                    {reward.frameEffect ? 'Ramka awatara: trafia do ekwipunku' :
                     reward.itemCategory === 'profile_theme' ? 'Motyw profilu: trafia do ekwipunku' :
                     reward.itemCategory === 'name_style' ? 'Styl nicku: trafia do ekwipunku' :
                     reward.itemCategory === 'sticker' ? (CHAT_STICKERS_LIVE ? 'Naklejka: od razu do wysłania na czacie' : 'Naklejka do czatu: wysyłanie ruszy wkrótce') :
                     reward.itemCategory === 'title' ? 'Tytuł: trafia do ekwipunku' :
                     reward.itemCategory === 'guess_pin' ? 'Pinezka: trafia do ekwipunku' :
                     'Przedmiot trafia do twojego ekwipunku'}
                  </span>
                )}
              </div>

              {/* Status */}
              {state === 'claimed' && (
                <span className="inline-flex -rotate-2 items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
                  ✓ Odebrano
                </span>
              )}
              {state === 'locked' && (
                <span className="inline-flex items-center gap-2 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                  <GGIcon group="object" name="lock" size={14} /> Osiągnij poziom karnetu {reward.requiredLevel}
                </span>
              )}
              {state === 'claimable' && (
                <GGButton
                  onClick={() => { onClaim(reward); onClose() }}
                  disabled={claiming === reward.id}
                  size="sm"
                  className={`w-full rotate-0 ${tier === MAX_TIER ? 'bg-[var(--gg-yellow)] text-[#141118]' : ''}`}
                  style={tier === MAX_TIER ? { textShadow: 'none' } : undefined}
                >
                  {claiming === reward.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="gift" size={18} />}
                  Odbierz nagrodę
                </GGButton>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function BattlePassPage() {
  const router = useRouter()
  const [data, setData] = useState<PageData | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState<number | null>(null)
  const [preview, setPreview] = useState<{ tier: number; reward: BattlePassReward | undefined } | null>(null)
  const scrollTargetRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  /* One ref per chapter head, so the jump bar can bring a decade into view.
     A hundred cards is roughly eight screens of horizontal scroll: without
     this, looking at what level 90 holds means dragging past eighty cards. */
  const chapterRefs = useRef<Record<number, HTMLDivElement | null>>({})

  // Quest state
  const [questsData, setQuestsData] = useState<QuestsResponse | null>(null)
  const [activeQuestTab, setActiveQuestTab] = useState<'daily' | 'weekly' | 'permanent'>('daily')
  const [claimingQuest, setClaimingQuest] = useState<number | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/level-rewards')
    if (res.ok) setData(await res.json())
    setLoading(false)
  }, [])

  const loadQuests = useCallback(async () => {
    const res = await fetch('/api/quests')
    if (res.ok) setQuestsData(await res.json())
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadQuests() }, [loadQuests])

  async function handleClaimQuest(userQuestId: number) {
    setClaimingQuest(userQuestId)
    try {
      const res = await fetch(`/api/quests/${userQuestId}/claim`, { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        ggRewardToast({
          tape: 'Zadanie',
          title: 'Zadanie ukończone!',
          xp: j.xpEarned,
          coins: j.coinsEarned,
          gems: j.gemsEarned,
          art: 'sparkleStar',
        })
        setQuestsData((prev) => prev ? {
          ...prev,
          quests: prev.quests.map((q) => q.id === userQuestId ? { ...q, claimed: true } : q),
        } : prev)
        router.refresh()
      } else {
        toast.error(j.error)
      }
    } finally {
      setClaimingQuest(null)
    }
  }

  // Wheel → smooth horizontal scroll
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    let target = el.scrollLeft
    let raf: number
    function animate() {
      if (!el) return
      const diff = target - el.scrollLeft
      if (Math.abs(diff) < 0.5) { el.scrollLeft = target; return }
      el.scrollLeft += diff * 0.12
      raf = requestAnimationFrame(animate)
    }
    function onWheel(e: WheelEvent) {
      if (!el) return
      e.preventDefault()
      target = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, target + e.deltaY + e.deltaX))
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(animate)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => { el.removeEventListener('wheel', onWheel); cancelAnimationFrame(raf) }
  }, [loading])

  useEffect(() => {
    if (!data || !scrollTargetRef.current) return
    const t = setTimeout(() => {
      scrollTargetRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }, 500)
    return () => clearTimeout(t)
  }, [data])

  async function handleClaim(reward: BattlePassReward) {
    setClaiming(reward.id)
    try {
      const res = await fetch('/api/level-rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rewardId: reward.id }),
      })
      const j = await res.json()
      if (res.ok) {
        ggRewardToast({
          tape: `Poziom ${reward.requiredLevel}`,
          title: 'Nagroda odebrana!',
          coins: j.reward.type === 'coins' ? j.reward.value : undefined,
          gems: j.reward.type === 'gems' ? j.reward.value : undefined,
          item: j.reward.type === 'coins' || j.reward.type === 'gems' ? undefined : j.reward.name,
        })
        setData((prev) => prev ? {
          ...prev,
          rewards: prev.rewards.map((r) =>
            r.id === reward.id ? { ...r, claimed: true, claimable: false } : r,
          ),
        } : prev)
        router.refresh()
      } else {
        toast.error(j.error)
      }
    } finally {
      setClaiming(null)
    }
  }

  const rewardMap: Record<number, BattlePassReward> = data
    ? Object.fromEntries(data.rewards.map((r) => [r.requiredLevel, r]))
    : {}

  const userLevel = data?.userLevel ?? 1
  const pass = data?.pass ?? null
  const season = data?.season ?? null
  const claimableCount = data?.rewards.filter((r) => r.claimable).length ?? 0
  const claimedCount = data?.rewards.filter((r) => r.claimed).length ?? 0
  const totalRewards = data?.rewards.length ?? 0
  // Tier plus the share of the tier in progress, on the same scale as the ticks.
  const progressPct = pass?.maxed ? 100 : Math.min(((userLevel + (pass?.pct ?? 0) / 100) / MAX_TIER) * 100, 100)
  const daysLeft = season ? daysLeftText(season.daysLeft) : null
  const span = season ? seasonSpan(season) : null
  const scrollTargetTier = data?.rewards.find((r) => r.claimable)?.requiredLevel ?? userLevel

  return (
    <div className="flex flex-col">

      {/* ── Season banner ─────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-[1240px] px-4 pt-8">
        <div className="relative -rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
          <GGGrain colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" softness={0.85} intensity={0.55} grain={0.6} className="absolute inset-0" />
          <GGVideoTexture name="chrome" opacity={0.3} blend="screen" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('blobMoney')}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute right-[4%] top-[10%] hidden w-[140px] select-none sm:block"
            style={{ ['--r' as string]: '12deg', transform: 'rotate(12deg)', filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.35))', animation: 'ggfloat 3.8s ease-in-out infinite' }}
          />

          <div className="relative flex flex-col items-start gap-6 p-7 md:flex-row md:items-center">

            {/* Left: season info */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block -rotate-2 border-2 border-[#141118] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
                  {season?.label ?? 'Sezon'} · {MAX_TIER} poziomów
                </span>
                {daysLeft && (
                  <span className="inline-block rotate-1 border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
                    {daysLeft}
                  </span>
                )}
                {season?.preview && (
                  // On the dark plate the grain behind it can turn bright pink,
                  // where lavender on nothing could not be read.
                  <span className="inline-block border-2 border-dashed border-[#CDB9F2] bg-[#140B20]/80 px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#E4D8F7]">
                    Podgląd
                  </span>
                )}
              </div>
              <h1 className="mt-3 font-display text-[clamp(1.75rem,3.6vw,2.625rem)] uppercase leading-none tracking-[1px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
                Karnet
              </h1>
              <p className="mt-2 font-ui text-sm text-[#F1E7FF]">Każdy XP z gry to też punkt karnetu</p>
              {span && (
                <p className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#F1E7FF]" style={{ textShadow: '1px 1px 0 rgb(0 0 0 / 0.55)' }}>
                  {span}
                </p>
              )}

              {/* Progress */}
              {/* A dark plate under the small print: the grain behind it can run
                  light pink, and #CDB9F2 on that was close to unreadable. */}
              <div className="mt-4 flex max-w-[420px] flex-col gap-1.5 rounded-[6px] bg-[#140B20]/75 px-3 py-2.5">
                <div className="flex items-center justify-between gap-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                  <span>Poziom {userLevel} / {MAX_TIER}</span>
                  {totalRewards > 0 && <span>{claimedCount}/{totalRewards} odebrano</span>}
                </div>
                <div className="relative h-5 overflow-hidden rounded-xl bg-black/45 shadow-[inset_2px_3px_5px_rgb(0_0_0_/_0.5)]">
                  <div
                    className="absolute inset-y-[3px] left-[3px] rounded-[9px] shadow-[inset_0_2px_3px_rgb(255_255_255_/_0.4)] transition-[width] duration-700"
                    style={{
                      width: `calc(${Math.max(progressPct, 2)}% - 6px)`,
                      background: 'repeating-linear-gradient(45deg,#7B2FF2 0 12px,#FF3D9A 12px 24px)',
                    }}
                  />
                  {/* Ticks every ten levels, with the halfway post picked out.
                      On a fifty-level bar the number alone told you where you
                      were; on a hundred it needs something to measure against. */}
                  {CHAPTERS.slice(1).map((start) => {
                    const level = start - 1
                    return (
                      <span
                        key={level}
                        aria-hidden
                        className={`absolute inset-y-[3px] w-px ${level === HALF_TIER ? 'bg-white/70' : 'bg-white/25'}`}
                        style={{ left: `${(level / MAX_TIER) * 100}%` }}
                      />
                    )
                  })}
                </div>
                {pass && (
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#E4D8F7]">
                    {pass.maxed
                      ? `Karnet ukończony · ${pass.seasonXp.toLocaleString('pl-PL')} pkt`
                      : `${pass.xpInLevel.toLocaleString('pl-PL')} / ${pass.xpForNext.toLocaleString('pl-PL')} pkt do poziomu ${pass.level + 1}`}
                  </span>
                )}
              </div>
            </div>

            {/* Right: what is waiting to be claimed */}
            <div className="flex w-full flex-none flex-col items-start gap-2.5 md:w-auto md:items-center">
              {claimableCount > 0 ? (
                <>
                  <span className="-rotate-3 font-hand text-2xl text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                    {claimableCount} {claimableCount === 1 ? 'nagroda' : 'nagrody'} do odebrania ✦
                  </span>
                  <button
                    onClick={() => scrollTargetRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })}
                    className="inline-flex cursor-pointer items-center gap-2 -rotate-1 rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-[22px] py-2.5 font-display text-[15px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
                  >
                    Przejdź do nagród
                  </button>
                </>
              ) : (
                <span className="-rotate-3 font-hand text-2xl text-[#F1E7FF]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.45)' }}>graj dalej po kolejny poziom</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Track ─────────────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-[1240px] px-4">
        <div className="mb-3.5 mt-8 flex items-center gap-3">
          <GGHeading level={2} className="m-0 text-2xl">Tor nagród</GGHeading>
          <GGMeta className="inline">Scrolluj w bok →</GGMeta>
          <span className="gg-rule min-w-10 flex-1" />
        </div>

        {/* Chapter jump bar. Ten buttons beat eight screens of dragging, and it
            doubles as the map: you can see at a glance how far in you are. */}
        {!loading && (
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <GGMeta className="mr-1 inline">Skocz do</GGMeta>
            {CHAPTERS.map((start) => {
              const end = start + CHAPTER - 1
              const reached = userLevel >= start
              const isHere = userLevel >= start && userLevel <= end
              return (
                <button
                  key={start}
                  onClick={() => chapterRefs.current[start]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' })}
                  title={`Poziomy ${start}–${end}`}
                  className={`inline-flex min-h-11 cursor-pointer items-center border-2 px-2 py-[3px] font-num text-[11px] sm:min-h-8 tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 ${
                    isHere
                      ? 'border-[var(--gg-edge)] bg-[var(--gg-pink)] text-[#141118]'
                      : reached
                      ? 'border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)]'
                      : 'border-dashed border-[var(--gg-sketch)] bg-transparent text-[var(--gg-meta)]'
                  }`}
                >
                  {start}–{end}
                </button>
              )
            })}
          </div>
        )}
      </div>
      {loading ? (
        <div className="flex-1 flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        </div>
      ) : (
        <div className="relative">
          <style>{`.bp-track::-webkit-scrollbar { display: none; }`}</style>

          <div
            ref={trackRef}
            className="bp-track cursor-grab overflow-x-auto px-4 pb-2 active:cursor-grabbing"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', touchAction: 'pan-x' } as React.CSSProperties}
          >
            <div className="flex w-max items-stretch gap-3.5 py-5">
              {TIERS.map((tier) => {
                const reward = rewardMap[tier]
                const isTarget = tier === scrollTargetTier
                const chapterStart = tier % CHAPTER === 1

                const node = (
                  <TierNode
                    key={tier}
                    tier={tier}
                    reward={reward}
                    userLevel={userLevel}
                    claiming={claiming}
                    onClaim={handleClaim}
                    onPreview={(t, r) => setPreview({ tier: t, reward: r })}
                    nodeRef={isTarget ? scrollTargetRef : undefined}
                  />
                )

                // Every tenth level opens a chapter: a marked post in the track,
                // and the anchor the jump bar above scrolls to.
                if (!chapterStart) return node
                return (
                  <div key={`ch${tier}`} className="flex items-stretch gap-3.5">
                    <div
                      ref={(el) => { chapterRefs.current[tier] = el }}
                      className="flex w-9 flex-none flex-col items-center justify-center gap-2 self-stretch"
                    >
                      <span className="h-full w-[3px] flex-1 bg-[var(--gg-sketch)]" />
                      <span className="whitespace-nowrap font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)] [writing-mode:vertical-rl]">
                        {tier}–{tier + CHAPTER - 1}
                      </span>
                      <span className="h-full w-[3px] flex-1 bg-[var(--gg-sketch)]" />
                    </div>
                    {node}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Quests section ─────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-[1240px] px-4 py-8 space-y-5">
        {/* Header + tabs */}
        <div className="flex flex-wrap items-center gap-3">
          <GGHeading level={2} className="m-0 text-2xl">Zadania</GGHeading>
          {(['daily', 'weekly', 'permanent'] as const).map((type) => {
            const cfg = QUEST_TYPE_CONFIG[type]
            const [group, name] = cfg.icon
            return (
              <button
                key={type}
                onClick={() => setActiveQuestTab(type)}
                className={ggTabClass(activeQuestTab === type, 'yellow', 'sm')}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ggIcon(group, name)} alt="" aria-hidden draggable={false} width={13} height={13} className="inline-block select-none object-contain" />
                {cfg.label}
              </button>
            )
          })}
          <span className="flex-1" />
          {questsData && activeQuestTab === 'daily' && (
            <QuestResetCountdown resetsAt={questsData.dailyResetsAt} label="Dzienne zadania" />
          )}
          {questsData && activeQuestTab === 'weekly' && (
            <QuestResetCountdown resetsAt={questsData.weeklyResetsAt} label="Tygodniowe zadania" />
          )}
        </div>
        <p className="font-ui text-sm text-[var(--gg-muted)]">Zdobywaj XP i nagrody za aktywność</p>

        {/* Cards grid */}
        {!questsData ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {questsData.quests
              .filter((q) => q.type === activeQuestTab)
              .sort((a, b) => {
                // completed+unclaimed first, then in-progress, then claimed
                const w = (q: QuestData) => q.claimed ? 2 : q.completed ? 0 : 1
                return w(a) - w(b)
              })
              .map((quest) => (
                <QuestCard
                  key={quest.id}
                  quest={quest}
                  onClaim={handleClaimQuest}
                  claiming={claimingQuest}
                />
              ))}
            {questsData.quests.filter((q) => q.type === activeQuestTab).length === 0 && (
              <div className="col-span-full flex flex-col items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] p-10 text-center">
                <GGIcon group="emoji" name="ghost" size={48} className="opacity-70" />
                <span className="font-hand text-[22px] text-[var(--gg-muted)]">pusto tu</span>
                <GGMeta>Brak zadań w tej kategorii</GGMeta>
              </div>
            )}
          </div>
        )}

        {/* ── Daily chest ─────────────────────────────────────── */}
        <div
          className="relative -rotate-[0.4deg] overflow-hidden border-[3px] border-[var(--gg-edge)] p-5 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)]"
          style={{ background: `url('${ggArt('bannerUrban')}') center / cover` }}
        >
          <span aria-hidden className="absolute inset-0 bg-[rgb(11_7_19_/_0.62)]" />
          <div className="relative flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggIcon('ui', 'bubble-treasure')}
              alt=""
              aria-hidden
              draggable={false}
              className="w-16 flex-none select-none"
              style={{ ['--r' as string]: '-4deg', transform: 'rotate(-4deg)', animation: 'ggfloat 3.6s ease-in-out infinite' }}
            />
            <div className="min-w-[180px] flex-1">
              <div className="font-display text-lg uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>
                Dzienna skrzynka
              </div>
              <div className="mt-0.5 font-ui text-xs text-[#E7DBFA]">Wróć każdego dnia po skrzynkę i serię</div>
            </div>
            {/* The chest IS the daily reward now — it replaced the flat coin
                payout rather than sitting beside it, so there is one daily
                ritual instead of two competing for the same slot. */}
            <div className="w-full min-w-[280px] flex-1 md:w-auto">
              <DailyChestCard />
            </div>
          </div>
        </div>
      </div>

      {/* ── Preview modal ──────────────────────────────────────── */}
      <AnimatePresence>
        {preview && (
          <PreviewModal
            tier={preview.tier}
            reward={preview.reward}
            onClose={() => setPreview(null)}
            onClaim={handleClaim}
            claiming={claiming}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
