import { NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// `currentPassword` is optional in the schema only because an account created
// by the GorkaAPI login has no current password to prove. Whether it is
// actually required is decided below, from the account, never from the body.
const schema = z.object({
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(8, 'Nowe hasło musi mieć min. 8 znaków'),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

    const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) } })
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    // An account that has a password must still prove it, and a request that
    // simply omits `currentPassword` is answered exactly like one that got it
    // wrong. Anything else would turn the optional field into a way of skipping
    // the check: send no current password, take over the session's account.
    //
    // An account without a password skips this entirely. Its `passwordHash` is
    // random bytes nobody knows, so there is nothing to compare against, and
    // setting a first password is what lets such a player ever unlink GorkaAPI.
    if (user.hasPassword) {
      const valid = parsed.data.currentPassword
        ? await bcrypt.compare(parsed.data.currentPassword, user.passwordHash)
        : false
      if (!valid) return NextResponse.json({ error: 'Nieprawidłowe obecne hasło' }, { status: 401 })
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12)
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash, hasPassword: true },
    })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
