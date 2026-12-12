// Forwarding logic for the GórkaGuesser contact mailbox.
//
// Resend receives mail for the domain and calls our webhook with metadata
// only. This module decides whether a received message should be forwarded,
// fetches the full message and its attachments, and sends one new message to
// the owner. It does no I/O of its own: the Resend client and fetch are
// injected, so every branch can be unit-tested without the network.
//
// Safety rules this file enforces:
//   - the forward always goes to FORWARD_TO and nowhere else (no open relay);
//   - mail from FORWARD_TO, from our own domain, or carrying our forward
//     marker header is never forwarded again (no loops);
//   - every value copied into a header is stripped of control characters,
//     and every value copied into HTML is escaped;
//   - webhook retries never send twice (Resend idempotency key per email).

export const DEFAULT_FORWARD_FROM = 'GórkaGuesser kontakt <kontakt@gorkaguesser.pl>'
export const DEFAULT_FORWARD_ADDRESSES = 'kontakt@gorkaguesser.pl'
export const FORWARDED_HEADER = 'X-GG-Forwarded'
export const SUBJECT_PREFIX = '[kontakt]'
export const NO_SUBJECT = '(bez tematu)'
export const IDEMPOTENCY_PREFIX = 'gg-fwd-'
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024
export const ATTACHMENT_TIMEOUT_MS = 20_000
const MAX_SUBJECT_CHARS = 300
const MAX_FILENAME_CHARS = 200
const MAX_REPLY_TO = 5
const MAX_ATTACHMENT_PAGES = 10
const DEFAULT_PORT = 8080

// Characters that never belong in a header value: C0/C1 controls (CR and LF
// included) and the Unicode line and paragraph separators.
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g

