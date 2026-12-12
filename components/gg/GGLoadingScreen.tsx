import type { CSSProperties } from 'react'
import TipRotator from '@/features/tips/TipRotator'
import { GGDotWash, GGPanoBackdrop, GGScrim } from '@/components/gg/GGArt'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import type { TipCategory } from '@/lib/tips'

/* eslint-disable @next/next/no-img-element -- fixed-size art from /public,
   same reasoning as GGArt.tsx: the optimiser would add a request per sticker. */

/** Blob poses with a 256 px copy. The full-size art is about 1 MB a pose,
 *  which is wrong for a screen whose whole job is to be on screen briefly. */
export type GGLoadingBlob =
  | 'blobIdleSm'
  | 'blobThinkingSm'
  | 'blobCoolSm'
  | 'blobMoneySm'
  | 'blobCelebrateSm'
  | 'blobNervousSm'
  | 'blobLaughingSm'
  | 'blobShockedSm'
  | 'blobSleepingSm'
  | 'blobGhostSm'

export interface GGLoadingScreenProps {
  /** The big tilted word: what the player is about to see ("Sklep", "Karnet"). */
  title: string
  /** The status line under the bar. Polish, short. */
  status?: string
  /** Which blob hops on the wall. */
  blob?: GGLoadingBlob
  /** Which school corridor strip drifts behind (1 to 6). */
  pano?: number
  /** Narrows the tip pool to the screen being loaded. */
  tipCategory?: TipCategory
  /** Accent for the title slab and the hazard fill. Any CSS colour. */
  tone?: string
  /** Title colour on the slab: ink on the light accents, white on purple. */
  ink?: string
  /** Optional corner sticker from the icon set, e.g. ['fun', 'trophy']. */
  sticker?: [Parameters<typeof ggIcon>[0], string]
}

/**
 * The between-screens wall every `(app)` segment shows while its page
 * streams: a school corridor drifting behind, a blob hopping, a hazard-tape
 * bar crawling and a tip to read. It reads as a game loading screen, not a
 * website spinner.
 *
 * Server component, no state. All motion is CSS (components/shell/shell.css,
 * `.gg-load*`), so both reduced-motion switches collapse it: the stack then
 * appears at once and holds still. It also waits 150 ms before it shows, so a
 * fast hop between tabs never flashes it.
 *
 * A screen reader hears one `role="status"` line and the tip rotator (its own
 * polite live region); the art is all `aria-hidden`.
 */
export default function GGLoadingScreen({
  title,
  status = 'Wczytuję',
  blob = 'blobIdleSm',
  pano = 2,
  tipCategory,
  tone = 'var(--gg-yellow)',
  ink = '#141118',
  sticker,
}: GGLoadingScreenProps) {
  const toneStyle = { '--gg-load-tone': tone } as CSSProperties

  return (
    <div aria-busy="true" className="gg-load" style={toneStyle}>
      <span role="status" className="sr-only">
        {status}: {title}
      </span>

      {/* The wall: a real school corridor, inked over so the stack reads. */}
      <GGPanoBackdrop index={pano} seconds={60} className="opacity-55" />
      <GGScrim from="rgb(20 11 32 / 0.55)" to="rgb(20 11 32 / 0.92)" />
      <GGDotWash opacity={0.35} />

      {/* Corner stickers. Leaves only, so the float never moves the wall. */}
      <img
        aria-hidden
        alt=""
        src={ggArt('sparkleWhite')}
        width={64}
        height={64}
        className="pointer-events-none absolute left-[6%] top-[9%] z-[1] w-12 rotate-[-12deg] opacity-80 sm:w-16"
        style={{ animation: 'ggfloat 4.2s ease-in-out infinite' }}
      />
      {sticker && (
        <img
          aria-hidden
          alt=""
          src={ggIcon(sticker[0], sticker[1])}
          width={72}
          height={72}
          className="pointer-events-none absolute bottom-[10%] right-[7%] z-[1] w-14 rotate-[14deg] drop-shadow-[3px_4px_0_rgb(0_0_0_/_0.4)] sm:w-[72px]"
          style={{ animation: 'ggfloat 5s ease-in-out 0.6s infinite' }}
        />
      )}

      <div className="gg-load-inner" aria-hidden>
        <span
          className="inline-block border-[3px] border-[var(--gg-edge)] px-4 py-1.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_rgb(0_0_0_/_0.45)]"
          style={{ background: tone, rotate: '-3deg' }}
        >
          <span className="gg-load-title block" style={{ color: ink }}>
            {title}
          </span>
        </span>

        <div className="gg-load-mascot">
          <img
            alt=""
            src={ggArt(blob)}
            width={256}
            height={256}
            className="gg-load-blob"
          />
          <span className="gg-load-shadow" />
        </div>

        <div className="gg-load-track">
          <span className="gg-load-fill" />
        </div>

        <span className="gg-load-status">
          {status}
          <i />
          <i />
          <i />
        </span>
      </div>

      {/* Outside the aria-hidden stack: the rotator is its own polite live
          region and is worth hearing. */}
      <div className="gg-load-tip">
        <TipRotator category={tipCategory} intervalMs={5000} />
      </div>
    </div>
  )
}
