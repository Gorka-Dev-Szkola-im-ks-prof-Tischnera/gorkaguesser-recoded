'use client'

import Image from 'next/image'

interface UserAvatarProps {
  avatarUrl?: string | null
  username: string
  size?: number
  frameEffect?: string | null
  className?: string
}

// ── Frame ring backgrounds ────────────────────────────────────────────────────
const RING_BG: Record<string, string> = {
  plain:   '#475569',
  silver:  'linear-gradient(135deg, #64748b 0%, #e2e8f0 40%, #94a3b8 60%, #cbd5e1 100%)',
  gold:    'linear-gradient(135deg, #92400e 0%, #fbbf24 40%, #fde68a 60%, #f59e0b 100%)',
  diamond: 'conic-gradient(from 0deg, #67e8f9, #a5f3fc, #f0fdff, #38bdf8, #67e8f9)',
  rainbow: 'conic-gradient(from 0deg, #ff0000, #ff8c00, #ffff00, #00ff80, #0088ff, #8800ff, #ff0000)',
  fire:    'conic-gradient(from -50deg, #431407, #ea580c, #fbbf24, #ea580c, #431407)',
  ice:     'linear-gradient(135deg, #bfdbfe 0%, #f0f9ff 40%, #e0f2fe 60%, #93c5fd 100%)',
  energy:  'conic-gradient(from 0deg, #4c1d95, #c084fc, #f0abfc, #c084fc, #4c1d95)',
  cosmic:  'conic-gradient(from 0deg, #1e1b4b, #6366f1, #a78bfa, #c7d2fe, #6366f1, #1e1b4b)',
  neon:    'linear-gradient(135deg, #14532d 0%, #22c55e 40%, #86efac 60%, #4ade80 100%)',

  // ── Season "Lato 2026" frames ────────────────────────────────────────────
  aurora:        'conic-gradient(from 0deg, #042f2e, #14b8a6, #34d399, #a7f3d0, #818cf8, #14b8a6, #042f2e)',
  nebula:        'conic-gradient(from 0deg, #2e1065, #7c3aed, #db2777, #6366f1, #a78bfa, #2e1065)',
  starfield:     'conic-gradient(from 0deg, #020617, #1e293b, #475569, #cbd5e1, #1e293b, #020617)',
  emerald_glow:  'linear-gradient(135deg, #064e3b 0%, #10b981 40%, #6ee7b7 60%, #34d399 100%)',
  crimson_flare: 'conic-gradient(from -40deg, #450a0a, #dc2626, #f97316, #fbbf24, #dc2626, #450a0a)',
  gold_lux:      'linear-gradient(135deg, #78350f 0%, #f59e0b 35%, #fef08a 55%, #fbbf24 100%)',
  frost:         'linear-gradient(135deg, #1e3a8a 0%, #60a5fa 40%, #e0f2fe 60%, #93c5fd 100%)',
  void:          'conic-gradient(from 0deg, #020617, #4c1d95, #7c3aed, #1e1b4b, #020617)',
  prism:         'conic-gradient(from 0deg, #f43f5e, #f59e0b, #facc15, #22c55e, #06b6d4, #6366f1, #a855f7, #f43f5e)',
  solar:         'conic-gradient(from 0deg, #7c2d12, #ea580c, #f59e0b, #fde047, #f59e0b, #7c2d12)',
}

// Conic effects that should spin
const SPIN = new Set(['diamond', 'rainbow', 'energy', 'cosmic', 'aurora', 'nebula', 'starfield', 'crimson_flare', 'void', 'prism', 'solar'])
// Linear effects that pulse in opacity
const PULSE = new Set(['plain', 'silver', 'gold', 'fire', 'ice', 'neon', 'emerald_glow', 'gold_lux', 'frost'])
// Effects that emit floating, twinkling star particles around the ring
const STARS = new Set(['nebula', 'starfield', 'void', 'solar'])

// Outer glow via box-shadow on the container
const GLOW: Record<string, string> = {
  plain:   '0 0 4px 1px rgba(100,116,139,0.4)',
  silver:  '0 0 8px 2px rgba(148,163,184,0.4)',
  gold:    '0 0 12px 4px rgba(251,191,36,0.45)',
  diamond: '0 0 12px 4px rgba(103,232,249,0.55)',
  rainbow: '0 0 14px 5px rgba(167,139,250,0.35)',
  fire:    '0 0 14px 5px rgba(234,88,12,0.55)',
  ice:     '0 0 10px 3px rgba(147,197,253,0.5)',
  energy:  '0 0 14px 5px rgba(192,132,252,0.55)',
  cosmic:  '0 0 14px 5px rgba(129,140,248,0.5)',
  neon:    '0 0 16px 6px rgba(74,222,128,0.65)',

  aurora:        '0 0 14px 5px rgba(45,212,191,0.5)',
  nebula:        '0 0 16px 5px rgba(168,85,247,0.55)',
  starfield:     '0 0 14px 4px rgba(148,163,184,0.5)',
  emerald_glow:  '0 0 16px 5px rgba(16,185,129,0.6)',
  crimson_flare: '0 0 16px 6px rgba(249,115,22,0.55)',
  gold_lux:      '0 0 16px 5px rgba(245,158,11,0.55)',
  frost:         '0 0 14px 5px rgba(96,165,250,0.55)',
  void:          '0 0 16px 6px rgba(124,58,237,0.55)',
  prism:         '0 0 16px 6px rgba(168,85,247,0.45)',
  solar:         '0 0 18px 6px rgba(245,158,11,0.6)',
}

