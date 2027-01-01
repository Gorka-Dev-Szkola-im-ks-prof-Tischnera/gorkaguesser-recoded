/**
 * Who gets an account from a GorkaAPI login, and what is stored for them.
 *
 * Every case starts from the JSON of /userinfo and goes through fetchUserinfo
 * (only the network is replaced), so the parsing of the claims is checked along
 * with lib/gorkaapi/accounts.ts.
 *
 * Covers: a new student with a school address; one without, whom Librus
 * confirmed, and a second one (two accounts without an address must not
 * collide); the refusal when there is neither, also when the provider does not
 * send `class_verified` yet; `email_taken`; an address nobody verified; signing
 * in again by `sub`; linking and looking up with no address on the account.
 *
 * Writes to the DB, dev only: the accounts it makes, which it deletes at the end.
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/gorkaapi/dev/accounts.ts
 */
import { randomBytes } from 'node:crypto'
import { findUserByEmail } from '@/lib/emailLookup'
import { prisma } from '@/lib/prisma'
import { check, eq, failureCount } from '@/lib/socket/modes/dev/fixtures'
import { linkAccount, resolveLoginUser } from '../accounts'
import { fetchUserinfo, type GorkaApiClaims } from '../client'
import type { GorkaApiDiscovery } from '../discovery'
import { GorkaApiError } from '../errors'

const run = `t${randomBytes(4).toString('hex')}`
const sub = (name: string) => `${run}-${name}`
const mail = (name: string) => `${run}.${name}@zsk.example`

/** The claims as the callback gets them when /userinfo answers with this. */
async function claimsFrom(body: Record<string, unknown>): Promise<GorkaApiClaims> {
  const real = globalThis.fetch
  globalThis.fetch = async () => Response.json(body)
  try {
    return await fetchUserinfo({ userinfo_endpoint: 'http://gorkaapi.test/me' } as GorkaApiDiscovery, 'token')
  } finally {
    globalThis.fetch = real
  }
}

/** /userinfo of a student, without `email`, `email_verified` and `class_verified` unless given. */
const student = (name: string, extra: Record<string, unknown> = {}) => ({
  sub: sub(name), username: `${run}_${name}`, displayName: 'Anna Nowak', class: '2c', role: 'STUDENT', graduated: false, ...extra,
})

const signIn = async (body: Record<string, unknown>) => resolveLoginUser(await claimsFrom(body))

/** The code a login is refused with, or 'let in'. */
async function refusal(body: Record<string, unknown>): Promise<string> {
  try {
    await signIn(body)
    return 'let in'
  } catch (err) {
    if (err instanceof GorkaApiError) return err.code
    throw err
  }
}

const account = (id: number) => prisma.user.findUniqueOrThrow({
  where: { id },
  select: { email: true, emailVerified: true, hasPassword: true, gorkaApiLink: { select: { sub: true, email: true, class: true } } },
})

const linksOf = (name: string) => prisma.gorkaApiLink.count({ where: { sub: sub(name) } })

async function section(name: string, body: () => Promise<void>): Promise<void> {
  const before = failureCount()
  await body()
  console.log(`- ${name}: ${failureCount() === before ? 'ok' : 'FAIL'}`)
}

async function main() {
  await section('new user with an e-mail', async () => {
    const id = await signIn(student('mail', { email: mail('Mail'), email_verified: true, class_verified: false }))
    const user = await account(id)
    eq(user.email, mail('mail'), 'the address is stored in lower case')
    eq(user.emailVerified, true, 'and needs no confirming')
    eq(user.hasPassword, false, 'there is no password')
    eq(user.gorkaApiLink?.sub, sub('mail'), 'the account hangs on sub')
    eq((await findUserByEmail(mail('mail')))?.id, id, 'the address finds the account')
  })

  await section('new user with no e-mail and class_verified: true', async () => {
    const body = student('librus', { class_verified: true })
    const id = await signIn(body)
    const user = await account(id)
    eq(user.email, null, 'no address is null')
    eq(user.emailVerified, true, 'nothing waits to be confirmed, so proxy.ts never locks the account')
    eq(user.gorkaApiLink?.sub, sub('librus'), 'the account hangs on sub')
    eq(user.gorkaApiLink?.email, '', 'the copy of the claims has no address either')
    eq(user.gorkaApiLink?.class, '2c', 'the class came along')

    eq(await signIn(body), id, 'the second login is the same account')
    eq(await signIn(student('librus')), id, 'a linked account gets in whatever the class says')
    check((await signIn(student('librus2', { class_verified: true }))) !== id, 'a second student without an address gets an account of their own')

    eq(await findUserByEmail(''), null, 'an empty address finds nobody')
    await linkAccount(id, await claimsFrom({ ...body, email: mail('later'), email_verified: true }))
    eq((await account(id)).gorkaApiLink?.email, mail('later'), 'linking again works with no address on the account')
  })

  await section('new user with neither', async () => {
    eq(await refusal(student('nobody', { class_verified: false })), 'missing_claims', 'a class the student typed in is not enough')
    eq((await claimsFrom(student('nobody'))).class_verified, false, 'a missing class_verified reads as false')
    eq(await refusal(student('nobody')), 'missing_claims', 'so a provider without the claim changes nothing')
    eq(await refusal(student('nobody', { email: mail('nobody'), email_verified: false })), 'missing_claims', 'nor is an address nobody verified')
    eq(await linksOf('nobody'), 0, 'nothing was made')
  })

  await section('an address that has an account', async () => {
    const taken = { email: mail('mail'), email_verified: true }
    eq(await refusal(student('thief', taken)), 'email_taken', 'refused, never merged')
    eq(await refusal(student('thief', { ...taken, class_verified: true })), 'email_taken', 'a confirmed class does not get around it')
    eq(await linksOf('thief'), 0, 'nothing was made')
  })

  await section('a confirmed class with an address nobody verified', async () => {
    const id = await signIn(student('unproven', { email: mail('unproven'), email_verified: false, class_verified: true }))
    eq((await account(id)).email, null, 'the class lets them in, the address is not kept')
  })
}

main()
  .catch((e) => {
    console.error(e)
    check(false, 'the run threw')
  })
  .finally(async () => {
    await prisma.user.deleteMany({ where: { gorkaApiLink: { sub: { startsWith: `${run}-` } } } }).catch((e) => check(false, `could not clean up: ${e}`))
    await prisma.$disconnect().catch(() => {})
    const n = failureCount()
    console.log(n > 0 ? `accounts: ${n} failures` : 'accounts: OK')
    process.exit(n > 0 ? 1 : 0)
  })
