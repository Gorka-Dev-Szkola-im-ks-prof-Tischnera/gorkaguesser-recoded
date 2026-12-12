import { SITE_URL } from './siteUrl'

/**
 * Transactional mail.
 *
 * The templates here are the GG design system translated into table layout:
 * die-cut cards with a hard black edge, a cream halo ring and a hard offset
 * shadow, uppercase display headings, mono micro-labels, and the loud accent
 * palette. Nothing is rounded and nothing is soft — matching the app.
 *
 * Two constraints shape every helper below:
 *
 *  • `box-shadow` is unreliable in Outlook, so the offset shadow and the halo
 *    ring are *nested table cells* — a coloured cell padded on two sides shows
 *    through as a hard edge. See `sticker()`.
 *  • Inline styles beat `<style>` rules, so every value that has to flip in
 *    dark mode is also tagged with a class, and the dark block overrides it
 *    with `!important`. See `DARK_RULES`.
 */

const FROM = process.env.SMTP_FROM ?? 'GórkaGuesser <noreply@gorkaguesser.pl>'
const BASE_URL = SITE_URL

/** Art. Absolute URLs — a mail client has no origin to resolve against. */
const LOGO_URL = `${BASE_URL}/gg/assets/logo-email.png`
const GOREK_URL = `${BASE_URL}/gg/assets/blob-idle-sm.png`
const LOCK_URL = `${BASE_URL}/gg/assets/lock-closed.png`
const KEY_URL = `${BASE_URL}/gg/assets/key-gold.png`
const SHIELD_URL = `${BASE_URL}/gg/assets/shield.png`
const HOURGLASS_URL = `${BASE_URL}/gg/assets/hourglass.png`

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

/* ── Palette ──────────────────────────────────────────────────────────────
   The light values are inlined on every element; the dark ones live in
   DARK_RULES and are keyed by the same class names. Accents and the ink edge
   are identical in both schemes, exactly like `globals.css` — the design
   shouts the same either way, so they need no override at all.
   ─────────────────────────────────────────────────────────────────────────── */

const C = {
  // Accents & structure — scheme independent
  edge: '#141118',
  deep: '#0b0713',
  pink: '#ff3d9a',
  yellow: '#ffd02e',
  purple: '#7b2ff2',
  lime: '#8fd41f',
  limeInk: '#2f4a08',
  cyan: '#22c9e0',

  // Light scheme
  body: '#f4efe3',
  card: '#fdfbf6',
  paper: '#f6f2e7',
  ink: '#141118',
  muted: '#5c5448',
  meta: '#8a7f6e',
  rule: '#b7ab98',
  halo: '#ffffff',
  /* The app's shadow is `rgb(20 17 24 / 0.18)`; alpha is not dependable in
     mail, so this is that colour already composited over the body cream. */
  shadow: '#ccc7be',
  link: '#7b2ff2',
} as const

/* The app's four brand faces are self-hosted .otf and far too heavy to link
   from mail, so both scripts fall back to what the site itself falls back to.
   Clients that honour the webfont link below (Apple Mail, iOS) get the real
   Space Grotesk / Space Mono; everything else gets Trebuchet and Courier, and
   the design carries on the weight, the tracking and the uppercase instead. */
const SANS = "'Space Grotesk','Trebuchet MS',Verdana,Arial,sans-serif"
const MONO = "'Space Mono','Courier New',Courier,monospace"

/**
 * Dark scheme. Emitted twice: once behind `prefers-color-scheme`, and once
 * behind Outlook.com's `[data-ogsc]` attribute, which is how that client
 * exposes its own forced dark mode.
 */
const DARK_DECLARATIONS = `
  .gg-body { background-color: #0f0a17 !important; }
  .gg-card { background-color: #241b33 !important; }
  .gg-code { background-color: #1b1329 !important; }
  .gg-halo { background-color: #f3ecde !important; }
  .gg-shadow { background-color: #07040c !important; }
  .gg-ink { color: #f5edff !important; }
  .gg-muted { color: #c2b2d8 !important; }
  .gg-meta { color: #9587ae !important; }
  .gg-link { color: #c9a6ff !important; }
  .gg-hr { border-top-color: #5e4f7c !important; }
`

const DARK_RULES = `
@media (prefers-color-scheme: dark) {
${DARK_DECLARATIONS}
}
${DARK_DECLARATIONS.replace(/^(\s*)\./gm, '$1[data-ogsc] .')}
`

/* ── Building blocks ──────────────────────────────────────────────────────── */

