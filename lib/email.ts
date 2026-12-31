import { SITE_URL } from './siteUrl'

/**
 * Transactional mail in the look of the site: the purple wall, one sheet of
 * paper with an ink edge and a hard shadow, black tape, loud accents.
 *
 * Everything is tables. `box-shadow` is unreliable in Outlook, so a shadow is a
 * dark cell padded on two sides (`sheet()`), and there is one look for light and
 * dark: the wall is dark already, and a mail client that recolours the paper on
 * its own keeps it readable.
 */

const FROM = process.env.SMTP_FROM ?? 'GórkaGuesser <noreply@gorkaguesser.pl>'
const BASE_URL = SITE_URL

/**
 * Art as PNG (Outlook draws no WebP), by absolute address: a mail client has no origin to resolve against.
 * Mails sent before January 2027 load /gg/assets/logo-email.png, so that file stays although nothing here names it.
 */
const art = (name: string) => `${BASE_URL}/gg/r/mail/${name}.png`

/** Escapes text that is about to be interpolated into an HTML attribute or node. */
function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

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

const C = {
  ink: '#141118',
  paper: '#fff8ec',
  /** quiet text on the paper */
  quiet: '#4a4356',
  /** the wall behind everything, and what reads on it */
  wall: '#3a0f86',
  onWall: '#e2d4ff',

  pink: '#ff3d9a',
  yellow: '#ffd02e',
  purple: '#7b2ff2',
  lime: '#8fd41f',
  cyan: '#22c9e0',
} as const

/* Our own two faces, from our own server, for the clients that load fonts from a
   mail (Apple Mail, iOS). The others get the fallback, and the weight and the
   capitals carry the look. */
const TITLE = "'GG Titling','Arial Black',Impact,'Trebuchet MS',sans-serif"
const TEXT = "'GG Text','Trebuchet MS',Verdana,Arial,sans-serif"
const FONTS = `
  @font-face { font-family: 'GG Titling'; src: url('${BASE_URL}/gg/fonts/GGTitling-Regular.woff2') format('woff2'); font-weight: 100 900; }
  @font-face { font-family: 'GG Text'; src: url('${BASE_URL}/gg/fonts/GGText-Regular.woff2') format('woff2'); font-weight: 100 900; }`

/* ── Building blocks ──────────────────────────────────────────────────────── */

/** A box with an ink edge and a hard shadow: a dark cell that shows on the right and at the bottom, and the box in it. */
function sheet(inner: string, bg: string, opts: { width?: string; align?: string; pad?: string } = {}): string {
  const width = opts.width ? ` width="${opts.width}"` : ''
  const align = opts.align ? ` align="${opts.align}" style="margin:0 auto;"` : ''
  return `
  <table role="presentation"${width} cellspacing="0" cellpadding="0" border="0"${align}>
    <tr>
      <td bgcolor="${C.ink}" style="background-color:${C.ink};padding:0 6px 7px 0;font-size:0;line-height:0;">
        <table role="presentation"${width} cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td bgcolor="${bg}" style="background-color:${bg};border:3px solid ${C.ink};${opts.pad ? `padding:${opts.pad};` : ''}">${inner}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`
}

function button(href: string, label: string, bg: string): string {
  const link = `<a href="${href}" style="display:block;padding:15px 32px;color:${C.ink};text-decoration:none;font-family:${TITLE};font-weight:700;font-size:18px;line-height:1.2;text-transform:uppercase;white-space:nowrap;">${label}</a>`
  return sheet(link, bg, { align: 'center' })
}

