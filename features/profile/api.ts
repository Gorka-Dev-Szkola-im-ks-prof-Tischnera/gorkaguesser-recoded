'use client'

/** What an endpoint answered. `error` is a sentence for the player: the server's own when it sent one. */
export type Answer<T> = { ok: true; data: T } | { ok: false; error: string; status: number }

/** One request of the profile, the notifications or the settings. It never throws: no connection is an answer too. */
export async function call<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: object): Promise<Answer<T>> {
  const form = body instanceof FormData
  try {
    const res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: body && !form ? { 'Content-Type': 'application/json' } : undefined,
      body: form ? body : body && JSON.stringify(body),
    })
    // A session that has ended is sent on to /login by the proxy, and that page answers 200.
    if (res.ok && res.redirected) return { ok: false, status: 401, error: 'Sesja wygasła. Zaloguj się jeszcze raz.' }
    const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null
    if (res.ok) return { ok: true, data: data as T }
    return { ok: false, status: res.status, error: data?.error ?? 'Coś poszło nie tak. Spróbuj ponownie.' }
  } catch {
    return { ok: false, status: 0, error: 'Brak połączenia. Spróbuj za chwilę.' }
  }
}
