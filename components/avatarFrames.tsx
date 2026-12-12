'use client'

import { useId } from 'react'
import {
  FRAME_VIEWBOX, C, R, ORIGIN, SELF, xy, at, spoke, arc, sparkle, tongue, jag,
} from './frames/geometry'
import type { DecorProps } from './frames/sticker'
import { Hoop, Flask, Globe, Compass, Microscope, Keycaps, Headphones, Palette } from './frames/schoolA'
import { Bell, Plane, Pencil, Magnet, Chalkboard, Clock, Backpack, Certificate } from './frames/schoolB'
import { Icicles, Chain, Raincloud, Prism } from './frames/splits'
import './frames/frames.css'

/* ───────────────────────────────────────────────────────────────────────────
   Avatar frames: the ring, its glow, and the thing that happens around it.

   Every frame used to be the same object — a spinning gradient ring, and on
   four of them a scatter of identical round white dots. A solar frame and a
   void frame differed by hue and nothing else. Here each effect draws its own
   subject instead: the sun throws tapered rays, ice grows crystal shards,
   the void pulls tendrils inward, a prism fans light out, a phoenix beats
   wings. The ring is the setting, the decor is the character.

   Geometry is one 150×150 viewBox with the avatar as the circle at (75, 75)
   r = 50, so the same numbers work at 28 px in a leaderboard row and at 160 px
   on a profile page — everything scales with the box instead of being
   recomputed per size like the old pixel-space particles were.

   Motion is CSS only (`gg-fx-*`: the original set in app/globals.css, the
   season "Plan lekcji" set in components/frames/frames.css). That is
   deliberate: the global `prefers-reduced-motion` block and the in-app
   "mniej ruchu" switch both collapse CSS animations, so neither needs to know
   this file exists.

   How a frame is wired, end to end:
     ShopItem.frameEffect (a string key, set in prisma/shopSeed.ts, the season
     seed or the admin cosmetics form)
       -> FRAMES[key] below: ring paint, glow, tint, spin, and a `decor` kind
          (components/UserAvatar.tsx paints the ring and glow from it)
       -> DECOR[decor] near the end of this file: the SVG renderer that
          FrameDecor mounts around the avatar
       -> `gg-fx-*` keyframes (app/globals.css for the original frames,
          components/frames/frames.css for new ones) that animate it.
   New renderers live in components/frames/ (schoolA/schoolB: the sixteen
   school objects, splits: the four frames that used to share a renderer
   with a shop frame), with the shared geometry in frames/geometry.ts.
   An unknown key renders no frame rather than crashing. To add a frame: add
   the FRAMES entry, a new DecorKind with its renderer if no existing one
   fits, the keyframes, and the shop/season row. AGENTS.md has the rule every
   new frame must follow (its own subject, not a recoloured copy).
   ─────────────────────────────────────────────────────────────────────────── */

// ── Geometry ────────────────────────────────────────────────────────────────
// One 150×150 viewBox, avatar circle at (75, 75) r = 50. The helpers live in
// components/frames/geometry.ts so the season renderers share them.

export { FRAME_VIEWBOX }

// ── The registry ────────────────────────────────────────────────────────────

export type DecorKind =
  | 'sheen' | 'glints' | 'facets' | 'beams' | 'flames' | 'crystals' | 'bolts'
  | 'orbit' | 'tube' | 'ribbons' | 'dust' | 'sparks' | 'leaves' | 'embers'
  | 'tendrils' | 'rays' | 'petals' | 'cracks' | 'waves' | 'runes' | 'quantum'
  | 'wings' | 'crown' | 'corona'
  // Split off a shop frame that drew the same thing (frost, gold_lux, storm, prism)
  | 'icicles' | 'chain' | 'raincloud' | 'prism'
  // Season "Plan lekcji": school objects
  | 'hoop' | 'flask' | 'globe' | 'compass' | 'microscope' | 'keycaps' | 'headphones' | 'palette'
  | 'bell' | 'plane' | 'pencil' | 'magnet' | 'chalkboard' | 'clock' | 'backpack' | 'certificate'

export interface FrameSpec {
  /** Paint of the ring band itself. */
  ring: string
  /** Outer bloom, as a `box-shadow` value on the avatar box. */
  glow: string
  /** The decor's two colours: bright first, deep second. */
  tint: readonly [string, string]
  /** Seconds for one full ring rotation. Omit for a still ring. */
  spin?: number
  /** Seconds for one opacity breath of the ring. Omit for none. */
  pulse?: number
  /** Ring thickness as a fraction of the avatar's diameter. */
  weight?: number
  /** What is drawn around the ring. */
  decor?: DecorKind
}

