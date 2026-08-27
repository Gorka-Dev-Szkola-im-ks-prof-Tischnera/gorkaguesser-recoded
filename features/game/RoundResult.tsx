'use client'

import { motion } from 'framer-motion'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import type { RoundResult as RoundResultType } from './useGameStore'

interface Props {
  result: RoundResultType
  currentRound: number
  totalRounds: number
  onNext: () => void
}

function scoreInk(score: number) {
  if (score >= 400) return 'var(--gg-lime)'
  if (score >= 200) return 'var(--gg-yellow)'
  return 'var(--gg-pink)'
}

function scoreBlob(score: number, wrongFloor: boolean) {
  if (wrongFloor) return ggArt('blobShocked')
  if (score >= 400) return ggArt('blobCelebrate')
  if (score >= 200) return ggArt('blobThinking')
  return ggArt('blobSad')
}

export default function RoundResult({ result, currentRound, totalRounds, onNext }: Props) {
  const isLast = currentRound >= totalRounds

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute bottom-0 left-0 right-0 z-20 border-t-4 border-[var(--gg-edge)] bg-[var(--gg-paper)] p-4"
      style={{ boxShadow: '0 -8px 0 rgb(0 0 0 / 0.3)' }}
    >
      <div className="relative mx-auto max-w-xl overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-5 shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] rotate-[0.4deg]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggArt('splotchMagenta')}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute -right-[16%] -top-[14%] w-[60%] select-none opacity-70"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={scoreBlob(result.score, result.wrongFloor)}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute bottom-3 right-3 w-[78px] select-none"
          style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.35))' }}
        />

        <span
          className={`relative inline-block -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)] ${
            result.wrongFloor ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-lime)] text-[#141118]'
          }`}
        >
          {result.wrongFloor ? 'Złe piętro!' : 'Runda zaliczona'}
        </span>

        <div className="relative mt-3.5 flex items-baseline gap-2.5">
          <motion.span
            initial={{ scale: 0.5 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300 }}
            className="font-num text-[54px] leading-none tabular-nums"
            style={{ color: scoreInk(result.score), textShadow: '3px 3px 0 var(--gg-purple)' }}
          >
            {result.score}
          </motion.span>
          <span className="font-hand text-[24px] text-[var(--gg-pink)]">pkt!</span>
          <span className="font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]">/ {MAX_ROUND_SCORE}</span>
        </div>

        <p className="relative mt-1.5 mb-0 font-mono text-[12px] text-[var(--gg-muted)]">
          {result.wrongFloor
            ? 'pinezka na złym piętrze — runda bez punktów'
            : result.distance !== null
              ? `odległość: ${Math.round(result.distance)} px od celu`
              : 'odległość: — px'}
        </p>
        <p className="relative mt-1 mb-0 flex items-center gap-1.5 font-ui text-[13px] text-[var(--gg-ink)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('nature', 'map-pin')} alt="" aria-hidden draggable={false} width={14} height={14} className="w-3.5 select-none" />
          <span className="truncate">{result.correctName} · piętro {result.correctFloor}</span>
        </p>

        <div
          className="relative my-4 h-[3px]"
          style={{ background: 'repeating-linear-gradient(90deg, var(--gg-sketch) 0 10px, transparent 10px 18px)' }}
        />

        <div className="relative flex flex-wrap items-center gap-3.5">
          <button
            type="button"
            onClick={onNext}
            className="cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2.5 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[0_0_0_2px_var(--gg-halo),6px_7px_0_var(--gg-edge)] active:translate-x-0.5 active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--gg-halo),1px_1px_0_var(--gg-edge)]"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            {isLast ? 'Pokaż wyniki końcowe →' : 'Następna runda →'}
          </button>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Runda {currentRound}/{totalRounds}
          </span>
        </div>
      </div>
    </motion.div>
  )
}
