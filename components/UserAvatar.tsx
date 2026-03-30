'use client'

import Image from 'next/image'

interface UserAvatarProps {
  avatarUrl?: string | null
  username: string
  size?: number
  frameImageUrl?: string | null
  particleColor?: string | null
  particleImageUrl?: string | null
  className?: string
}

function seededRand(seed: number) {
  const x = Math.sin(seed + 1) * 10000
  return x - Math.floor(x)
}

const FRAME_SCALE = 1.3 // frame is 1.3× the avatar size

function FrameParticles({ color, particleImageUrl, avatarSize, framePad }: {
  color: string
  particleImageUrl?: string | null
  avatarSize: number
  framePad: number
}) {
  const count = 8
  const radius = avatarSize / 2 + framePad + 4

  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * 2 * Math.PI
        // Position relative to avatar center (which is at avatarSize/2 from top-left of the div)
        const cx = avatarSize / 2 + radius * Math.cos(angle) - 4
        const cy = avatarSize / 2 + radius * Math.sin(angle) - 4
        const delay = `${(i * 0.25).toFixed(2)}s`
        const dur = `${(1.5 + seededRand(i * 7) * 1.5).toFixed(2)}s`

        return (
          <div
            key={i}
            className="absolute rounded-full pointer-events-none"
            style={{
              left: cx,
              top: cy,
              width: 7,
              height: 7,
              backgroundColor: particleImageUrl ? 'transparent' : color,
              backgroundImage: particleImageUrl ? `url(${particleImageUrl})` : undefined,
              backgroundSize: 'cover',
              animation: `particlePulse ${dur} ${delay} ease-in-out infinite`,
              boxShadow: !particleImageUrl ? `0 0 6px 2px ${color}` : undefined,
              zIndex: 20,
            }}
          />
        )
      })}
      <style>{`
        @keyframes particlePulse {
          0%, 100% { opacity: 0.25; transform: scale(0.6); }
          50% { opacity: 1; transform: scale(1.3); }
        }
      `}</style>
    </>
  )
}

export function UserAvatar({
  avatarUrl,
  username,
  size = 36,
  frameImageUrl,
  particleColor,
  particleImageUrl,
  className = '',
}: UserAvatarProps) {
  const framePad = frameImageUrl ? Math.round(size * (FRAME_SCALE - 1) / 2) : 0
  const frameSize = size + framePad * 2

  return (
    // Container stays exactly `size × size` — overflow visible so frame/particles extend outward
    <div
      style={{ width: size, height: size, overflow: 'visible' }}
      className={`relative flex-shrink-0 ${className}`}
    >
      {/* Avatar — fills the full container, never shrunk */}
      <div className="absolute inset-0 rounded-full bg-slate-700 overflow-hidden flex items-center justify-center">
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={username}
            width={size}
            height={size}
            className="object-cover w-full h-full"
            unoptimized
          />
        ) : (
          <span className="font-bold text-slate-300 select-none" style={{ fontSize: size * 0.38 }}>
            {username?.[0]?.toUpperCase() ?? '?'}
          </span>
        )}
      </div>

      {/* Frame — 1.3× the avatar size, centred, extends outward without covering the pfp */}
      {frameImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={frameImageUrl}
          alt="frame"
          className="absolute pointer-events-none object-contain"
          style={{
            top: -framePad,
            left: -framePad,
            width: frameSize,
            height: frameSize,
            zIndex: 10,
          }}
        />
      )}

      {/* Particles — orbit just outside the frame */}
      {(particleColor || particleImageUrl) && frameImageUrl && (
        <FrameParticles
          color={particleColor ?? '#a78bfa'}
          particleImageUrl={particleImageUrl}
          avatarSize={size}
          framePad={framePad}
        />
      )}
    </div>
  )
}
