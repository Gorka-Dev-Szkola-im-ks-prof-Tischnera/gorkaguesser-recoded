/**
 * The shared OpenGraph card.
 *
 * Rendered with `next/og` (`ImageResponse`), which ships inside Next 16 — no
 * extra dependency. It runs through satori, so this is *not* a normal React
 * tree: only a subset of CSS is supported, every element with more than one
 * child needs an explicit `display: flex`, and there is no cascade. Keep it to
 * flexbox, solid fills, borders and absolute positioning.
 *
 * Type: Zupiter only. The other three brand faces (Palamecia Titling, Pakenham
 * Rg) ship under a Typodermic *desktop* EULA whose coverage of embedding is
 * unresolved (see docs/design/design-system.md), and an OG card bakes glyph outlines into
 * a PNG that is then redistributed by whoever shares the link. Zupiter is
 * already served publicly as a webfont by app/layout.tsx, so it adds no new
 * exposure; the other two would.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

/* Palette, lifted from the dark scheme in app/globals.css. Satori has no CSS
   variables, so the values are inlined. */
const INK = '#140B20'
const CARD = '#241B33'
const EDGE = '#0B0713'
const PINK = '#FF3D9A'
const YELLOW = '#FFD02E'
const PURPLE = '#7B2FF2'
const LIME = '#8FD41F'
const MUTED = '#C2B2D8'
const WHITE = '#F5EDFF'

/** Read once per process — the file is on disk beside the app. */
let zupiter: Buffer | null = null
function brandFont(): Buffer {
  if (!zupiter) {
    zupiter = readFileSync(path.join(process.cwd(), 'public', 'gg', 'fonts', 'Zupiter.otf'))
  }
  return zupiter
}

/** Fonts array for the ImageResponse options. */
export function ogFonts() {
  return [{ name: 'Zupiter', data: brandFont(), style: 'normal' as const, weight: 400 as const }]
}

export interface OgStat {
  label: string
  value: string
  tone?: 'yellow' | 'lime' | 'pink' | 'purple' | 'plain'
}

const TONE: Record<NonNullable<OgStat['tone']>, string> = {
  yellow: YELLOW,
  lime: LIME,
  pink: PINK,
  purple: '#C9A6FF',
  plain: WHITE,
}

export interface OgCardProps {
  /** Small uppercase strip at the top — the "what kind of thing is this". */
  eyebrow: string
  /** The headline. Kept short; it is set very large. */
  title: string
  /** One line under the headline. */
  subtitle?: string
  /** Up to four figures along the bottom. */
  stats?: OgStat[]
  /** Accent colour of the eyebrow tape. */
  accent?: string
}

/**
 * The card body. Callers wrap this in `new ImageResponse(<OgCard … />, {...OG_SIZE, fonts: ogFonts()})`.
 */
export function OgCard({ eyebrow, title, subtitle, stats = [], accent = YELLOW }: OgCardProps) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: INK,
        padding: 56,
        fontFamily: 'Zupiter',
        position: 'relative',
      }}
    >
      {/* Corner blocks — the die-cut look, without any art to fetch. */}
      <div
        style={{
          position: 'absolute',
          top: -70,
          right: -70,
          width: 260,
          height: 260,
          backgroundColor: PURPLE,
          opacity: 0.55,
          transform: 'rotate(18deg)',
          display: 'flex',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -90,
          left: -60,
          width: 240,
          height: 240,
          backgroundColor: PINK,
          opacity: 0.3,
          transform: 'rotate(-12deg)',
          display: 'flex',
        }}
      />

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex' }}>
          <div
            style={{
              display: 'flex',
              backgroundColor: accent,
              color: '#141118',
              border: `4px solid ${EDGE}`,
              padding: '8px 20px',
              fontSize: 26,
              letterSpacing: 4,
              textTransform: 'uppercase',
              transform: 'rotate(-2deg)',
            }}
          >
            {eyebrow}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            marginTop: 34,
            fontSize: title.length > 26 ? 68 : 88,
            lineHeight: 1.05,
            color: WHITE,
            textTransform: 'uppercase',
            letterSpacing: 1,
            maxWidth: 1000,
          }}
        >
          {title}
        </div>

        {subtitle && (
          <div style={{ display: 'flex', marginTop: 20, fontSize: 30, color: MUTED, maxWidth: 940 }}>
            {subtitle}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 26 }}>
          {stats.slice(0, 4).map((s) => (
            <div
              key={s.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: CARD,
                border: `4px solid ${EDGE}`,
                padding: '14px 22px',
                minWidth: 150,
              }}
            >
              <div style={{ display: 'flex', fontSize: 44, color: TONE[s.tone ?? 'plain'] }}>
                {s.value}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: 19,
                  letterSpacing: 3,
                  color: MUTED,
                  textTransform: 'uppercase',
                  marginTop: 4,
                }}
              >
                {s.label}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', fontSize: 30, color: YELLOW, letterSpacing: 2 }}>
          GÓRKAGUESSER
        </div>
      </div>
    </div>
  )
}
