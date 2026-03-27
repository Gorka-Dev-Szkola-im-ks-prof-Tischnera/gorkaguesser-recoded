'use client'

import { motion } from 'framer-motion'
import { scoreColor } from '@/lib/scoreUtils'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import type { RoundResult as RoundResultType } from './useGameStore'
import { Button } from '@/components/ui/button'

interface Props {
  result: RoundResultType
  currentRound: number
  totalRounds: number
  onNext: () => void
}

export default function RoundResult({ result, currentRound, totalRounds, onNext }: Props) {
  const isLast = currentRound >= totalRounds
  const color = scoreColor(result.score)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur-sm border-t border-slate-700 p-4 z-20"
    >
      <div className="max-w-xl mx-auto space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-slate-400 text-sm">
              {result.wrongFloor ? '❌ Złe piętro!' : result.distance !== null ? `Odległość: ${Math.round(result.distance)}px` : ''}
            </p>
            <p className="text-slate-300 text-sm">📍 {result.correctName} (piętro {result.correctFloor})</p>
          </div>
          <div className="text-right">
            <motion.p
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300 }}
              className={`text-4xl font-bold ${color}`}
            >
              {result.score}
            </motion.p>
            <p className="text-slate-400 text-xs">/ {MAX_ROUND_SCORE}</p>
          </div>
        </div>
        <Button
          onClick={onNext}
          className="w-full bg-indigo-600 hover:bg-indigo-500"
        >
          {isLast ? 'Pokaż wyniki końcowe' : `Następna runda →`}
        </Button>
      </div>
    </motion.div>
  )
}
