'use client'

import Image from 'next/image'
import { FRAMES, FrameDecor } from '@/components/avatarFrames'

interface UserAvatarProps {
  avatarUrl?: string | null
  username: string
  size?: number
  frameEffect?: string | null
  className?: string
}

/**
 * A player's portrait, wearing whichever frame they have equipped.
 *
 * The ring's paint, glow, motion and thickness all come from the frame
 * registry in `components/avatarFrames.tsx`; so does the decor drawn around
 * it. This file only assembles them, which is why adding a frame no longer
 * means editing four hand-kept `Set`s and two colour maps here.
 */
export function UserAvatar({
  avatarUrl,
  username,
  size = 36,
  frameEffect,
  className = '',
}: UserAvatarProps) {
  const spec = frameEffect ? FRAMES[frameEffect] : undefined
  // A ring under 2 px reads as a smudge, so it never goes thinner than that.
  const rw = spec ? Math.max(2, Math.round(size * (spec.weight ?? 0.042))) : 0

  return (
    <div
      style={{
        width: size,
        height: size,
        overflow: 'visible',
        boxShadow: spec?.glow,
        borderRadius: '50%',
      }}
      className={`relative flex-shrink-0 ${className}`}
    >
      {/* Portrait */}
      <div className="absolute inset-0 rounded-full bg-slate-900 overflow-hidden flex items-center justify-center">
        {avatarUrl ? (
          <>
            {/* Blurred fill — hides dark bars when the image is not square */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarUrl}
              alt=""
              aria-hidden
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-md brightness-50"
            />
            <Image
              src={avatarUrl}
              alt={username}
              width={size}
              height={size}
              className="relative object-contain w-full h-full"
              unoptimized
            />
          </>
        ) : (
          <span className="font-bold text-slate-300 select-none" style={{ fontSize: size * 0.38 }}>
            {username?.[0]?.toUpperCase() ?? '?'}
          </span>
        )}
      </div>

      {spec && (
        <>
          {/* The band. Masked to a ring so it grows outward and never crops the
              portrait, which is why this is a padded box with an xor mask
              rather than a border. */}
          <div
            className="absolute pointer-events-none"
            style={{
              inset: -rw,
              borderRadius: '50%',
              padding: rw,
              background: spec.ring,
              WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
              animation: spec.spin
                ? `ggframespin ${spec.spin}s linear infinite`
                : spec.pulse
                ? `ggframepulse ${spec.pulse}s ease-in-out infinite`
                : undefined,
              zIndex: 10,
            }}
          />
          {/* A hairline between band and photo. Without it a bright ring bleeds
              into a bright avatar and the frame loses its edge. */}
          <span
            aria-hidden
            className="absolute inset-0 pointer-events-none rounded-full"
            style={{ boxShadow: 'inset 0 0 0 1px rgb(2 6 23 / 0.55)', zIndex: 11 }}
          />
          {frameEffect && <FrameDecor effect={frameEffect} size={size} />}
        </>
      )}
    </div>
  )
}
