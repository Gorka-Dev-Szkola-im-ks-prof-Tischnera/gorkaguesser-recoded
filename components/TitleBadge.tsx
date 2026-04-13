'use client'

import { Zap, Trophy, Award, Star, Skull, Swords, Cog } from 'lucide-react'

interface TitleBadgeProps {
  name: string
  icon?: string | null
  effect?: string | null
  size?: 'sm' | 'md'
}

const BASE = 'inline-flex items-center gap-1 font-bold rounded-md select-none relative overflow-hidden'
const FONT_INHERIT = { fontFamily: 'inherit' }
const SIZE = { sm: 'text-[10px] px-1.5 py-0.5', md: 'text-xs px-2 py-0.5' }

// Lucide icons for prestige titles
const LUCIDE_SM: Record<string, React.ReactNode> = {
  Speedrunner: <Zap    className="h-2.5 w-2.5 shrink-0" />,
  Champion:    <Trophy className="h-2.5 w-2.5 shrink-0" />,
  Master:      <Award  className="h-2.5 w-2.5 shrink-0" />,
  Elite:       <Star   className="h-2.5 w-2.5 shrink-0" />,
  Toxic:       <Skull  className="h-2.5 w-2.5 shrink-0" />,
  Conqueror:   <Swords className="h-2.5 w-2.5 shrink-0" />,
  Grinder:     <Cog    className="h-2.5 w-2.5 shrink-0" />,
}
const LUCIDE_MD: Record<string, React.ReactNode> = {
  Speedrunner: <Zap    className="h-3 w-3 shrink-0" />,
  Champion:    <Trophy className="h-3 w-3 shrink-0" />,
  Master:      <Award  className="h-3 w-3 shrink-0" />,
  Elite:       <Star   className="h-3 w-3 shrink-0" />,
  Toxic:       <Skull  className="h-3 w-3 shrink-0" />,
  Conqueror:   <Swords className="h-3 w-3 shrink-0" />,
  Grinder:     <Cog    className="h-3 w-3 shrink-0" />,
}

interface TitleColors {
  bg: string
  text: string
  glowA?: string   // inner glow color
  glowB?: string   // outer glow highlight
  shineBase?: string
  shineHighlight?: string
  sparkle?: string
  sparkleGlow?: string
}

// Per-title color palette
const COLORS: Record<string, TitleColors> = {
  Pro:         { bg: '#92400e', text: '#fde68a', glowA: '#f59e0b', glowB: '#fcd34d' },
  Legend:      { bg: '#6d28d9', text: '#fff' },            // rainbow overrides bg
  'GG EZ':     { bg: '#0f766e', text: '#99f6e4' },
  Noob:        { bg: '#365314', text: '#d9f99d' },
  Speedrunner: { bg: '#713f12', text: '#fef08a', shineBase: '#92400e', shineHighlight: '#fef08a' },
  Casual:      { bg: '#44403c', text: '#d6d3d1' },
  Elite:       { bg: '#1e3a8a', text: '#bfdbfe', glowA: '#60a5fa', glowB: '#93c5fd' },
  Master:      { bg: '#3b0764', text: '#ddd6fe', glowA: '#a855f7', glowB: '#c084fc' },
  Champion:    { bg: '#7c3aed', text: '#fff' },            // rainbow overrides bg
  Toxic:       { bg: '#14532d', text: '#86efac' },
  Veteran:     { bg: '#78350f', text: '#fed7aa', shineBase: '#92400e', shineHighlight: '#fbbf24' },
  MVP:         { bg: '#78350f', text: '#fcd34d', sparkle: '#fbbf24', sparkleGlow: '#f59e0b' },
  Rookie:      { bg: '#166534', text: '#bbf7d0' },
  Grinder:     { bg: '#292524', text: '#a8a29e' },
  Wanderer:    { bg: '#1a2e05', text: '#bef264' },
  Conqueror:   { bg: '#7f1d1d', text: '#fecaca', sparkle: '#f87171', sparkleGlow: '#ef4444' },
}
const DEFAULT_COLORS: TitleColors = { bg: '#4c1d95', text: '#ede9fe', glowA: '#a78bfa', glowB: '#c4b5fd', sparkle: '#c4b5fd', sparkleGlow: '#a78bfa' }

function getColors(name: string): TitleColors {
  const c = COLORS[name] ?? DEFAULT_COLORS
  return {
    glowA:          '#a78bfa',
    glowB:          '#c4b5fd',
    shineBase:      c.bg,
    shineHighlight: c.text,
    sparkle:        c.text,
    sparkleGlow:    c.bg,
    ...c,
  }
}

