import { getSelectedField } from './prismaSelect'

export type EquippableCategory = 'avatar_frame' | 'profile_theme' | 'title' | 'font'
export type EquippedField = 'equippedFrameId' | 'equippedThemeId' | 'equippedTitleId' | 'equippedFontId'

/** Which User column holds the equipped item id for a given shop-item category. */
export const CATEGORY_TO_FIELD: Record<string, EquippedField> = {
  avatar_frame: 'equippedFrameId',
  profile_theme: 'equippedThemeId',
  title: 'equippedTitleId',
  font: 'equippedFontId',
}

/** Read the currently-equipped item id back off a `select: { [field]: true }` user row. */
export function getEquippedId(user: Record<string, unknown> | null | undefined, field: EquippedField): number | null | undefined {
  return getSelectedField<number | null>(user, field)
}
