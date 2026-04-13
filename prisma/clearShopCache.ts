import { prisma } from '../lib/prisma'

async function main() {
  const r = await prisma.dailyShopState.deleteMany({})
  console.log(`Deleted ${r.count} cached daily shop state(s)`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