/** A strip of black tape with a short fact on it. */
function tape(text: string): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td bgcolor="${C.ink}" style="background-color:${C.ink};padding:6px 12px;font-family:${TITLE};font-weight:700;font-size:13px;line-height:1.2;text-transform:uppercase;color:${C.yellow};">${text}</td>
      </tr>
    </table>`
}

/** Small print, on the paper. */
const small = (html: string, top = 16) =>
  `<p style="margin:${top}px 0 0;font-family:${TEXT};font-size:14px;line-height:1.55;color:${C.quiet};">${html}</p>`

/** The live season's name for the header chip ("PLAN LEKCJI"), from the
 *  Season table; plain "Sezon" when the database is out of reach. Imported
 *  lazily so a caller that never sends mail does not load Prisma through here. */
async function seasonChipText(): Promise<string> {
  try {
    const { currentSeasonSafe } = await import('./season')
    const name = (await currentSeasonSafe())?.name?.trim()
    return name ? name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : 'Sezon'
  } catch {
    return 'Sezon'
  }
}

function header(seasonText: string): string {
  return `
    <tr>
      <td style="padding-bottom:22px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td align="left" valign="middle">
              <a href="${BASE_URL}" style="text-decoration:none;display:inline-block;">
                <img src="${art('logo')}" alt="GórkaGuesser" width="112" height="115" style="display:block;width:112px;height:auto;border:0;outline:none;" />
              </a>
            </td>
            <td align="right" valign="middle">${tape(seasonText)}</td>
          </tr>
        </table>
      </td>
    </tr>`
}

function footer(text: string): string {
  return `
    <tr>
      <td style="padding-top:26px;">
        <p style="margin:0;font-family:${TEXT};font-size:14px;line-height:1.55;color:${C.onWall};">${text}</p>
        <p style="margin:6px 0 0;font-family:${TEXT};font-size:14px;line-height:1.55;color:${C.onWall};"><a href="${BASE_URL}" style="color:${C.onWall};">gorkaguesser.pl</a></p>
      </td>
    </tr>`
}

/** The page: the wall and a 540 px column. */
async function shell(preheader: string, inner: string, footerText: string): Promise<string> {
  const seasonText = await seasonChipText()
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>GórkaGuesser</title>
<style>${FONTS}
  @media only screen and (max-width: 560px) {
    .gg-pad { padding-left: 20px !important; padding-right: 20px !important; }
    .gg-h1 { font-size: 25px !important; }
    .gg-code { font-size: 34px !important; letter-spacing: 7px !important; }
  }
</style>
</head>
<body bgcolor="${C.wall}" style="margin:0;padding:0;background-color:${C.wall};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${C.wall}" style="background-color:${C.wall};">
    <tr>
      <td align="center" style="padding:32px 16px 44px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;">
          ${header(seasonText)}
          ${inner}
          ${footer(footerText)}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/* ── The one card every message is built from ─────────────────────────────── */

interface CardOptions {
  /** Colour of the box with the picture, the button and the frame of a code. Ink reads on all of them. */
  accent: string
  heading: string
  /** Body copy. May contain inline HTML. */
  body: string
  /** A picture from public/gg/r/mail. */
  picture?: string
  cta?: { href: string; label: string }
  /** A verification code, rendered as one unbroken cell so copy-paste works. */
  code?: string
  /** "30 minut", printed under the button or the code. */
  expiry?: string
  /** Small print at the end of the card. */
  finePrint?: string
  /** Raw HTML slot, used by the admin composer. */
  rawBody?: string
}

function card(o: CardOptions): string {
  const picture = o.picture
    ? `<tr><td align="center" style="padding:0 0 20px;">${sheet(
        `<img src="${art(o.picture)}" alt="" width="74" height="74" style="display:block;width:74px;height:74px;border:0;outline:none;" />`,
        o.accent,
        { align: 'center', pad: '12px' },
      )}</td></tr>`
    : ''

  // What an admin typed is prose, so it is set from the left; an instruction of one line stands in the middle.
  const align = o.rawBody ? 'left' : 'center'
  const text = `font-family:${TEXT};font-size:17px;line-height:1.6;color:${C.ink};`
  const copy = `<tr>
        <td align="${align}">
          <h1 class="gg-h1" style="margin:0 0 12px;font-family:${TITLE};font-size:29px;font-weight:700;text-transform:uppercase;line-height:1.15;color:${C.ink};">${o.heading}</h1>
          ${o.body ? `<p style="margin:0 0 24px;${text}">${o.body}</p>` : ''}
          ${o.rawBody ? `<div style="${text}">${o.rawBody}</div>` : ''}
        </td>
      </tr>`

  const cta = o.cta ? `<tr><td align="center">${button(o.cta.href, o.cta.label, o.accent)}</td></tr>` : ''
  const code = o.code
    ? `<tr><td align="center">${sheet(
        `<span class="gg-code" style="font-family:${TITLE};font-weight:700;font-size:42px;line-height:1.2;letter-spacing:10px;color:${C.ink};">${o.code}</span>`,
        o.accent,
        { align: 'center', pad: '14px 16px 14px 26px' },
      )}</td></tr>`
    : ''
  const expiry = o.expiry ? `<tr><td align="center">${small(`Ważne przez ${o.expiry}.`, 14)}</td></tr>` : ''
  const finePrint = o.finePrint
    ? `<tr><td style="padding:24px 0 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-top:3px dashed ${C.ink};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr></table>
          ${small(o.finePrint)}
        </td></tr>`
    : ''

  const inner = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td class="gg-pad" style="padding:30px 34px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${picture}${copy}${cta}${code}${expiry}${finePrint}</table>
        </td>
      </tr>
    </table>`

  return `<tr><td>${sheet(inner, C.paper, { width: '100%' })}</td></tr>`
}

