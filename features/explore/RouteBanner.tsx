'use client'

/**
 * The route you are following, over the top of the 360: which step this is,
 * what the next arrow says, and how far is left. On arrival it says so and
 * offers to finish. A hidden polite live region reads every new step out
 * without the focus moving.
 */

export interface RouteBannerProps {
  /** Where the route goes. */
  targetLabel: string
  /** 1-based number of the next step, and how many there are. */
  step: number
  total: number
  /** The label of the arrow to take next; null on arrival. */
  nextLabel: string | null
  /** Metres still to walk. */
  metresLeft: number
  arrived: boolean
  /** Turn to the next arrow (it may be behind you). */
  onShowNext?: () => void
  onCancel: () => void
}

export default function RouteBanner({
  targetLabel,
  step,
  total,
  nextLabel,
  metresLeft,
  arrived,
  onShowNext,
  onCancel,
}: RouteBannerProps) {
  return (
    <div
      className={`pointer-events-auto flex w-full max-w-[560px] items-stretch border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] ${
        arrived ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
      }`}
    >
      <span aria-hidden className={`w-2 flex-none ${arrived ? 'bg-[#141118]' : 'bg-[var(--gg-pink)]'}`} />
      {/* What a screen reader hears at each step, once. */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {arrived
          ? `Jesteś na miejscu: ${targetLabel}`
          : `Krok ${step} z ${total}. ${nextLabel ? `Idź: ${nextLabel}.` : ''} Do celu ${metresLeft} m.`}
      </span>
      {arrived ? (
        <div className="min-w-0 flex-1 px-2.5 py-1.5">
          <p className="m-0 font-mono text-[11px] font-bold uppercase tracking-[1px]">Jesteś na miejscu</p>
          <p className="m-0 truncate font-display text-[16px] uppercase leading-tight tracking-[0.5px]">
            {targetLabel}
          </p>
        </div>
      ) : (
        /* The whole text is the button: a tap turns you to the next arrow,
           which may be behind you. */
        <button
          type="button"
          onClick={onShowNext}
          disabled={!onShowNext}
          title={onShowNext ? 'Pokaż następną strzałkę' : undefined}
          className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col justify-center border-0 bg-transparent px-2.5 py-1.5 text-left text-inherit disabled:cursor-default"
        >
          {/* Wraps rather than truncates: on a phone the end of this line was
              cut, and the end was the metres left. Those come first now. */}
          <span className="block max-w-full font-mono text-[11px] font-bold uppercase leading-snug tracking-[1px] text-[var(--gg-muted)] [overflow-wrap:anywhere]">
            Krok {step} z {total} · {metresLeft} m · <span className="inline-block">do: {targetLabel}</span>
          </span>
          <span className="block max-w-full truncate font-ui text-[15px] font-bold leading-tight">
            {nextLabel ? `Idź: ${nextLabel}` : 'Idź za różową strzałką'}
          </span>
        </button>
      )}
      <button
        type="button"
        onClick={onCancel}
        aria-label={arrived ? 'Zakończ trasę' : `Przerwij trasę do: ${targetLabel}`}
        className={`flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center border-0 border-l-[3px] border-[var(--gg-edge)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] ${
          arrived ? 'bg-[#141118] text-[var(--gg-lime)]' : 'bg-[var(--gg-paper)] text-[var(--gg-ink)] hover:text-[var(--gg-pink)]'
        }`}
      >
        {arrived ? 'Gotowe' : 'Zakończ'}
      </button>
    </div>
  )
}