export const FRAMES: Record<string, FrameSpec> = {
  // ── Shop frames ───────────────────────────────────────────────────────────
  plain: {
    ring: 'linear-gradient(135deg, #334155 0%, #64748b 50%, #334155 100%)',
    glow: '0 0 5px 1px rgba(100,116,139,0.45)',
    tint: ['#cbd5e1', '#475569'],
    pulse: 3.2,
  },
  silver: {
    ring: 'linear-gradient(135deg, #475569 0%, #e2e8f0 38%, #94a3b8 58%, #f1f5f9 78%, #64748b 100%)',
    glow: '0 0 9px 2px rgba(203,213,225,0.45)',
    tint: ['#f8fafc', '#94a3b8'],
    pulse: 3,
    decor: 'sheen',
  },
  gold: {
    ring: 'linear-gradient(135deg, #78350f 0%, #fbbf24 38%, #fef3c7 56%, #f59e0b 100%)',
    glow: '0 0 13px 4px rgba(251,191,36,0.5)',
    tint: ['#fef3c7', '#d97706'],
    pulse: 2.6,
    decor: 'glints',
  },
  diamond: {
    ring: 'conic-gradient(from 0deg, #0891b2, #67e8f9, #f0fdff, #38bdf8, #a5f3fc, #0891b2)',
    glow: '0 0 14px 4px rgba(103,232,249,0.6)',
    tint: ['#f0fdff', '#22d3ee'],
    spin: 7,
    decor: 'facets',
  },
  rainbow: {
    ring: 'conic-gradient(from 0deg, #ff0000, #ff8c00, #ffff00, #00ff80, #0088ff, #8800ff, #ff0000)',
    glow: '0 0 15px 5px rgba(167,139,250,0.4)',
    tint: ['#ffffff', '#a855f7'],
    spin: 4,
    decor: 'beams',
  },
  fire: {
    ring: 'conic-gradient(from -50deg, #431407, #ea580c, #fbbf24, #fde68a, #ea580c, #431407)',
    glow: '0 0 16px 5px rgba(234,88,12,0.6)',
    tint: ['#fde68a', '#ea580c'],
    spin: 9,
    decor: 'flames',
  },
  ice: {
    ring: 'linear-gradient(135deg, #1d4ed8 0%, #bfdbfe 36%, #f0f9ff 56%, #93c5fd 100%)',
    glow: '0 0 12px 3px rgba(147,197,253,0.55)',
    tint: ['#f0f9ff', '#60a5fa'],
    pulse: 3.4,
    decor: 'crystals',
  },
  energy: {
    ring: 'conic-gradient(from 0deg, #4c1d95, #c084fc, #f0abfc, #ede9fe, #c084fc, #4c1d95)',
    glow: '0 0 15px 5px rgba(192,132,252,0.6)',
    tint: ['#f5d0fe', '#a855f7'],
    spin: 5,
    decor: 'bolts',
  },
  cosmic: {
    ring: 'conic-gradient(from 0deg, #1e1b4b, #6366f1, #a78bfa, #c7d2fe, #6366f1, #1e1b4b)',
    glow: '0 0 15px 5px rgba(129,140,248,0.55)',
    tint: ['#c7d2fe', '#6366f1'],
    spin: 8,
    decor: 'orbit',
  },
  neon: {
    ring: 'linear-gradient(135deg, #14532d 0%, #22c55e 38%, #bbf7d0 58%, #4ade80 100%)',
    glow: '0 0 18px 6px rgba(74,222,128,0.7)',
    tint: ['#bbf7d0', '#22c55e'],
    pulse: 1.5,
    decor: 'tube',
  },

  // ── Season "2026/2027", levels 1–50 ───────────────────────────────────────
  aurora: {
    ring: 'conic-gradient(from 0deg, #042f2e, #14b8a6, #34d399, #a7f3d0, #818cf8, #14b8a6, #042f2e)',
    glow: '0 0 15px 5px rgba(45,212,191,0.5)',
    tint: ['#a7f3d0', '#14b8a6'],
    spin: 11,
    decor: 'ribbons',
  },
  emerald_glow: {
    ring: 'linear-gradient(135deg, #064e3b 0%, #10b981 38%, #a7f3d0 58%, #34d399 100%)',
    glow: '0 0 16px 5px rgba(16,185,129,0.6)',
    tint: ['#bbf7d0', '#059669'],
    pulse: 3,
    decor: 'leaves',
  },
  frost: {
    ring: 'linear-gradient(135deg, #172554 0%, #60a5fa 36%, #eff6ff 56%, #93c5fd 100%)',
    glow: '0 0 16px 5px rgba(96,165,250,0.6)',
    tint: ['#eff6ff', '#3b82f6'],
    pulse: 3.6,
    weight: 0.046,
    /* Used to be 'crystals', the shop's ice frame drawn twice. */
    decor: 'icicles',
  },
  starfield: {
    ring: 'conic-gradient(from 0deg, #020617, #1e293b, #64748b, #e2e8f0, #475569, #020617)',
    glow: '0 0 15px 4px rgba(148,163,184,0.5)',
    tint: ['#ffffff', '#94a3b8'],
    spin: 14,
    decor: 'sparks',
  },
  gold_lux: {
    ring: 'linear-gradient(135deg, #451a03 0%, #f59e0b 32%, #fffbeb 54%, #fbbf24 76%, #78350f 100%)',
    glow: '0 0 17px 5px rgba(245,158,11,0.6)',
    tint: ['#fffbeb', '#f59e0b'],
    pulse: 2.4,
    weight: 0.05,
    /* Used to be 'glints', the shop's gold frame drawn twice. */
    decor: 'chain',
  },
  crimson_flare: {
    ring: 'conic-gradient(from -40deg, #450a0a, #dc2626, #f97316, #fbbf24, #dc2626, #450a0a)',
    glow: '0 0 17px 6px rgba(249,115,22,0.6)',
    tint: ['#fbbf24', '#dc2626'],
    spin: 6,
    decor: 'embers',
  },
  nebula: {
    ring: 'conic-gradient(from 0deg, #2e1065, #7c3aed, #db2777, #6366f1, #a78bfa, #2e1065)',
    glow: '0 0 17px 5px rgba(168,85,247,0.6)',
    tint: ['#f0abfc', '#7c3aed'],
    spin: 12,
    decor: 'dust',
  },
  void: {
    ring: 'conic-gradient(from 0deg, #020617, #1e1b4b, #4c1d95, #7c3aed, #1e1b4b, #020617)',
    glow: '0 0 18px 6px rgba(124,58,237,0.6)',
    tint: ['#c4b5fd', '#4c1d95'],
    spin: 10,
    weight: 0.048,
    decor: 'tendrils',
  },
  prism: {
    ring: 'conic-gradient(from 0deg, #f43f5e, #f59e0b, #facc15, #22c55e, #06b6d4, #6366f1, #a855f7, #f43f5e)',
    glow: '0 0 18px 6px rgba(168,85,247,0.5)',
    tint: ['#ffffff', '#a855f7'],
    spin: 5.5,
    weight: 0.05,
    /* Used to be 'beams', the shop's rainbow frame drawn twice. */
    decor: 'prism',
  },
  solar: {
    ring: 'conic-gradient(from 0deg, #7c2d12, #ea580c, #f59e0b, #fde047, #fffbeb, #f59e0b, #7c2d12)',
    glow: '0 0 20px 7px rgba(245,158,11,0.65)',
    tint: ['#fde047', '#f97316'],
    spin: 16,
    weight: 0.05,
    decor: 'rays',
  },

  // ── Season "2026/2027", levels 51–100 ─────────────────────────────────────
  tide: {
    ring: 'conic-gradient(from 0deg, #082f49, #0ea5e9, #7dd3fc, #e0f2fe, #38bdf8, #082f49)',
    glow: '0 0 16px 5px rgba(56,189,248,0.55)',
    tint: ['#e0f2fe', '#0284c7'],
    spin: 13,
    decor: 'waves',
  },
  storm: {
    ring: 'conic-gradient(from 0deg, #0f172a, #334155, #64748b, #facc15, #475569, #0f172a)',
    glow: '0 0 18px 6px rgba(250,204,21,0.5)',
    tint: ['#fef08a', '#38bdf8'],
    spin: 9,
    /* Used to be 'bolts', the shop's energy frame drawn twice. */
    decor: 'raincloud',
  },
  bloom: {
    ring: 'conic-gradient(from 0deg, #500724, #db2777, #f9a8d4, #fce7f3, #f472b6, #500724)',
    glow: '0 0 16px 5px rgba(244,114,182,0.55)',
    tint: ['#fce7f3', '#ec4899'],
    spin: 15,
    decor: 'petals',
  },
  magma: {
    ring: 'conic-gradient(from 0deg, #0c0a09, #7c2d12, #ea580c, #fb923c, #431407, #0c0a09)',
    glow: '0 0 19px 6px rgba(234,88,12,0.65)',
    tint: ['#fdba74', '#dc2626'],
    spin: 18,
    weight: 0.05,
    decor: 'cracks',
  },
  runic: {
    ring: 'conic-gradient(from 0deg, #1c1917, #57534e, #a8a29e, #22d3ee, #78716c, #1c1917)',
    glow: '0 0 18px 6px rgba(34,211,238,0.55)',
    tint: ['#a5f3fc', '#0891b2'],
    spin: 20,
    weight: 0.048,
    decor: 'runes',
  },
  quantum: {
    ring: 'conic-gradient(from 0deg, #042f2e, #06b6d4, #a5f3fc, #34d399, #22d3ee, #042f2e)',
    glow: '0 0 19px 6px rgba(45,212,191,0.6)',
    tint: ['#ccfbf1', '#06b6d4'],
    spin: 7,
    weight: 0.048,
    decor: 'quantum',
  },
  eclipse: {
    /* The only ring on the roster that is mostly unlit. The light sits in one
       wedge and the slow spin walks it around the avatar, which is the whole
       read: the disc is covered, the rim is not. */
    ring: 'conic-gradient(from 0deg, #141220, #1e1b2e 30%, #b45309 42%, #fde047 49%, #fffbeb 52%, #fbbf24 56%, #1e1b2e 70%, #141220)',
    glow: '0 0 22px 7px rgba(251,191,36,0.45)',
    tint: ['#fef3c7', '#b45309'],
    spin: 18,
    weight: 0.054,
    decor: 'corona',
  },
  phoenix: {
    ring: 'conic-gradient(from -30deg, #450a0a, #b91c1c, #f97316, #fde047, #fffbeb, #ea580c, #450a0a)',
    glow: '0 0 22px 7px rgba(249,115,22,0.7)',
    tint: ['#fde047', '#dc2626'],
    spin: 8,
    weight: 0.052,
    decor: 'wings',
  },
  mythic: {
    ring: 'conic-gradient(from 0deg, #78350f, #fbbf24, #fffbeb, #a855f7, #fde047, #fffbeb, #f59e0b, #78350f)',
    glow: '0 0 26px 9px rgba(251,191,36,0.7)',
    tint: ['#fffbeb', '#f59e0b'],
    spin: 6,
    weight: 0.058,
    decor: 'crown',
  },

  // ── Season "Plan lekcji": school objects ─────────────────────────────────
  // Keys, names and icons for the seed: components/frames/catalog.ts. Each one
  // is a thing from the school, drawn as a die-cut sticker round the avatar;
  // the ring under it is that thing's material, not a glow.
  koszykowka: {
    ring: 'linear-gradient(135deg, #fdba74 0%, #f97316 42%, #c2410c 100%)',
    glow: '0 0 12px 3px rgba(249,115,22,0.45)',
    tint: ['#fb923c', '#9a3412'],
    weight: 0.05,
    decor: 'hoop',
  },
  kolba: {
    ring: 'linear-gradient(135deg, #f0f9ff 0%, #bae6fd 40%, #7dd3fc 62%, #f0f9ff 100%)',
    glow: '0 0 12px 3px rgba(163,230,53,0.45)',
    tint: ['#a3e635', '#3f6212'],
    pulse: 3.2,
    decor: 'flask',
  },
  globus: {
    ring: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 45%, #38bdf8 100%)',
    glow: '0 0 12px 3px rgba(56,189,248,0.45)',
    tint: ['#4ade80', '#1d4ed8'],
    decor: 'globe',
  },
  cyrkiel: {
    ring: 'linear-gradient(135deg, #1e293b 0%, #94a3b8 42%, #e2e8f0 58%, #475569 100%)',
    glow: '0 0 10px 2px rgba(148,163,184,0.45)',
    tint: ['#e2e8f0', '#334155'],
    decor: 'compass',
  },
  mikroskop: {
    ring: 'linear-gradient(135deg, #0e7490 0%, #22d3ee 50%, #0e7490 100%)',
    glow: '0 0 12px 3px rgba(34,211,238,0.45)',
    tint: ['#22d3ee', '#0e7490'],
    pulse: 3,
    decor: 'microscope',
  },
  klawiatura: {
    ring: 'linear-gradient(135deg, #111827 0%, #4b5563 50%, #111827 100%)',
    glow: '0 0 12px 3px rgba(255,61,154,0.4)',
    tint: ['#ff3d9a', '#7b2ff2'],
    decor: 'keycaps',
  },
  sluchawki: {
    ring: 'linear-gradient(135deg, #27272a 0%, #ff3d9a 50%, #27272a 100%)',
    glow: '0 0 12px 3px rgba(255,61,154,0.45)',
    tint: ['#ff3d9a', '#9c0055'],
    pulse: 0.9,
    decor: 'headphones',
  },
  paleta: {
    ring: 'linear-gradient(135deg, #92400e 0%, #d97706 45%, #fbbf24 60%, #92400e 100%)',
    glow: '0 0 12px 3px rgba(255,61,154,0.35)',
    tint: ['#ff3d9a', '#22c9e0'],
    decor: 'palette',
  },
  dzwonek: {
    ring: 'linear-gradient(135deg, #713f12 0%, #eab308 40%, #fef08a 55%, #a16207 100%)',
    glow: '0 0 12px 3px rgba(234,179,8,0.45)',
    tint: ['#facc15', '#a16207'],
    decor: 'bell',
  },
  samolocik: {
    ring: 'linear-gradient(135deg, #bfdbfe 0%, #ffffff 50%, #93c5fd 100%)',
    glow: '0 0 12px 3px rgba(59,130,246,0.4)',
    tint: ['#ffffff', '#3b82f6'],
    decor: 'plane',
  },
  olowek: {
    ring: 'linear-gradient(135deg, #3f3f46 0%, #71717a 50%, #3f3f46 100%)',
    glow: '0 0 12px 3px rgba(250,204,21,0.45)',
    tint: ['#facc15', '#3f3f46'],
    decor: 'pencil',
  },
  magnes: {
    ring: 'linear-gradient(135deg, #7f1d1d 0%, #ef4444 45%, #e5e7eb 58%, #6b7280 100%)',
    glow: '0 0 12px 3px rgba(239,68,68,0.45)',
    tint: ['#ef4444', '#22c9e0'],
    decor: 'magnet',
  },
  tablica: {
    ring: 'linear-gradient(135deg, #e7e5e4 0%, #fafaf9 50%, #d6d3d1 100%)',
    glow: '0 0 10px 2px rgba(30,91,68,0.5)',
    tint: ['#f5f5f4', '#1e5b44'],
    decor: 'chalkboard',
  },
  zegar: {
    ring: 'linear-gradient(135deg, #141118 0%, #52525b 50%, #141118 100%)',
    glow: '0 0 10px 2px rgba(225,29,72,0.35)',
    tint: ['#fdfbf6', '#e11d48'],
    decor: 'clock',
  },
  plecak: {
    ring: 'linear-gradient(135deg, #4c1d95 0%, #7b2ff2 50%, #22c9e0 100%)',
    glow: '0 0 12px 3px rgba(123,47,242,0.45)',
    tint: ['#7b2ff2', '#22c9e0'],
    weight: 0.046,
    decor: 'backpack',
  },
  swiadectwo: {
    /* White over red on the diagonal, the stripe's own colours. */
    ring: 'linear-gradient(135deg, #ffffff 0%, #ffffff 48%, #dc2626 52%, #dc2626 100%)',
    glow: '0 0 12px 3px rgba(220,38,38,0.4)',
    tint: ['#fdfbf6', '#dc2626'],
    decor: 'certificate',
  },
}

