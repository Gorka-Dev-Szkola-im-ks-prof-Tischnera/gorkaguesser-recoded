import { getSelectedField } from './prismaSelect'

export type EquippableCategory = 'avatar_frame' | 'profile_theme' | 'title' | 'font' | 'guess_pin'
export type EquippedField = 'equippedFrameId' | 'equippedThemeId' | 'equippedTitleId' | 'equippedFontId' | 'equippedPinId'

/** Which User column holds the equipped item id for a given shop-item category. */
export const CATEGORY_TO_FIELD: Record<string, EquippedField> = {
  avatar_frame: 'equippedFrameId',
  profile_theme: 'equippedThemeId',
  title: 'equippedTitleId',
  font: 'equippedFontId',
  guess_pin: 'equippedPinId',
}

/**
 * Every category the shop UI may offer an "equip" button for. Kept here rather
 * than spelled out per component: the card and the preview modal used to carry
 * their own array each, and they had already drifted (the card was missing
 * `font`, so a bought font could be equipped from the modal and not the shelf).
 */
export const EQUIPPABLE_CATEGORIES: readonly string[] = Object.keys(CATEGORY_TO_FIELD)

/** Read the currently-equipped item id back off a `select: { [field]: true }` user row. */
export function getEquippedId(user: Record<string, unknown> | null | undefined, field: EquippedField): number | null | undefined {
  return getSelectedField<number | null>(user, field)
}
