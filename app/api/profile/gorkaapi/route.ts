import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { requireSameOrigin } from '@/lib/originCheck'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'
import { gorkaApiProfileView, NoPasswordError, NotLinkedError, unlinkAccount } from '@/lib/gorkaapi/accounts'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Five unlinks per account per ten minutes. Unlinking is rare and deliberate,
// and the limit is per user rather than per IP because the only thing worth
// throttling here is a script hammering one account's link row.
const unlinkRateLimit = createRateLimitStore()
const UNLINK_LIMIT = 5
const UNLINK_WINDOW_MS = 10 * 60 * 1000

function noStore(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store')
  return response
}

/** The player's own GorkaAPI link, for the profile page. */
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) {
    return noStore(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
  }

  if (!isGorkaApiConfigured()) {
    return noStore(NextResponse.json({ error: 'GorkaAPI jest niedostępne', code: 'disabled' }, { status: 503 }))
  }

  try {
    const view = await gorkaApiProfileView(parseInt(session.user.id))
    return noStore(NextResponse.json(view))
  } catch {
    return noStore(NextResponse.json({ error: 'Błąd serwera' }, { status: 500 }))
  }
}

/**
 * Detach GorkaAPI from the signed-in account.
 *
 * The origin check comes before the session read for the same reason it does in
 * the Discord link handshake: this mutates on the strength of a cookie alone,
 * so any page the attacker controls could otherwise fire it in a logged-in
 * visitor's browser and quietly strip their login method.
 *
 * Deliberately not gated on the feature being configured. An account linked
 * before a deploy dropped the environment variables must still be able to let
 * go of the link.
 */
export async function DELETE(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return noStore(wrongOrigin)

  const session = await auth()
  if (!session?.user?.id) {
    return noStore(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
  }
  const userId = parseInt(session.user.id)

  if (!checkRateLimit(unlinkRateLimit, String(userId), UNLINK_LIMIT, UNLINK_WINDOW_MS)) {
    return noStore(NextResponse.json({ error: 'Zbyt wiele prób. Odczekaj chwilę.' }, { status: 429 }))
  }

  try {
    await unlinkAccount(userId)
    return noStore(NextResponse.json({ ok: true }))
  } catch (error) {
    // An account created by the GorkaAPI flow has no password to fall back on,
    // so unlinking would lock it shut forever. The profile page turns this code
    // into an invitation to set one first.
    if (error instanceof NoPasswordError) {
      return noStore(NextResponse.json({ code: 'no_password' }, { status: 409 }))
    }
    if (error instanceof NotLinkedError) {
      return noStore(NextResponse.json({ error: 'Brak połączenia z GorkaAPI' }, { status: 404 }))
    }
    console.error('gorkaapi: unlink failed', error)
    return noStore(NextResponse.json({ error: 'Błąd serwera' }, { status: 500 }))
  }
}