/** Every frame key the app knows, for seeds and admin tooling. */
export const FRAME_KEYS = Object.keys(FRAMES)

export function getFrame(effect?: string | null): FrameSpec | null {
  if (!effect) return null
  return FRAMES[effect] ?? null
}

// ── Decor ───────────────────────────────────────────────────────────────────

/** Fades a decor outward, from the ring edge to the outer margin. */
function OutwardFade({ id, a, b, hard = 0.66 }: { id: string; a: string; b: string; hard?: number }) {
  return (
    <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={C} cy={C} r={R + 25}>
      <stop offset={hard} stopColor={a} stopOpacity={0.95} />
      <stop offset="0.88" stopColor={b} stopOpacity={0.45} />
      <stop offset="1" stopColor={b} stopOpacity={0} />
    </radialGradient>
  )
}

/** A soft round falloff, for dust and bloom — a gradient, never a blur filter. */
function SoftBlob({ id, color }: { id: string; color: string }) {
  return (
    <radialGradient id={id}>
      <stop offset="0%" stopColor={color} stopOpacity={0.75} />
      <stop offset="55%" stopColor={color} stopOpacity={0.3} />
      <stop offset="100%" stopColor={color} stopOpacity={0} />
    </radialGradient>
  )
}

/* Sun. Long and short tapered spokes, breathing out of phase, under a
   slowly counter-rotating corona of dashes. */
