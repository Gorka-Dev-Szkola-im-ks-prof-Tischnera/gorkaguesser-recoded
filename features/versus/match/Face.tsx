import { UserAvatar } from '@/components/UserAvatar'
import { faceOf } from '@/lib/redesign/faces'

interface FaceOf {
  username: string
  avatarUrl?: string | null
  frameEffect?: string | null
}

/** A frame is drawn around its face and makes it half as wide again. */
const TIGHT = 0.78

/**
 * The round face of a player: with the frame they wear, or in the plain ring of the place it stands in. The name is always next to it, so it
 * says nothing by itself. `tight`: a row or a line of words is right next to it, so a frame has to stay inside `size`.
 */
export function Face({ p, size, tight }: { p: FaceOf; size: number; tight?: boolean }) {
  if (p.frameEffect) return <span aria-hidden className="wp8-worn" style={{ width: size, height: size }}><UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={tight ? Math.round(size * TIGHT) : size} /></span>
  return <span aria-hidden className="rav" style={{ width: size, height: size, backgroundImage: `url("${faceOf(p.avatarUrl, p.username)}")` }} />
}
