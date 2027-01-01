import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { containsProfanity } from '@/lib/profanity'
import { sendEmailVerificationEmail } from '@/lib/email'
import { generateVerificationCode } from '@/lib/verificationCode'
import { findUserIdByEmail, normalizeEmail } from '@/lib/emailLookup'
import { freeUsername, uniqueTargetOf } from '@/lib/freeUsername'
import { checkRateLimit, clientIp, createRateLimitStore } from '@/lib/rateLimit'
import { requireSameOrigin } from '@/lib/originCheck'
import { requestFriendOnReferral } from '@/lib/friends'
import { verifyTurnstile } from '@/lib/turnstile'
import { classicRegistrationEnabled } from './classic'

const schema = z.object({
  /** What others see. The username is made out of it. */
  nick: z.string().trim().min(1, 'Nick jest wymagany').max(32, 'Nick może mieć najwyżej 32 znaki').regex(/^[\p{L}\p{N}\p{M}_\- ]+$/u, 'Nick: tylko litery, cyfry, spacje, - i _'),
  email: z.email('Nieprawidłowy e-mail'),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(200, 'Hasło może mieć najwyżej 200 znaków'),
  referralCode: z.string().max(64).optional(),
  captchaToken: z.string().max(4096).optional(),
})

const CODE_MS = 30 * 60 * 1000

/* Turnstile is the guard against scripts. This one only keeps a single address from making accounts all day, so it is wide: a whole class
   signing up in one lesson comes from one address. */
const attempts = createRateLimitStore()
const ATTEMPTS = 80
const ATTEMPTS_MS = 60 * 60 * 1000

const no = (error: string, status: number, field?: 'nick' | 'email' | 'password') => NextResponse.json({ error, ...(field ? { field } : {}) }, { status })
const MAIL_TAKEN = 'Ten mail ma już konto. Zaloguj się na nie albo ustaw nowe hasło.'

/**
 * A new account with a nick, an e-mail and a password. The form signs in with them right after this, and the code from the mail can wait
 * three days (proxy.ts).
 */
export async function POST(request: Request) {
  // Before the body is even read: a switched-off route does no work at all,
  // and in particular spends no Turnstile token and touches no table.
  if (!classicRegistrationEnabled()) {
    return NextResponse.json({ error: 'Zakładanie kont z hasłem jest teraz wyłączone. Załóż konto szkolnym mailem.', code: 'classic_registration_off' }, { status: 410 })
  }

  // Same rule as every other cookie-free form that writes: the request has to
  // come from one of our own pages. fetch always sends Origin on a POST.
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin

  try {
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      const { message, path } = parsed.error.issues[0]
      const field = path[0]
      return field === 'nick' || field === 'email' || field === 'password' ? no(message, 400, field) : no('Nieprawidłowe dane', 400)
    }
    const { nick, password, referralCode, captchaToken } = parsed.data
    // Stored lowercased, so the case-sensitive unique index means what every
    // lookup assumes it means. See lib/emailLookup.ts for the history.
    const email = normalizeEmail(parsed.data.email)

    const ip = clientIp(request.headers)
    if (!checkRateLimit(attempts, ip, ATTEMPTS, ATTEMPTS_MS)) return no('Za dużo nowych kont z tej sieci. Spróbuj za godzinę.', 429)
    const human = await verifyTurnstile(captchaToken, ip === 'unknown' ? null : ip, 'register')
    if (!human.ok) return no(human.error, 400)

    if (containsProfanity(nick)) return no('Ten nick nie przejdzie. Wymyśl inny.', 400, 'nick')

    // Case-insensitive and Gmail-folded, so an old account stored as
    // `Jan.Kowalski@gmail.com` is found and the player is told to recover it
    // rather than handed a second one on the same inbox.
    if (await findUserIdByEmail(email) !== null) return no(MAIL_TAKEN, 409, 'email')

    const referrer = referralCode ? await prisma.user.findUnique({ where: { referralCode }, select: { id: true } }) : null
    const passwordHash = await bcrypt.hash(password, 12)
    const { code, codeHash, expires } = generateVerificationCode(CODE_MS)

    const create = async () => {
      const username = await freeUsername(nick)
      return prisma.user.create({
        data: {
          username,
          displayName: nick,
          email,
          passwordHash,
          referralCode: username,
          referredById: referrer?.id,
          emailVerified: false,
          emailVerifyCode: codeHash,
          emailVerifyExpires: expires,
        },
        select: { id: true, username: true },
      })
    }
    // Two people with one nick in the same moment: the unique index refuses the later one, who gets the next free name.
    const user = await create().catch((err) => {
      const target = uniqueTargetOf(err)
      if (!target || target.includes('email')) throw err
      return create()
    }).catch((err) => {
      if (uniqueTargetOf(err)?.includes('email')) return null
      throw err
    })
    if (!user) return no(MAIL_TAKEN, 409, 'email')

    // Signed up through a friend's invite link: the referrer gets a friend
    // request from them to accept (idempotent, never throws).
    if (referrer) await requestFriendOnReferral(referrer.id, user.id)

    // The account exists from here on, so a mail that did not go out is no reason to fail. Without a code in the row the next page
    // offers to send one instead of waiting for one that never comes.
    try {
      await sendEmailVerificationEmail(email, code)
    } catch (err) {
      console.error('register: verification mail failed for user', user.id, err)
      await prisma.user.update({ where: { id: user.id }, data: { emailVerifyCode: null, emailVerifyExpires: null } })
    }
    return NextResponse.json({ username: user.username }, { status: 201 })
  } catch (err) {
    console.error('register error', err)
    return no('Coś się zepsuło po naszej stronie. Spróbuj jeszcze raz.', 500)
  }
}
