'use client'

import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Trophy, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { scoreColor } from '@/lib/scoreUtils'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import type { RoundResult } from './useGameStore'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'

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
}

export default function GameSummary({ totalScore, totalRounds, coinsEarned, gemsEarned, xpEarned, levelsGained, rounds, sessionId, onPlayAgain }: Props) {
  const maxScore = totalRounds * MAX_ROUND_SCORE
  const pct = Math.round((totalScore / maxScore) * 100)
  const [multiplierUsedToday, setMultiplierUsedToday] = useState(3)
  const [bonusCoins, setBonusCoins] = useState(0)
  const [bonusGems, setBonusGems] = useState(0)

  useEffect(() => {
    fetch('/api/ads/status')
      .then((r) => r.json())
      .then((d) => setMultiplierUsedToday(d?.multiplier?.usedToday ?? 3))
      .catch(() => {})
  }, [])

  async function handleShare() {
    const text = `Zdobyłem ${totalScore}/${maxScore} punktów w GórkaGuesser! 🏫`
    await navigator.clipboard.writeText(text)
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 sm:flex sm:items-center sm:justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg space-y-6"
      >
        <div className="text-center space-y-1">
          <p className="text-slate-400">Koniec gry!</p>
          <motion.h1
            initial={{ scale: 0.5 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
            className={`text-6xl font-black ${scoreColor(totalScore / rounds.length)}`}
          >
            {totalScore}
          </motion.h1>
          <p className="text-slate-400">/ {maxScore} punktów ({pct}%)</p>
        </div>

        {levelsGained > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="rounded-lg bg-indigo-500/20 border border-indigo-500/40 p-4 text-center"
          >
            <p className="text-indigo-400 font-bold text-lg">🎉 Awansowałeś o {levelsGained} {levelsGained === 1 ? 'poziom' : 'poziomy'}!</p>
          </motion.div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <Card className="border-slate-800 bg-slate-900">
            <CardContent className="p-4 text-center">
              <p className="text-amber-400 text-2xl font-bold">+{coinsEarned + bonusCoins}</p>
              <div className="flex items-center justify-center gap-1 text-slate-400 text-sm">
                <Image src="/icons/Coins_money.png" alt="coins" width={16} height={16} className="w-4 h-4 object-contain" />
                <span>Monety</span>
              </div>
              {bonusCoins > 0 && <p className="text-xs text-amber-600 mt-0.5">+{bonusCoins} bonus ×1.5</p>}
            </CardContent>
          </Card>
          <Card className="border-slate-800 bg-slate-900">
            <CardContent className="p-4 text-center">
              <p className="text-cyan-400 text-2xl font-bold">+{gemsEarned + bonusGems}</p>
              <div className="flex items-center justify-center gap-1 text-slate-400 text-sm">
                <Image src="/icons/Diamond_Gems.png" alt="gems" width={16} height={16} className="w-4 h-4 object-contain" />
                <span>Gemy</span>
              </div>
              {bonusGems > 0 && <p className="text-xs text-cyan-600 mt-0.5">+{bonusGems} bonus ×1.5</p>}
            </CardContent>
          </Card>
          <Card className="border-slate-800 bg-slate-900">
            <CardContent className="p-4 text-center">
              <p className="text-violet-400 text-2xl font-bold">+{xpEarned}</p>
              <div className="flex items-center justify-center gap-1 text-slate-400 text-sm">
                <Image src="/icons/Level_Star.png" alt="xp" width={16} height={16} className="w-4 h-4 object-contain" />
                <span>XP</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Reward multiplier offer */}
        {sessionId !== null && bonusCoins === 0 && bonusGems === 0 && (
          <RewardMultiplierButton
            baseCoins={coinsEarned}
            baseGems={gemsEarned}
            gameId={String(sessionId)}
            gameType="solo"
            multiplierUsedToday={multiplierUsedToday}
            onMultiplied={(bc, bg) => { setBonusCoins(bc); setBonusGems(bg) }}
          />
        )}

        {/* Round breakdown */}
        <Card className="border-slate-800 bg-slate-900">
          <CardContent className="p-4 space-y-2">
            <p className="text-sm font-medium text-slate-300 mb-3">Szczegóły rund</p>
            {rounds.map((r) => (
              <div key={r.roundNumber} className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Runda {r.roundNumber}</span>
                <span className="text-slate-300 truncate mx-2 flex-1">{r.correctName}</span>
                {r.wrongFloor ? (
                  <span className="text-rose-400 font-medium">Złe piętro</span>
                ) : (
                  <span className={`font-bold ${scoreColor(r.score)}`}>{r.score}</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3">
          <Button onClick={onPlayAgain} className="w-full bg-indigo-600 hover:bg-indigo-500 gap-2">
            <RotateCcw className="h-4 w-4" />
            Zagraj ponownie
          </Button>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/leaderboard">
              <Button variant="outline" className="w-full border-slate-700 gap-2">
                <Trophy className="h-4 w-4 text-yellow-400" />
                Ranking
              </Button>
            </Link>
            <Button variant="outline" onClick={handleShare} className="border-slate-700">
              📋 Skopiuj wynik
            </Button>
          </div>
          <Link href="/home">
            <Button variant="ghost" className="w-full text-slate-400">
              Strona główna
            </Button>
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