// A deliberately strict addr-spec: no spaces, quotes, brackets, commas or
// control characters anywhere, one @, and a dot in the domain.
const ADDRESS_RE = /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\].]+(\.[^\s@<>()",;:\\[\].]+)+$/

// Resend email ids are UUIDs; anything else is refused before it reaches a URL.
const EMAIL_ID_RE = /^[A-Za-z0-9_-]{1,100}$/

/** Removes control characters (CR/LF included) and trims; '' for non-strings. */
export function cleanHeader(value) {
  if (typeof value !== 'string') return ''
  return value.replace(CONTROL_CHARS, ' ').replace(/\s{2,}/g, ' ').trim()
}

/** Escapes text for safe interpolation into HTML (content and attributes). */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function toArray(value) {
  if (Array.isArray(value)) return value
  return value == null ? [] : [value]
}

/**
 * The address inside 'Name <addr>' (or a bare 'addr'), case preserved.
 * Returns null when there is no well-formed address.
 */
export function extractAddress(value) {
  const clean = cleanHeader(value)
  if (!clean) return null
  const angle = clean.match(/<([^<>]*)>\s*$/)
  const candidate = (angle ? angle[1] : clean).trim()
  return ADDRESS_RE.test(candidate) ? candidate : null
}

/** Lower-cased bare address for comparisons, or null. */
export function bareAddress(value) {
  const address = extractAddress(value)
  return address ? address.toLowerCase() : null
}

export function domainOf(address) {
  const at = typeof address === 'string' ? address.lastIndexOf('@') : -1
  return at === -1 ? '' : address.slice(at + 1).toLowerCase()
}

/** True when the address is on the domain or any of its subdomains. */
export function isOnDomain(address, domain) {
  const own = domainOf(address)
  if (!own || !domain) return false
  return own === domain || own.endsWith(`.${domain}`)
}

/** Masks the local part for logs: 'jan.kowalski@example.com' -> 'j***@example.com'. */
export function maskAddress(value) {
  const address = bareAddress(value)
  if (!address) return '(unknown)'
  const at = address.lastIndexOf('@')
  return `${address[0]}***@${address.slice(at + 1)}`
}

/** Parses the comma-separated FORWARD_ADDRESSES value. */
export function parseAddressList(value) {
  const valid = []
  const invalid = []
  for (const part of String(value ?? '').split(',')) {
    const item = part.trim()
    if (!item) continue
    const address = bareAddress(item)
    if (address) {
      if (!valid.includes(address)) valid.push(address)
    } else {
      invalid.push(item)
    }
  }
  return { valid, invalid }
}

function looksLikeWebhookSecret(secret) {
  const body = secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return false
  return Buffer.from(body, 'base64').length > 0
}

/**
 * Reads and validates the environment. Never throws: returns the config and a
 * list of human-readable problems (the server refuses to start if any).
 */
export function loadConfig(env = process.env) {
  const errors = []
  const apiKey = (env.RESEND_API_KEY ?? '').trim()
  if (!apiKey) errors.push('RESEND_API_KEY is missing')

  const webhookSecret = (env.RESEND_WEBHOOK_SECRET ?? '').trim()
  if (!webhookSecret) {
    errors.push('RESEND_WEBHOOK_SECRET is missing')
  } else if (!looksLikeWebhookSecret(webhookSecret)) {
    errors.push('RESEND_WEBHOOK_SECRET does not look like a Resend signing secret (whsec_...)')
  }

  const rawForwardTo = (env.FORWARD_TO ?? '').trim()
  const forwardTo = bareAddress(rawForwardTo)
  if (!rawForwardTo) {
    errors.push('FORWARD_TO is missing')
  } else if (!forwardTo || rawForwardTo.includes(',')) {
    errors.push('FORWARD_TO must be exactly one e-mail address')
  }

  const forwardFrom = cleanHeader(env.FORWARD_FROM) || DEFAULT_FORWARD_FROM
  const forwardFromAddress = bareAddress(forwardFrom)
  if (!forwardFromAddress) errors.push('FORWARD_FROM must contain an e-mail address')
  const forwardFromDomain = domainOf(forwardFromAddress)

  const addressSource = (env.FORWARD_ADDRESSES ?? '').trim() || DEFAULT_FORWARD_ADDRESSES
  const { valid: forwardAddresses, invalid } = parseAddressList(addressSource)
  if (invalid.length) errors.push('FORWARD_ADDRESSES contains an entry that is not an e-mail address')
  if (!forwardAddresses.length) errors.push('FORWARD_ADDRESSES is empty')

  if (forwardTo && forwardFromDomain && isOnDomain(forwardTo, forwardFromDomain)) {
    errors.push(`FORWARD_TO must be outside ${forwardFromDomain}, otherwise forwards come straight back in`)
  }
  if (forwardTo && forwardAddresses.includes(forwardTo)) {
    errors.push('FORWARD_TO must not be one of FORWARD_ADDRESSES')
  }

  let baseUrl
  const rawBaseUrl = (env.RESEND_BASE_URL ?? '').trim()
  if (rawBaseUrl) {
    try {
      const url = new URL(rawBaseUrl)
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('protocol')
      baseUrl = rawBaseUrl.replace(/\/+$/, '')
    } catch {
      errors.push('RESEND_BASE_URL is not an http(s) URL')
    }
  }

  const rawPort = (env.PORT ?? '').trim()
  const port = rawPort ? Number(rawPort) : DEFAULT_PORT
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push('PORT is not a valid port number')

  return {
    config: {
      apiKey,
      webhookSecret,
      forwardTo,
      forwardFrom,
      forwardFromDomain,
      forwardAddresses,
      baseUrl,
      port,
      maxAttachmentBytes: MAX_ATTACHMENT_BYTES,
      attachmentTimeoutMs: ATTACHMENT_TIMEOUT_MS,
    },
    errors,
  }
}

/** True when one of to / received_for is an address we forward. */
export function isForOurMailbox(data, config) {
  const targets = [...toArray(data?.to), ...toArray(data?.received_for)]
  return targets.some((entry) => {
    const address = bareAddress(entry)
    return address !== null && config.forwardAddresses.includes(address)
  })
}

/** Why the sender must not be forwarded, or null when it is fine. */
export function senderLoopReason(from, config) {
  const address = bareAddress(from)
  if (!address) return null
  if (address === config.forwardTo) return 'sender-is-forward-to'
  if (isOnDomain(address, config.forwardFromDomain)) return 'sender-on-own-domain'
  return null
}

/** True when the message already carries our forward marker. */
export function wasForwardedByUs(headers) {
  if (!headers || typeof headers !== 'object') return false
  const wanted = FORWARDED_HEADER.toLowerCase()
  return Object.keys(headers).some((key) => key.trim().toLowerCase() === wanted)
}

/**
 * Where a reply from the owner's inbox should go: the original Reply-To if it
 * has usable addresses, else the original From. Bare addresses only, so no
 * display name can smuggle a header through, and never our own domain.
 */
export function chooseReplyTo(email, config) {
  const usable = (values) => {
    const out = []
    for (const value of toArray(values)) {
      const address = extractAddress(value)
      if (!address) continue
      if (isOnDomain(address, config.forwardFromDomain)) continue
      if (out.some((seen) => seen.toLowerCase() === address.toLowerCase())) continue
      out.push(address)
    }
    return out.slice(0, MAX_REPLY_TO)
  }
  const fromReplyTo = usable(email?.reply_to)
  return fromReplyTo.length ? fromReplyTo : usable(email?.from)
}

export function buildSubject(original) {
  let subject = cleanHeader(original)
  if (subject.length > MAX_SUBJECT_CHARS) subject = `${subject.slice(0, MAX_SUBJECT_CHARS)}...`
  if (!subject) subject = NO_SUBJECT
  if (subject.toLowerCase().startsWith(SUBJECT_PREFIX)) return subject
  return `${SUBJECT_PREFIX} ${subject}`
}

export function formatDate(value) {
  const date = new Date(value)
  if (typeof value !== 'string' || !value || Number.isNaN(date.getTime())) {
    return cleanHeader(value) || '(brak daty)'
  }
  try {
    return new Intl.DateTimeFormat('pl-PL', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Europe/Warsaw',
    }).format(date)
  } catch {
    return date.toISOString()
  }
}

export function safeFilename(value, fallback) {
  let name = cleanHeader(value).replace(/[\\/]+/g, '_')
  if (name.length > MAX_FILENAME_CHARS) name = name.slice(0, MAX_FILENAME_CHARS)
  return name || fallback
}

function formatMegabytes(bytes) {
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`
}

/** The lines that tell the owner which attachments did not come along. */
export function skippedNotes(skipped, config) {
  const notes = []
  const byReason = (reason) => skipped.filter((item) => item.reason === reason).map((item) => item.filename)
  const overLimit = byReason('limit')
  const failed = byReason('download')
  const rejected = byReason('rejected')
  if (overLimit.length) {
    notes.push(
      `Pominięte załączniki (razem ponad ${formatMegabytes(config.maxAttachmentBytes)}): ${overLimit.join(', ')}. Są w panelu Resend.`,
    )
  }
  if (failed.length) {
    notes.push(`Nie udało się pobrać załączników: ${failed.join(', ')}. Są w panelu Resend.`)
  }
  if (rejected.length) {
    notes.push(`Resend odrzucił załączniki: ${rejected.join(', ')}. Są w panelu Resend.`)
  }
  return notes
}

/**
 * Builds the resend.emails.send payload. `to` is FORWARD_TO and only that;
 * nothing from the incoming mail can add a recipient.
 */
export function buildForwardEmail(email, config, { attachments = [], skipped = [] } = {}) {
  const originalSubject = cleanHeader(email?.subject)
  const fields = [
    ['Od', cleanHeader(email?.from) || '(nieznany nadawca)'],
    ['Do', toArray(email?.to).map(cleanHeader).filter(Boolean).join(', ') || '(brak)'],
    ['Data', formatDate(email?.created_at)],
    ['Temat', originalSubject || NO_SUBJECT],
  ]
  const notes = skippedNotes(skipped, config)

  const originalText = typeof email?.text === 'string' && email.text.trim() ? email.text : ''
  const originalHtml = typeof email?.html === 'string' && email.html.trim() ? email.html : ''

  const textHeader = [...fields.map(([label, value]) => `${label}: ${value}`), ...notes].join('\n')
  let textBody = originalText
  if (!textBody) textBody = originalHtml ? '(Treść jest tylko w HTML.)' : '(pusta wiadomość)'
  const text = `${textHeader}\n${'-'.repeat(40)}\n\n${textBody}`

  const htmlHeader =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#333;' +
    'background:#f6f6f6;border:1px solid #ddd;border-radius:6px;padding:10px 12px;margin:0 0 16px">' +
    fields.map(([label, value]) => `<div><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</div>`).join('') +
    notes.map((note) => `<div style="color:#a33;margin-top:6px">${escapeHtml(note)}</div>`).join('') +
    '</div>'

  let html
  if (originalHtml) {
    const bodyTag = /<body\b[^>]*>/i
    // A replacer function, not a string: '$&' in the sender's text must stay literal.
    html = bodyTag.test(originalHtml)
      ? originalHtml.replace(bodyTag, (tag) => `${tag}${htmlHeader}`)
      : `${htmlHeader}${originalHtml}`
  } else if (originalText) {
    html = `${htmlHeader}<pre style="white-space:pre-wrap;font-family:inherit;margin:0">${escapeHtml(originalText)}</pre>`
  } else {
    html = `${htmlHeader}<p>(pusta wiadomość)</p>`
  }

  const payload = {
    from: config.forwardFrom,
    to: config.forwardTo,
    subject: buildSubject(originalSubject),
    text,
    html,
    headers: { [FORWARDED_HEADER]: '1' },
  }
  const replyTo = chooseReplyTo(email, config)
  if (replyTo.length) payload.replyTo = replyTo
  if (attachments.length) payload.attachments = attachments
  return payload
}

export function idempotencyKey(emailId, suffix = '') {
  return `${IDEMPOTENCY_PREFIX}${emailId}${suffix}`
}

// Errors from Resend that are worth a webhook retry: outages, rate limits and
// configuration mistakes the owner can fix (wrong key, unverified domain)
// before Resend stops retrying. Anything else would fail the same way again.
const RETRYABLE_ERRORS = new Set([
  'application_error',
  'internal_server_error',
  'rate_limit_exceeded',
  'daily_quota_exceeded',
  'monthly_quota_exceeded',
  'concurrent_idempotent_requests',
  'missing_api_key',
  'invalid_api_key',
  'restricted_api_key',
  'invalid_access',
  'invalid_from_address',
  'security_error',
])

export function isRetryable(error) {
  if (!error || typeof error !== 'object') return true
  if (RETRYABLE_ERRORS.has(error.name)) return true
  const status = error.statusCode
  if (typeof status !== 'number') return true
  return status === 401 || status === 403 || status === 408 || status === 429 || status >= 500
}

export class ApiError extends Error {
  constructor(step, error, retryable) {
    super(`${step} failed`)
    this.name = 'ApiError'
    this.step = step
    this.errorName = typeof error?.name === 'string' ? error.name : 'unknown'
    this.statusCode = typeof error?.statusCode === 'number' ? error.statusCode : null
    this.retryable = retryable
  }
}

/** Runs one SDK call and turns `{ error }` results and throws into ApiError. */
async function callApi(step, fn) {
  let result
  try {
    result = await fn()
  } catch {
    throw new ApiError(step, { name: 'exception', statusCode: null }, true)
  }
  if (!result || typeof result !== 'object') {
    throw new ApiError(step, { name: 'bad_response', statusCode: null }, true)
  }
  if (result.error) throw new ApiError(step, result.error, isRetryable(result.error))
  return result.data
}

class DownloadError extends Error {
  constructor(reason) {
    super(reason)
    this.name = 'DownloadError'
    this.reason = reason
  }
}

/** Downloads one attachment, refusing to hold more than `limit` bytes. */
export async function downloadLimited(fetchImpl, url, limit, timeoutMs) {
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    throw new DownloadError('download')
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new DownloadError('download')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let response
    try {
      response = await fetchImpl(url, { signal: controller.signal })
    } catch {
      throw new DownloadError('download')
    }
    if (!response?.ok) throw new DownloadError('download')
    const declared = Number(response.headers?.get?.('content-length'))
    if (Number.isFinite(declared) && declared > limit) {
      controller.abort()
      throw new DownloadError('limit')
    }
    if (!response.body) {
      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.length > limit) throw new DownloadError('limit')
      return buffer
    }
    const chunks = []
    let total = 0
    try {
      for await (const chunk of response.body) {
        total += chunk.length
        if (total > limit) {
          controller.abort()
          throw new DownloadError('limit')
        }
        chunks.push(chunk)
      }
    } catch (error) {
      if (error instanceof DownloadError) throw error
      throw new DownloadError('download')
    }
    return Buffer.concat(chunks)
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Lists the attachments of a received email and downloads them until the
 * total cap is reached. Files that do not fit, or fail to download, are
 * reported in `skipped` instead of failing the whole forward.
 */
export async function collectAttachments(client, emailId, config, fetchImpl) {
  const listed = []
  let after
  for (let page = 0; page < MAX_ATTACHMENT_PAGES; page += 1) {
    const options = after ? { emailId, limit: 100, after } : { emailId, limit: 100 }
    const data = await callApi('attachments.list', () => client.emails.receiving.attachments.list(options))
    const items = Array.isArray(data?.data) ? data.data : []
    listed.push(...items)
    if (!data?.has_more || !items.length) break
    after = items[items.length - 1].id
  }

  const attachments = []
  const skipped = []
  let used = 0
  for (const [index, item] of listed.entries()) {
    const filename = safeFilename(item?.filename, `zalacznik-${index + 1}`)
    const remaining = config.maxAttachmentBytes - used
    const declared = Number(item?.size)
    if (Number.isFinite(declared) && declared > remaining) {
      skipped.push({ filename, reason: 'limit' })
      continue
    }
    let content
    try {
      content = await downloadLimited(fetchImpl, item?.download_url, remaining, config.attachmentTimeoutMs)
    } catch (error) {
      skipped.push({ filename, reason: error instanceof DownloadError ? error.reason : 'download' })
      continue
    }
    used += content.length
    const attachment = {
      filename,
      content: content.toString('base64'),
      contentType: cleanHeader(item?.content_type) || 'application/octet-stream',
    }
    const contentId = cleanHeader(item?.content_id).replace(/^<|>$/g, '')
    if (contentId && item?.content_disposition === 'inline') attachment.contentId = contentId
    attachments.push(attachment)
  }
  return { attachments, skipped }
}

function outcome(status, name, extra = {}) {
  return { status, outcome: name, ...extra }
}

function failure(error, extra) {
  const base = { ...extra, step: error.step, errorName: error.errorName, errorStatus: error.statusCode }
  return error.retryable ? outcome(500, 'retry', base) : outcome(200, 'failed', base)
}

/**
 * Handles one verified webhook event. Returns the HTTP status for Resend
 * (200 = done or deliberately skipped, 500 = try again later) plus fields for
 * a single log line. Never includes message content or full addresses.
 */
export async function handleEvent(event, { client, config, fetchImpl = globalThis.fetch }) {
  if (!event || typeof event !== 'object' || typeof event.type !== 'string') {
    return outcome(400, 'invalid', { reason: 'not-an-event' })
  }
  if (event.type !== 'email.received') {
    return outcome(200, 'ignored', { type: event.type })
  }
  const data = event.data ?? {}
  const emailId = data.email_id
  const base = { type: event.type, emailId: typeof emailId === 'string' ? emailId.slice(0, 100) : null }
  if (typeof emailId !== 'string' || !EMAIL_ID_RE.test(emailId)) {
    return outcome(200, 'skipped', { ...base, reason: 'bad-email-id' })
  }
  base.from = maskAddress(data.from)

  if (!isForOurMailbox(data, config)) return outcome(200, 'skipped', { ...base, reason: 'not-for-us' })
  const earlyLoop = senderLoopReason(data.from, config)
  if (earlyLoop) return outcome(200, 'skipped', { ...base, reason: earlyLoop })

  let email
  try {
    email = await callApi('receiving.get', () => client.emails.receiving.get(emailId, { html_format: 'cid' }))
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    // The id comes from a signed webhook for this account, so a 404 here is a
    // race or an API key from another Resend team. Both clear up or can be
    // fixed while Resend keeps retrying, so do not drop the mail for good.
    if (error.statusCode === 404) error.retryable = true
    return failure(error, base)
  }
  if (!email || typeof email !== 'object') {
    return outcome(500, 'retry', { ...base, step: 'receiving.get', errorName: 'empty', errorStatus: null })
  }
  if (wasForwardedByUs(email.headers)) return outcome(200, 'skipped', { ...base, reason: 'already-forwarded' })
  const lateLoop = senderLoopReason(email.from, config)
  if (lateLoop) return outcome(200, 'skipped', { ...base, reason: lateLoop })

  let attachments = []
  let skipped = []
  const declaredAttachments = toArray(email.attachments).length || toArray(data.attachments).length
  if (declaredAttachments) {
    try {
      ;({ attachments, skipped } = await collectAttachments(client, emailId, config, fetchImpl))
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (error.retryable) return failure(error, base)
      // The list endpoint refused for good: forward the text and say so.
      skipped = toArray(email.attachments).map((item, index) => ({
        filename: safeFilename(item?.filename, `zalacznik-${index + 1}`),
        reason: 'download',
      }))
    }
  }

  const send = (payload, suffix) =>
    callApi('emails.send', () => client.emails.send(payload, { idempotencyKey: idempotencyKey(emailId, suffix) }))

  const counts = () => ({ attachments: attachments.length, skipped: skipped.length })
  try {
    await send(buildForwardEmail(email, config, { attachments, skipped }), '')
    return outcome(200, 'forwarded', { ...base, ...counts() })
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    if (error.errorName === 'invalid_idempotent_request') {
      // The key was already used for this email: it has been sent before.
      return outcome(200, 'duplicate', { ...base, ...counts() })
    }
    if (error.retryable || !attachments.length) return failure(error, { ...base, ...counts() })
  }

  // Resend refused the message for good and it had attachments: send the
  // text alone under its own idempotency key, listing what was left out.
  skipped = [...skipped, ...attachments.map((item) => ({ filename: item.filename, reason: 'rejected' }))]
  attachments = []
  try {
    await send(buildForwardEmail(email, config, { attachments, skipped }), '-text')
    return outcome(200, 'forwarded', { ...base, ...counts(), reason: 'attachments-rejected' })
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    if (error.errorName === 'invalid_idempotent_request') return outcome(200, 'duplicate', { ...base, ...counts() })
    return failure(error, { ...base, ...counts() })
  }
}
