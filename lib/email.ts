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
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
    greetingTimeout: 10_000,
  })
}

const FROM = process.env.SMTP_FROM ?? 'GórkaGuesser <noreply@gorkaguesser.local>'
const BASE_URL = process.env.NEXTAUTH_URL ?? 'http://localhost:3000'

function footer() {
  return `
          <tr>
            <td style="padding:28px 0 0;text-align:center;">
              <p style="margin:0 0 6px;font-size:12px;color:#334155;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                &copy; 2026 GórkaGuesser &nbsp;&middot;&nbsp;
                <a href="${BASE_URL}" style="color:#4f46e5;text-decoration:none;">gorkaguesser.pl</a>
              </p>
              <p style="margin:0;font-size:11px;color:#1e293b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                Ta wiadomość została wysłana automatycznie &mdash; nie odpowiadaj na nią.
              </p>
            </td>
          </tr>`
}

function linkTemplate(accentColor: string, iconBg: string, icon: string, heading: string, body: string, ctaHref: string, ctaLabel: string, expiry: string, preheader: string): string {
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${heading} · GórkaGuesser</title>
</head>
<body style="margin:0;padding:0;background:#060d1a;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#060d1a;">
    <tr>
      <td align="center" style="padding:48px 16px;">
        <table role="presentation" width="100%" style="max-width:540px;" cellspacing="0" cellpadding="0" border="0">

          <tr>
            <td align="center" style="padding-bottom:32px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:11px 18px;">
                    <span style="font-size:18px;font-weight:800;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;letter-spacing:-0.3px;">&#9968; GórkaGuesser</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background:#0f172a;border:1px solid #1e293b;border-radius:16px;overflow:hidden;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr><td style="height:4px;background:${accentColor};font-size:0;line-height:0;">&nbsp;</td></tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:36px 40px 40px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
                      <tr>
                        <td style="background:${iconBg};border-radius:12px;width:48px;height:48px;text-align:center;vertical-align:middle;font-size:22px;">${icon}</td>
                      </tr>
                    </table>
                    <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#f8fafc;line-height:1.3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${heading}</h1>
                    <p style="margin:0 0 32px;font-size:15px;color:#94a3b8;line-height:1.7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${body}</p>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="border-radius:10px;background:${accentColor};">
                          <a href="${ctaHref}" style="display:inline-block;padding:14px 28px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;border-radius:10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${ctaLabel} &rarr;</a>
                        </td>
                      </tr>
                    </table>
                    <p style="margin:20px 0 0;font-size:13px;color:#475569;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">&#128274; Link wygasa po <strong style="color:#64748b;">${expiry}</strong>.</p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="border-top:1px solid #1e293b;padding-top:24px;margin-top:28px;">
                          <p style="margin:28px 0 6px;font-size:12px;color:#334155;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Jeśli przycisk nie działa, skopiuj ten link do przeglądarki:</p>
                          <p style="margin:0;font-size:12px;color:#4f46e5;word-break:break-all;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${ctaHref}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${footer()}

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function codeTemplate(accentColor: string, iconBg: string, icon: string, heading: string, body: string, code: string, expiry: string, preheader: string): string {
  const digits = code.split('').map((d) =>
    `<td style="width:48px;height:60px;background:#1e293b;border:1px solid #334155;border-radius:10px;text-align:center;vertical-align:middle;font-size:28px;font-weight:800;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${d}</td>
     <td style="width:8px;"></td>`
  ).join('')

  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${heading} · GórkaGuesser</title>
</head>
<body style="margin:0;padding:0;background:#060d1a;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#060d1a;">
    <tr>
      <td align="center" style="padding:48px 16px;">
        <table role="presentation" width="100%" style="max-width:540px;" cellspacing="0" cellpadding="0" border="0">

          <tr>
            <td align="center" style="padding-bottom:32px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:11px 18px;">
                    <span style="font-size:18px;font-weight:800;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;letter-spacing:-0.3px;">&#9968; GórkaGuesser</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background:#0f172a;border:1px solid #1e293b;border-radius:16px;overflow:hidden;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr><td style="height:4px;background:${accentColor};font-size:0;line-height:0;">&nbsp;</td></tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:36px 40px 40px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
                      <tr>
                        <td style="background:${iconBg};border-radius:12px;width:48px;height:48px;text-align:center;vertical-align:middle;font-size:22px;">${icon}</td>
                      </tr>
                    </table>
                    <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#f8fafc;line-height:1.3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${heading}</h1>
                    <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${body}</p>

                    <!-- Code display -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
                      <tr>${digits}</tr>
                    </table>

                    <p style="margin:0;font-size:13px;color:#475569;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">&#128274; Kod wygasa po <strong style="color:#64748b;">${expiry}</strong>.</p>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="border-top:1px solid #1e293b;padding-top:24px;margin-top:24px;">
                          <p style="margin:24px 0 0;font-size:12px;color:#334155;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Jeśli to nie Ty wysłałeś tę prośbę, zignoruj tę wiadomość.</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${footer()}

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const link = `${BASE_URL}/reset-password?token=${token}`
  const html = linkTemplate(
    '#4f46e5', '#1e1b4b', '&#128274;',
    'Resetowanie hasła',
    'Otrzymaliśmy prośbę o zresetowanie hasła do Twojego konta w GórkaGuesser. Kliknij poniższy przycisk, aby ustawić nowe hasło.<br><br>Jeśli to nie Ty wysłałeś tę prośbę, możesz bezpiecznie zignorować tę wiadomość &mdash; Twoje hasło pozostanie bez zmian.',
    link, 'Resetuj hasło', '30 minut',
    'Kliknij, aby zresetować swoje hasło w GórkaGuesser. Link wygasa po 30 minutach.',
  )
  const transport = createTransport()
  await transport.sendMail({ from: FROM, to: email, subject: 'Resetowanie hasła · GórkaGuesser', html })
}

export async function sendEmailVerificationEmail(email: string, code: string) {
  const html = codeTemplate(
    '#4f46e5', '#1e1b4b', '&#9993;',
    'Zweryfikuj swój e-mail',
    'Witaj w GórkaGuesser! Wpisz poniższy kod w oknie weryfikacji, aby aktywować konto. Kod jest ważny przez 30 minut.',
    code, '30 minut',
    `Twój kod weryfikacyjny to ${code}. Wygasa po 30 minutach.`,
  )
  const transport = createTransport()
  await transport.sendMail({ from: FROM, to: email, subject: `${code} — kod weryfikacyjny · GórkaGuesser`, html })
}

export async function sendEmailChangeEmail(email: string, code: string) {
  const html = codeTemplate(
    '#0891b2', '#082f49', '&#9993;',
    'Potwierdź nowy adres e-mail',
    'Otrzymaliśmy prośbę o zmianę adresu e-mail na Twoim koncie w GórkaGuesser. Wpisz poniższy kod w ustawieniach konta, aby potwierdzić nowy adres.<br><br>Jeśli to nie Ty wysłałeś tę prośbę, zignoruj tę wiadomość.',
    code, '1 godzinę',
    `Twój kod zmiany e-mail to ${code}. Wygasa po 1 godzinie.`,
  )
  const transport = createTransport()
  await transport.sendMail({ from: FROM, to: email, subject: `${code} — zmiana e-mail · GórkaGuesser`, html })
}

export async function sendVerifyReminderEmail(email: string) {
  const html = linkTemplate(
    '#7c3aed', '#2e1065', '&#127959;',
    'Zweryfikuj swój adres e-mail',
    'Zbliża się nowa aktualizacja GórkaGuesser! Prosimy o weryfikację adresu e-mail i aktualizację go w ustawieniach konta, jeśli podałeś fałszywy. Konta z niezweryfikowanymi adresami mogą zostać usunięte.',
    `${BASE_URL}/profile`,
    'Przejdź do ustawień',
    'nigdy',
    'Zaktualizuj swój adres e-mail w ustawieniach GórkaGuesser przed kolejną aktualizacją.',
  )
  const transport = createTransport()
  await transport.sendMail({ from: FROM, to: email, subject: 'Zweryfikuj swój e-mail przed aktualizacją · GórkaGuesser', html })
}

export async function sendAdminEmail(to: string, subject: string, bodyHtml: string) {
  const html = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#060d1a;-webkit-text-size-adjust:100%;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#060d1a;">
    <tr>
      <td align="center" style="padding:48px 16px;">
        <table role="presentation" width="100%" style="max-width:540px;" cellspacing="0" cellpadding="0" border="0">

          <tr>
            <td align="center" style="padding-bottom:28px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:11px 18px;">
                    <span style="font-size:18px;font-weight:800;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;letter-spacing:-0.3px;">&#9968; GórkaGuesser</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background:#0f172a;border:1px solid #1e293b;border-radius:16px;overflow:hidden;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr><td style="height:4px;background:#4f46e5;font-size:0;line-height:0;">&nbsp;</td></tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:36px 40px 40px;">
                    <div style="font-size:15px;color:#cbd5e1;line-height:1.75;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                      ${bodyHtml}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:28px 0 0;text-align:center;">
              <p style="margin:0 0 6px;font-size:12px;color:#334155;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                &copy; 2026 GórkaGuesser &nbsp;&middot;&nbsp;
                <a href="${BASE_URL}" style="color:#4f46e5;text-decoration:none;">gorkaguesser.pl</a>
              </p>
              <p style="margin:0;font-size:11px;color:#1e293b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                Ta wiadomość została wysłana przez administrację GórkaGuesser.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  const transport = createTransport()
  await transport.sendMail({ from: FROM, to, subject, html })
}
