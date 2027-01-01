import { randomBytes, randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { findUserIdByEmail, normalizeEmail } from '@/lib/emailLookup'
import { containsProfanity } from '@/lib/profanity'
import { isGorkaApiConfigured } from './config'
import type { GorkaApiClaims } from './client'
import { GorkaApiError } from './errors'
import type { GorkaApiLinkView } from './types'

/**
 * Turning a set of GorkaAPI claims into a GorkaGuesser account.
 *
 * The one rule the rest of this file exists to enforce: `sub` is the identity,
 * an e-mail address is not. GorkaAPI can prove that a person controls
 * `jan.kowalski@zsk.gorka.edu.pl` today; it cannot prove that the GorkaGuesser
 * account registered under that address three years ago belongs to the same
 * person, because that address was typed into our form by whoever was sitting
 * at the keyboard. So a matching e-mail is a REFUSAL (`email_taken`) with an
 * instruction to sign in with the password and link the accounts deliberately,
 * never an automatic merge. Auto-linking on an unverified local address is how
 * an OIDC integration turns into an account-takeover.
 *
 * A student who made the school account through Librus has no address at all.
 * What vouches for them is `class_verified`, and their account here is stored
 * without one (`User.email` is null).
 */

/** A local account with no usable password must keep its only way in. */
export class NoPasswordError extends Error {}

/** Nothing to unlink. */
export class NotLinkedError extends Error {}

/** The snapshot columns, refreshed from the claims on every visit. */
function snapshotOf(claims: GorkaApiClaims) {
  return {
    username: claims.username ?? '',
    displayName: claims.displayName ?? '',
    email: claims.email ? normalizeEmail(claims.email) : '',
    class: claims.class ?? null,
    role: claims.role ?? 'STUDENT',
    graduated: claims.graduated ?? false,
  }
}

/**
 * A free local username derived from the school one.
 *
 * `base` is whatever GorkaAPI calls the person, which is allowed to contain
 * dots, accents and the school's own conventions; a GorkaGuesser username is
 * `[a-zA-Z0-9_]`, so most of that has to go. When nothing survives, or what
 * survives is a slur someone put in a school record, the player gets `gracz`
 * and a number rather than a refusal: they never chose this name and cannot fix
 * it, so failing the login over it would be absurd.
 *
 * A candidate counts as free only when it matches neither `username` nor
 * `referralCode`. /register writes `referralCode = username` on every account,
 * and that column carries its own unique index, so checking only `username`
 * would hand back a name that the insert then rejects.
 */
async function generateUsername(base: string): Promise<string> {
  let core = base.toLowerCase().replace(/[^a-z0-9_]/g, '')
  if (core.length < 3 || containsProfanity(core)) core = 'gracz'
  core = core.slice(0, 16)

  const isFree = async (candidate: string) =>
    (await prisma.user.findFirst({
      where: { OR: [{ username: candidate }, { referralCode: candidate }] },
      select: { id: true },
    })) === null

  if (await isFree(core)) return core

  for (let suffix = 2; suffix <= 30; suffix++) {
    const candidate = `${core}${suffix}`
    if (await isFree(candidate)) return candidate
  }

  // Thirty people share this name. Stop walking the sequence and start
  // sampling, so a popular base does not cost thirty queries every time.
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = `${core}${randomInt(1000, 10000)}`
    if (await isFree(candidate)) return candidate
  }

  // Vanishingly unlikely. The unique index is the real guard, and the caller
  // retries once on a collision.
  return `${core}${randomInt(1000, 10000)}`
}

/**
 * The display name, filtered by the register route's rule rather than rejected
 * by it: this one is not typed by the player, so anything it cannot keep is
 * dropped and the username stands in.
 */
function sanitizeDisplayName(raw: string | undefined, username: string): string {
  const kept = (raw ?? '')
    .replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32)
    .trim()
  return kept.length > 0 ? kept : username
}

