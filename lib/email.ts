import { SITE_URL } from './siteUrl'

const FROM = process.env.SMTP_FROM ?? 'GórkaGuesser <noreply@gorkaguesser.pl>'
const BASE_URL = SITE_URL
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

function footer(text = 'Otrzymałeś tę wiadomość, ponieważ jesteś użytkownikiem GórkaGuesser.') {
  return `
    <tr>
      <td style="padding-top:28px;text-align:center;">
        <p style="margin:0;font-size:12px;color:#4b5563;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${text}</p>
      </td>
    </tr>`
}

function shell(preheader: string, inner: string): string {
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
  iconBg?: string
  icon?: string
}): string {
  const { accentColor, heading, body, ctaHref, ctaLabel, expiry, preheader, iconBg, icon } = opts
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
              ${iconBg && icon ? `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
                <tr>
                  <td style="background:${iconBg};border-radius:12px;width:48px;height:48px;text-align:center;vertical-align:middle;font-size:22px;">${icon}</td>
                </tr>
              </table>` : ''}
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

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="border-top:1px solid #2d1f5e;padding-top:20px;margin-top:28px;">
                    <p style="margin:24px 0 6px;font-size:12px;color:#4b5563;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Jeśli przycisk nie działa, skopiuj ten link do przeglądarki:</p>
                    <p style="margin:0;font-size:12px;color:#4f46e5;word-break:break-all;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${ctaHref}</p>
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

// ─── Password reset (the site's actual y2k art, not the plain linkTemplate) ──
// The other transactional emails still use the minimal linkTemplate/
// codeTemplate above; this one alone gets the full GG_ART treatment (the
// padlock hero + Gorek mascot) since it's the one flagged as looking dated.

function passwordResetEmailHtml(link: string): string {
  const lockUrl = `${BASE_URL}/gg/assets/lock-closed.png`
  const gorekUrl = `${BASE_URL}/gg/assets/blob-idle-sm.png`
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  const inner = `
    <tr>
      <td style="background:#130d2b;border:3px solid #141118;border-radius:20px;overflow:hidden;box-shadow:6px 7px 0 rgba(0,0,0,0.35);">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr><td style="height:6px;background:#7b2ff2;line-height:0;font-size:0;">&nbsp;</td></tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding:36px 40px 0;" align="center">
              <img src="${lockUrl}" width="84" height="84" alt=""
                style="display:block;width:84px;height:84px;border:0;outline:none;" />
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px 0;" align="center">
              <p style="margin:0 0 8px;font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#ff3d9a;font-family:${font};">GórkaGuesser &middot; Bezpieczeństwo konta</p>
              <h1 style="margin:0 0 14px;font-size:24px;font-weight:800;color:#f5f3ff;line-height:1.3;font-family:${font};">Resetowanie hasła</h1>
              <p style="margin:0 0 30px;font-size:15px;color:#a1a1aa;line-height:1.75;font-family:${font};">Otrzymaliśmy prośbę o zresetowanie hasła do Twojego konta. Kliknij poniższy przycisk, aby ustawić nowe hasło.</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:0 40px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="border-radius:10px;border:3px solid #141118;background:#ff3d9a;box-shadow:4px 5px 0 rgba(0,0,0,0.35);">
                    <a href="${link}"
                      style="display:inline-block;padding:14px 34px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:800;text-transform:uppercase;letter-spacing:1px;font-family:${font};">Resetuj hasło &rarr;</a>
                  </td>
                </tr>
              </table>
              <p style="margin:18px 0 0;font-size:13px;color:#6b7280;font-family:${font};">Link wygasa po <strong style="color:#9ca3af;">30 minut</strong>.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="border-top:1px solid #2d1f5e;padding-top:20px;">
                    <p style="margin:0 0 6px;font-size:12px;color:#4b5563;font-family:${font};">Jeśli przycisk nie działa, skopiuj ten link do przeglądarki:</p>
                    <p style="margin:0;font-size:12px;color:#4f46e5;word-break:break-all;font-family:${font};">${link}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 40px 32px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:14px;width:56px;">
                    <img src="${gorekUrl}" width="56" height="56" alt=""
                      style="display:block;width:56px;height:56px;border:0;outline:none;border-radius:50%;" />
                  </td>
                  <td style="vertical-align:middle;text-align:left;">
                    <p style="margin:0;font-size:13px;color:#a1a1aa;line-height:1.6;font-family:${font};">Jeśli to nie Ty wysłałeś tę prośbę, zignoruj tę wiadomość &mdash; hasło pozostanie bez zmian.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>`
  return shell('Kliknij, aby zresetować swoje hasło w GórkaGuesser. Link wygasa po 30 minutach.', inner)
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function sendPasswordResetEmail(email: string, token: string) {
  const link = `${BASE_URL}/reset-password?token=${token}`
  const html = passwordResetEmailHtml(link)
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
  const html = linkTemplate({
    accentColor: '#7c3aed',
    iconBg: '#2e1065',
    icon: '&#127959;',
    heading: 'Zweryfikuj swój adres e-mail',
    body: 'Zbliża się nowa aktualizacja GórkaGuesser! Prosimy o weryfikację adresu e-mail i aktualizację go w ustawieniach konta, jeśli podałeś fałszywy. Konta z niezweryfikowanymi adresami mogą zostać usunięte.',
    ctaHref: `${BASE_URL}/profile`,
    ctaLabel: 'Przejdź do ustawień',
    expiry: null,
    preheader: 'Zaktualizuj swój adres e-mail w ustawieniach GórkaGuesser przed kolejną aktualizacją.',
  })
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
