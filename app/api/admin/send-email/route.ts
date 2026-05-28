import { NextRequest, NextResponse } from 'next/server'
import { sendAdminEmail } from '@/lib/email'
import { requireAdmin } from '@/lib/adminAuth'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { to, subject, body } = await req.json()

    if (!to || typeof to !== 'string' || !emailRegex.test(to.trim())) {
      return NextResponse.json({ error: 'Nieprawidłowy adres odbiorcy' }, { status: 400 })
    }
    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return NextResponse.json({ error: 'Podaj temat wiadomości' }, { status: 400 })
    }
    if (!body || typeof body !== 'string' || !body.trim()) {
      return NextResponse.json({ error: 'Treść wiadomości nie może być pusta' }, { status: 400 })
    }
    if (body.trim().length > 10000) {
      return NextResponse.json({ error: 'Treść nie może przekraczać 10 000 znaków' }, { status: 400 })
    }

    // Convert plain newlines to <br> for HTML display
    const bodyHtml = body.trim()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>')

    await sendAdminEmail(to.trim(), subject.trim().replace(/[\r\n]/g, ' '), bodyHtml)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('admin send-email error', err)
    return NextResponse.json({ error: 'Błąd wysyłania — sprawdź konfigurację SMTP' }, { status: 500 })
  }
}
