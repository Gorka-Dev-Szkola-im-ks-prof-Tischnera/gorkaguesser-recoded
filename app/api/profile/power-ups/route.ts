import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { requireSameOrigin } from '@/lib/originCheck'

/**
 * The account's own power-up switch (User.powerUpsEnabled), the
 * "Power-upy w grach online" row in Ustawienia. Off hides the tray in versus
 * and stops earning. The versus server reads it again at every match start
 * (lib/socket/powerUps.ts), so a change lands with the next match.
 */

export const dynamic = 'force-dynamic'

const Body = z.object({ enabled: z.boolean() })

function userIdOf(session: { user?: { id?: string } } | null): number | null {
  const id = Number.parseInt(session?.user?.id ?? '', 10)
  return Number.isInteger(id) && id > 0 ? id : null
}

export async function GET() {
  const userId = userIdOf(await auth())
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { powerUpsEnabled: true } })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ enabled: user.powerUpsEnabled })
}

export async function PUT(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const userId = userIdOf(await auth())
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Nieprawidłowe dane' }, { status: 400 })

  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { powerUpsEnabled: parsed.data.enabled },
      select: { powerUpsEnabled: true },
    })
    return NextResponse.json({ enabled: user.powerUpsEnabled })
  } catch {
    return NextResponse.json({ error: 'Nie udało się zapisać' }, { status: 500 })
  }
}
