'use client'

import { ggArt } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- mascot art from /public. */

/**
 * In place of the loader when a game could not start (no panoramas left for
 * these settings, a dead connection, a server error): what happened, and a
 * way on. Before this the solo screen span on "Ładowanie gry" for ever.
 */
export default function GameLoadError({
  title = 'Gra nie wystartowała',
  message,
  onRetry,
  retryLabel = 'Spróbuj jeszcze raz',
  onBack,
  backLabel = 'Wróć do menu',
}: {
  title?: string
  message: string
  onRetry?: () => void
  retryLabel?: string
  onBack: () => void
  backLabel?: string
}) {
  return (
    <div role="alert" className="gg-surface gg-pop-in flex w-full max-w-[420px] -rotate-1 flex-col items-center gap-3 px-6 py-7 text-center sm:px-8">
      <img
        src={ggArt('blobSad')}
        alt=""
        aria-hidden
        draggable={false}
        width={84}
        height={84}
        className="w-[84px] select-none object-contain"
        style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.3))' }}
      />
      <h1 className="m-0 font-display text-[24px] uppercase leading-tight tracking-[1px] text-[var(--gg-ink)]">{title}</h1>
      <p className="m-0 font-ui text-[15px] text-[var(--gg-muted)]">{message}</p>
      <div className="mt-2 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="gg-press min-h-11 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2.5 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)]"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            {retryLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onBack}
          className="gg-press min-h-11 cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-5 py-2.5 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          {backLabel}
        </button>
      </div>
    </div>
  )
}
