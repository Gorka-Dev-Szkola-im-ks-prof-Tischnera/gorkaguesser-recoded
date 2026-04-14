import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import path from 'path'

const dbPath = path.resolve(process.cwd(), 'prisma', 'gorkaguesser.db')
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0])

// Approximate coordinates based on typical school building layout (WF-1)
// x/y are 0–1 fractions of the floor plan image
// Floor 1 = ground floor, Floor 2 = first floor, etc.
const PANORAMAS: Array<{
  name: string
  floor: number
  building: string
  x: number
  y: number
  panoramaPath: string
}> = [
  {
    name: 'Korytarz główny (1)',
    floor: 1,
    building: 'WF-1',
    x: 0.5,
    y: 0.4,
    panoramaPath: '/panoramas/korytaz_1.jpg',
  },
  {
    name: 'Korytarz główny (2)',
    floor: 1,
    building: 'WF-1',
    x: 0.6,
    y: 0.4,
    panoramaPath: '/panoramas/korytaz_2.jpg',
  },
  {
    name: 'Szatnia (1)',
    floor: 1,
    building: 'WF-1',
    x: 0.2,
    y: 0.7,
    panoramaPath: '/panoramas/szatnia_1.png',
  },
  {
    name: 'Szatnia (2)',
    floor: 1,
    building: 'WF-1',
    x: 0.25,
    y: 0.7,
    panoramaPath: '/panoramas/szatnia_2.jpg',
  },
  {
    name: 'Szatnia (3)',
    floor: 1,
    building: 'WF-1',
    x: 0.3,
    y: 0.7,
    panoramaPath: '/panoramas/szatnia_3.jpg',
  },
]

async function main() {
  console.log('🌱 Seeding panoramas...')
  let created = 0
  let updated = 0

  for (const p of PANORAMAS) {
    const existing = await prisma.panorama.findFirst({
      where: { panoramaPath: p.panoramaPath },
    })

    if (existing) {
      await prisma.panorama.update({
        where: { id: existing.id },
        data: {
          name: p.name,
          floor: p.floor,
          building: p.building,
          x: p.x,
          y: p.y,
          isActive: true,
          status: 'approved',
        },
      })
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
          isActive: true,
          status: 'approved',
        },
      })
      created++
    }
  }

  console.log(`✅ Panoramas: Created ${created}, Updated ${updated}`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