function Rays({ id, dense, a, b }: DecorProps) {
  const n = dense ? 16 : 8
  return (
    <>
      <defs><OutwardFade id={`${id}f`} a={a} b={b} /></defs>
      <g className="gg-fx-turn-slow" style={ORIGIN}>
        {Array.from({ length: n }, (_, i) => {
          const long = i % 2 === 0
          return (
            <path
              key={i}
              d={spoke((i / n) * 360, R - 1, R + (long ? 23 : 12), long ? 2.6 : 1.6)}
              fill={`url(#${id}f)`}
              className="gg-fx-breathe"
              style={{ animationDelay: `${(i * 0.19).toFixed(2)}s` }}
            />
          )
        })}
      </g>
      <circle
        cx={C} cy={C} r={R + 6.5} fill="none" stroke={a} strokeOpacity={0.5}
        strokeWidth={1.4} strokeDasharray="2 8" strokeLinecap="round"
        className="gg-fx-turn-back" style={ORIGIN}
      />
    </>
  )
}

/* Eclipse. The sun above throws spokes outward from a bright disc; this hides
   the disc and leaves the light on the rim. A pair of thin corona threads all
   the way round, Baily's beads of uneven length flaring on the limb out of
   phase, and three plasma arches that stand on the ring and curve back into it,
   all three on the same side so the frame has a lit limb and a dark one. */
function Corona({ id, dense, a, b }: DecorProps) {
  /* A prominence: rooted on the ring at two points `span` degrees apart and
     bulging `height` units past it. Stroked rather than filled, because a loop
     of plasma is an arch, not a tooth — `spoke` is what a tooth looks like. */
  const arch = (deg: number, span: number, height: number) =>
    `M ${at(deg - span / 2, R - 1)} C ${at(deg - span * 0.92, R + height)} ` +
    `${at(deg + span * 0.92, R + height)} ${at(deg + span / 2, R - 1)}`

  const arches: [number, number, number][] = dense
    ? [[318, 26, 19], [352, 20, 13], [26, 30, 22]]
    : [[330, 30, 20], [18, 26, 15]]
  /* Beads at uneven spacing and three different lengths. Equal beads at equal
     spacing are a dashed circle, which is exactly what `Rays` already draws. */
  const beads = dense
    ? [8, 34, 58, 96, 130, 168, 204, 232, 262, 290]
    : [20, 86, 160, 232, 300]

  return (
    <>
      <defs>
        {/* Not `OutwardFade`: that one dies to nothing at the margin, and an
            arch has to stay visible at its apex to read as a loop. */}
        <radialGradient id={`${id}p`} gradientUnits="userSpaceOnUse" cx={C} cy={C} r={R + 26}>
          <stop offset="0.66" stopColor={a} stopOpacity={0.95} />
          <stop offset="1" stopColor={b} stopOpacity={0.7} />
        </radialGradient>
      </defs>

      <circle
        cx={C} cy={C} r={R + 4} fill="none" stroke={a} strokeOpacity={0.55}
        strokeWidth={1.1} className="gg-fx-breathe"
      />
      <circle
        cx={C} cy={C} r={R + 9} fill="none" stroke={b} strokeOpacity={0.4}
        strokeWidth={2.6} className="gg-fx-breathe" style={{ animationDelay: '-1.3s' }}
      />

      <g className="gg-fx-turn-vslow" style={ORIGIN}>
        {beads.map((deg, i) => (
          <path
            key={deg}
            d={arc(deg, R + 2, 5 + (i % 3) * 6)}
            fill="none" stroke={a} strokeWidth={2.2} strokeLinecap="round"
            className="gg-fx-flicker"
            style={{ animationDelay: `${(i * 0.37).toFixed(2)}s` }}
          />
        ))}
      </g>

      {arches.map(([deg, span, height], i) => (
        <path
          key={deg}
          d={arch(deg, span, height)}
          fill="none" stroke={`url(#${id}p)`} strokeWidth={3.4} strokeLinecap="round"
          className="gg-fx-arch"
          style={{ ...ORIGIN, animationDelay: `${(i * 0.9).toFixed(2)}s` }}
        />
      ))}
    </>
  )
}

/* Frost. Hexagonal shards standing on the ring, each with a pair of barbs,
   growing and receding — the ice is building, not orbiting. */
function Crystals({ id, dense, a, b }: DecorProps) {
  const n = dense ? 8 : 5
  return (
    <>
      <defs><OutwardFade id={`${id}f`} a={a} b={b} hard={0.6} /></defs>
      <g style={ORIGIN} className="gg-fx-turn-vslow">
        {Array.from({ length: n }, (_, i) => {
          const deg = (i / n) * 360 + (i % 2 ? 8 : 0)
          const h = i % 2 ? 13 : 19
          const w = i % 2 ? 3.2 : 4.2
          /* Straight edges and a hard point: a curved taper reads as a leaf,
             which is exactly what this looked like before the shoulders went in. */
          return (
            <g key={i} className="gg-fx-grow" style={{ ...SELF, animationDelay: `${(i * 0.42).toFixed(2)}s` }}>
              <path
                d={
                  `M ${at(deg, R - 1)} L ${at(deg - w * 0.42, R + h * 0.14)} L ${at(deg - w, R + h * 0.4)} ` +
                  `L ${at(deg, R + h)} L ${at(deg + w, R + h * 0.4)} L ${at(deg + w * 0.42, R + h * 0.14)} Z`
                }
                fill={`url(#${id}f)`}
                stroke={a}
                strokeOpacity={0.8}
                strokeWidth={0.7}
                strokeLinejoin="miter"
              />
              {/* Centre ridge — the facet that makes it read as cut ice. */}
              <path
                d={`M ${at(deg, R + h * 0.12)} L ${at(deg, R + h * 0.9)}`}
                stroke="#fff" strokeOpacity={0.55} strokeWidth={0.6} fill="none"
              />
              {/* Barbs, low and swept back off the shoulders. */}
              <path
                d={`M ${at(deg - w * 0.8, R + h * 0.3)} L ${at(deg - w * 2.4, R + h * 0.62)}`}
                stroke={a} strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" fill="none"
              />
              <path
                d={`M ${at(deg + w * 0.8, R + h * 0.3)} L ${at(deg + w * 2.4, R + h * 0.62)}`}
                stroke={a} strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" fill="none"
              />
            </g>
          )
        })}
      </g>
    </>
  )
}

