import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { requireSameOrigin } from '@/lib/originCheck'
import { setPresencePrivacy } from '@/lib/socket/presenceStore'
import { isInvitePolicy, type InvitePolicy } from '@/lib/socket/realtimeContract'

/**
 * The two privacy rows in Ustawienia:
 *
 *   showOnline     "Pokazuj, że jestem online": off looks offline to everyone,
 *                  friends included, and leaves the player out of every list
 *                  and the count.
 *   invitePolicy   "Kto może mnie zapraszać": 'everyone' | 'friends' | 'nobody',
 *                  for duel challenges and party invites alike.
 *
 * Saved on the account, then pushed into the socket server's presence map
 * (lib/socket/presenceStore.ts, shared through globalThis in this process),
 * so friends see the change on the next presence tick rather than at the
 * next reconnect. The challenge and invite handlers read the policy from the
 * DB on every send, so a stale copy anywhere can never let one through.
 */

export const dynamic = 'force-dynamic'

const Body = z
  .object({
    showOnline: z.boolean().optional(),
    invitePolicy: z.enum(['everyone', 'friends', 'nobody']).optional(),
  })
  .refine((b) => b.showOnline !== undefined || b.invitePolicy !== undefined)

function userIdOf(session: { user?: { id?: string } } | null): number | null {
  const id = Number.parseInt(session?.user?.id ?? '', 10)
  return Number.isInteger(id) && id > 0 ? id : null
}

function shape(u: { showOnline: boolean; invitePolicy: string }): { showOnline: boolean; invitePolicy: InvitePolicy } {
  return { showOnline: u.showOnline, invitePolicy: isInvitePolicy(u.invitePolicy) ? u.invitePolicy : 'friends' }
}

export async function GET() {
  const userId = userIdOf(await auth())
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { showOnline: true, invitePolicy: true } })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(shape(user))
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
      data: parsed.data,
      select: { showOnline: true, invitePolicy: true },
    })
    const saved = shape(user)
    setPresencePrivacy(userId, saved)
    return NextResponse.json(saved)
  } catch {
    return NextResponse.json({ error: 'Nie udało się zapisać' }, { status: 500 })
  }
}