/**
 * The columns a unique-constraint violation names.
 *
 * Two shapes, because this repo runs Prisma through a driver adapter. The
 * classic engine puts the column list in `meta.target`; the `@prisma/adapter-pg`
 * path leaves `meta.target` undefined and reports the constraint underneath
 * `meta.driverAdapterError.cause.constraint.fields` instead. Reading only the
 * first shape is the same as reading nothing here, and it fails quietly: every
 * race would fall through to the username-retry branch and a genuine duplicate
 * e-mail would surface as `unknown` rather than the `email_taken` that tells
 * the player what to actually do about it. Both are read, newest first.
 */
function uniqueTargetOf(err: unknown): string[] | null {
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

/** Create the account and its link together, or neither. `email` is a verified address, or null for a student who has none. */
async function createLinkedUser(claims: GorkaApiClaims, email: string | null): Promise<number> {
  // The column stays NOT NULL for these accounts, so it holds a bcrypt of
  // random bytes: a hash of a secret nobody has ever seen, which is what
  // `hasPassword: false` is there to announce.
  const passwordHash = await bcrypt.hash(randomBytes(48).toString('base64url'), 12)
  const snapshot = snapshotOf(claims)

  for (let attempt = 0; attempt < 2; attempt++) {
    const username = await generateUsername(claims.username || claims.displayName || email || '')

    try {
      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            username,
            displayName: sanitizeDisplayName(claims.displayName, username),
            email,
            passwordHash,
            hasPassword: false,
            // The caller lets through an address GorkaAPI has verified or none
            // at all, so either way there is nothing left for our own
            // verification mail to prove. False would lock the account after
            // three days (proxy.ts) until it confirms an address it may not have.
            emailVerified: true,
            referralCode: username,
          },
          select: { id: true },
        })

        await tx.gorkaApiLink.create({
          data: { userId: created.id, sub: claims.sub, lastLoginAt: new Date(), ...snapshot },
        })

        return created
      })

      return user.id
    } catch (err) {
      const target = uniqueTargetOf(err)
      if (target === null) throw err

      // Someone linked this sub, or claimed this address, between our checks
      // and this insert. Retrying cannot help either one.
      if (target.includes('sub')) {
        throw new GorkaApiError('sub_taken', 'sub was linked concurrently')
      }
      if (target.includes('email')) {
        throw new GorkaApiError('email_taken', 'email was claimed concurrently')
      }
      if (attempt === 1) {
        console.error('gorkaapi: account creation lost two username races', target)
        throw new GorkaApiError('unknown', 'could not allocate a username')
      }
      // A username or referralCode race. Generate a different one and retry.
    }
  }

  throw new GorkaApiError('unknown', 'could not create an account')
}

/**
 * The account these claims sign in as, creating it when this is a first visit.
 *
 * Throws rather than returning a code so the callback route has one catch for
 * every way this can go wrong.
 */
export async function resolveLoginUser(claims: GorkaApiClaims): Promise<number> {
  const existing = await prisma.gorkaApiLink.findUnique({
    where: { sub: claims.sub },
    select: { id: true, userId: true, user: { select: { isBanned: true } } },
  })

  if (existing) {
    // Checked before the refresh: a banned account has not logged in, and
    // `lastLoginAt` should not say that it did.
    if (existing.user.isBanned) throw new GorkaApiError('banned', 'banned user signed in')

    await prisma.gorkaApiLink.update({
      where: { id: existing.id },
      data: { lastLoginAt: new Date(), ...snapshotOf(claims) },
    })
    return existing.userId
  }

  // A new account needs something the school has checked: an address, or a class
  // that Librus confirmed this year. An address nobody verified is neither, so
  // it is not stored even when the class is enough to get in.
  const email = claims.email && claims.email_verified === true ? normalizeEmail(claims.email) : null
  if (email === null && claims.class_verified !== true) {
    throw new GorkaApiError('missing_claims', 'userinfo carried neither a verified e-mail nor a confirmed class')
  }

  // See the note at the top of this file: a match is a refusal, never a merge.
  if (email !== null && (await findUserIdByEmail(email)) !== null) {
    throw new GorkaApiError('email_taken', 'address belongs to a local account')
  }

  return createLinkedUser(claims, email)
}

