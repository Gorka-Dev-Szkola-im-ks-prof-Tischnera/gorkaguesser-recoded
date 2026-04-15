import nodemailer from 'nodemailer'

function createTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })
}

const FROM = process.env.SMTP_FROM ?? 'GórkaGuesser <noreply@gorkaguesser.local>'
const BASE_URL = process.env.NEXTAUTH_URL ?? 'http://localhost:3000'

export async function sendPasswordResetEmail(email: string, token: string) {
  const link = `${BASE_URL}/reset-password?token=${token}`
  const transport = createTransport()
  await transport.sendMail({
    from: FROM,
    to: email,
    subject: 'GórkaGuesser — reset hasła',
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#0f172a;color:#e2e8f0;border-radius:16px">
        <h1 style="font-size:24px;font-weight:800;color:#f8fafc;margin:0 0 8px">Resetowanie hasła</h1>
        <p style="color:#94a3b8;margin:0 0 24px">Kliknij poniższy link, aby ustawić nowe hasło. Link wygasa po <strong style="color:#e2e8f0">30 minutach</strong>.</p>
        <a href="${link}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px;font-size:15px">Resetuj hasło</a>
        <p style="color:#475569;font-size:13px;margin:24px 0 0">Jeśli nie prosiłeś o reset hasła, zignoruj tę wiadomość.</p>
      </div>
    `,
  })
}

export async function sendEmailChangeEmail(email: string, token: string) {
  const link = `${BASE_URL}/confirm-email?token=${token}`
  const transport = createTransport()
  await transport.sendMail({
    from: FROM,
    to: email,
    subject: 'GórkaGuesser — potwierdź zmianę e-mail',
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#0f172a;color:#e2e8f0;border-radius:16px">
        <h1 style="font-size:24px;font-weight:800;color:#f8fafc;margin:0 0 8px">Zmiana adresu e-mail</h1>
        <p style="color:#94a3b8;margin:0 0 24px">Kliknij poniższy link, aby potwierdzić nowy adres e-mail. Link wygasa po <strong style="color:#e2e8f0">1 godzinie</strong>.</p>
        <a href="${link}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px;font-size:15px">Potwierdź e-mail</a>
        <p style="color:#475569;font-size:13px;margin:24px 0 0">Jeśli nie prosiłeś o zmianę adresu e-mail, zignoruj tę wiadomość.</p>
      </div>
    `,
  })
}
