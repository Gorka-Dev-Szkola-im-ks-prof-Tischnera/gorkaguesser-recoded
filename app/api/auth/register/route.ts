import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { containsProfanity } from '@/lib/profanity'
import { sendEmailVerificationEmail } from '@/lib/email'

const schema = z.object({
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/, 'Tylko litery, cyfry i _'),
  displayName: z.string().trim().min(1, 'Nazwa wyświetlana jest wymagana').max(32, 'Nazwa wyświetlana może mieć max. 32 znaki').regex(/^[\p{L}\p{N}\p{M}_\- ]+$/u, 'Nazwa wyświetlana zawiera niedozwolone znaki'),
  email: z.email('Nieprawidłowy email'),
  password: z.string().min(8, 'Hasło musi mieć min. 8 znaków'),
  referralCode: z.string().optional(),
  captchaToken: z.string().min(1, 'Wymagana weryfikacja CAPTCHA'),
})

async function verifyCaptcha(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true // skip in dev if not configured
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret, response: token }).toString(),
  })
  const data = await res.json()
  return data.success === true
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
    }

    const { username, displayName, email, password, referralCode, captchaToken } = parsed.data

    const captchaOk = await verifyCaptcha(captchaToken)
    if (!captchaOk) {
      return NextResponse.json({ error: 'Weryfikacja CAPTCHA nie powiodła się' }, { status: 400 })
    }

    if (containsProfanity(username)) {
      return NextResponse.json({ error: 'Niedozwolona nazwa użytkownika' }, { status: 400 })
    }

    if (containsProfanity(displayName)) {
      return NextResponse.json({ error: 'Niedozwolona nazwa wyświetlana' }, { status: 400 })
    }

    const exists = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
    })
    if (exists) {
      return NextResponse.json(
        { error: exists.username === username ? 'Nazwa użytkownika zajęta' : 'Email już używany' },
        { status: 409 },
      )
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
    const verifyCode = String(Math.floor(100000 + Math.random() * 900000))
    const verifyCodeHash = createHash('sha256').update(verifyCode).digest('hex')
    const verifyExpires = new Date(Date.now() + 30 * 60 * 1000)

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

    await sendEmailVerificationEmail(email, verifyCode)

    return NextResponse.json({ user, pendingVerification: true }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