function FireParticles({ size }: { size: number }) {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (130 + (i / 7) * 220) * (Math.PI / 180)
        const r = size / 2 + 5
        const x = size / 2 + r * Math.cos(angle)
        const y = size / 2 + r * Math.sin(angle)
        const ps = 5 + (i % 3) * 2
        return (
          <div
            key={i}
            className="absolute pointer-events-none rounded-full"
            style={{
              left: x - ps / 2,
              top: y - ps / 2,
              width: ps,
              height: ps,
              background: 'radial-gradient(circle, #fde68a, #f97316)',
              boxShadow: '0 0 4px 2px rgba(249,115,22,0.6)',
              animation: `ggFireRise ${(1.2 + (i % 4) * 0.35).toFixed(2)}s ${(i * 0.22).toFixed(2)}s ease-in infinite`,
              zIndex: 15,
            }}
          />
        )
      })}
    </>
  )
}

function StarParticles({ size }: { size: number }) {
  return (
    <>
      {Array.from({ length: 7 }).map((_, i) => {
        const angle = (i / 7) * 360 * (Math.PI / 180)
        const r = size / 2 + 4
        const x = size / 2 + r * Math.cos(angle)
        const y = size / 2 + r * Math.sin(angle)
        const ps = 2 + (i % 3)
        return (
          <div
            key={i}
            className="absolute pointer-events-none rounded-full"
            style={{
              left: x - ps / 2,
              top: y - ps / 2,
              width: ps,
              height: ps,
              background: '#fff',
              boxShadow: '0 0 4px 1px rgba(255,255,255,0.9)',
              animation: `ggStarTwinkle ${(1.6 + (i % 4) * 0.4).toFixed(2)}s ${(i * 0.27).toFixed(2)}s ease-in-out infinite`,
              zIndex: 15,
            }}
          />
        )
      })}
    </>
  )
}

export function UserAvatar({
  avatarUrl,
  username,
  size = 36,
  frameEffect,
  className = '',
}: UserAvatarProps) {
  const hasFrame = !!frameEffect && !!RING_BG[frameEffect]
  const rw = hasFrame ? Math.max(2, Math.round(size * 0.042)) : 0
  const isSpin = hasFrame && SPIN.has(frameEffect!)
  const isPulse = hasFrame && PULSE.has(frameEffect!)
  const spinDuration = frameEffect === 'rainbow' ? '4s' : '6s'
  const pulseDuration = frameEffect === 'neon' ? '1.5s' : '2.5s'

  return (
    <div
      style={{
        width: size,
        height: size,
        overflow: 'visible',
        boxShadow: hasFrame ? GLOW[frameEffect!] : undefined,
        borderRadius: '50%',
      }}
      className={`relative flex-shrink-0 ${className}`}
    >
      {/* Keyframes — injected once per render (idempotent since CSS text is identical) */}
      <style>{`
        @keyframes ggFrameSpin  { from { transform: rotate(0deg)   } to { transform: rotate(360deg) } }
        @keyframes ggFramePulse { 0%,100% { opacity: 0.7 } 50% { opacity: 1 } }
        @keyframes ggFireRise   { 0% { transform: translateY(0) scale(1); opacity: 0.9 } 100% { transform: translateY(-20px) scale(0.05); opacity: 0 } }
        @keyframes ggStarTwinkle { 0%,100% { transform: scale(0.4); opacity: 0.25 } 50% { transform: scale(1); opacity: 1 } }
      `}</style>

      {/* Avatar */}
      <div className="absolute inset-0 rounded-full bg-slate-900 overflow-hidden flex items-center justify-center">
        {avatarUrl ? (
          <>
            {/* Blurred fill — hides dark bars when the image is not square */}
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

      {/* CSS ring — extends outward, never covers the avatar */}
      {hasFrame && (
        <div
          className="absolute pointer-events-none"
          style={{
            inset: -rw,
            borderRadius: '50%',
            padding: rw,
            background: RING_BG[frameEffect!],
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
            animation: isSpin
              ? `ggFrameSpin ${spinDuration} linear infinite`
              : isPulse
              ? `ggFramePulse ${pulseDuration} ease-in-out infinite`
              : undefined,
            zIndex: 10,
          }}
        />
      )}

      {/* Fire particles — float upward around the avatar */}
      {frameEffect === 'fire' && <FireParticles size={size} />}

      {/* Twinkling stars — orbit the ring for cosmic season frames */}
      {hasFrame && STARS.has(frameEffect!) && <StarParticles size={size} />}
    </div>
  )
}
