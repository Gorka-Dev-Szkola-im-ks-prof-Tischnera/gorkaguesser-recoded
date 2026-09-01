'use client'

import { useState } from 'react'
import { ggArt } from '@/lib/ggAssets'
import { GGModal } from '@/components/gg'
import { PINK, PINK_TEXT_SHADOW, SOLID_BTN, pickClass } from '@/features/versus/versusTheme'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Ban Modal ─────────────────────────────────────────────────────────────────

interface BanModalProps {
  targetUsername: string
  onConfirm: (days: number | null, reason: string) => void
  onCancel: () => void
}

export function BanModal({ targetUsername, onConfirm, onCancel }: BanModalProps) {
  const [days, setDays] = useState<number | null>(1)
  const [reason, setReason] = useState('')

  return (
    <GGModal
      title="Zablokuj gracza"
      onClose={onCancel}
      width={420}
      footer={
        <>
          <button
            onClick={onCancel}
            className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <button
            onClick={() => { onConfirm(days, reason); onCancel() }}
            disabled={!reason.trim()}
            className={`${SOLID_BTN} px-6 py-2.5 text-base`}
            style={PINK_TEXT_SHADOW}
          >
            Zablokuj
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        <p className="m-0 font-ui text-sm text-[var(--gg-muted)]">
          Blokowanie <span className="font-bold text-[var(--gg-pink)]">{targetUsername}</span>
        </p>
        <div>
          <span className="gg-meta mb-2 block">Czas blokady</span>
          <div className="flex flex-wrap gap-2">
            {[1, 3, 7, 30].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={pickClass(days === d, 'px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px]')}
                style={days === d ? { background: PINK, color: '#ffffff' } : undefined}
              >{d} dni</button>
            ))}
            <button
              onClick={() => setDays(null)}
              className={pickClass(days === null, 'px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px]')}
              style={days === null ? { background: PINK, color: '#ffffff' } : undefined}
            >Permanentnie</button>
          </div>
        </div>
        <div>
          <span className="gg-meta mb-2 block">Powód</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            aria-label="Powód blokady"
            placeholder="Podaj powód blokady…"
            className="w-full resize-y border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-ui text-sm text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
            rows={3}
          />
        </div>
      </div>
    </GGModal>
  )
}

// ── Leave Confirm Modal ───────────────────────────────────────────────────────

export function LeaveConfirmModal({ onLeave, onStay, message }: { onLeave: () => void; onStay: () => void; message?: string }) {
  return (
    <GGModal
      title="Opuścić grę?"
      onClose={onStay}
      width={420}
      footer={
        <>
          <button
            onClick={onStay}
            className="cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Zostań
          </button>
          <button onClick={onLeave} className={`${SOLID_BTN} px-6 py-2.5 text-base`} style={PINK_TEXT_SHADOW}>
            Opuść
          </button>
        </>
      }
    >
      <div className="flex items-center gap-4 p-5">
        <img src={ggArt('blobSad')} alt="" aria-hidden draggable={false} className="w-16 max-w-none flex-none" />
        <p className="m-0 font-ui text-sm text-[var(--gg-muted)]">
          {message ?? 'Jeśli opuścisz teraz, zostaniesz rozłączony z pokojem.'}
        </p>
      </div>
    </GGModal>
  )
}
