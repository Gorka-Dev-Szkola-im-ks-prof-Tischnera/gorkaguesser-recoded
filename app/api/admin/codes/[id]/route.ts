import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

async function requireAdmin() {
  const session = await auth()
  if (!session?.user.isAdmin) return null
  return session
}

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
