import { PrismaClient } from '@/lib/generated/prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import path from 'path'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient() {
  const dbUrl = process.env.DATABASE_URL
  if (!dbUrl) throw new Error('DATABASE_URL is not set')

  // Resolve relative file: paths to absolute so the adapter can always find the DB
  const resolvedUrl = dbUrl.startsWith('file:.')
    ? `file:${path.resolve(process.cwd(), dbUrl.replace('file:', ''))}`
    : dbUrl

  const adapter = new PrismaBetterSqlite3({ url: resolvedUrl })
  return new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0])
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
