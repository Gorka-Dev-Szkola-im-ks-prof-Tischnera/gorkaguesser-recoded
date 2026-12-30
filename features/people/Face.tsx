import { UserAvatar } from '@/components/UserAvatar'
import { getProfileCover, START_COVER } from '@/lib/redesign/profileCovers'
import type { PlayerChipData } from '@/lib/playerCosmetics'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'

const DOT: Record<VisibleStatus, string> = { game: 'game', lobby: 'lobby', online: '', offline: 'off' }

/**
 * The portrait in a row: in the frame its owner wears, or in a plain ink ring. A frame is drawn a quarter wider than the picture,
 * so the picture inside it is smaller and the two take the same room. `status` adds the dot: the words next to it have to say the same.
 * `ground` puts a strip of the player's theme behind it.
 */
export function Face({ who, size = 44, status, ground = false }: { who: PlayerChipData; size?: number; status?: VisibleStatus; ground?: boolean }) {
  const frame = who.cosmetics?.frameEffect
  const cover = ground ? getProfileCover(who.cosmetics?.themeName) : START_COVER
  return (
    <span aria-hidden className="wp9-face">
      {cover !== START_COVER && <span className="calm wp9-ground"><i className={`thbg thb-${cover.id}`} /></span>}
      <span className={`rav ${frame ? 'wp9-framed' : ''}`} style={{ width: size, height: size }}>
        <UserAvatar avatarUrl={who.avatarUrl} username={who.username} frameEffect={frame} size={frame ? Math.round(size * 0.82) : size} />
        {status && <i className={`st ${DOT[status]}`} />}
      </span>
    </span>
  )
}
