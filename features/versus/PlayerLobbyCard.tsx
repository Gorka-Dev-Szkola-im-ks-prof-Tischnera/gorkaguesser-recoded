'use client'

import { ggIcon } from '@/lib/ggAssets'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName, PlayerTag } from '@/components/player'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { PINK, SKETCH, TAPE } from '@/features/versus/versusTheme'
import { ContextMenu } from '@/features/versus/ContextMenu'
import { HpBar } from '@/features/versus/HpBar'
import type { Player } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Player Lobby Card ─────────────────────────────────────────────────────────

interface PlayerLobbyCardProps {
  player: Player | null
  isCurrentUser: boolean
  isHost: boolean
  playerIsHost?: boolean
  isAdminOrMod: boolean
  isMuted: boolean
  showHp: boolean
  /** `class_teams`: show the class this seat plays for. */
  showTeam?: boolean
  /** HP the match starts with (room.settings.startHp), the bar's full mark. */
  hpMax?: number
  openMenuFor: string | null
  setOpenMenuFor: (u: string | null) => void
  onKick?: () => void
  onGlobalMute?: () => void
  onLocalMute?: () => void
  onBan?: () => void
  emptyLabel?: string
  index?: number
}

export function PlayerLobbyCard({
  player, isCurrentUser, isHost, playerIsHost, isAdminOrMod, isMuted, showHp, showTeam = false, hpMax,
  openMenuFor, setOpenMenuFor, onKick, onGlobalMute, onLocalMute, onBan,
  emptyLabel = 'wolny slot',
  index = 0,
}: PlayerLobbyCardProps) {
  const tilt = index % 2 === 0 ? '-rotate-[0.6deg]' : 'rotate-[0.5deg]'

  if (!player) {
    return (
      <div
        className={`flex min-h-[212px] flex-col items-center justify-center gap-2 px-3 py-5 text-center opacity-70 ${SKETCH}`}
      >
        <span className="font-hand text-[22px] leading-none text-[var(--gg-meta)]">{emptyLabel}</span>
        <span className="gg-meta">Czekamy na gracza</span>
      </div>
    )
  }

  const isReady = !player.eliminated && player.ready
  const isElim = player.eliminated

  const menuOpen = openMenuFor === player.username
  const canShowMenu = !isCurrentUser && (isHost || isAdminOrMod || !!onLocalMute)

  return (
    <div
      className={`relative flex min-h-[212px] flex-col items-center justify-center gap-2.5 rounded-[4px] border-[3px] bg-[var(--gg-card)] px-3 py-5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${tilt}`}
      style={{
        borderColor: isCurrentUser ? PINK : 'var(--gg-edge)',
        opacity: isElim ? 0.6 : 1,
      }}
    >
      {/* Host hat */}
      {playerIsHost && (
        <img
          src={ggIcon('object', 'hat')}
          alt="Host pokoju"
          title="Host pokoju"
          draggable={false}
          className="absolute -top-6 right-[-14px] w-14 max-w-none rotate-[14deg]"
          style={{ filter: 'drop-shadow(2px 3px 0 var(--gg-shadow))' }}
        />
      )}

      {/* Player menu */}
      {canShowMenu && (
        <div className="absolute right-0.5 top-0.5">
          <button
            onClick={() => setOpenMenuFor(menuOpen ? null : player.username)}
            aria-label={`Menu gracza ${player.displayName || player.username}`}
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center border-0 bg-transparent px-1 font-mono text-[15px] font-bold leading-none text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]"
          >
            ⋮
          </button>
          {menuOpen && (
            <ContextMenu
              isHost={isHost}
              isAdminOrMod={isAdminOrMod}
              isMuted={isMuted}
              onKick={onKick}
              onGlobalMute={onGlobalMute}
              onLocalMute={onLocalMute ?? (() => {})}
              onBan={onBan}
              onClose={() => setOpenMenuFor(null)}
            />
          )}
        </div>
      )}

      {/* Avatar */}
      {/* A frame's decor reaches past the avatar box, so a framed seat gets
          room above and below or the decor sits on the nick under it. */}
      <div
        className="relative shrink-0"
        style={{ filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))', marginBlock: player.frameEffect ? 14 : undefined }}
      >
        <UserAvatar username={player.username} avatarUrl={player.avatarUrl} frameEffect={player.frameEffect} size={78} />
        {isElim && (
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center rounded-full font-mono text-xl font-bold text-[var(--gg-pink)]"
            style={{ background: 'rgb(0 0 0 / 0.6)' }}
          >
            ×
          </span>
        )}
      </div>

      {/* Nick, in the player's nickname style and font, with their tag */}
      <span className="flex w-full min-w-0 max-w-full justify-center font-ui text-[15px] font-bold text-[var(--gg-ink)]">
        <PlayerName name={player.displayName || player.username} nameEffect={player.nameEffect} fontName={player.fontName} />
      </span>
      <PlayerTag title={cosmeticsFromSeat(player).title} className="justify-center" />
      {/* Centred, and "· HOST" kept whole: on the narrow Pojedynek card the
          line breaks, and it used to leave a lone dot on the first line. */}
      <span className="text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
        {isCurrentUser ? 'TY' : player.isBot ? 'BOT' : 'GRACZ'}
        {playerIsHost && <span className="whitespace-nowrap">{' · HOST'}</span>}
      </span>
      {/* A bot's "title" is its premise, a sentence, not a tag. */}
      {player.isBot && player.title && (
        <span className="max-w-full truncate font-mono text-[11px] text-[var(--gg-meta)]" title={player.title}>{player.title}</span>
      )}

      {/* State chip */}
      <span
        className={
          isElim
            ? `${TAPE} -rotate-2 bg-[var(--gg-pink)] text-white`
            : isReady
              ? `${TAPE} -rotate-2 bg-[var(--gg-lime)] text-[#141118]`
              : 'inline-flex items-center border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]'
        }
      >
        {isElim ? 'Wyeliminowany' : isReady ? 'Gotowy' : 'Czeka…'}
      </span>

      {showTeam && !player.isBot && (
        <span
          className={player.team
            ? `${TAPE} rotate-1 bg-[#B18FE0] text-[#141118]`
            : 'inline-flex items-center border-2 border-dashed border-[var(--gg-pink)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]'}
        >
          {player.team ? `Klasa ${player.team}` : 'Wybiera klasę'}
        </span>
      )}

      {showHp && !isElim && (
        <div className="w-full max-w-[120px]">
          <HpBar hp={player.hp} max={hpMax} />
        </div>
      )}
      {isMuted && (
        <span className="gg-meta flex items-center gap-1">
          <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-4" />
          Wyciszony
        </span>
      )}
    </div>
  )
}