/* Fire. Tongues licking off the ring, tallest at the top, each one scaling on
   its own beat so the crown of flame never repeats. */
function Flames({ id, dense, a, b }: DecorProps) {
  const n = dense ? 11 : 6
  return (
    <>
      <defs><OutwardFade id={`${id}f`} a={a} b={b} hard={0.58} /></defs>
      <g style={ORIGIN} className="gg-fx-turn-vslow">
        {Array.from({ length: n }, (_, i) => {
          const deg = (i / n) * 360
          const lift = 1 - Math.abs(((deg + 180) % 360) - 180) / 260
          const h = 9 + lift * 13 + (i % 3) * 2
          return (
            <path
              key={i}
              d={tongue(deg, R - 2, h, 5.5 + (i % 2) * 1.6)}
              fill={`url(#${id}f)`}
              className="gg-fx-lick"
              style={{ ...SELF, animationDelay: `${(i * 0.21).toFixed(2)}s`, animationDuration: `${(1.1 + (i % 4) * 0.22).toFixed(2)}s` }}
            />
          )
        })}
      </g>
    </>
  )
}

/* Crimson flare. Angular ember flakes peeling off and rising, plus two long
   flare licks — sparks with edges, not soft dots. */
function Embers({ id, dense, a, b }: DecorProps) {
  const n = dense ? 10 : 5
  return (
    <>
      <defs><OutwardFade id={`${id}f`} a={a} b={b} hard={0.55} /></defs>
      {[24, 210].map((deg, i) => (
        <path
          key={`lick${i}`}
          d={tongue(deg, R - 2, 22, 4)}
          fill={`url(#${id}f)`}
          className="gg-fx-lick"
          style={{ ...SELF, animationDelay: `${i * 0.7}s`, animationDuration: '1.8s' }}
        />
      ))}
      {Array.from({ length: n }, (_, i) => {
        const deg = (i / n) * 360 + 17
        const [x, y] = xy(deg, R + 5)
        const s = 2.2 + (i % 3) * 1.1
        /* The tilt lives on a wrapper, not on the flake: a CSS animation that
           drives `transform` replaces the element's own transform outright. */
        return (
          <g key={i} transform={`rotate(35 ${x.toFixed(2)} ${y.toFixed(2)})`}>
            <rect
              x={x - s / 2} y={y - s / 2} width={s} height={s}
              fill={i % 2 ? a : b}
              className="gg-fx-rise"
              style={{ ...SELF, animationDelay: `${(i * 0.29).toFixed(2)}s`, animationDuration: `${(1.6 + (i % 4) * 0.4).toFixed(2)}s` }}
            />
          </g>
        )
      })}
    </>
  )
}

/* Aurora. Three ribbons at different radii, sweeping out of step, with the
   soft vertical falloff a real curtain has. */
function Ribbons({ id, dense, a, b }: DecorProps) {
  const bands = dense ? [0, 1, 2] : [0, 2]
  return (
    <>
      <defs>
        <linearGradient id={`${id}r`} gradientUnits="userSpaceOnUse" x1={C - R} y1={C} x2={C + R} y2={C}>
          <stop offset="0%" stopColor={b} stopOpacity={0} />
          <stop offset="35%" stopColor={a} stopOpacity={0.85} />
          <stop offset="65%" stopColor={b} stopOpacity={0.85} />
          <stop offset="100%" stopColor={a} stopOpacity={0} />
        </linearGradient>
      </defs>
      {bands.map((i) => (
        <path
          key={i}
          d={arc(i * 120, R + 5 + i * 5.5, 150 - i * 22)}
          fill="none"
          stroke={`url(#${id}r)`}
          strokeWidth={4.5 - i * 1.1}
          strokeLinecap="round"
          className={i % 2 ? 'gg-fx-wave-back' : 'gg-fx-wave'}
          style={{ ...ORIGIN, animationDelay: `${(i * 1.3).toFixed(2)}s` }}
        />
      ))}
    </>
  )
}

/* Nebula. Drifting clouds of dust, with a few real stars caught in them. */
function Dust({ id, dense, a, b }: DecorProps) {
  const clouds = dense
    ? [[20, 19, 0], [140, 15, 1.6], [255, 18, 3.1], [320, 13, 4.4]]
    : [[30, 19, 0], [200, 16, 2.2]]
  return (
    <>
      <defs>
        <SoftBlob id={`${id}c1`} color={a} />
        <SoftBlob id={`${id}c2`} color={b} />
      </defs>
      <g style={ORIGIN} className="gg-fx-turn-vslow">
        {clouds.map(([deg, r, delay], i) => {
          const [x, y] = xy(deg, R + 9)
          return (
            <circle
              key={i}
              cx={x} cy={y} r={r}
              fill={`url(#${id}c${(i % 2) + 1})`}
              className="gg-fx-drift"
              style={{ ...SELF, animationDelay: `${delay}s` }}
            />
          )
        })}
      </g>
      {(dense ? [45, 165, 285] : [90, 270]).map((deg, i) => {
        const [x, y] = xy(deg, R + 11)
        return (
          <path
            key={`s${i}`}
            d={sparkle(x, y, 4.2 - i * 0.6)}
            fill="#fff"
            className="gg-fx-twinkle"
            style={{ ...SELF, animationDelay: `${(i * 0.8).toFixed(2)}s` }}
          />
        )
      })}
    </>
  )
}

/* Starfield. Four-point stars, the shape everyone actually draws when they
   draw a star — this is the effect the round white dots were pretending to be. */
function Sparks({ dense }: DecorProps) {
  const n = dense ? 9 : 5
  return (
    <g style={ORIGIN} className="gg-fx-turn-vslow">
      {Array.from({ length: n }, (_, i) => {
        const deg = (i / n) * 360 + (i % 3) * 11
        const [x, y] = xy(deg, R + 5 + (i % 3) * 3.5)
        return (
          <path
            key={i}
            d={sparkle(x, y, 2.2 + (i % 4) * 1.3)}
            fill="#fff"
            className="gg-fx-twinkle"
            style={{ ...SELF, animationDelay: `${(i * 0.34).toFixed(2)}s`, animationDuration: `${(1.7 + (i % 3) * 0.5).toFixed(2)}s` }}
          />
        )
      })}
    </g>
  )
}

