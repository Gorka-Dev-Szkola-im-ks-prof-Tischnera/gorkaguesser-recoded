'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Copy, Check, Users, Gift, Clock, Gamepad2, ChevronRight, Loader2, UserPlus, Coins, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface ReferredUser {
  id: number
  username: string
  joinedAt: string
  gamesPlayed: number
  totalPlaytimeMs: number
  qualified: boolean
  selfRewarded: boolean
  partnerRewarded: boolean
}

interface ReferralStats {
  referralCode: string
  totalReferred: number
  qualified: number
  pendingClaim: number
  totalEarned: number
  rewardPerReferral: { coins: number; gems: number }
  qualifyRequirements: { games: number; playtimeMs: number }
  referredUsers: ReferredUser[]
}

function formatMs(ms: number): string {
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function QualifyProgress({ user, requirements }: { user: ReferredUser; requirements: { games: number; playtimeMs: number } }) {
  const gamesPct = Math.min(100, (user.gamesPlayed / requirements.games) * 100)
  const timePct = Math.min(100, (user.totalPlaytimeMs / requirements.playtimeMs) * 100)
  const best = Math.max(gamesPct, timePct)

  return (
    <div className="space-y-1.5 mt-2">
      <div className="flex items-center gap-2 text-xs">
        <Gamepad2 className="h-3 w-3 text-slate-500 shrink-0" />
        <div className="flex-1 bg-slate-800 rounded-full h-1.5">
          <div className="h-1.5 rounded-full bg-indigo-500 transition-all" style={{ width: `${gamesPct}%` }} />
        </div>
        <span className="text-slate-500 tabular-nums w-14 text-right">{user.gamesPlayed}/{requirements.games} gier</span>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <Clock className="h-3 w-3 text-slate-500 shrink-0" />
        <div className="flex-1 bg-slate-800 rounded-full h-1.5">
          <div className="h-1.5 rounded-full bg-violet-500 transition-all" style={{ width: `${timePct}%` }} />
        </div>
        <span className="text-slate-500 tabular-nums w-14 text-right">{formatMs(user.totalPlaytimeMs)}/1h</span>
      </div>
      <p className="text-[10px] text-slate-600">
        {best >= 100 ? 'Warunek spełniony ✓' : `${Math.round(best)}% — potrzeba ${best === gamesPct ? `${requirements.games - user.gamesPlayed} gier` : `jeszcze ${formatMs(requirements.playtimeMs - user.totalPlaytimeMs)}`}`}
      </p>
    </div>
  )
}

export default function ReferralsPage() {
  const [stats, setStats] = useState<ReferralStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState(false)
  const [copied, setCopied] = useState(false)

  const referralUrl = stats
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/register/referral/${stats.referralCode}`
    : ''

  useEffect(() => {
    fetch('/api/referrals')
      .then(r => r.json())
      .then(setStats)
      .catch(() => toast.error('Nie udało się załadować danych'))
      .finally(() => setLoading(false))
  }, [])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(referralUrl)
      setCopied(true)
      toast.success('Link skopiowany!')
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error('Nie udało się skopiować')
    }
  }

  async function claimRewards() {
    setClaiming(true)
    try {
      const res = await fetch('/api/referrals/claim', { method: 'POST' })
      const j = await res.json()
      if (!res.ok) {
        toast.error(j.error ?? 'Błąd')
      } else if (j.claimed === 0) {
        toast.info('Brak nagród do odebrania')
      } else {
        toast.success(`Odebrano nagrody za ${j.claimed} zaproszonych! +${j.coinsEarned} 🪙 +${j.gemsEarned} 💎`)
        // Refresh stats
        const fresh = await fetch('/api/referrals').then(r => r.json())
        setStats(fresh)
      }
    } finally {
      setClaiming(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
      </div>
    )
  }

  if (!stats) return null

  const pendingUsers = stats.referredUsers.filter(u => u.qualified && !u.partnerRewarded)
  const rewardedUsers = stats.referredUsers.filter(u => u.partnerRewarded)
  const pendingQualify = stats.referredUsers.filter(u => !u.qualified)

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center border border-amber-500/30">
          <UserPlus className="h-5 w-5 text-amber-400" />
        </div>
        <div>
          <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-100">Program poleceń</h1>
          <p className="text-slate-400 text-sm">Zapraszaj znajomych i zdobywajcie nagrody razem</p>
        </div>
      </div>

      {/* How it works */}
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="p-4 space-y-3">
          <p className="text-sm font-semibold text-amber-300 flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> Jak to działa?
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              { step: '1', text: 'Skopiuj swój link poniżej i wyślij znajomemu' },
              { step: '2', text: `Znajomy rejestruje się i gra ${stats.qualifyRequirements.games} gier lub 1h` },
              { step: '3', text: `Oboje dostajecie +${stats.rewardPerReferral.coins} 🪙 i +${stats.rewardPerReferral.gems} 💎` },
            ].map(({ step, text }) => (
              <div key={step} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{step}</span>
                <p className="text-slate-300 leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Referral link */}
      <Card className="border-slate-800 bg-slate-900">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-slate-300">Twój link polecający</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2.5 font-mono text-xs text-slate-300 truncate select-all">
              {referralUrl}
            </div>
            <Button
              size="sm"
              onClick={copyLink}
              className={`shrink-0 gap-1.5 transition-all ${copied ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-indigo-600 hover:bg-indigo-500'}`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Skopiowano' : 'Kopiuj'}
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            Twój kod: <span className="text-indigo-400 font-medium">{stats.referralCode}</span>
            {' · '}link działa pod adresem{' '}
            <span className="text-slate-400">/register/referral/{stats.referralCode}</span>
          </p>
        </CardContent>
      </Card>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border-slate-800 bg-slate-900">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-indigo-400">{stats.totalReferred}</p>
            <p className="text-xs text-slate-500 mt-0.5">Zaproszonych</p>
          </CardContent>
        </Card>
        <Card className="border-slate-800 bg-slate-900">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-emerald-400">{stats.qualified}</p>
            <p className="text-xs text-slate-500 mt-0.5">Zakwalifikowanych</p>
          </CardContent>
        </Card>
        <Card className="border-slate-800 bg-slate-900">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-amber-400">{rewardedUsers.length * stats.rewardPerReferral.coins}</p>
            <p className="text-xs text-slate-500 mt-0.5">Monet zdobytych</p>
          </CardContent>
        </Card>
      </div>

      {/* Claim section */}
      {pendingUsers.length > 0 && (
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-emerald-300 text-sm">
                  {pendingUsers.length} {pendingUsers.length === 1 ? 'nagroda do odebrania' : 'nagrody do odebrania'}!
                </p>
                <p className="text-xs text-emerald-400/70 mt-0.5">
                  +{pendingUsers.length * stats.rewardPerReferral.coins} 🪙 · +{pendingUsers.length * stats.rewardPerReferral.gems} 💎
                </p>
              </div>
              <Button
                onClick={claimRewards}
                disabled={claiming}
                className="shrink-0 bg-emerald-600 hover:bg-emerald-500 gap-2"
              >
                {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                Odbierz
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pending qualification */}
      {pendingQualify.length > 0 && (
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
              <Clock className="h-4 w-4 text-slate-500" />
              Oczekuje na kwalifikację ({pendingQualify.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {pendingQualify.map(u => (
              <div key={u.id} className="border-2 border-[var(--gg-edge)] rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-300">
                      {u.username[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-200">{u.username}</p>
                      <p className="text-xs text-slate-600">{new Date(u.joinedAt).toLocaleDateString('pl-PL')}</p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="text-xs">W trakcie</Badge>
                </div>
                <QualifyProgress user={u} requirements={stats.qualifyRequirements} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Pending claim (qualified, not yet claimed by referrer) */}
      {pendingUsers.length > 0 && (
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
              <Coins className="h-4 w-4 text-amber-500" />
              Gotowe do odebrania ({pendingUsers.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingUsers.map(u => (
              <div key={u.id} className="flex items-center justify-between border border-emerald-800/30 bg-emerald-900/10 rounded-xl p-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center text-xs font-bold text-emerald-300">
                    {u.username[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-200">{u.username}</p>
                    <p className="text-xs text-slate-500">{u.gamesPlayed} gier · {formatMs(u.totalPlaytimeMs)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-emerald-400">+{stats.rewardPerReferral.coins} 🪙</p>
                  <p className="text-xs text-emerald-500">+{stats.rewardPerReferral.gems} 💎</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Rewarded history */}
      {rewardedUsers.length > 0 && (
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
              <Users className="h-4 w-4 text-slate-500" />
              Nagrodzone polecenia ({rewardedUsers.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {rewardedUsers.map(u => (
              <div key={u.id} className="flex items-center justify-between py-2 border-b border-slate-800/60 last:border-0">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-700/60 flex items-center justify-center text-xs font-bold text-slate-500">
                    {u.username[0].toUpperCase()}
                  </div>
                  <p className="text-sm text-slate-400">{u.username}</p>
                </div>
                <span className="text-xs text-slate-600 flex items-center gap-1">
                  <Check className="h-3 w-3 text-emerald-600" /> Nagroda odebrana
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {stats.totalReferred === 0 && (
        <div className="text-center py-12 space-y-3">
          <UserPlus className="h-12 w-12 text-slate-700 mx-auto" />
          <p className="text-slate-400 font-medium">Jeszcze nikogo nie zaprosiłeś</p>
          <p className="text-slate-600 text-sm">Skopiuj link powyżej i wyślij znajomym!</p>
        </div>
      )}

      <div className="flex justify-center pt-2">
        <Link href="/home" className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 transition-colors">
          <ChevronRight className="h-4 w-4 rotate-180" /> Wróć do strony głównej
        </Link>
      </div>
    </div>
  )
}
