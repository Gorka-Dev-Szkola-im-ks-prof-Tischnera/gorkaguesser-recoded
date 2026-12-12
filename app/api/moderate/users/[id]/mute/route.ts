import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOrMod, canModerateTarget } from '@/lib/adminAuth'
import { requireSameOrigin } from '@/lib/originCheck'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'
import { CHAT_MUTE_MINUTES, formatMuteUntil } from '@/lib/chatMute'

/**
 * Chat mute, the sanction /regulamin#sankcje describes: for the chosen time
 * the player cannot write in lobby chat, everything else keeps working.
 * `minutes: 0` lifts it. lib/socket/chat.ts enforces User.mutedUntil and
 * re-reads it at most once a minute.
 */
const bodySchema = z.object({
  minutes: z.number().int().refine((m) => m === 0 || CHAT_MUTE_MINUTES.includes(m), 'Nieznany czas wyciszenia'),
  reason: z.string().trim().max(500).optional(),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const bad = requireSameOrigin(req)
  if (bad) return bad
  const staff = await requireAdminOrMod()
  if (!staff) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const { id } = await params
  const userId = parseInt(id)
  if (isNaN(userId)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  let raw: unknown
  try { raw = await req.json() } catch { raw = null }
  const body = bodySchema.safeParse(raw)
  if (!body.success) return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Złe dane' }, { status: 400 })
  const { minutes, reason } = body.data
  if (minutes > 0 && !reason) return NextResponse.json({ error: 'Podaj powód' }, { status: 400 })

  // Staff protection: no action against admins, and moderators only by an admin.
  if (!(await canModerateTarget(staff, userId))) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, mutedUntil: true } })
  if (!user) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })

  const mutedUntil = minutes > 0 ? new Date(Date.now() + minutes * 60_000) : null
  await prisma.user.update({ where: { id: userId }, data: { mutedUntil } })

  if (mutedUntil) {
    await createNotification(
      userId,
      'warn',
      'Masz blokadę czatu',
      `Do ${formatMuteUntil(mutedUntil)} nie piszesz na czacie, gra działa normalnie. Powód: ${reason}. Nie zgadzasz się? Napisz przez Kontakt.`,
      '/contact?kategoria=konto',
    )
  } else if (user.mutedUntil && user.mutedUntil.getTime() > Date.now()) {
    await createNotification(userId, 'warn', 'Blokada czatu zdjęta', 'Możesz znowu pisać na czacie.')
  }

  return NextResponse.json({ mutedUntil: mutedUntil ? mutedUntil.toISOString() : null })
}
