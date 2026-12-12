import { cn } from '@/lib/utils'
import { contactCategoryMeta, parseContactCategory } from './categories'

/**
 * The category of a stored contact thread, as a small dashed tape. Shared by
 * the player's own list on /contact and the staff inbox
 * (features/moderation/MessagesTab.tsx), so both read the same label.
 * Anything that is not a known slug renders nothing.
 */
export function CategoryTape({ category, className }: { category?: string | null; className?: string }) {
  const slug = parseContactCategory(category)
  if (!slug) return null
  return (
    <span
      className={cn(
        'inline-block flex-none border-2 border-dashed border-[var(--gg-sketch)] px-1.5 py-px font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)]',
        className,
      )}
    >
      {contactCategoryMeta(slug).label}
    </span>
  )
}
