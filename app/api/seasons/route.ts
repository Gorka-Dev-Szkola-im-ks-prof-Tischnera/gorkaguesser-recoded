import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const seasons = await prisma.season.findMany({
    orderBy: { number: 'desc' },
    select: { id: true, number: true, startedAt: true, endedAt: true },
  })
  return NextResponse.json(seasons)
}
