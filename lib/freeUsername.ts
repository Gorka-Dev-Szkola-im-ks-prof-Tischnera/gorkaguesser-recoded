import { randomInt } from 'crypto'
import { prisma } from '@/lib/prisma'
import { containsProfanity } from '@/lib/profanity'

/** "Żółta Kanapka" becomes "zolta_kanapka". Letters that have no Latin twin are dropped. */
const plain = (text: string) => text.toLowerCase().replaceAll('ł', 'l').normalize('NFD').trim().replace(/[\s-]+/g, '_').replace(/[^a-z0-9_]/g, '')

/**
 * Nobody has it in any spelling: "Kanapka" next to "kanapka" would be one player dressed as another.
 * `referralCode` carries its own unique index and every new account writes its username there, so a name is free only when both are.
 */
async function isFree(name: string): Promise<boolean> {
  const taken = await prisma.$queryRaw<unknown[]>`
    SELECT 1 FROM "User" WHERE lower("username") = ${name} OR lower("referralCode") = ${name} LIMIT 1
  `
  return taken.length === 0
}

/**
 * A free username made out of what somebody is called: a school login, a name, a nick typed by hand.
 *
 * A username is `[a-zA-Z0-9_]`, so most of a real name has to go. When nothing survives, or what survives is a slur, the player gets
 * `gracz` and a number rather than a refusal: nobody picks a username here, so nobody could fix one.
 */
export async function freeUsername(base: string): Promise<string> {
  let core = plain(base)
  if (core.length < 3 || containsProfanity(core)) core = 'gracz'
  core = core.slice(0, 16)

  if (await isFree(core)) return core
  for (let n = 2; n <= 30; n++) if (await isFree(`${core}${n}`)) return `${core}${n}`

  // Thirty people share this name. Sampling instead of walking on, so a popular one does not cost thirty queries every time.
  for (let tries = 0; tries < 10; tries++) {
    const name = `${core}${randomInt(1000, 10000)}`
    if (await isFree(name)) return name
  }
  // Vanishingly unlikely. The unique index is the real guard, and both callers try again on a collision.
  return `${core}${randomInt(1000, 10000)}`
}

/**
 * The columns a unique-constraint violation names, or null for any other error.
 *
 * Two shapes, because this repo runs Prisma through a driver adapter. The
 * classic engine puts the column list in `meta.target`; the `@prisma/adapter-pg`
 * path leaves `meta.target` undefined and reports the constraint underneath
 * `meta.driverAdapterError.cause.constraint.fields` instead. Reading only the
 * first shape is the same as reading nothing here, and it fails quietly: every
 * race would fall through to the username-retry branch and a genuine duplicate
 * e-mail would surface as `unknown` rather than the "taken" that tells the
 * player what to actually do about it. Both are read, newest first.
 */
export function uniqueTargetOf(err: unknown): string[] | null {
  if (!err || typeof err !== 'object') return null
  if ((err as { code?: string }).code !== 'P2002') return null

  const meta = (err as { meta?: Record<string, unknown> }).meta

  const target = meta?.target
  if (Array.isArray(target)) return target.map(String)
  if (typeof target === 'string') return [target]

  const fields = (
    meta as
      | { driverAdapterError?: { cause?: { constraint?: { fields?: unknown } } } }
      | undefined
  )?.driverAdapterError?.cause?.constraint?.fields
  // Quoted where the column needs it, e.g. `"referralCode"`.
  if (Array.isArray(fields)) return fields.map((f) => String(f).replace(/"/g, ''))

  return []
}
