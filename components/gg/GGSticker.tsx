import { ggArt, type GGArtKey } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

export interface GGStickerProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  art: GGArtKey
  /** Base rotation, fed to the ggfloat keyframes. */
  rotate?: number
  /** Seconds for one float cycle. Omit to hold still. */
  float?: number
  delay?: number
}

/**
 * A floating piece of die-cut art.
 *
 * Renders **nothing** when the asset is still pending and has no fallback, so
 * artwork that has not been committed yet is simply absent rather than a
 * broken image. See DESIGN_ASSETS.md.
 */
export function GGSticker({
  art,
  rotate = 0,
  float,
  delay = 0,
  className,
  style,
  alt = '',
  ...rest
}: GGStickerProps) {
  const src = ggArt(art)
  if (!src) return null

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      draggable={false}
      aria-hidden={alt === '' ? true : undefined}
      className={cn('pointer-events-none select-none', className)}
      style={{
        ['--r' as string]: `${rotate}deg`,
        transform: `rotate(${rotate}deg)`,
        filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.3))',
        ...(float
          ? { animation: `ggfloat ${float}s ease-in-out ${delay}s infinite` }
          : null),
        ...style,
      }}
      {...rest}
    />
  )
}
