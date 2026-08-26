'use client'

import { useEffect, useState, useRef, useCallback, Fragment } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Check, Lock, Star, X, Calendar, ChevronRight, Zap, Trophy, Infinity } from 'lucide-react'
import DailyRewardCard from '@/features/daily-rewards/DailyRewardCard'
import { UserAvatar } from '@/components/UserAvatar'
import { getProfileTheme } from '@/lib/profileThemes'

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

const DIFFICULTY_CONFIG = {
  easy:   { label: 'Łatwe',   border: 'border-l-emerald-500', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  medium: { label: 'Średnie', border: 'border-l-amber-500',   badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  hard:   { label: 'Trudne',  border: 'border-l-rose-500',    badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
}

const QUEST_TYPE_CONFIG = {
  daily:     { label: 'Dzienne',     icon: Zap },
  weekly:    { label: 'Tygodniowe',  icon: Trophy },
  permanent: { label: 'Stałe',       icon: Infinity },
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
    <div className={`relative bg-slate-900 border-2 border-[var(--gg-edge)] border-l-4 ${diff.border} rounded-2xl p-4 flex flex-col gap-3 transition-all duration-200 ${
      quest.claimed ? 'opacity-50' : quest.completed ? 'ring-1 ring-emerald-500/40 shadow-emerald-500/10 shadow-lg' : ''
    }`}>
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${diff.badge}`}>{diff.label}</span>
        </div>
        {/* Rewards */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {quest.rewardXp > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] font-bold text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 px-1.5 py-0.5 rounded-md tabular-nums">
              +{quest.rewardXp} XP
            </span>
          )}
          {quest.rewardCoins > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 rounded-md tabular-nums">
              <Image src="/icons/Coins_money.png" alt="" width={10} height={10} className="object-contain" />
              {quest.rewardCoins}
            </span>
          )}
          {quest.rewardGems > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-1.5 py-0.5 rounded-md tabular-nums">
              <Image src="/icons/Diamond_Gems.png" alt="" width={10} height={10} className="object-contain" />
              {quest.rewardGems}
            </span>
          )}
        </div>
      </div>

      {/* Title + description */}
      <div>
        <p className="font-semibold text-slate-100 text-sm leading-tight">{quest.title}</p>
        <p className="text-slate-500 text-xs mt-0.5">{quest.description}</p>
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              quest.completed ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-500 to-violet-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-600 tabular-nums">
            {quest.progress.toLocaleString()} / {quest.requirementValue.toLocaleString()}
          </span>
          <span className="text-[10px] text-slate-600 tabular-nums">{pct}%</span>
        </div>
      </div>

      {/* Action */}
      <div className="mt-auto">
        {quest.claimed ? (
          <div className="flex items-center justify-center gap-1.5 py-2 text-xs text-slate-600 font-medium">
            <Check className="h-3.5 w-3.5" /> Odebrano
          </div>
        ) : quest.completed ? (
          <button
            onClick={() => onClaim(quest.id)}
            disabled={isClaiming}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold transition-colors"
          >
            {isClaiming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Odbierz nagrodę
          </button>
        ) : (
          <div className="flex items-center justify-center gap-1.5 py-2 text-xs text-slate-600">
            <div className="h-1 flex-1 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500/40 rounded-full" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function QuestResetCountdown({ resetsAt, label }: { resetsAt: string; label: string }) {
  const countdown = useQuestCountdown(resetsAt)
  return (
    <div className="flex items-center gap-2 text-xs text-slate-500">
      <Zap className="h-3 w-3 text-slate-600" />
      <span>{label} resetuje się za</span>
      <span className="font-mono font-bold text-slate-400">{countdown}</span>
    </div>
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
  themeName: string | null
  isMilestone: boolean
  isMajor: boolean
  claimed: boolean
  claimable: boolean
}

interface PageData {
  rewards: BattlePassReward[]
  userLevel: number
  userXP: number
}

type TierState = 'empty' | 'locked' | 'claimable' | 'claimed'

const TIERS = Array.from({ length: 50 }, (_, i) => i + 1)
const MAX_TIER = 50

// Season dates — half school year
const SEASON_START = 'Maj 2026'
const SEASON_END = 'Sierpień 2026'

function getTierState(reward: BattlePassReward | undefined): TierState {
  if (!reward) return 'empty'
  if (reward.claimed) return 'claimed'
  if (reward.claimable) return 'claimable'
  return 'locked'
}

function nodeSize(tier: number) {
  if (tier === MAX_TIER) return 'w-[116px] h-[116px]'
  if (tier % 10 === 0) return 'w-[104px] h-[104px]'
  if (tier % 5 === 0) return 'w-[92px] h-[92px]'
  return 'w-[80px] h-[80px]'
}

function nodeBorder(tier: number, state: TierState) {
  if (state === 'claimed') return 'border-2 border-emerald-500/40 bg-slate-900/80'
  if (state === 'claimable') {
    if (tier === MAX_TIER) return 'border-2 border-amber-400 bg-slate-900 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
    if (tier % 10 === 0) return 'border-2 border-indigo-400 bg-slate-900 shadow-[0_0_12px_rgba(129,140,248,0.25)]'
    if (tier % 5 === 0) return 'border-2 border-indigo-400/70 bg-slate-900'
    return 'border-2 border-indigo-400/50 bg-slate-900'
  }
  if (state === 'locked') {
    if (tier % 10 === 0) return 'border-2 border-slate-700 bg-slate-900/60'
    if (tier % 5 === 0) return 'border-2 border-[var(--gg-edge)] bg-slate-900/50'
    return 'border-2 border-[var(--gg-edge)] bg-slate-900/30'
  }
  return 'border-2 border-[var(--gg-edge)] bg-slate-900/10'
}

function RewardIcon({ reward, tier, dim }: { reward: BattlePassReward; tier: number; dim: boolean }) {
  const imgCls = `object-contain ${tier === MAX_TIER ? 'w-12 h-12' : tier % 10 === 0 ? 'w-10 h-10' : 'w-8 h-8'} ${dim ? 'opacity-20' : ''}`
  if (reward.rewardType === 'coins') return <Image src="/icons/Coins_money.png" alt="" width={36} height={36} className={imgCls} />
  if (reward.rewardType === 'gems') return <Image src="/icons/Diamond_Gems.png" alt="" width={36} height={36} className={imgCls} />

  // Cosmetic frame → render the actual avatar ring preview.
  if (reward.frameEffect) {
    const px = tier === MAX_TIER ? 52 : tier % 10 === 0 ? 44 : 36
    return (
      <div className={dim ? 'opacity-30' : ''}>
        <UserAvatar username="GG" size={px} frameEffect={reward.frameEffect} />
      </div>
    )
  }
  // Cosmetic background → render a swatch of the theme.
  if (reward.itemCategory === 'profile_theme' && reward.themeName) {
    const px = tier === MAX_TIER ? 48 : tier % 10 === 0 ? 40 : 32
    const theme = getProfileTheme(reward.themeName)
    return (
      <div
        className={`rounded-lg border border-white/15 ${dim ? 'opacity-30' : ''}`}
        style={{ width: px, height: px, ...theme.backgroundStyle }}
      />
    )
  }

  const iconSize = tier === MAX_TIER ? 'text-4xl' : tier % 10 === 0 ? 'text-3xl' : 'text-2xl'
  return <span className={`${iconSize} ${dim ? 'opacity-20' : ''}`}>{reward.icon}</span>
}

function TierNode({
  tier, reward, userLevel, claiming, onClaim, onPreview, isScrollTarget, nodeRef,
}: {
  tier: number
  reward: BattlePassReward | undefined
  userLevel: number
  claiming: number | null
  onClaim: (r: BattlePassReward) => void
  onPreview: (tier: number, reward: BattlePassReward | undefined) => void
  isScrollTarget: boolean
  nodeRef?: React.RefObject<HTMLDivElement>
}) {
  const state = getTierState(reward)
  const isPulse = state === 'claimable'
  const isCurrentLevel = tier === userLevel

  const tierNumColor =
    state === 'claimed' ? 'text-emerald-500/60' :
    state === 'claimable' ? (tier === MAX_TIER ? 'text-amber-400' : 'text-indigo-300') :
    tier % 10 === 0 ? 'text-slate-500' : 'text-slate-700'

  const valueLabel =
    !reward ? '' :
    reward.rewardType === 'coins' ? `+${reward.rewardValue}` :
    reward.rewardType === 'gems' ? `+${reward.rewardValue}` :
    reward.name.length > 9 ? reward.name.slice(0, 9) + '…' : reward.name

  const valueLabelColor =
    state === 'claimed' ? 'text-slate-700' :
    !reward ? 'text-transparent' :
    reward.rewardType === 'coins' ? 'text-amber-400' :
    reward.rewardType === 'gems' ? 'text-cyan-400' :
    'text-slate-300'

  return (
    <div ref={nodeRef} className="flex flex-col items-center gap-1 flex-shrink-0">
      {/* Tier number */}
      <span className={`text-[10px] font-bold tabular-nums leading-none ${tierNumColor}`}>{tier}</span>

      {/* Special label above milestones */}
      <div className="h-3 flex items-center justify-center">
        {tier === MAX_TIER && <span className="text-[8px] font-black text-amber-400 tracking-wide">★ MAX</span>}
        {tier % 10 === 0 && tier !== MAX_TIER && (
          <span className="text-[8px] font-bold text-indigo-400/60">✦</span>
        )}
      </div>

      {/* Node box */}
      <button
        onClick={() => onPreview(tier, reward)}
        className={`relative ${nodeSize(tier)} rounded-xl flex items-center justify-center transition-all duration-200 cursor-pointer
          ${nodeBorder(tier, state)}
          ${isPulse ? 'animate-pulse' : ''}
          ${isCurrentLevel && state !== 'claimed' ? 'ring-2 ring-offset-1 ring-offset-slate-950 ring-indigo-500/40' : ''}
          hover:scale-105 active:scale-95`}
      >
        {state === 'claimed' && (
          <>
            {reward && <RewardIcon reward={reward} tier={tier} dim />}
            <div className="absolute inset-0 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <Check className="h-4 w-4 text-emerald-400 drop-shadow" />
            </div>
          </>
        )}
        {state === 'locked' && reward && (
          <>
            <RewardIcon reward={reward} tier={tier} dim />
            <Lock className="absolute bottom-1 right-1 h-2.5 w-2.5 text-slate-700" />
          </>
        )}
        {state === 'claimable' && reward && (
          <RewardIcon reward={reward} tier={tier} dim={false} />
        )}
        {state === 'empty' && (
          <span className="text-slate-800 text-xs font-bold">?</span>
        )}
      </button>

      {/* Value label */}
      <span className={`text-[9px] font-semibold leading-none ${valueLabelColor}`}>
        {valueLabel || '\u00A0'}
      </span>

      {/* Claim button */}
      <div className="h-6 flex items-center justify-center">
        {state === 'claimable' && reward && (
          <button
            onClick={(e) => { e.stopPropagation(); onClaim(reward) }}
            disabled={claiming === reward.id}
            className={`flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg transition-all disabled:opacity-50 whitespace-nowrap ${
              tier === MAX_TIER ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' :
              'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
          >
            {claiming === reward.id ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : 'Odbierz'}
          </button>
        )}
      </div>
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

  const rarityConfig: Record<string, { label: string; color: string }> = {
    common:    { label: 'Zwykły',    color: 'text-slate-400 bg-slate-800' },
    uncommon:  { label: 'Niezwykły', color: 'text-emerald-400 bg-emerald-900/40' },
    rare:      { label: 'Rzadki',    color: 'text-blue-400 bg-blue-900/40' },
    epic:      { label: 'Epicki',    color: 'text-violet-400 bg-violet-900/40' },
    legendary: { label: 'Legendarny',color: 'text-amber-400 bg-amber-900/40' },
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 8 }}
        transition={{ type: 'spring', damping: 22, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden"
      >
        {/* Header bar */}
        <div className={`px-5 py-3 flex items-center justify-between ${
          tier === MAX_TIER ? 'bg-amber-500/10 border-b border-amber-500/20' :
          tier % 10 === 0 ? 'bg-indigo-500/10 border-b border-indigo-500/20' :
          'bg-slate-800/60 border-b border-slate-700/60'
        }`}>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-black tracking-wider ${
              tier === MAX_TIER ? 'text-amber-400' : 'text-indigo-300'
            }`}>POZIOM {tier}</span>
            {tier === MAX_TIER && <span className="text-[10px] font-black text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded">★ MAX — FINAŁ SEZONU</span>}
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!reward ? (
            <div className="text-center py-6 space-y-2">
              <span className="text-4xl">🔒</span>
              <p className="text-slate-400 text-sm">Nagroda dla tego poziomu zostanie ogłoszona wkrótce.</p>
            </div>
          ) : (
            <>
              {/* Reward icon + name */}
              <div className="flex items-center gap-4">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                  state === 'claimed' ? 'bg-emerald-500/10 border border-emerald-500/30' :
                  state === 'claimable' ? 'bg-indigo-500/10 border border-indigo-500/30' :
                  'bg-slate-800 border-2 border-[var(--gg-edge)]'
                }`}>
                  {reward.rewardType === 'coins' ? (
                    <Image src="/icons/Coins_money.png" alt="" width={40} height={40} className="w-10 h-10 object-contain" />
                  ) : reward.rewardType === 'gems' ? (
                    <Image src="/icons/Diamond_Gems.png" alt="" width={40} height={40} className="w-10 h-10 object-contain" />
                  ) : reward.frameEffect ? (
                    <UserAvatar username="GG" size={52} frameEffect={reward.frameEffect} />
                  ) : reward.itemCategory === 'profile_theme' && reward.themeName ? (
                    <div className="w-12 h-12 rounded-xl border border-white/15" style={getProfileTheme(reward.themeName).backgroundStyle} />
                  ) : (
                    <span className="text-4xl">{reward.icon}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-slate-100 font-bold text-base leading-tight">{reward.name}</p>
                  <p className="text-slate-400 text-xs mt-0.5 line-clamp-2">{reward.description}</p>
                </div>
              </div>

              {/* Reward value */}
              <div className="bg-slate-800/60 rounded-xl px-4 py-3 flex items-center gap-3">
                {reward.rewardType === 'coins' && (
                  <>
                    <Image src="/icons/Coins_money.png" alt="" width={24} height={24} className="w-6 h-6 object-contain" />
                    <span className="text-amber-400 font-extrabold text-xl">+{reward.rewardValue}</span>
                    <span className="text-slate-400 text-sm">monet</span>
                  </>
                )}
                {reward.rewardType === 'gems' && (
                  <>
                    <Image src="/icons/Diamond_Gems.png" alt="" width={24} height={24} className="w-6 h-6 object-contain" />
                    <span className="text-cyan-400 font-extrabold text-xl">+{reward.rewardValue}</span>
                    <span className="text-slate-400 text-sm">gemów</span>
                  </>
                )}
                {reward.rewardType === 'item' && (
                  <span className="text-slate-300 text-sm">
                    {reward.frameEffect ? 'Ramka awatara — trafia do ekwipunku' :
                     reward.itemCategory === 'profile_theme' ? 'Motyw profilu — trafia do ekwipunku' :
                     'Przedmiot trafia do twojego ekwipunku'}
                  </span>
                )}
              </div>

              {/* Status */}
              {state === 'claimed' && (
                <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
                  <Check className="h-4 w-4" /> Odebrano
                </div>
              )}
              {state === 'locked' && (
                <div className="flex items-center gap-2 text-slate-500 text-sm">
                  <Lock className="h-4 w-4" /> Osiągnij poziom {reward.requiredLevel}
                </div>
              )}
              {state === 'claimable' && (
                <button
                  onClick={() => { onClaim(reward); onClose() }}
                  disabled={claiming === reward.id}
                  className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-50 ${
                    tier === MAX_TIER ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' :
                    'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  {claiming === reward.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <>🎁 Odbierz nagrodę</>}
                </button>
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
        toast.success(`✦ Zadanie ukończone! +${j.xpEarned} XP${j.coinsEarned > 0 ? ` +${j.coinsEarned} monet` : ''}${j.gemsEarned > 0 ? ` +${j.gemsEarned} gemów` : ''}`)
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
        const label =
          j.reward.type === 'coins' ? `${j.reward.value} monet` :
          j.reward.type === 'gems' ? `${j.reward.value} gemów` :
          j.reward.name
        toast.success(`🎁 Odebrano: ${label}!`)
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
  const claimableCount = data?.rewards.filter((r) => r.claimable).length ?? 0
  const claimedCount = data?.rewards.filter((r) => r.claimed).length ?? 0
  const totalRewards = data?.rewards.length ?? 0
  const progressPct = Math.min((userLevel / MAX_TIER) * 100, 100)
  const scrollTargetTier = data?.rewards.find((r) => r.claimable)?.requiredLevel ?? userLevel

  return (
    <div className="flex flex-col">

      {/* ── Season banner ─────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border-b border-indigo-500/20">
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-16 -left-16 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-8 right-1/3 w-48 h-48 bg-violet-600/10 rounded-full blur-3xl" />
          <div className="absolute top-0 right-0 w-32 h-32 bg-rose-600/5 rounded-full blur-2xl" />
          {/* Grid pattern */}
          <div className="absolute inset-0 opacity-[0.03]" style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }} />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 py-6 flex flex-col md:flex-row items-start md:items-center gap-5">

          {/* Left: season info */}
          <div className="flex-1 space-y-3">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 text-indigo-400 fill-indigo-400 shrink-0" />
              <span className="text-indigo-300 text-xs font-black tracking-[0.2em] uppercase">Battle Pass</span>
            </div>
            <div>
              <h1 className="font-display text-3xl uppercase tracking-[1px] text-white tracking-tight leading-none">
                Sezon: <span className="text-amber-400">Lato 2026</span>
              </h1>
              <p className="text-slate-400 text-sm mt-1 font-medium">GórkaGuesser — Oficjalna Premiera</p>
            </div>
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span>{SEASON_START} <ChevronRight className="inline h-3 w-3" /> {SEASON_END}</span>
              <span className="text-slate-700">·</span>
              <span>50 poziomów</span>
            </div>

            {/* Progress */}
            <div className="space-y-1.5 max-w-md">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">
                  Poziom <span className="text-indigo-300 font-black">{userLevel}</span>
                  <span className="text-slate-600"> / {MAX_TIER}</span>
                </span>
                {claimableCount > 0 ? (
                  <span className="text-emerald-400 font-semibold">
                    {claimableCount} {claimableCount === 1 ? 'nagroda' : 'nagrody'} do odebrania ✦
                  </span>
                ) : totalRewards > 0 ? (
                  <span className="text-slate-600">{claimedCount}/{totalRewards} odebrano</span>
                ) : null}
              </div>
              <div className="h-2.5 bg-black/40 rounded-full overflow-hidden border border-white/5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500 transition-all duration-700 relative"
                  style={{ width: `${progressPct}%` }}
                >
                  <div className="absolute inset-0 bg-white/10 rounded-full" />
                </div>
              </div>
            </div>
          </div>

          {/* Right: compact daily reward */}
          <div className="w-full md:w-72 shrink-0">
            <DailyRewardCard compact />
          </div>
        </div>
      </div>

      {/* ── Track ─────────────────────────────────────────────── */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        </div>
      ) : (
        <div className="relative py-4">
          {/* Fade edges */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-10 bg-gradient-to-r from-slate-950 to-transparent z-10" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-slate-950 to-transparent z-10" />

          <style>{`.bp-track::-webkit-scrollbar { display: none; }`}</style>

          <div
            ref={trackRef}
            className="bp-track overflow-x-auto px-10 pb-3 cursor-grab active:cursor-grabbing"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', touchAction: 'pan-x' } as React.CSSProperties}
          >
            {/* Inner row: nodes + inline connector segments */}
            <div className="flex items-center w-max py-10">
                {TIERS.map((tier, idx) => {
                  const reward = rewardMap[tier]
                  const isTarget = tier === scrollTargetTier
                  const isPast = tier < userLevel
                  const isCurrent = tier === userLevel

                  return (
                    <Fragment key={tier}>
                      <div ref={isTarget ? scrollTargetRef : undefined}>
                        <TierNode
                          tier={tier}
                          reward={reward}
                          userLevel={userLevel}
                          claiming={claiming}
                          onClaim={handleClaim}
                          onPreview={(t, r) => setPreview({ tier: t, reward: r })}
                          isScrollTarget={isTarget}
                        />
                      </div>

                      {idx < MAX_TIER - 1 && (
                        <div
                          className={`h-0.5 flex-shrink-0 rounded-full ${
                            tier % 10 === 0 ? 'w-6' : tier % 5 === 0 ? 'w-5' : 'w-4'
                          } ${
                            isPast || isCurrent
                              ? 'bg-gradient-to-r from-indigo-500 to-violet-500'
                              : 'bg-slate-800'
                          }`}
                        />
                      )}
                    </Fragment>
                  )
                })}
            </div>
          </div>
        </div>
      )}

      {/* ── Quests section ─────────────────────────────────────── */}
      <div className="border-t border-slate-800/60 bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
          {/* Header + tabs */}
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <h2 className="font-display text-xl uppercase tracking-[1px] text-white">Zadania</h2>
              <p className="text-slate-500 text-sm mt-0.5">Zdobywaj XP i nagrody za aktywność</p>
            </div>
            <div className="flex gap-1 bg-slate-900 rounded-xl p-1 border-2 border-[var(--gg-edge)]">
              {(['daily', 'weekly', 'permanent'] as const).map((type) => {
                const cfg = QUEST_TYPE_CONFIG[type]
                const Icon = cfg.icon
                return (
                  <button
                    key={type}
                    onClick={() => setActiveQuestTab(type)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeQuestTab === type
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cfg.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Reset countdown */}
          {questsData && activeQuestTab === 'daily' && (
            <QuestResetCountdown resetsAt={questsData.dailyResetsAt} label="Dzienne zadania" />
          )}
          {questsData && activeQuestTab === 'weekly' && (
            <QuestResetCountdown resetsAt={questsData.weeklyResetsAt} label="Tygodniowe zadania" />
          )}

          {/* Cards grid */}
          {!questsData ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                <div className="col-span-full text-center py-12 text-slate-600 text-sm">
                  Brak zadań w tej kategorii
                </div>
              )}
            </div>
          )}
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
