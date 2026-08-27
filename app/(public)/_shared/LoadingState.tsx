import { GGSkeleton } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

/**
 * The design's ładowanie screen: a spinning CD, a handwritten line, the candy
 * progress track and a row of striped skeleton cards so the layout never jumps
 * when the real content lands.
 */
export function LoadingState({
  text = 'szukam panoramy…',
  info = 'ŁADOWANIE',
  cards = 3,
  className,
}: {
  text?: string
  info?: string
  cards?: number
  className?: string
}) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center gap-8 px-4 py-12', className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-col items-center gap-4">
        <img
          src={ggArt('cd')}
          alt=""
          aria-hidden
          draggable={false}
          width={96}
          height={96}
          className="w-24 select-none"
          style={{ animation: 'ggspin 1.6s linear infinite', filter: 'drop-shadow(4px 6px 0 var(--gg-shadow))' }}
        />
        <span className="-rotate-2 font-hand text-[26px] text-[var(--gg-pink)]">{text}</span>

        <div className="relative h-[18px] w-[min(320px,80vw)] overflow-hidden rounded-xl border-[3px] border-[var(--gg-edge)] bg-[var(--gg-track)] shadow-[inset_2px_3px_5px_rgb(0_0_0_/_0.35)]">
          <span
            aria-hidden
            className="absolute inset-y-[2px] w-[46%] rounded-lg"
            style={{
              background: 'repeating-linear-gradient(45deg, var(--gg-pink) 0 12px, var(--gg-orange) 12px 24px)',
              boxShadow: 'inset 0 2px 3px rgb(255 255 255 / 0.45)',
              animation: 'ggbar 1.5s ease-in-out infinite',
            }}
          />
        </div>

        <span className="gg-meta tracking-[2px]">{info}</span>
      </div>

      {cards > 0 && (
        <div className="grid w-[min(880px,94vw)] grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
          {Array.from({ length: cards }, (_, i) => (
            <div
              key={i}
              aria-hidden
              className={cn(
                'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]',
                i % 2 ? 'rotate-[0.5deg]' : '-rotate-[0.5deg]',
              )}
            >
              <GGSkeleton width="70%" height={16} />
              <GGSkeleton width="100%" height={12} className="mt-2.5" />
              <GGSkeleton width="45%" height={12} className="mt-1.5" />
            </div>
          ))}
        </div>
      )}

      <span className="sr-only">Ładowanie…</span>
    </div>
  )
}
