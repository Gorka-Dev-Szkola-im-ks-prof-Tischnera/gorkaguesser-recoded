import type { ComponentPropsWithoutRef } from 'react'
import { StyledName } from '@/components/names/StyledName'
import { getFontFamily } from '@/lib/shopFonts'

/**
 * A player's name as they chose it to look: the nickname style
 * (lib/nameStyles.ts, `gg-name-*` classes) and the font they equipped.
 *
 * No client JS, so it renders in server components too. The font goes on the
 * element as an inline style so it wins over the `font-ui` / `font-display`
 * class a surface puts on the surrounding text (the profile h1 used to lose
 * the bought font that way). One line by default, cut with an ellipsis, with
 * the full name in `title`: a name never pushes a row wider than the phone.
 */
export function PlayerName({
  name,
  nameEffect,
  fontName,
  truncate = true,
  className,
  style,
  ...rest
}: {
  name: string
  /** ShopItem.nameEffect of the equipped nickname style. */
  nameEffect?: string | null
  /** ShopItem.name of the equipped font. */
  fontName?: string | null
  /** False lets a name wrap (a profile h1 on a wide screen). Default true. */
  truncate?: boolean
} & Omit<ComponentPropsWithoutRef<'span'>, 'children'>) {
  const fontFamily = getFontFamily(fontName)
  const cls = [truncate ? 'block min-w-0 max-w-full truncate' : null, className].filter(Boolean).join(' ')
  return (
    <StyledName
      styleId={nameEffect}
      className={cls || undefined}
      style={fontFamily ? { ...style, fontFamily } : style}
      title={truncate ? name : undefined}
      {...rest}
    >
      {name}
    </StyledName>
  )
}
