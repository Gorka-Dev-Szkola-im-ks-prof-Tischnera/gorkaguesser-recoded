export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; error: string }

const SORRY = 'Nie udało się. Spróbuj ponownie.'

/** Routes answer with a Polish sentence or with a code for the program: "COOLDOWN_ACTIVE". */
const IS_CODE = /^[A-Z_]+$/

/**
 * A claim or a code on its way to the server. When it fails there is always a sentence for the player: the one in `words` for what the
 * server said, or the server's own. `status` is 0 without a connection.
 */
export async function post<T>(url: string, body?: unknown, words?: Record<string, string>): Promise<Answer<T>> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null
    if (res.ok && data) return { ok: true, data }
    if (res.status === 401) return { ok: false, status: 401, error: 'Sesja wygasła. Zaloguj się jeszcze raz.' }
    const said = data?.error ?? ''
    return { ok: false, status: res.status, error: words?.[said] ?? (said && !IS_CODE.test(said) ? said : SORRY) }
  } catch {
    return { ok: false, status: 0, error: 'Błąd połączenia. Spróbuj ponownie.' }
  }
}
