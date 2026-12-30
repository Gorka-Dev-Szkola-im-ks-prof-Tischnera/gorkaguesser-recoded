/** Runs a loader. One that fails is a line in the log and a message in its tab, not a broken page. */
export async function settle<T>(what: string, load: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false }> {
  try {
    return { ok: true, data: await load() }
  } catch (err) {
    console.error(`[panel ${what}]`, err instanceof Error ? err.message : err)
    return { ok: false }
  }
}
