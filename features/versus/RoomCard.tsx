'use client'

import { ggIcon } from '@/lib/ggAssets'
import { UserAvatar } from '@/components/UserAvatar'
import { ggStagger } from '@/components/gg'
import { CARD, TAPE, YELLOW, LIME, CYAN } from '@/features/versus/versusTheme'
import { GAMEMODE_META } from '@/features/versus/versusMeta'
import type { RoomInfo } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Room Card ─────────────────────────────────────────────────────────────────

export function RoomCard({ room, onJoin, index = 0 }: { room: RoomInfo; onJoin: (code: string) => void; index?: number }) {
  const waiting = room.status === 'waiting'
  const playing = room.status === 'playing'
  const isFull = room.currentPlayers >= room.maxPlayers
  const meta = GAMEMODE_META[room.gamemode as keyof typeof GAMEMODE_META] ?? GAMEMODE_META.standard
  const tilt = index % 2 === 0 ? '-rotate-[0.4deg]' : 'rotate-[0.4deg]'

  return (
    <div className={`gg-stagger mb-4 flex flex-wrap items-center gap-4 px-4 py-3.5 ${CARD} ${tilt}`} style={ggStagger(index)}>
      <img
        src={meta.icon}
        alt=""
        aria-hidden
        draggable={false}
        className="w-14 max-w-none flex-none"
        style={{ filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))' }}
      />

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-ui text-base font-bold text-[var(--gg-ink)]">
            {room.name || `Pokój ${room.code}`}
          </span>
          <span
            className={`${TAPE} -rotate-1`}
            style={{ background: meta.color, color: meta.color === YELLOW || meta.color === LIME || meta.color === CYAN ? '#141118' : '#ffffff' }}
          >
            {meta.label}
          </span>
          {room.isPrivate && (
            <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
              <img src={ggIcon('object', 'lock')} alt="" aria-hidden draggable={false} className="w-4" />
              Prywatny
            </span>
          )}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-2">
          <span className="gg-meta">Kod {room.code}</span>
          <span
            className="border-2 border-[var(--gg-edge)] px-2 py-px font-mono text-[9px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]"
            style={{
              background: waiting ? LIME : playing ? YELLOW : 'var(--gg-track)',
              color: waiting || playing ? '#141118' : 'var(--gg-muted)',
            }}
          >
            {waiting ? 'Czeka' : playing ? 'W grze' : 'Skończona'}
          </span>
        </span>
      </span>

      <span className="flex flex-none -space-x-2">
        {room.players.slice(0, 5).map((p, i) => (
          <span key={i} className="shrink-0 rounded-full border-2 border-[var(--gg-edge)]">
            <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size={34} />
          </span>
        ))}
        {room.currentPlayers > 5 && (
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] font-num text-[11px] text-[var(--gg-ink)]">
            +{room.currentPlayers - 5}
          </span>
        )}
      </span>

      <span className="inline-flex flex-none items-center gap-1.5 font-num text-[15px] text-[var(--gg-ink)]">
        <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-[18px]" />
        {room.currentPlayers}/{room.maxPlayers}
      </span>

      <button
        disabled={isFull || !waiting}
        onClick={() => onJoin(room.code)}
        className="flex-none cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] px-5 py-2 font-display text-sm uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Dołącz
      </button>
    </div>
  )
}
