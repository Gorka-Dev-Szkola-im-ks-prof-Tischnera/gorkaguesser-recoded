'use client'

import type { CSSProperties } from 'react'
import { Zap, Trophy, Award, Star, Skull, Swords, Cog } from 'lucide-react'
import { clampTitle, isTagStyle, type TagStyleId } from '@/components/tags/tagStyles'
import { SEASON_FONT_FACES } from '@/lib/shopFontFaces'
import './tags/tags.css'

/* The 12-character rule and the list of tag styles are plain exports of
   components/tags/tagStyles.ts. Import them from there, not from this
   'use client' file, so server code (API routes, seeds) gets real functions. */

interface TitleBadgeProps {
  name: string
  icon?: string | null
  effect?: string | null
  size?: 'sm' | 'md'
}

const BASE = 'inline-flex items-center gap-1 font-bold rounded-md select-none relative overflow-hidden'
const FONT_INHERIT = { fontFamily: 'inherit' }
// 11 px is the floor for a label anywhere in the app; season tags (tags.css) are 11 too.
const SIZE = { sm: 'text-[11px] px-1.5 py-0.5', md: 'text-xs px-2 py-0.5' }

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

/* ── Season tags (components/tags) ─────────────────────────────────────────
   One line, never wrapping, at most TITLE_MAX_CHARS characters on show; the
   full title rides in `title` for a pointer and in an sr-only copy for a
   screen reader, since the visible text may be cut. All motion is CSS in
   tags.css and stops under reduced motion on a complete still picture. */

/** Tags that set their own face: the hand for chalk, the pixel for pixel. */
const TAG_FONT: Partial<Record<TagStyleId, string>> = {
  kreda: SEASON_FONT_FACES.Caveat.variable,
  pixel: SEASON_FONT_FACES.Silkscreen.variable,
}

function SeasonTag({ name, tag, iconEl, size }: {
  name: string
  tag: TagStyleId
  iconEl: React.ReactNode
  size: 'sm' | 'md'
}) {
  const text = clampTitle(name)
  const cls = ['gg-tag', `gg-tag--${tag}`, `gg-tag--${size}`, TAG_FONT[tag]].filter(Boolean).join(' ')
  return (
    <span className={cls} title={name.trim()}>
      <span className="sr-only">{name}</span>
      {iconEl && <span className="gg-tag__icon" aria-hidden>{iconEl}</span>}
      {tag === 'fala' ? (
        <span className="gg-tag__text gg-tag__wave" aria-hidden>
          {Array.from(text).map((ch, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties}>{ch === ' ' ? ' ' : ch}</span>
          ))}
        </span>
      ) : (
        <span className="gg-tag__text" data-text={text} aria-hidden>{text}</span>
      )}
    </span>
  )
}

export default function TitleBadge({ name, icon, effect, size = 'sm' }: TitleBadgeProps) {
  const sz = SIZE[size]
  const c = getColors(name)
  const lucideMap = size === 'md' ? LUCIDE_MD : LUCIDE_SM
  const iconEl = lucideMap[name]
    ?? (icon ? <span className={size === 'md' ? 'text-xs leading-none' : 'text-[11px] leading-none'}>{icon}</span> : null)

  if (isTagStyle(effect)) {
    return <SeasonTag name={name} tag={effect} iconEl={iconEl} size={size} />
  }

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
      <span
        className={`${BASE} ${sz}`}
        style={{
          backgroundColor: c.bg,
          color: c.text,
          animation: 'ggtitleglow 2s ease-in-out infinite',
          ['--glow-a' as string]: c.glowA,
          ['--glow-b' as string]: c.glowB,
          ...FONT_INHERIT,
        }}
      >
        {iconEl}{name}
      </span>
    )
  }

  if (effect === 'shiny') {
    return (
      <span
        className={`${BASE} ${sz}`}
        style={{
          color: c.text,
          background: `linear-gradient(90deg, ${c.shineBase} 35%, ${c.shineHighlight} 50%, ${c.shineBase} 65%)`,
          backgroundSize: '200% auto',
          animation: 'ggtitleshine 2.5s linear infinite',
          ...FONT_INHERIT,
        }}
      >
        {iconEl}{name}
      </span>
    )
  }

  if (effect === 'rainbow') {
    return (
      <span
        className={`${BASE} ${sz} text-white`}
        style={{
          background: 'linear-gradient(90deg, #f87171, #fb923c, #facc15, #4ade80, #38bdf8, #a78bfa, #f472b6, #f87171)',
          backgroundSize: '300% 300%',
          animation: 'ggtitlerainbow 3s linear infinite',
          ...FONT_INHERIT,
        }}
      >
        {iconEl}{name}
      </span>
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
              animation: `ggtitlesparkle ${d.dur} ${d.delay} ease-in-out infinite`,
              ...d,
            }}
          />
        ))}
        {iconEl}{name}
      </span>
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
