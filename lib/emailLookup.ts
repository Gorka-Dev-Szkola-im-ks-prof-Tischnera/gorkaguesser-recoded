import { prisma } from '@/lib/prisma'

/**
 * Account lookup by e-mail address.
 *
 * `User.email` is a plain TEXT column behind a case-sensitive unique index,
 * and for a long time nothing lowercased the address on the way in: accounts
 * imported from the legacy site kept whatever the player typed years ago, and
 * /register stored the field verbatim too. Every *lookup* lowercased its input
 * first, though. So a player whose row says `Jan.Kowalski@gmail.com` typed the
 * same address into "forgot password", got the deliberately vague "if the
 * account exists, the link is on its way", and no mail ever came, because the
 * lowercased address matched nothing.
 *
 * `normalizeEmail` is what gets *stored* from now on (a migration lowercases
 * the rows that were already there, where that is safe). `findUserByEmail` is
 * how every route finds a row, and it forgives the two things a player cannot
 * be expected to remember about their own address:
 *
 *   1. letter case anywhere in the address, and
 *   2. on Gmail only, dots in the local part and a `+tag` suffix. Google
 *      ignores both, so `j.kowalski+gg@gmail.com` and `jkowalski@gmail.com`
 *      are the same inbox.
 */
export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase()
}

const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com'])

/** The local part as Google reads it: dots dropped, everything from `+` on cut. */
function gmailLocalPart(email: string): string | null {
  const at = email.lastIndexOf('@')
  if (at < 0) return null
  if (!GMAIL_DOMAINS.has(email.slice(at + 1))) return null
  const local = email.slice(0, at).split('+')[0].replace(/\./g, '')
  return local.length > 0 ? local : null
}

/**
 * The id of the account this address belongs to, or null.
 *
 * A case-insensitive exact match wins; the Gmail fold is consulted only when
 * that finds nothing, so a row spelled exactly as typed is never shadowed by a
 * look-alike. When several rows fold to the same address the oldest wins,
 * which is the one a returning player is looking for. Raw SQL rather than
 * Prisma's `mode: 'insensitive'` because the fold needs `replace` and
 * `split_part` on the stored value, and the migration that ships with this
 * file adds an index on `lower("email")` for the first query.
 */
export async function findUserIdByEmail(input: string): Promise<number | null> {
  const email = normalizeEmail(input)
  if (!email) return null

  const exact = await prisma.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM "User" WHERE lower("email") = ${email} ORDER BY "id" LIMIT 1
  `
  if (exact.length > 0) return exact[0].id

  const local = gmailLocalPart(email)
  if (!local) return null

  const folded = await prisma.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM "User"
    WHERE lower(split_part("email", '@', 2)) IN ('gmail.com', 'googlemail.com')
      AND replace(split_part(lower(split_part("email", '@', 1)), '+', 1), '.', '') = ${local}
    ORDER BY "id" LIMIT 1
  `
  return folded.length > 0 ? folded[0].id : null
}

/**
 * The full row for `findUserIdByEmail`, or null. Accounts without an address
 * are never found here, so the one on the answer is always a string to mail to.
 */
export async function findUserByEmail(input: string) {
  const id = await findUserIdByEmail(input)
  if (id === null) return null
  const user = await prisma.user.findUnique({ where: { id } })
  return user?.email ? { ...user, email: user.email } : null
}