/**
 * Attach these claims to an account that is already signed in.
 *
 * This is the deliberate merge that `resolveLoginUser` refuses to perform on
 * its own: the player proved the password side in this browser and the GorkaAPI
 * side in the popup, so both halves are accounted for.
 */
export async function linkAccount(userId: number, claims: GorkaApiClaims): Promise<void> {
  const [bySub, mine] = await Promise.all([
    prisma.gorkaApiLink.findUnique({ where: { sub: claims.sub }, select: { id: true, userId: true } }),
    prisma.gorkaApiLink.findUnique({ where: { userId }, select: { id: true, sub: true } }),
  ])

  if (bySub && bySub.userId !== userId) {
    throw new GorkaApiError('sub_taken', 'sub belongs to another account')
  }
  if (mine && mine.sub !== claims.sub) {
    throw new GorkaApiError('already_linked', 'account already holds another sub')
  }

  const snapshot = snapshotOf(claims)

  if (mine) {
    // Same account, same sub. Re-running the flow is a snapshot refresh and
    // nothing else, so a double-clicked "Połącz" button is harmless.
    // `lastLoginAt` stays where it is: linking is not a login.
    await prisma.gorkaApiLink.update({ where: { id: mine.id }, data: snapshot })
  } else {
    await prisma.gorkaApiLink.create({ data: { userId, sub: claims.sub, ...snapshot } })
  }

  // The player has just proved, through the provider, that they read mail at
  // the address their local account is still waiting to verify. Asking them to
  // click a link in that same inbox afterwards proves nothing new.
  if (claims.email && claims.email_verified === true) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, emailVerified: true },
    })
    if (user?.email && !user.emailVerified && normalizeEmail(user.email) === normalizeEmail(claims.email)) {
      await prisma.user.update({
        where: { id: userId },
        data: { emailVerified: true, emailVerifyCode: null, emailVerifyExpires: null },
      })
    }
  }
}

/**
 * Detach GorkaAPI from an account.
 *
 * Refuses when the account has no password, because for an account created by
 * this flow the link IS the credential: unlinking it would leave a row nobody
 * can ever sign in to again. Such a player has to set a password first.
 */
export async function unlinkAccount(userId: number): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { hasPassword: true, gorkaApiLink: { select: { id: true } } },
  })

  if (!user || !user.gorkaApiLink) throw new NotLinkedError('no GorkaAPI link')
  if (!user.hasPassword) throw new NoPasswordError('account has no password')

  await prisma.gorkaApiLink.delete({ where: { id: user.gorkaApiLink.id } })
}

/** The stored link as the profile page renders it. */
export function toLinkView(link: {
  username: string
  displayName: string
  class: string | null
  role: string
  linkedAt: Date
  lastLoginAt: Date | null
}): GorkaApiLinkView {
  return {
    username: link.username,
    displayName: link.displayName,
    class: link.class,
    role: link.role,
    linkedAt: link.linkedAt.toISOString(),
    lastLoginAt: link.lastLoginAt ? link.lastLoginAt.toISOString() : null,
  }
}

/**
 * The `gorkaApi` block of a profile response.
 *
 * The link is read even when the feature is switched off, so an account that
 * was linked before a deploy dropped the variables still shows its link (and
 * can still unlink) instead of appearing to have lost it.
 */
export async function gorkaApiProfileView(
  userId: number,
): Promise<{ enabled: boolean; link: GorkaApiLinkView | null }> {
  const link = await prisma.gorkaApiLink.findUnique({
    where: { userId },
    select: {
      username: true,
      displayName: true,
      class: true,
      role: true,
      linkedAt: true,
      lastLoginAt: true,
    },
  })

  return { enabled: isGorkaApiConfigured(), link: link ? toLinkView(link) : null }
}
