import { NextResponse } from 'next/server'
import { z } from 'zod'
import type { Session } from 'next-auth'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { requireSameOrigin } from '@/lib/originCheck'
import { FORCE_REASON_MAX, LINK_KINDS, LINK_LABEL_MAX } from '@/lib/panoramaLinkTypes'

/**
 * Shared checks for the "Połączenia" admin API (not a route: only route.ts
 * files are served). Admins and moderators may edit the walk graph, the same
 * audience as panorama editing. Every write also needs a same-origin request.
 */

type Guarded = { session: Session; userId: number } | { response: NextResponse }

export async function guard(request: Request, write: boolean): Promise<Guarded> {
  if (write) {
    const wrongOrigin = requireSameOrigin(request)
    if (wrongOrigin) return { response: wrongOrigin }
  }
  const session = await requireAdminOrMod()
  if (!session) return { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const userId = Number.parseInt(session.user.id, 10)
  return { session, userId: Number.isInteger(userId) ? userId : 0 }
}

export const invalid = (issues?: unknown) =>
  NextResponse.json({ error: 'INVALID_INPUT', message: 'Nieprawidłowe dane.', issues }, { status: 400 })

const TWO_PI = Math.PI * 2

/** A yaw in radians, folded into [0, 2π) once it passes the range check. */
export const yawSchema = z
  .number()
  .finite()
  .min(-TWO_PI)
  .max(TWO_PI)
  .transform((v) => ((v % TWO_PI) + TWO_PI) % TWO_PI)

export const pitchSchema = z.number().finite().min(-Math.PI / 2).max(Math.PI / 2)

export const kindSchema = z.enum(LINK_KINDS)

export const labelSchema = z.string().trim().max(LINK_LABEL_MAX)

export const forceReasonSchema = z.string().trim().max(FORCE_REASON_MAX).nullable()

export const idSchema = z.number().int().positive()

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => null)
}
