/** Parse Panorama.validFloors (JSON as TEXT). Malformed means "only the true floor". */
export function parseValidFloors(raw: string | null | undefined): number[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]')
    if (Array.isArray(parsed)) return parsed.filter((f): f is number => typeof f === 'number')
  } catch { /* fall through */ }
  return []
}
