import { UserAvatar } from '@/components/UserAvatar'
import { faceOf } from '@/lib/redesign/faces'

/** An avatar in its frame, or in the ink ring of the design when there is none. A frame is half as wide again as the avatar in it. */
export function Portrait({ avatarUrl, username, frameEffect, size, label, className = '' }: {
  avatarUrl: string | null
  username: string
  frameEffect: string | null
  /** px, frame included */
  size: number
  /** read out instead of the picture; decoration when left out */
  label?: string
  className?: string
}) {
  return (
    <div className={`hav ${className} ${frameEffect ? 'framed' : ''}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} style={{ width: size, height: size }}>
      {frameEffect
        ? <UserAvatar avatarUrl={avatarUrl} username={username} size={Math.round(size / 1.5)} frameEffect={frameEffect} />
        : <span className="face" style={{ backgroundImage: `url(${JSON.stringify(faceOf(avatarUrl, username))})` }} />}
    </div>
  )
}
