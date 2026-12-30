export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; error: string }

const SORRY = 'Coś poszło nie tak. Spróbuj jeszcze raz.'

/** A change on the server. When it is refused there is always a sentence for the player; `status` is 0 without a connection. */
export async function send<T = unknown>(method: 'POST' | 'PATCH' | 'DELETE', url: string, body?: unknown): Promise<Answer<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = (await res.json().catch(() => null)) as (T & { error?: unknown }) | null
    if (res.ok && data) return { ok: true, data }
    // A session that has ended is sent on to /login by the proxy, and that page answers 200.
    if (res.status === 401 || (res.ok && res.redirected)) return { ok: false, status: 401, error: 'Sesja wygasła. Zaloguj się jeszcze raz.' }
    return { ok: false, status: res.status, error: typeof data?.error === 'string' && res.status < 500 ? data.error : SORRY }
  } catch {
    return { ok: false, status: 0, error: 'Brak połączenia. Spróbuj jeszcze raz.' }
  }
}
