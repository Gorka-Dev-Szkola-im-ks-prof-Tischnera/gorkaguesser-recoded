import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { containsProfanity } from '@/lib/profanity'
import { sendEmailVerificationEmail } from '@/lib/email'
import { generateVerificationCode } from '@/lib/verificationCode'
import { findUserIdByEmail, normalizeEmail } from '@/lib/emailLookup'
import { clientIp } from '@/lib/rateLimit'
import { requireSameOrigin } from '@/lib/originCheck'
import { requestFriendOnReferral } from '@/lib/friends'
import { classicRegistrationEnabled } from './classic'

const schema = z.object({
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/, 'Tylko litery, cyfry i _'),
  displayName: z.string().trim().min(1, 'Nazwa wyświetlana jest wymagana').max(32, 'Nazwa wyświetlana może mieć max. 32 znaki').regex(/^[\p{L}\p{N}\p{M}_\- ]+$/u, 'Nazwa wyświetlana zawiera niedozwolone znaki'),
  email: z.email('Nieprawidłowy email'),
  password: z.string().min(8, 'Hasło musi mieć min. 8 znaków'),
  referralCode: z.string().optional(),
  captchaToken: z.string().min(1, 'Wymagana weryfikacja CAPTCHA'),
})

type CaptchaResult = { ok: true } | { ok: false; error: string }

/**
 * Cloudflare Turnstile siteverify. A token is single-use and lives five
 * minutes, so the two failures a real player hits are not "you are a bot":
 * they are "that token was already spent" (the previous submit was rejected
 * for an unrelated reason and the form re-sent the same token) and "it
 * expired while you were typing". Both get a message that says what to do,
 * and the register page resets the widget on any failed submit so the next
 * attempt carries a fresh token.
 */
async function verifyCaptcha(token: string, ip: string | null): Promise<CaptchaResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) {
    // Skipping is for local dev only. A production deploy that forgot the
    // variable must not silently accept scripted mass registration.
    if (process.env.NODE_ENV !== 'production') return { ok: true }
    console.error('[register] TURNSTILE_SECRET_KEY is not set; refusing registration')
    return { ok: false, error: 'Rejestracja jest chwilowo niedostępna' }
  }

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
    console.error('register: turnstile siteverify unreachable', err)
    return { ok: false, error: 'Nie udało się sprawdzić weryfikacji CAPTCHA. Spróbuj ponownie za chwilę.' }
  }

  if (data.success === true) return { ok: true }

  const codes = data['error-codes'] ?? []
  console.warn('register: turnstile rejected token', codes)
  if (codes.includes('timeout-or-duplicate') || codes.includes('invalid-input-response')) {
    return { ok: false, error: 'Weryfikacja CAPTCHA wygasła. Kliknij "Zakładam konto" jeszcze raz.' }
  }
  return { ok: false, error: 'Weryfikacja CAPTCHA nie powiodła się' }
}

export async function POST(request: Request) {
  // Before the body is even read: a switched-off route does no work at all,
  // and in particular spends no Turnstile token and touches no table.
  if (!classicRegistrationEnabled()) {
    return NextResponse.json(
      {
        error:
          'Zakładanie kont hasłem jest wyłączone. Nowe konto założysz szkolnym mailem: wejdź na /register i kliknij „Załóż konto szkolnym mailem”.',
        code: 'classic_registration_off',
      },
      { status: 410 },
    )
  }

  // Same rule as every other cookie-free form that writes: the request has to
  // come from one of our own pages. fetch always sends Origin on a POST.
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
    }

    const { username, displayName, password, referralCode, captchaToken } = parsed.data
    // Stored lowercased, so the case-sensitive unique index means what every
    // lookup assumes it means. See lib/emailLookup.ts for the history.
    const email = normalizeEmail(parsed.data.email)

    const rawIp = clientIp(request.headers)
    const ip = rawIp === 'unknown' ? null : rawIp
    const captcha = await verifyCaptcha(captchaToken, ip)
    if (!captcha.ok) {
      return NextResponse.json({ error: captcha.error }, { status: 400 })
    }

    if (containsProfanity(username)) {
      return NextResponse.json({ error: 'Niedozwolona nazwa użytkownika' }, { status: 400 })
    }

    if (containsProfanity(displayName)) {
      return NextResponse.json({ error: 'Niedozwolona nazwa wyświetlana' }, { status: 400 })
    }

    const usernameTaken = await prisma.user.findUnique({ where: { username }, select: { id: true } })
    if (usernameTaken) {
      return NextResponse.json({ error: 'Nazwa użytkownika zajęta' }, { status: 409 })
    }

    // Case-insensitive and Gmail-folded, so an old account stored as
    // `Jan.Kowalski@gmail.com` is found and the player is told to recover it
    // rather than handed a second one on the same inbox.
    const emailTaken = await findUserIdByEmail(email)
    if (emailTaken !== null) {
      return NextResponse.json({ error: 'Email już używany. Masz już konto? Użyj "Zapomniałem hasła".' }, { status: 409 })
    }

    // Resolve referral code to referrer ID
    let referredById: number | undefined
    if (referralCode) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode },
        select: { id: true },
      })
      if (referrer) referredById = referrer.id
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const { code: verifyCode, codeHash: verifyCodeHash, expires: verifyExpires } = generateVerificationCode(30 * 60 * 1000)

    const user = await prisma.user.create({
      data: {
        username,
        displayName,
        email,
        passwordHash,
        referralCode: username,
        referredById,
        emailVerified: false,
        emailVerifyCode: verifyCodeHash,
        emailVerifyExpires: verifyExpires,
      },
      select: { id: true, username: true, displayName: true, email: true },
    })

    // Signed up through a friend's invite link: the referrer gets a friend
    // request from them to accept (idempotent, never throws).
    if (referredById) await requestFriendOnReferral(referredById, user.id)

    // The account exists from here on. If the mail provider is down, a 500
    // would send the player back to a form that now answers "email already
    // used" and a captcha that has to be solved again, with no way forward.
    // The verify-email page has a "send again" button, so land them there.
    try {
      await sendEmailVerificationEmail(email, verifyCode)
    } catch (err) {
      console.error('register: verification mail failed for user', user.id, err)
      return NextResponse.json({ user, pendingVerification: true, mailFailed: true }, { status: 201 })
    }

    return NextResponse.json({ user, pendingVerification: true }, { status: 201 })
  } catch (err) {
    console.error('register error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