/**
 * The design's one recipe, in table form: an outer cell holding the hard
 * offset shadow (padding on the right and bottom only, so its own background
 * shows through as a solid edge), a halo ring inside that, then the card.
 */
function sticker(inner: string, opts: { bg?: string; bgClass?: string } = {}): string {
  const bg = opts.bg ?? C.card
  const bgClass = opts.bgClass ?? 'gg-card'
  return `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td class="gg-shadow" bgcolor="${C.shadow}" style="background-color:${C.shadow};border-radius:8px;padding:0 7px 8px 0;font-size:0;line-height:0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td class="gg-halo" bgcolor="${C.halo}" style="background-color:${C.halo};border-radius:7px;padding:3px;font-size:0;line-height:0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td class="${bgClass}" bgcolor="${bg}" style="background-color:${bg};border:3px solid ${C.edge};border-radius:5px;">
                    ${inner}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`
}

/** The die-cut primary button, shadow and all. Centred in its own cell. */
function button(href: string, label: string, bg: string, fg: string, textShadow?: string): string {
  return `
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto;">
    <tr>
      <td bgcolor="${C.edge}" style="background-color:${C.edge};border-radius:7px;padding:0 5px 6px 0;font-size:0;line-height:0;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td bgcolor="${bg}" style="background-color:${bg};border:3px solid ${C.edge};border-radius:5px;">
              <a href="${href}" style="display:block;padding:14px 30px;color:${fg};text-decoration:none;font-family:${SANS};font-size:15px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;${textShadow ? `text-shadow:2px 2px 0 ${textShadow};` : ''}white-space:nowrap;">${label} &rarr;</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`
}

/** A torn strip of tape: the mono micro-label on an accent block. */
function tape(text: string, bg: string = C.yellow, fg: string = C.edge): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto;">
      <tr>
        <td bgcolor="${bg}" style="background-color:${bg};border:2px solid ${C.edge};border-radius:3px;padding:4px 11px;font-family:${MONO};font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${fg};">${text}</td>
      </tr>
    </table>`
}

/** The dashed tape rule the app draws beside every section heading. */
function dashedRule(): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr><td class="gg-hr" style="border-top:2px dashed ${C.rule};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr>
    </table>`
}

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

/** The dark navbar, lifted straight off the site: wordmark plus season chip. */
function header(seasonText: string): string {
  return `
    <tr>
      <td style="padding-bottom:26px;">
        ${sticker(
          `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td style="padding:15px 18px;" align="left" valign="middle">
                <a href="${BASE_URL}" style="text-decoration:none;display:inline-block;">
                  <img src="${LOGO_URL}" alt="GórkaGuesser" width="106" height="109"
                    style="display:block;width:106px;height:auto;border:0;outline:none;" />
                </a>
              </td>
              <td style="padding:15px 18px;" align="right" valign="middle">
                ${tape(seasonText)}
              </td>
            </tr>
          </table>`,
          { bg: C.deep, bgClass: 'gg-deep' },
        )}
      </td>
    </tr>`
}

function footer(text: string): string {
  return `
    <tr>
      <td style="padding-top:26px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td width="46" valign="middle" style="padding-right:12px;">
              <img src="${GOREK_URL}" alt="" width="46" height="46"
                style="display:block;width:46px;height:46px;border:0;outline:none;" />
            </td>
            <td valign="middle">
              <p class="gg-meta" style="margin:0 0 5px;font-family:${MONO};font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${C.meta};">GórkaGuesser &middot; noreply@gorkaguesser.pl</p>
              <p class="gg-meta" style="margin:0;font-family:${SANS};font-size:12px;line-height:1.55;color:${C.meta};">${text}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>`
}

/** The page: colour-scheme meta, the dark overrides, and the 540px column. */
async function shell(preheader: string, inner: string, footerText: string): Promise<string> {
  const seasonText = await seasonChipText()
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>GórkaGuesser</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&amp;family=Space+Mono:wght@700&amp;display=swap">
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  a { color: ${C.link}; }
${DARK_RULES}
  @media only screen and (max-width: 560px) {
    .gg-pad { padding-left: 22px !important; padding-right: 22px !important; }
    .gg-h1 { font-size: 21px !important; }
    .gg-code-digits { font-size: 32px !important; letter-spacing: 9px !important; }
  }
</style>
</head>
<body class="gg-body" bgcolor="${C.body}" style="margin:0;padding:0;background-color:${C.body};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="gg-body" bgcolor="${C.body}" style="background-color:${C.body};">
    <tr>
      <td align="center" style="padding:36px 16px 48px;">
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
  /** Colour of the top rail, the hero chip and (by default) the CTA. */
  accent: string
  /** Ink used on top of `accent` — dark accents want white, bright ones black. */
  accentInk?: string
  /** Mono kicker above the headline. */
  kicker: string
  heading: string
  /** Body copy. May contain inline HTML. */
  body: string
  /** Hero art URL, shown in a die-cut chip above the kicker. */
  heroUrl?: string
  cta?: { href: string; label: string }
  /** A verification code, rendered as one unbroken cell so copy-paste works. */
  code?: string
  /** "30 minut" — printed under the CTA or the code. */
  expiry?: string
  /** Closing fine print inside the card, above the footer. */
  finePrint?: string
  /** Raw HTML slot, used by the admin composer. */
  rawBody?: string
}

