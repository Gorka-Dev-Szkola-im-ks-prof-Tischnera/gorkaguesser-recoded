import type { ComponentPropsWithoutRef } from 'react'
import { nameStyleClass } from '@/lib/nameStyles'
import './names.css'

/**
 * A player's name in their equipped nickname style.
 *
 * Renders a plain <span> (no client JS, so it works in server components) with
 * the `gg-name-*` classes from lib/nameStyles.ts, and loads names.css. With no
 * style, or an unknown id, it is just a span, so callers can always use it.
 * Truncation and font are the caller's: pass `className="truncate"` and a
 * `style={{ fontFamily }}` as usual.
 */
export function StyledName({
  styleId,
  className,
  ...rest
}: { styleId?: string | null } & ComponentPropsWithoutRef<'span'>) {
  const styled = nameStyleClass(styleId)
  const cls = [styled, className].filter(Boolean).join(' ')
  return <span className={cls || undefined} {...rest} />
}
