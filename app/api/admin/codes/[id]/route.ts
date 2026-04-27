import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const codeId = parseInt(id)
  if (isNaN(codeId)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  try {
    await prisma.redeemCode.update({
      where: { id: codeId },
      data: { isActive: false },
    })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Nie znaleziono kodu' }, { status: 404 })
  }
}
