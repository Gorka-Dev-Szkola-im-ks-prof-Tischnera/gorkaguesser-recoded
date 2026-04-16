import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

// 89 pre-placed panoramas served from /public/panoramas/
// Coordinates are placeholders (floor:1, x:0.5, y:0.5) — admin sets real values via the edit UI.
// isActive defaults to false so admins can configure before enabling.
const PANORAMAS: Array<{
  name: string
  floor: number
  building: string
  x: number
  y: number
  panoramaPath: string
}> = Array.from({ length: 89 }, (_, i) => {
  const n = String(i + 1).padStart(2, '0')
  return {
    name: `Panorama ${n}`,
    floor: 1,
    building: 'WF-1',
    x: 0.5,
    y: 0.5,
    panoramaPath: `/panoramas/pano_${n}.jpg`,
  }
})

async function main() {
  console.log('🌱 Seeding panoramas...')
  let created = 0
  let updated = 0

  for (const p of PANORAMAS) {
    const existing = await prisma.panorama.findFirst({
      where: { panoramaPath: p.panoramaPath },
    })

    if (existing) {
      // Don't overwrite name/floor/x/y if admin has already configured them
      updated++
    } else {
      await prisma.panorama.create({
        data: {
          name: p.name,
          floor: p.floor,
          building: p.building,
          x: p.x,
          y: p.y,
          panoramaPath: p.panoramaPath,
          isActive: false,
          status: 'approved',
        },
      })
      created++
    }
  }

  console.log(`✅ Panoramas: Created ${created}, skipped ${updated} already-configured`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
