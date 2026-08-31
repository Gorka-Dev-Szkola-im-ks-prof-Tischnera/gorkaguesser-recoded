/**
 * Read a field off a Prisma result whose shape came from a dynamic
 * `select: { [key]: true }` — the field is present at runtime but TS can't
 * see it through the computed key, so every call site used to double-cast
 * through `unknown`/`Record<string, unknown>` by hand.
 */
export function getSelectedField<T>(row: Record<string, unknown> | null | undefined, key: string): T | undefined {
  return row?.[key] as T | undefined
}
