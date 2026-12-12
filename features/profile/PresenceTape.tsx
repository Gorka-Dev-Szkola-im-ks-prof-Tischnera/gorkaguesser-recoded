import { cn } from '@/lib/utils'
import { PRESENCE_LABELS, type VisibleStatus } from '@/lib/socket/realtimeContract'

/**
 * "online" / "w lobby" / "w grze" / "offline" as a small tape, in the same
 * colours as the realtime layer's online list (components/realtime). Hook
 * free, so a server page can draw it too.
 */
const TONE: Record<VisibleStatus, string> = {
  online: 'border-solid bg-[var(--gg-lime)] text-[#141118]',
  lobby: 'border-solid bg-[var(--gg-cyan)] text-[#141118]',
  game: 'border-solid bg-[var(--gg-pink)] text-white',
  offline: 'border-dashed border-[var(--gg-sketch)] bg-transparent text-[var(--gg-meta)]',
}

export function PresenceTape({ status, className }: { status: VisibleStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block flex-none border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold uppercase leading-tight tracking-[1px]',
        TONE[status],
        className,
      )}
    >
      {PRESENCE_LABELS[status]}
    </span>
  )
}
