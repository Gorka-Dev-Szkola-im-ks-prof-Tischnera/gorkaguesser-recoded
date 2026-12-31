/** What a request of the panel comes back with. The server's own sentence is the error, so it is always shown as it is. */
export type Answer<T> = { ok: true; data: T } | { ok: false; error: string; status: number; code?: string; /** the whole answer, for what else is in it */ said?: unknown }

const LOST = 'Nie ma połączenia z serwerem. Sprawdź internet i spróbuj jeszcze raz.'
const SIGNED_OUT = 'Sesja wygasła. Odśwież stronę i zaloguj się jeszcze raz.'

/** One request with JSON or a form in it. Never throws. */
export async function send<T = unknown>(url: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', body?: unknown): Promise<Answer<T>> {
  const form = body instanceof FormData
  try {
    const res = await fetch(url, {
      method,
      cache: 'no-store',
      ...(body === undefined ? {} : form ? { body } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    // Somebody who is signed out or lost the role is sent to another page, and that one is no JSON.
    if (res.redirected || !res.headers.get('content-type')?.includes('json')) return { ok: false, error: SIGNED_OUT, status: res.status }
    const data: unknown = await res.json()
    if (res.ok) return { ok: true, data: data as T }
    const said = data as { error?: unknown; code?: unknown } | null
    return {
      ok: false,
      error: typeof said?.error === 'string' && said.error !== 'Forbidden' ? said.error : 'Serwer odmówił. Spróbuj jeszcze raz.',
      status: res.status,
      code: typeof said?.code === 'string' ? said.code : undefined,
      said: data,
    }
  } catch {
    return { ok: false, error: LOST, status: 0 }
  }
}

/** A change that still waits when the page goes away. The browser finishes it alone, nobody is left to read the answer. */
export function sendLast(url: string, method: 'POST' | 'PUT' | 'PATCH', body?: unknown): void {
  void fetch(url, { method, keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }).catch(() => {})
}
