export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; error: string }

const SORRY = 'Coś poszło nie tak. Spróbuj jeszcze raz.'
const WORDS: Record<number, string> = {
  401: 'Sesja wygasła. Zaloguj się jeszcze raz.',
  429: 'Za szybko. Odczekaj chwilę i spróbuj jeszcze raz.',
  500: SORRY,
  502: SORRY,
  503: SORRY,
}

/** Some of the server's sentences end without a full stop, and another one may follow. */
const whole = (said: string) => (/[.!?…]$/.test(said) ? said : `${said}.`)

/**
 * One request of a loot screen: GET without a body, POST with one. When it fails there is always a sentence for the player: the server's own,
 * or the one in `words` for that status (some routes answer in English). `status` is 0 without a connection.
 */
export async function ask<T>(url: string, body?: unknown, words: Record<number, string> = {}): Promise<Answer<T>> {
  try {
    const res = await fetch(url, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = (await res.json().catch(() => null)) as (T & { error?: unknown; message?: unknown }) | null
    if (res.ok && data) return { ok: true, data }
    const said = [words[res.status], WORDS[res.status], data?.message, data?.error].find((x) => typeof x === 'string' && x)
    return { ok: false, status: res.status, error: typeof said === 'string' ? whole(said) : SORRY }
  } catch {
    return { ok: false, status: 0, error: 'Brak połączenia. Spróbuj jeszcze raz.' }
  }
}
