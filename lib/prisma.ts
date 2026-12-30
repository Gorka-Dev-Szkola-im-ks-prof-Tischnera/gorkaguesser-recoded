import { PrismaClient } from '@/lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined }

function getOrCreatePrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL is not set')
    // Keep pool small — 3 connections saves ~35 MB idle RAM vs the default of 10.
    // idleTimeoutMillis lets idle sockets close so memory returns to the OS at zero traffic.
    const adapter = new PrismaPg({ connectionString, max: 3, idleTimeoutMillis: 30_000 })
    // With three connections a busy moment makes a transaction wait for one. Prisma gives up after 2 s by default,
    // and a versus payout that fails like that is lost: nothing asks for it again.
    globalForPrisma.prisma = new PrismaClient({ adapter, transactionOptions: { maxWait: 10_000 } })
  }
  return globalForPrisma.prisma
}

// Proxy defers client creation until first use so importing this module at
// build time doesn't require DATABASE_URL to be present.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getOrCreatePrisma(), prop, receiver)
  },
})
