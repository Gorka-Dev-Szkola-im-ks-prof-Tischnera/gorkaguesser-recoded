/**
 * Cloudflare Turnstile siteverify, for the public forms that take writes from
 * people without an account (the guest contact form; registration has its own
 * copy in app/api/auth/register/route.ts with register-specific wording).
 *
 * A token is single-use and lives five minutes, so the two failures a real
 * person hits are not "you are a bot": they are "that token was already spent"
 * (the previous submit failed for another reason and the form re-sent it) and
 * "it expired while you were typing". Both get a message that says what to do,
 * and the form resets its widget on any failed submit.
 */

export type TurnstileResult = { ok: true } | { ok: false; error: string }

export async function verifyTurnstile(
  token: string | null | undefined,
  ip: string | null,
  context: string,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) {
    // Skipping is for local dev only. A production deploy that forgot the
    // variable must not silently accept scripted spam.
    if (process.env.NODE_ENV !== 'production') return { ok: true }
    console.error(`[${context}] TURNSTILE_SECRET_KEY is not set; refusing guest submission`)
    return { ok: false, error: 'Formularz jest chwilowo niedostępny dla niezalogowanych. Spróbuj później.' }
  }

  if (!token) return { ok: false, error: 'Potwierdź, że nie jesteś robotem' }

  const body = new URLSearchParams({ secret, response: token })
  if (ip) body.set('remoteip', ip)

  let data: { success?: boolean; 'error-codes'?: string[] }
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(10_000),
    })
    data = await res.json()
  } catch (err) {
    console.error(`[${context}] turnstile siteverify unreachable`, err)
    return { ok: false, error: 'Nie udało się sprawdzić weryfikacji CAPTCHA. Spróbuj ponownie za chwilę.' }
  }

  if (data.success === true) return { ok: true }

  const codes = data['error-codes'] ?? []
  console.warn(`[${context}] turnstile rejected token`, codes)
  if (codes.includes('timeout-or-duplicate') || codes.includes('invalid-input-response')) {
    return { ok: false, error: 'Weryfikacja CAPTCHA wygasła. Potwierdź ją jeszcze raz i wyślij ponownie.' }
  }
  return { ok: false, error: 'Weryfikacja CAPTCHA nie powiodła się' }
}