/** For a client that shows no button. */
function linkFallback(href: string): string {
  return `Przycisk nie działa? Wklej ten adres do przeglądarki:<br><a href="${href}" style="color:${C.purple};word-break:break-all;text-decoration:underline;">${href}</a>`
}

/* ── Public API ───────────────────────────────────────────────────────────── */

export async function sendPasswordResetEmail(email: string, token: string) {
  const link = `${BASE_URL}/reset-password?token=${token}`
  const html = await shell(
    'Kliknij, aby ustawić nowe hasło w GórkaGuesser. Link wygasa po 30 minutach.',
    card({
      accent: C.pink,
      picture: 'padlock',
      heading: 'Nowe hasło',
      body: 'Ktoś poprosił o nowe hasło do Twojego konta. Ustawisz je przyciskiem poniżej.',
      cta: { href: link, label: 'Ustaw nowe hasło' },
      expiry: '30 minut',
      finePrint: `${linkFallback(link)}<br><br>To nie Ty? Zignoruj tę wiadomość, hasło zostanie bez zmian.`,
    }),
    'Ten mail przyszedł, bo ktoś poprosił o reset hasła do konta z tym adresem.',
  )
  await sendViaResend(email, 'Resetowanie hasła · GórkaGuesser', html)
}

export async function sendEmailVerificationEmail(email: string, code: string) {
  const html = await shell(
    `Twój kod weryfikacyjny: ${code}`,
    card({
      accent: C.lime,
      picture: 'key',
      heading: 'Zweryfikuj e-mail',
      body: 'Wpisz ten kod w oknie weryfikacji, żeby aktywować konto i wskoczyć do gry.',
      code,
      expiry: '30 minut',
      finePrint: 'To nie Ty zakładasz konto? Zignoruj tę wiadomość, nic się nie stanie.',
    }),
    'Ten mail przyszedł, bo ktoś podał ten adres przy zakładaniu konta.',
  )
  await sendViaResend(email, `${code} · kod weryfikacyjny · GórkaGuesser`, html)
}

export async function sendEmailChangeEmail(email: string, code: string) {
  const html = await shell(
    `Twój kod zmiany e-mail: ${code}`,
    card({
      accent: C.cyan,
      picture: 'gear',
      heading: 'Potwierdź nowy e-mail',
      body: 'Ktoś poprosił o zmianę adresu e-mail na Twoim koncie. Wpisz ten kod w ustawieniach konta, żeby potwierdzić nowy adres.',
      code,
      expiry: '1 godzinę',
      finePrint: 'To nie Ty? Zignoruj tę wiadomość, adres zostanie bez zmian.',
    }),
    'Ten mail przyszedł, bo ktoś podał ten adres jako nowy e-mail swojego konta.',
  )
  await sendViaResend(email, `${code} · zmiana e-mail · GórkaGuesser`, html)
}

export async function sendVerifyReminderEmail(email: string) {
  const link = `${BASE_URL}/profile?tab=ustawienia`
  const html = await shell(
    'Zaktualizuj swój adres e-mail w ustawieniach GórkaGuesser przed kolejną aktualizacją.',
    card({
      accent: C.yellow,
      picture: 'hourglass',
      heading: 'Zweryfikuj swój e-mail',
      body: 'Zbliża się nowa aktualizacja. Potwierdź swój adres e-mail, a jeśli jest zmyślony, popraw go w ustawieniach konta. Konta z niezweryfikowanym adresem mogą zostać usunięte.',
      cta: { href: link, label: 'Przejdź do ustawień' },
      finePrint: linkFallback(link),
    }),
    'Ten mail przyszedł, bo masz konto w GórkaGuesserze.',
  )
  await sendViaResend(email, 'Zweryfikuj swój e-mail przed aktualizacją · GórkaGuesser', html)
}

/**
 * The admin composer. `bodyHtml` is trusted markup an administrator typed and
 * goes through untouched; the subject was never rendered as HTML before, so it
 * is escaped on the way into the headline and the preheader.
 */
export async function sendAdminEmail(to: string, subject: string, bodyHtml: string) {
  const safeSubject = esc(subject)
  const html = await shell(
    safeSubject,
    card({
      accent: C.purple,
      heading: safeSubject,
      body: '',
      rawBody: bodyHtml,
    }),
    'Tę wiadomość wysłała ekipa GórkaGuessera.',
  )
  await sendViaResend(to, subject, html)
}