export default function TitleBadge({ name, icon, effect, size = 'sm' }: TitleBadgeProps) {
  const sz = SIZE[size]
  const c = getColors(name)
  const lucideMap = size === 'md' ? LUCIDE_MD : LUCIDE_SM
  const iconEl = lucideMap[name]
    ?? (icon ? <span className={size === 'md' ? 'text-xs leading-none' : 'text-[10px] leading-none'}>{icon}</span> : null)

  if (!effect) {
    return (
      <span
        className={`${BASE} ${sz}`}
        style={{ backgroundColor: c.bg, color: c.text, ...FONT_INHERIT }}
      >
        {iconEl}{name}
      </span>
    )
  }

  if (effect === 'glow') {
    return (
      <>
        <style>{`
          @keyframes glowPulse {
            0%, 100% { box-shadow: 0 0 6px 1px var(--glow-a), 0 0 2px var(--glow-a); }
            50%       { box-shadow: 0 0 14px 4px var(--glow-a), 0 0 6px var(--glow-b); }
          }
        `}</style>
        <span
          className={`${BASE} ${sz}`}
          style={{
            backgroundColor: c.bg,
            color: c.text,
            animation: 'glowPulse 2s ease-in-out infinite',
            ['--glow-a' as string]: c.glowA,
            ['--glow-b' as string]: c.glowB,
            ...FONT_INHERIT,
          }}
        >
          {iconEl}{name}
        </span>
      </>
    )
  }

  if (effect === 'shiny') {
    return (
      <>
        <style>{`
          @keyframes shinySweep {
            0%   { background-position: -200% center; }
            100% { background-position:  200% center; }
          }
        `}</style>
        <span
          className={`${BASE} ${sz}`}
          style={{
            color: c.text,
            background: `linear-gradient(90deg, ${c.shineBase} 35%, ${c.shineHighlight} 50%, ${c.shineBase} 65%)`,
            backgroundSize: '200% auto',
            animation: 'shinySweep 2.5s linear infinite',
            ...FONT_INHERIT,
          }}
        >
          {iconEl}{name}
        </span>
      </>
    )
  }

  if (effect === 'rainbow') {
    return (
      <>
        <style>{`
          @keyframes rainbowShift {
            0%   { background-position: 0% 50%; }
            50%  { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
        `}</style>
        <span
          className={`${BASE} ${sz} text-white`}
          style={{
            background: 'linear-gradient(90deg, #f87171, #fb923c, #facc15, #4ade80, #38bdf8, #a78bfa, #f472b6, #f87171)',
            backgroundSize: '300% 300%',
            animation: 'rainbowShift 3s linear infinite',
            ...FONT_INHERIT,
          }}
        >
          {iconEl}{name}
        </span>
      </>
    )
  }

  if (effect === 'particles') {
    const dots = [
      { top: '-4px', left: '20%',  delay: '0s',   dur: '1.4s' },
      { top: '-4px', right: '20%', delay: '0.3s', dur: '1.6s' },
      { bottom: '-4px', left: '30%',  delay: '0.6s', dur: '1.5s' },
      { bottom: '-4px', right: '30%', delay: '0.9s', dur: '1.3s' },
    ]
    return (
      <>
        <style>{`
          @keyframes sparkle {
            0%, 100% { opacity: 0.2; transform: scale(0.6); }
            50%       { opacity: 1;   transform: scale(1.4); }
          }
        `}</style>
        <span
          className={`${BASE} ${sz}`}
          style={{ overflow: 'visible', backgroundColor: c.bg, color: c.text, ...FONT_INHERIT }}
        >
          {dots.map((d, i) => (
            <span
              key={i}
              className="absolute rounded-full pointer-events-none"
              style={{
                width: 5,
                height: 5,
                background: c.sparkle,
                boxShadow: `0 0 4px 1px ${c.sparkleGlow}`,
                animation: `sparkle ${d.dur} ${d.delay} ease-in-out infinite`,
                ...d,
              }}
            />
          ))}
          {iconEl}{name}
        </span>
      </>
    )
  }

  // Fallback
  return (
    <span
      className={`${BASE} ${sz}`}
      style={{ backgroundColor: c.bg, color: c.text, ...FONT_INHERIT }}
    >
      {iconEl}{name}
    </span>
  )
}
