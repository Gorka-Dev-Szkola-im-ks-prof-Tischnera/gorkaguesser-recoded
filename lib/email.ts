const FROM = process.env.SMTP_FROM ?? 'GórkaGuesser <noreply@gorkaguesser.pl>'
const BASE_URL = process.env.NEXTAUTH_URL ?? 'https://gorkaguesser.pl'
const LOGO_URL = `${BASE_URL}/logo/GG_Logo_text_below.png`

async function sendViaResend(to: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY ?? process.env.SMTP_PASS
  if (!apiKey) throw new Error('RESEND_API_KEY is not configured')

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: FROM, to, subject, html }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(`Resend API ${res.status}: ${JSON.stringify(body)}`)
  }
}

// ─── Shared pieces ────────────────────────────────────────────────────────────

function logoHeader() {
  return `
    <tr>
      <td align="center" style="padding-bottom:32px;">
        <a href="${BASE_URL}" style="text-decoration:none;display:inline-block;">
          <img src="${LOGO_URL}" alt="GórkaGuesser" width="160" height="auto"
            style="display:block;width:160px;height:auto;border:0;outline:none;" />
        </a>
      </td>
    </tr>`
}

function linkTemplate(accentColor: string, iconBg: string, icon: string, heading: string, body: string, ctaHref: string, ctaLabel: string, expiry: string | null, preheader: string): string {
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
</head>
<body style="margin:0;padding:0;background:#0d0a1a;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#0d0a1a;">
    <tr>
      <td align="center" style="padding:48px 16px 56px;">
        <table role="presentation" width="100%" style="max-width:520px;" cellspacing="0" cellpadding="0" border="0">
          ${logoHeader()}
          ${inner}
          ${footer()}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

// ─── Link-based email (password reset, reminders) ─────────────────────────────

function linkTemplate(opts: {
  accentColor: string
  heading: string
  body: string
  ctaHref: string
  ctaLabel: string
  expiry: string | null
  preheader: string
}): string {
  const { accentColor, heading, body, ctaHref, ctaLabel, expiry, preheader } = opts
  const inner = `
    <tr>
      <td style="background:#130d2b;border:1px solid #2d1f5e;border-radius:20px;overflow:hidden;">
        <!-- Accent bar -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr><td style="height:4px;background:${accentColor};line-height:0;font-size:0;">&nbsp;</td></tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding:36px 40px 40px;">
              <h1 style="margin:0 0 14px;font-size:22px;font-weight:700;color:#f5f3ff;line-height:1.3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${heading}</h1>
              <p style="margin:0 0 32px;font-size:15px;color:#a1a1aa;line-height:1.75;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${body}</p>

              <!-- CTA button -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="border-radius:12px;background:${accentColor};">
                    <a href="${ctaHref}"
                      style="display:inline-block;padding:14px 32px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;border-radius:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;letter-spacing:0.2px;">${ctaLabel} &rarr;</a>
                  </td>
                </tr>
              </table>

              ${expiry ? `<p style="margin:18px 0 0;font-size:13px;color:#6b7280;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Link wygasa po <strong style="color:#9ca3af;">${expiry}</strong>.</p>` : ''}

              <!-- Fallback link -->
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
                    ${expiry ? `<p style="margin:20px 0 0;font-size:13px;color:#475569;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">&#128274; Link wygasa po <strong style="color:#64748b;">${expiry}</strong>.</p>` : ''}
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
        </table>
      </td>
    </tr>`
  return shell(preheader, inner)
}

// ─── Code-based email (verification, email change) ───────────────────────────
// The code is rendered as a SINGLE table cell so copy-paste picks it up as one
// unbroken string — no tabs, no splits.

function codeTemplate(opts: {
  accentColor: string
  heading: string
  body: string
  code: string
  expiry: string
  preheader: string
}): string {
  const { accentColor, heading, body, code, expiry, preheader } = opts
  const inner = `
    <tr>
      <td style="background:#130d2b;border:1px solid #2d1f5e;border-radius:20px;overflow:hidden;">
        <!-- Accent bar -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr><td style="height:4px;background:${accentColor};line-height:0;font-size:0;">&nbsp;</td></tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding:36px 40px 40px;">
              <h1 style="margin:0 0 14px;font-size:22px;font-weight:700;color:#f5f3ff;line-height:1.3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${heading}</h1>
              <p style="margin:0 0 28px;font-size:15px;color:#a1a1aa;line-height:1.75;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${body}</p>

              <!-- Code block — single cell so copy-paste gives "327728" not "3  2  7  7  2  8" -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
                <tr>
                  <td style="background:#1e0f3d;border:2px solid ${accentColor};border-radius:16px;padding:20px 36px;text-align:center;">
                    <span style="font-size:40px;font-weight:800;letter-spacing:14px;color:#f5f3ff;font-family:'Courier New',Courier,monospace;user-select:all;">${code}</span>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 0;font-size:13px;color:#6b7280;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Kod wygasa po <strong style="color:#9ca3af;">${expiry}</strong>.</p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="border-top:1px solid #2d1f5e;padding-top:20px;margin-top:24px;">
                    <p style="margin:24px 0 0;font-size:12px;color:#4b5563;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Jeśli to nie Ty wysłałeś tę prośbę, zignoruj tę wiadomość &mdash; nic się nie zmieni.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>`
  return shell(preheader, inner)
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function sendPasswordResetEmail(email: string, token: string) {
  const link = `${BASE_URL}/reset-password?token=${token}`
  const html = linkTemplate({
    accentColor: '#7c3aed',
    heading: 'Resetowanie hasła',
    body: 'Otrzymaliśmy prośbę o zresetowanie hasła do Twojego konta. Kliknij poniższy przycisk, aby ustawić nowe hasło.<br><br>Jeśli to nie Ty, zignoruj tę wiadomość &mdash; hasło pozostanie bez zmian.',
    ctaHref: link,
    ctaLabel: 'Resetuj hasło',
    expiry: '30 minut',
    preheader: 'Kliknij, aby zresetować swoje hasło w GórkaGuesser. Link wygasa po 30 minutach.',
  })
  await sendViaResend(email, 'Resetowanie hasła · GórkaGuesser', html)
}

export async function sendEmailVerificationEmail(email: string, code: string) {
  const html = codeTemplate({
    accentColor: '#7c3aed',
    heading: 'Zweryfikuj swój e-mail',
    body: 'Witaj w GórkaGuesser! Wpisz poniższy kod w oknie weryfikacji, aby aktywować konto.',
    code,
    expiry: '30 minut',
    preheader: `Twój kod weryfikacyjny: ${code}`,
  })
  await sendViaResend(email, `${code} — kod weryfikacyjny · GórkaGuesser`, html)
}

export async function sendEmailChangeEmail(email: string, code: string) {
  const html = codeTemplate({
    accentColor: '#6d28d9',
    heading: 'Potwierdź nowy adres e-mail',
    body: 'Otrzymaliśmy prośbę o zmianę adresu e-mail na Twoim koncie. Wpisz poniższy kod w ustawieniach konta, aby potwierdzić nowy adres.',
    code,
    expiry: '1 godzinę',
    preheader: `Twój kod zmiany e-mail: ${code}`,
  })
  await sendViaResend(email, `${code} — zmiana e-mail · GórkaGuesser`, html)
}

export async function sendVerifyReminderEmail(email: string) {
  const html = linkTemplate(
    '#7c3aed', '#2e1065', '&#127959;',
    'Zweryfikuj swój adres e-mail',
    'Zbliża się nowa aktualizacja GórkaGuesser! Prosimy o weryfikację adresu e-mail i aktualizację go w ustawieniach konta, jeśli podałeś fałszywy. Konta z niezweryfikowanymi adresami mogą zostać usunięte.',
    `${BASE_URL}/profile`,
    'Przejdź do ustawień',
    null,
    'Zaktualizuj swój adres e-mail w ustawieniach GórkaGuesser przed kolejną aktualizacją.',
  )
  
  await sendViaResend(email, 'Zweryfikuj swój e-mail przed aktualizacją · GórkaGuesser', html)
}

export async function sendAdminEmail(to: string, subject: string, bodyHtml: string) {
  const html = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
</head>
<body style="margin:0;padding:0;background:#0d0a1a;-webkit-text-size-adjust:100%;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#0d0a1a;">
    <tr>
      <td align="center" style="padding:48px 16px 56px;">
        <table role="presentation" width="100%" style="max-width:520px;" cellspacing="0" cellpadding="0" border="0">
          ${logoHeader()}
          <tr>
            <td style="background:#130d2b;border:1px solid #2d1f5e;border-radius:20px;overflow:hidden;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr><td style="height:4px;background:#7c3aed;line-height:0;font-size:0;">&nbsp;</td></tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:36px 40px 40px;">
                    <div style="font-size:15px;color:#a1a1aa;line-height:1.75;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${bodyHtml}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${footer('Ta wiadomość została wysłana przez administrację GórkaGuesser.')}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  await sendViaResend(to, subject, html)
}