/* Void. Tendrils curling inward and dying at the rim — everything falls in. */
function Tendrils({ id, dense, a, b }: DecorProps) {
  const n = dense ? 7 : 4
  return (
    <>
      <defs>
        <radialGradient id={`${id}v`} gradientUnits="userSpaceOnUse" cx={C} cy={C} r={R + 25}>
          <stop offset="0.64" stopColor={a} stopOpacity={0.9} />
          <stop offset="1" stopColor={b} stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* The event horizon: dark enough to swallow, thin enough to leave the
          band's violet visible under it. */}
      <circle cx={C} cy={C} r={R + 4.5} fill="none" stroke="#020617" strokeOpacity={0.8} strokeWidth={2.2} />
      <g style={ORIGIN} className="gg-fx-turn-back">
        {Array.from({ length: n }, (_, i) => {
          const deg = (i / n) * 360
          return (
            <path
              key={i}
              d={`M ${at(deg + 34, R + 21)} Q ${at(deg + 16, R + 15)} ${at(deg, R + 1)}`}
              fill="none"
              stroke={`url(#${id}v)`}
              strokeWidth={2.4}
              strokeLinecap="round"
              className="gg-fx-suck"
              style={{ animationDelay: `${(i * 0.36).toFixed(2)}s` }}
            />
          )
        })}
      </g>
    </>
  )
}

