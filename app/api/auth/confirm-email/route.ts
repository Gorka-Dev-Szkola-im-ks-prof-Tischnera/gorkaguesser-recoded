import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')
  if (!token) {
    return NextResponse.redirect(new URL('/login?error=invalid-token', req.url))
  }

  const user = await prisma.user.findFirst({
    where: {
      emailChangeToken: token,
      emailChangeExpires: { gt: new Date() },
    },
  })

  if (!user || !user.pendingEmail) {
    return NextResponse.redirect(new URL('/login?error=expired-token', req.url))
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      email: user.pendingEmail,
      pendingEmail: null,
      emailChangeToken: null,
      emailChangeExpires: null,
    },
  })

  return NextResponse.redirect(new URL('/profile?emailChanged=1', req.url))
}
