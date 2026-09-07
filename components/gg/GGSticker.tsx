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
 * A floating piece of die-cut art — the blobs, sparkles and Y2K trinkets stuck
 * around the edges of every screen.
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

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      draggable={false}
      aria-hidden={alt === '' ? true : undefined}
      className={cn('gg-sticker pointer-events-none select-none', className)}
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