/* Prism / rainbow. Light entering as one beam and leaving as many. */
const PRISM_HUES = ['#f43f5e', '#f59e0b', '#facc15', '#22c55e', '#06b6d4', '#6366f1', '#a855f7']
function Beams({ id, dense }: DecorProps) {
  const hues = dense ? PRISM_HUES : PRISM_HUES.filter((_, i) => i % 2 === 0)
  return (
    <>
      <defs>
        {hues.map((h, i) => (
          <radialGradient key={i} id={`${id}b${i}`} gradientUnits="userSpaceOnUse" cx={C} cy={C} r={R + 25}>
            <stop offset="0.64" stopColor={h} stopOpacity={0.9} />
            <stop offset="1" stopColor={h} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>
      <g style={ORIGIN} className="gg-fx-turn">
        {hues.map((_, i) => {
          const deg = (i / hues.length) * 360
          return (
            <g key={i}>
              <path d={spoke(deg, R - 1, R + 24, 3.4)} fill={`url(#${id}b${i})`} />
              <path
                d={spoke(deg + 180 / hues.length, R - 1, R + 14, 1.6)}
                fill={`url(#${id}b${(i + 3) % hues.length})`}
                className="gg-fx-breathe"
                style={{ animationDelay: `${(i * 0.23).toFixed(2)}s` }}
              />
            </g>
          )
        })}
      </g>
    </>
  )
}

/* Gold. Big four-point glints that flash and pass, the way light comes off
   polished metal — not a ring of permanent bulbs. */
function Glints({ dense, a }: DecorProps) {
  const spots = dense ? [30, 150, 270] : [60, 240]
  return (
    <g style={ORIGIN} className="gg-fx-turn-slow">
      {spots.map((deg, i) => {
        const [x, y] = xy(deg, R + 4)
        return (
          <g key={i} className="gg-fx-flash" style={{ ...SELF, animationDelay: `${(i * 1.1).toFixed(2)}s` }}>
            <path d={sparkle(x, y, 8, 0.13)} fill={a} fillOpacity={0.95} />
            <path d={sparkle(x, y, 3.4, 0.3)} fill="#fff" />
          </g>
        )
      })}
    </g>
  )
}

/* Silver. One highlight travelling the band. The whole effect. */
function Sheen({ id, a }: DecorProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x1={C - R} y1={C - R} x2={C + R} y2={C + R}>
          <stop offset="0%" stopColor={a} stopOpacity={0} />
          <stop offset="50%" stopColor="#fff" stopOpacity={0.95} />
          <stop offset="100%" stopColor={a} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path
        d={arc(0, R + 2, 70)}
        fill="none"
        stroke={`url(#${id}s)`}
        strokeWidth={3}
        strokeLinecap="round"
        className="gg-fx-turn"
        style={ORIGIN}
      />
    </>
  )
}

/* Diamond. Facet flashes: hard little triangles catching the light in turn. */
function Facets({ dense, a, b }: DecorProps) {
  const n = dense ? 10 : 6
  return (
    <g style={ORIGIN} className="gg-fx-turn-slow">
      {Array.from({ length: n }, (_, i) => (
        <path
          key={i}
          d={spoke((i / n) * 360, R + 1, R + (i % 2 ? 7 : 11), i % 2 ? 4 : 6)}
          fill={i % 2 ? b : a}
          fillOpacity={0.8}
          className="gg-fx-flash"
          style={{ ...SELF, animationDelay: `${(i * 0.26).toFixed(2)}s` }}
        />
      ))}
    </g>
  )
}

/* Energy / storm. Forked bolts striking outward and gone. */
function Bolts({ dense, a, b }: DecorProps) {
  const n = dense ? 6 : 3
  return (
    <g style={ORIGIN} className="gg-fx-turn-slow">
      {Array.from({ length: n }, (_, i) => {
        const deg = (i / n) * 360 + 12
        return (
          <g key={i} className="gg-fx-strike" style={{ animationDelay: `${(i * 0.53).toFixed(2)}s` }}>
            <path d={jag(deg, R - 1, R + 20, 5, 5.5)} fill="none" stroke={b} strokeOpacity={0.55} strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" />
            <path d={jag(deg, R - 1, R + 20, 5, 5.5)} fill="none" stroke={a} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
            <path d={jag(deg + 7, R + 9, R + 16, 3, 4)} fill="none" stroke={a} strokeOpacity={0.8} strokeWidth={0.9} strokeLinejoin="round" />
          </g>
        )
      })}
    </g>
  )
}

/* Cosmic. A tilted orbit with a body actually running along it. */
function Orbit({ dense, a, b }: DecorProps) {
  return (
    <>
      {/* The tilt is a transform attribute with its own centre, so these
          wrappers must NOT also carry `transform-origin` — the two would
          compose and throw the orbit off-axis. Only the animated children get it. */}
      <g transform={`rotate(-22 ${C} ${C})`}>
        <ellipse cx={C} cy={C} rx={R + 17} ry={R + 3} fill="none" stroke={b} strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray="4 4" />
        <g className="gg-fx-turn" style={ORIGIN}>
          <circle cx={C + R + 17} cy={C} r={3.4} fill={a} />
          <circle cx={C + R + 17} cy={C} r={6} fill={a} fillOpacity={0.25} />
        </g>
      </g>
      {dense && (
        <g transform={`rotate(48 ${C} ${C})`}>
          <ellipse cx={C} cy={C} rx={R + 10} ry={R - 4} fill="none" stroke={a} strokeOpacity={0.35} strokeWidth={1} />
          <g className="gg-fx-turn-back" style={ORIGIN}>
            <circle cx={C + R + 10} cy={C} r={2.2} fill="#fff" />
          </g>
        </g>
      )}
    </>
  )
}

/* Neon. A glass tube: bright core, halo, and the flicker of a bad ballast. */
function Tube({ dense, a, b }: DecorProps) {
  return (
    <g className="gg-fx-flicker">
      <circle cx={C} cy={C} r={R + 5} fill="none" stroke={b} strokeOpacity={0.4} strokeWidth={5} />
      <circle cx={C} cy={C} r={R + 5} fill="none" stroke={a} strokeWidth={1.6} />
      {dense && (
        <circle
          cx={C} cy={C} r={R + 5} fill="none" stroke="#fff" strokeWidth={1.6}
          strokeDasharray="12 300" strokeLinecap="round"
          className="gg-fx-turn" style={ORIGIN}
        />
      )}
    </g>
  )
}

/* Emerald. Leaves on a vine, swaying — growth, not glow. */
function Leaves({ id, dense, a, b }: DecorProps) {
  const n = dense ? 7 : 4
  return (
    <>
      <defs><OutwardFade id={`${id}l`} a={a} b={b} hard={0.6} /></defs>
      <circle cx={C} cy={C} r={R + 4} fill="none" stroke={b} strokeOpacity={0.5} strokeWidth={1.4} strokeDasharray="9 5" />
      <g style={ORIGIN} className="gg-fx-turn-vslow">
        {Array.from({ length: n }, (_, i) => {
          const deg = (i / n) * 360
          return (
            <g key={i} className="gg-fx-sway" style={{ ...SELF, animationDelay: `${(i * 0.37).toFixed(2)}s` }}>
              <path d={tongue(deg + 12, R + 2, 13, 9)} fill={`url(#${id}l)`} stroke={b} strokeOpacity={0.6} strokeWidth={0.6} />
              <path d={`M ${at(deg + 12, R + 2)} L ${at(deg + 12, R + 14)}`} stroke={b} strokeOpacity={0.7} strokeWidth={0.7} fill="none" />
            </g>
          )
        })}
      </g>
    </>
  )
}

/* Tide. Crests running round the rim, each one overtaking the last. */
function Waves({ id, dense, a, b }: DecorProps) {
  const bands = dense ? [0, 1, 2] : [0, 2]
  return (
    <>
      <defs>
        <linearGradient id={`${id}w`} gradientUnits="userSpaceOnUse" x1={C - R} y1={C} x2={C + R} y2={C}>
          <stop offset="0%" stopColor={b} stopOpacity={0} />
          <stop offset="50%" stopColor={a} stopOpacity={0.9} />
          <stop offset="100%" stopColor={b} stopOpacity={0} />
        </linearGradient>
      </defs>
      {bands.map((i) => (
        <path
          key={i}
          d={arc(0, R + 2.5 + i * 4, 120 - i * 20)}
          fill="none"
          stroke={`url(#${id}w)`}
          strokeWidth={3.4 - i * 0.7}
          strokeLinecap="round"
          className="gg-fx-turn"
          style={{ ...ORIGIN, animationDuration: `${7 + i * 3}s`, animationDelay: `${-i * 1.6}s` }}
        />
      ))}
      {dense &&
        [70, 190, 310].map((deg, i) => (
          <path
            key={`d${i}`}
            d={arc(deg, R + 11, 18)}
            fill="none"
            stroke={a}
            strokeOpacity={0.85}
            strokeWidth={2}
            strokeLinecap="round"
            className="gg-fx-bob"
            style={{ ...SELF, animationDelay: `${(i * 0.6).toFixed(2)}s` }}
          />
        ))}
    </>
  )
}

/* Bloom. Petals shed from the ring and drifting down past it. */
function Petals({ id, dense, a, b }: DecorProps) {
  const n = dense ? 8 : 4
  return (
    <>
      <defs><SoftBlob id={`${id}p`} color={a} /></defs>
      <g style={ORIGIN} className="gg-fx-turn-vslow">
        {Array.from({ length: n }, (_, i) => {
          const deg = (i / n) * 360 + 9
          return (
            <path
              key={i}
              d={tongue(deg, R + 1, 10 + (i % 3) * 3, 7)}
              fill={i % 2 ? a : b}
              fillOpacity={0.9}
              className="gg-fx-fall"
              style={{ ...SELF, animationDelay: `${(i * 0.47).toFixed(2)}s`, animationDuration: `${(2.6 + (i % 3) * 0.7).toFixed(2)}s` }}
            />
          )
        })}
      </g>
    </>
  )
}

/* Magma. Cracks in a cooled crust, glowing when the rock shifts. */
function Cracks({ id, dense, a, b }: DecorProps) {
  const n = dense ? 8 : 5
  return (
    <>
      <defs><OutwardFade id={`${id}m`} a={a} b={b} hard={0.6} /></defs>
      {/* The cooled crust sits OUTSIDE the band, not over it: a thick dark ring
          on top of the frame's own paint just made the whole thing look muddy. */}
      <circle cx={C} cy={C} r={R + 7} fill="none" stroke="#1c1917" strokeOpacity={0.75} strokeWidth={2.4} />
      {Array.from({ length: n }, (_, i) => {
        const deg = (i / n) * 360 + 21
        return (
          <path
            key={i}
            d={jag(deg, R + 1, R + 12 + (i % 3) * 4, 4, 4.5)}
            fill="none"
            stroke={`url(#${id}m)`}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="gg-fx-ember-glow"
            style={{ animationDelay: `${(i * 0.4).toFixed(2)}s` }}
          />
        )
      })}
      {dense &&
        [50, 170, 290].map((deg, i) => {
          const [x, y] = xy(deg, R + 6)
          return (
            <circle
              key={`d${i}`}
              cx={x} cy={y} r={1.7} fill={a}
              className="gg-fx-drip"
              style={{ ...SELF, animationDelay: `${(i * 0.9).toFixed(2)}s` }}
            />
          )
        })}
    </>
  )
}

/* Runic. Glyphs riding a ring that turns while they stay upright. */
const RUNES = [
  'M -3 -4 L -3 4 M -3 -4 L 3 -1 L -3 2',          // ᚦ-ish
  'M -3 4 L -3 -4 L 3 4 M -3 0 L 3 0',              // ᚨ-ish
  'M -3 -4 L 3 -4 M 0 -4 L 0 4',                    // ᛏ-ish
  'M -3 4 L 0 -4 L 3 4 M -1.6 0.6 L 1.6 0.6',       // ᛚ-ish
  'M -3 -4 L 3 -4 L -3 4 L 3 4',                    // ᛉ-ish
  'M -3 -4 L -3 4 M 3 -4 L 3 4 M -3 -1 L 3 1',      // ᚺ-ish
]
function Runes({ dense, a, b }: DecorProps) {
  const n = dense ? 6 : 3
  return (
    <>
      <circle cx={C} cy={C} r={R + 12} fill="none" stroke={b} strokeOpacity={0.35} strokeWidth={0.9} strokeDasharray="3 5" />
      <g className="gg-fx-turn-slow" style={ORIGIN}>
        {Array.from({ length: n }, (_, i) => {
          const deg = (i / n) * 360
          const [x, y] = xy(deg, R + 12)
          return (
            <g key={i} className="gg-fx-turn-back" style={{ transformOrigin: `${x.toFixed(2)}px ${y.toFixed(2)}px`, transformBox: 'view-box' }}>
              <path
                d={RUNES[i % RUNES.length]}
                transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
                fill="none"
                stroke={a}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="gg-fx-breathe"
                style={{ animationDelay: `${(i * 0.5).toFixed(2)}s` }}
              />
            </g>
          )
        })}
      </g>
    </>
  )
}

/* Quantum. Three shells at different tilts, each with a particle on it. */
function Quantum({ dense, a, b }: DecorProps) {
  const tilts = dense ? [0, 60, 120] : [0, 90]
  return (
    <g>
      {tilts.map((t, i) => (
        <g key={i} transform={`rotate(${t} ${C} ${C})`}>
          <ellipse cx={C} cy={C} rx={R + 18} ry={R - 12} fill="none" stroke={i % 2 ? a : b} strokeOpacity={0.5} strokeWidth={1.1} />
          <g className={i % 2 ? 'gg-fx-turn-back' : 'gg-fx-turn'} style={{ ...ORIGIN, animationDuration: `${4 + i * 1.4}s` }}>
            <circle cx={C + R + 18} cy={C} r={2.6} fill={a} />
          </g>
        </g>
      ))}
      <circle cx={C} cy={C} r={R + 2} fill="none" stroke={a} strokeOpacity={0.3} strokeWidth={0.8} className="gg-fx-breathe" />
    </g>
  )
}

/* Phoenix. Two wings of fire, beating. */
function wing(dir: 1 | -1) {
  const s = dir
  return (
    `M ${C + s * (R - 8)} ${C + 18} ` +
    `C ${C + s * (R + 26)} ${C + 12}, ${C + s * (R + 30)} ${C - 20}, ${C + s * (R + 6)} ${C - 38} ` +
    `C ${C + s * (R + 22)} ${C - 14}, ${C + s * (R + 10)} ${C + 2}, ${C + s * (R - 8)} ${C + 18} Z`
  )
}
function Wings({ id, dense, a, b }: DecorProps) {
  return (
    <>
      <defs><OutwardFade id={`${id}w`} a={a} b={b} hard={0.42} /></defs>
      {([1, -1] as const).map((dir, i) => (
        <g key={i} className={dir === 1 ? 'gg-fx-flap' : 'gg-fx-flap-back'} style={ORIGIN}>
          <path d={wing(dir)} fill={`url(#${id}w)`} stroke={a} strokeOpacity={0.7} strokeWidth={1} strokeLinejoin="round" />
          {dense &&
            [0, 1, 2].map((f) => (
              <path
                key={f}
                d={`M ${C + dir * (R - 3 + f * 5)} ${C + 10 - f * 9} L ${C + dir * (R + 15 + f * 4)} ${C - 2 - f * 12}`}
                stroke={a}
                strokeOpacity={0.7}
                strokeWidth={0.9}
                strokeLinecap="round"
                fill="none"
              />
            ))}
        </g>
      ))}
      <path d={tongue(180, R - 2, 16, 6)} fill={`url(#${id}w)`} className="gg-fx-lick" style={SELF} />
    </>
  )
}

/* Mythic, level 100. Rays, a crown, and stars orbiting the lot — the one
   frame allowed to do more than one thing at a time. */
function Crown({ id, dense, a, b }: DecorProps) {
  const n = dense ? 12 : 6
  return (
    <>
      <defs><OutwardFade id={`${id}k`} a={a} b={b} /></defs>
      <g className="gg-fx-turn-slow" style={ORIGIN}>
        {Array.from({ length: n }, (_, i) => (
          <path
            key={i}
            d={spoke((i / n) * 360, R - 1, R + (i % 2 ? 11 : 20), i % 2 ? 1.4 : 2.4)}
            fill={`url(#${id}k)`}
            className="gg-fx-breathe"
            style={{ animationDelay: `${(i * 0.2).toFixed(2)}s` }}
          />
        ))}
      </g>
      {/* the crown itself, sitting on twelve o'clock */}
      <g className="gg-fx-bob" style={SELF}>
        <path
          d={
            `M ${C - 15} ${C - R - 4} L ${C - 11} ${C - R - 15} L ${C - 5.5} ${C - R - 7} ` +
            `L ${C} ${C - R - 19} L ${C + 5.5} ${C - R - 7} L ${C + 11} ${C - R - 15} ` +
            `L ${C + 15} ${C - R - 4} Z`
          }
          fill={a}
          stroke="#78350f"
          strokeWidth={1.1}
          strokeLinejoin="round"
        />
        <circle cx={C} cy={C - R - 20} r={1.9} fill="#fff" />
      </g>
      <g className="gg-fx-turn-back" style={ORIGIN}>
        {(dense ? [40, 160, 280] : [90, 270]).map((deg, i) => {
          const [x, y] = xy(deg, R + 16)
          return (
            <path
              key={i}
              d={sparkle(x, y, 4 - i * 0.6)}
              fill="#fff"
              className="gg-fx-twinkle"
              style={{ ...SELF, animationDelay: `${(i * 0.7).toFixed(2)}s` }}
            />
          )
        })}
      </g>
    </>
  )
}

const DECOR: Record<DecorKind, (p: DecorProps) => React.ReactElement> = {
  sheen: Sheen, glints: Glints, facets: Facets, beams: Beams, flames: Flames,
  crystals: Crystals, bolts: Bolts, orbit: Orbit, tube: Tube, ribbons: Ribbons,
  dust: Dust, sparks: Sparks, leaves: Leaves, embers: Embers, tendrils: Tendrils,
  rays: Rays, petals: Petals, cracks: Cracks, waves: Waves, runes: Runes,
  quantum: Quantum, wings: Wings, crown: Crown, corona: Corona,
  icicles: Icicles, chain: Chain, raincloud: Raincloud, prism: Prism,
  hoop: Hoop, flask: Flask, globe: Globe, compass: Compass, microscope: Microscope,
  keycaps: Keycaps, headphones: Headphones, palette: Palette, bell: Bell, plane: Plane,
  pencil: Pencil, magnet: Magnet, chalkboard: Chalkboard, clock: Clock, backpack: Backpack,
  certificate: Certificate,
}

/**
 * The decor layer for one frame, drawn over the avatar box.
 *
 * `size` is the avatar's own diameter in px; the SVG is 1.5× that and centred
 * on it, so the decor has room to leave the ring. Below `DETAIL_PX` the extra
 * elements are just noise at that scale (and there can be twenty avatars in a
 * leaderboard), so a sparser variant is drawn instead.
 */
const DETAIL_PX = 52
/** Under this the decor is illegible at any density; only the ring is drawn. */
const MIN_DECOR_PX = 22

export function FrameDecor({ effect, size }: { effect: string; size: number }) {
  const id = useId().replace(/:/g, '')
  const spec = FRAMES[effect]
  if (!spec?.decor || size < MIN_DECOR_PX) return null

  const Draw = DECOR[spec.decor]
  const box = size * 1.5
  const [a, b] = spec.tint

  return (
    <svg
      viewBox={`0 0 ${FRAME_VIEWBOX} ${FRAME_VIEWBOX}`}
      width={box}
      height={box}
      aria-hidden
      focusable="false"
      className="pointer-events-none absolute"
      style={{ left: '50%', top: '50%', marginLeft: -box / 2, marginTop: -box / 2, zIndex: 14, overflow: 'visible' }}
    >
      <Draw id={id} dense={size >= DETAIL_PX} a={a} b={b} />
    </svg>
  )
}
