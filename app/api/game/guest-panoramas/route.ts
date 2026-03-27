import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'

export async function GET() {
  const all = await prisma.panorama.findMany({
    where: { isActive: true },
    select: { id: true, panoramaPath: true, floor: true, x: true, y: true, name: true },
  })

  // shuffle
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }

  const panoramas = all.slice(0, ROUNDS_PER_GAME)
  return NextResponse.json({ panoramas })
}