function card(o: CardOptions): string {
  const accentInk = o.accentInk ?? '#ffffff'

  const hero = o.heroUrl
    ? `<tr>
        <td align="center" style="padding:26px 0 0;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto;">
            <tr>
              <td bgcolor="${C.edge}" style="background-color:${C.edge};border-radius:8px;padding:0 4px 5px 0;font-size:0;line-height:0;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td bgcolor="${o.accent}" style="background-color:${o.accent};border:3px solid ${C.edge};border-radius:6px;padding:11px;font-size:0;line-height:0;">
                      <img src="${o.heroUrl}" alt="" width="58" height="58" style="display:block;width:58px;height:58px;border:0;outline:none;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : ''

  const cta = o.cta
    ? `<tr><td align="center" style="padding:4px 0 0;">${button(o.cta.href, o.cta.label, o.accent, accentInk, accentInk === '#ffffff' ? C.edge : undefined)}</td></tr>`
    : ''

  const code = o.code
    ? `<tr>
        <td align="center" style="padding:2px 0 0;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto;">
            <tr>
              <td bgcolor="${C.edge}" style="background-color:${C.edge};border-radius:8px;padding:0 5px 6px 0;font-size:0;line-height:0;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td class="gg-code" bgcolor="${C.paper}" style="background-color:${C.paper};border:3px solid ${o.accent};border-radius:6px;padding:18px 17px 18px 30px;text-align:center;">
                      <span class="gg-code-digits gg-ink" style="font-family:${MONO};font-size:38px;font-weight:700;letter-spacing:13px;color:${C.ink};">${o.code}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : ''

  const expiry = o.expiry
    ? `<tr>
        <td align="center" style="padding:16px 0 0;">
          <p class="gg-meta" style="margin:0;font-family:${MONO};font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${C.meta};">Ważne przez ${o.expiry}</p>
        </td>
      </tr>`
    : ''

  const finePrint = o.finePrint
    ? `<tr>
        <td style="padding:24px 0 0;">
          ${dashedRule()}
          <p class="gg-meta" style="margin:14px 0 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.meta};">${o.finePrint}</p>
        </td>
      </tr>`
    : ''

  /* Raw-body cards (the admin composer) keep the same kicker and headline but
     go left-aligned, because the copy is prose someone typed, not a one-line
     instruction. */
  const align = o.rawBody ? 'left' : 'center'
  const copy = `<tr>
        <td align="${align}" style="padding:${o.heroUrl ? '20px' : '28px'} 0 0;">
          <p class="gg-meta" style="margin:0 0 9px;font-family:${MONO};font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.meta};">${o.kicker}</p>
          <h1 class="gg-h1 gg-ink" style="margin:0 0 12px;font-family:${SANS};font-size:25px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;line-height:1.2;color:${C.ink};">${o.heading}</h1>
          ${o.body ? `<p class="gg-muted" style="margin:0 0 26px;font-family:${SANS};font-size:15px;line-height:1.7;color:${C.muted};">${o.body}</p>` : ''}
          ${o.rawBody ? `<div class="gg-muted" style="font-family:${SANS};font-size:15px;line-height:1.7;color:${C.muted};">${o.rawBody}</div>` : ''}
        </td>
      </tr>`

  const inner = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr><td bgcolor="${o.accent}" style="background-color:${o.accent};height:7px;font-size:0;line-height:0;">&nbsp;</td></tr>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td class="gg-pad" style="padding:6px 34px 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            ${hero}
            ${copy}
            ${cta}
            ${code}
            ${expiry}
            ${finePrint}
          </table>
        </td>
      </tr>
    </table>`

  return `<tr><td>${sticker(inner)}</td></tr>`
}

/** "The button did not work" fallback, in the card's own fine print voice. */
function linkFallback(href: string): string {
  return `Jeśli przycisk nie działa, wklej ten adres do przeglądarki:<br>
    <a class="gg-link" href="${href}" style="color:${C.link};word-break:break-all;text-decoration:underline;">${href}</a>`
}

/* ── Public API ───────────────────────────────────────────────────────────── */

export async function sendPasswordResetEmail(email: string, token: string) {
  const link = `${BASE_URL}/reset-password?token=${token}`
  const html = await shell(
    'Kliknij, aby ustawić nowe hasło w GórkaGuesser. Link wygasa po 30 minutach.',
    card({
      accent: C.pink,
      accentInk: '#ffffff',
      heroUrl: LOCK_URL,
      kicker: 'Bezpieczeństwo konta',
      heading: 'Resetowanie hasła',
      body: 'Ktoś poprosił o zresetowanie hasła do Twojego konta. Kliknij przycisk poniżej, żeby ustawić nowe.',
      cta: { href: link, label: 'Ustaw nowe hasło' },
      expiry: '30 minut',
      finePrint: `${linkFallback(link)}<br><br>Jeśli to nie Ty wysłałeś tę prośbę, zignoruj tę wiadomość, hasło pozostanie bez zmian.`,
    }),
    'Otrzymałeś tę wiadomość, ponieważ ktoś poprosił o reset hasła do tego adresu.',
  )
  await sendViaResend(email, 'Resetowanie hasła · GórkaGuesser', html)
}

export async function sendEmailVerificationEmail(email: string, code: string) {
  const html = await shell(
    `Twój kod weryfikacyjny: ${code}`,
    card({
      accent: C.lime,
      accentInk: C.limeInk,
      heroUrl: KEY_URL,
      kicker: 'Witamy w grze',
      heading: 'Zweryfikuj e-mail',
      body: 'Wpisz ten kod w oknie weryfikacji, żeby aktywować konto i wskoczyć do gry.',
      code,
      expiry: '30 minut',
      finePrint: 'Jeśli to nie Ty zakładałeś konto, zignoruj tę wiadomość, nic się nie stanie.',
    }),
    'Otrzymałeś tę wiadomość, ponieważ ten adres podano przy rejestracji w GórkaGuesser.',
  )
  await sendViaResend(email, `${code} · kod weryfikacyjny · GórkaGuesser`, html)
}

export async function sendEmailChangeEmail(email: string, code: string) {
  const html = await shell(
    `Twój kod zmiany e-mail: ${code}`,
    card({
      accent: C.cyan,
      accentInk: C.edge,
      heroUrl: SHIELD_URL,
      kicker: 'Zmiana adresu',
      heading: 'Potwierdź nowy e-mail',
      body: 'Ktoś poprosił o zmianę adresu e-mail na Twoim koncie. Wpisz ten kod w ustawieniach konta, żeby potwierdzić nowy adres.',
      code,
      expiry: '1 godzinę',
      finePrint: 'Jeśli to nie Ty wysłałeś tę prośbę, zignoruj tę wiadomość, adres pozostanie bez zmian.',
    }),
    'Otrzymałeś tę wiadomość, ponieważ ten adres podano jako nowy e-mail konta GórkaGuesser.',
  )
  await sendViaResend(email, `${code} · zmiana e-mail · GórkaGuesser`, html)
}

export async function sendVerifyReminderEmail(email: string) {
  const link = `${BASE_URL}/profile`
  const html = await shell(
    'Zaktualizuj swój adres e-mail w ustawieniach GórkaGuesser przed kolejną aktualizacją.',
    card({
      accent: C.yellow,
      accentInk: C.edge,
      heroUrl: HOURGLASS_URL,
      kicker: 'Zanim wejdzie aktualizacja',
      heading: 'Zweryfikuj swój e-mail',
      body: 'Zbliża się nowa aktualizacja GórkaGuesser. Zweryfikuj adres e-mail, a jeśli podałeś zmyślony, popraw go w ustawieniach konta. Konta z niezweryfikowanym adresem mogą zostać usunięte.',
      cta: { href: link, label: 'Przejdź do ustawień' },
      finePrint: linkFallback(link),
    }),
    'Otrzymałeś tę wiadomość, ponieważ jesteś użytkownikiem GórkaGuesser.',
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
      accentInk: '#ffffff',
      kicker: 'Wiadomość od administracji',
      heading: safeSubject,
      body: '',
      rawBody: bodyHtml,
    }),
    'Tę wiadomość wysłała administracja GórkaGuesser.',
  )
  await sendViaResend(to, subject, html)
}
