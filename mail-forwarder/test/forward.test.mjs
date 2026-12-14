import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ATTACHMENT_TIMEOUT_MS,
  FORWARDED_HEADER,
  bareAddress,
  buildForwardEmail,
  buildSubject,
  chooseReplyTo,
  cleanHeader,
  collectAttachments,
  escapeHtml,
  handleEvent,
  idempotencyKey,
  isForOurMailbox,
  isRetryable,
  loadConfig,
  maskAddress,
  senderLoopReason,
  wasForwardedByUs,
} from '../forward.mjs'

// Placeholder addresses only: the real FORWARD_TO lives in Railway variables.
const FORWARD_TO = 'twoj-adres@example.com'
const SECRET = `whsec_${Buffer.from('test-signing-secret-0123456789').toString('base64')}`
const EMAIL_ID = '4ef9a417-02e9-4d39-ad75-9611e0fcc33c'

function makeConfig(overrides = {}) {
  const { config, errors } = loadConfig({
    RESEND_API_KEY: 're_test_key',
    RESEND_WEBHOOK_SECRET: SECRET,
    FORWARD_TO,
    ...overrides,
  })
  assert.deepEqual(errors, [])
  return config
}

function receivedEvent(data = {}) {
  return {
    type: 'email.received',
    created_at: '2026-12-12T10:00:00.000Z',
    data: {
      email_id: EMAIL_ID,
      created_at: '2026-12-12T10:00:00.000Z',
      from: 'Jan Kowalski <jan.kowalski@example.org>',
      to: ['kontakt@gorkaguesser.pl'],
      bcc: [],
      cc: [],
      received_for: ['kontakt@gorkaguesser.pl'],
      message_id: '<abc@example.org>',
      subject: 'Pytanie o grę',
      attachments: [],
      ...data,
    },
  }
}

function receivedEmail(overrides = {}) {
  return {
    object: 'email',
    id: EMAIL_ID,
    to: ['kontakt@gorkaguesser.pl'],
    from: 'Jan Kowalski <jan.kowalski@example.org>',
    created_at: '2026-12-12T10:00:00.000Z',
    subject: 'Pytanie o grę',
    bcc: null,
    cc: null,
    reply_to: null,
    received_for: ['kontakt@gorkaguesser.pl'],
    html: '<html><body><p>Cześć!</p></body></html>',
    text: 'Cześć!',
    headers: { 'message-id': '<abc@example.org>' },
    message_id: '<abc@example.org>',
    attachments: [],
    ...overrides,
  }
}

const ok = (data) => ({ data, error: null, headers: null })
const fail = (name, statusCode) => ({ data: null, error: { name, statusCode, message: 'x' }, headers: null })

function fakeClient({ email = receivedEmail(), get, list, send = [] } = {}) {
  const calls = { get: [], list: [], send: [] }
  const sendQueue = [...send]
  const client = {
    emails: {
      receiving: {
        async get(id, options) {
          calls.get.push({ id, options })
          if (get) return get(id, options)
          return ok(email)
        },
        attachments: {
          async list(options) {
            calls.list.push(options)
            if (list) return list(options)
            return ok({ object: 'list', has_more: false, data: [] })
          },
        },
      },
      async send(payload, options) {
        calls.send.push({ payload, options })
        const next = sendQueue.shift()
        if (typeof next === 'function') return next(payload, options)
        return next ?? ok({ id: `sent-${calls.send.length}` })
      },
    },
  }
  return { client, calls }
}

function attachmentItem(id, filename, size, extra = {}) {
  return {
    id,
    filename,
    size,
    content_type: 'application/pdf',
    content_disposition: 'attachment',
    download_url: `https://files.example.net/${id}`,
    expires_at: '2026-12-12T11:00:00.000Z',
    ...extra,
  }
}

function fakeFetch(files) {
  const calls = []
  const impl = async (url) => {
    calls.push(url)
    const file = files[url]
    if (!file) return new Response('missing', { status: 404 })
    if (file.throws) throw new Error('network down')
    const headers = file.headers ?? { 'content-type': 'application/octet-stream' }
    return new Response(file.body, { status: 200, headers })
  }
  return { impl, calls }
}

describe('address parsing and matching', () => {
  it('extracts the bare address from display-name forms, case-insensitively', () => {
    assert.equal(bareAddress('kontakt@gorkaguesser.pl'), 'kontakt@gorkaguesser.pl')
    assert.equal(bareAddress('GórkaGuesser <Kontakt@GorkaGuesser.PL>'), 'kontakt@gorkaguesser.pl')
    assert.equal(bareAddress('"Kowalski, Jan" <jan@example.org>'), 'jan@example.org')
    assert.equal(bareAddress('not an address'), null)
    assert.equal(bareAddress('a@b'), null)
    assert.equal(bareAddress(null), null)
  })

  it('forwards only mail for a configured address, via to or received_for', () => {
    const config = makeConfig()
    assert.equal(isForOurMailbox({ to: ['KONTAKT@gorkaguesser.pl'] }, config), true)
    assert.equal(isForOurMailbox({ to: ['Kontakt <kontakt@gorkaguesser.pl>'] }, config), true)
    // Bcc'd mail: our address is only in received_for.
    assert.equal(isForOurMailbox({ to: ['someone@example.org'], received_for: ['kontakt@gorkaguesser.pl'] }, config), true)
    assert.equal(isForOurMailbox({ to: ['admin@gorkaguesser.pl'], received_for: ['admin@gorkaguesser.pl'] }, config), false)
    assert.equal(isForOurMailbox({ to: ['kontakt@gorkaguesser.pl.evil.example'] }, config), false)
    assert.equal(isForOurMailbox({}, config), false)
  })

  it('reads FORWARD_ADDRESSES as a comma-separated list', () => {
    const config = makeConfig({ FORWARD_ADDRESSES: 'kontakt@gorkaguesser.pl, Pomoc <pomoc@gorkaguesser.pl>' })
    assert.deepEqual(config.forwardAddresses, ['kontakt@gorkaguesser.pl', 'pomoc@gorkaguesser.pl'])
    assert.equal(isForOurMailbox({ to: ['pomoc@gorkaguesser.pl'] }, config), true)
  })

  it('skips the event without any API call when the mail is not for us', async () => {
    const { client, calls } = fakeClient()
    const result = await handleEvent(receivedEvent({ to: ['admin@gorkaguesser.pl'], received_for: ['admin@gorkaguesser.pl'] }), {
      client,
      config: makeConfig(),
    })
    assert.equal(result.status, 200)
    assert.equal(result.outcome, 'skipped')
    assert.equal(result.reason, 'not-for-us')
    assert.equal(calls.get.length, 0)
    assert.equal(calls.send.length, 0)
  })

  it('masks the local part for logs', () => {
    assert.equal(maskAddress('Jan <jan.kowalski@example.org>'), 'j***@example.org')
    assert.equal(maskAddress('garbage'), '(unknown)')
  })
})

describe('loop guard', () => {
  const config = makeConfig()

  it('refuses mail from FORWARD_TO itself and from our own domain', () => {
    assert.equal(senderLoopReason(`Ja <${FORWARD_TO.toUpperCase()}>`, config), 'sender-is-forward-to')
    assert.equal(senderLoopReason('kontakt@gorkaguesser.pl', config), 'sender-on-own-domain')
    assert.equal(senderLoopReason('bounce@send.gorkaguesser.pl', config), 'sender-on-own-domain')
    assert.equal(senderLoopReason('jan@notgorkaguesser.pl', config), null)
    assert.equal(senderLoopReason('jan@example.org', config), null)
  })

  it('skips mail from FORWARD_TO before fetching anything', async () => {
    const { client, calls } = fakeClient()
    const result = await handleEvent(receivedEvent({ from: `Ja <${FORWARD_TO}>` }), { client, config })
    assert.equal(result.outcome, 'skipped')
    assert.equal(result.reason, 'sender-is-forward-to')
    assert.equal(calls.get.length, 0)
    assert.equal(calls.send.length, 0)
  })

  it('skips mail from our own domain', async () => {
    const { client, calls } = fakeClient()
    const result = await handleEvent(receivedEvent({ from: 'GórkaGuesser <kontakt@gorkaguesser.pl>' }), { client, config })
    assert.equal(result.reason, 'sender-on-own-domain')
    assert.equal(calls.send.length, 0)
  })

  it('detects our forward marker header in any letter case', () => {
    assert.equal(wasForwardedByUs({ 'x-gg-forwarded': '1' }), true)
    assert.equal(wasForwardedByUs({ 'X-GG-Forwarded': '1' }), true)
    assert.equal(wasForwardedByUs({ 'x-other': '1' }), false)
    assert.equal(wasForwardedByUs(null), false)
  })

  it('skips a message that already went through us', async () => {
    const { client, calls } = fakeClient({ email: receivedEmail({ headers: { 'x-gg-forwarded': '1' } }) })
    const result = await handleEvent(receivedEvent(), { client, config })
    assert.equal(result.status, 200)
    assert.equal(result.reason, 'already-forwarded')
    assert.equal(calls.get.length, 1)
    assert.equal(calls.send.length, 0)
  })

  it('re-checks the sender of the fetched message', async () => {
    const { client, calls } = fakeClient({ email: receivedEmail({ from: FORWARD_TO }) })
    const result = await handleEvent(receivedEvent(), { client, config })
    assert.equal(result.reason, 'sender-is-forward-to')
    assert.equal(calls.send.length, 0)
  })

  it('marks every forward with the header', () => {
    const payload = buildForwardEmail(receivedEmail(), config)
    assert.deepEqual(payload.headers, { [FORWARDED_HEADER]: '1' })
  })
})

describe('no open relay', () => {
  it('sends to FORWARD_TO only, whatever the incoming mail lists', async () => {
    const config = makeConfig()
    const email = receivedEmail({
      to: ['kontakt@gorkaguesser.pl', 'victim1@example.net'],
      cc: ['victim2@example.net'],
      bcc: ['victim3@example.net'],
      reply_to: ['jan.kowalski@example.org'],
      subject: 'x\r\nBcc: victim4@example.net',
    })
    const { client, calls } = fakeClient({ email })
    const result = await handleEvent(receivedEvent(), { client, config })
    assert.equal(result.outcome, 'forwarded')
    assert.equal(calls.send.length, 1)
    const { payload } = calls.send[0]
    assert.equal(payload.to, FORWARD_TO)
    assert.equal(payload.from, config.forwardFrom)
    assert.equal('cc' in payload, false)
    assert.equal('bcc' in payload, false)
    const json = JSON.stringify({ to: payload.to, cc: payload.cc, bcc: payload.bcc, headers: payload.headers })
    assert.doesNotMatch(json, /victim/)
  })

  it('uses the configured FORWARD_FROM as the sender', () => {
    const config = makeConfig({ FORWARD_FROM: 'Kontakt <kontakt@gorkaguesser.pl>' })
    assert.equal(buildForwardEmail(receivedEmail(), config).from, 'Kontakt <kontakt@gorkaguesser.pl>')
  })
})

describe('reply-to choice', () => {
  const config = makeConfig()

  it('prefers the original Reply-To', () => {
    const email = receivedEmail({ reply_to: ['Biuro <biuro@example.org>'] })
    assert.deepEqual(chooseReplyTo(email, config), ['biuro@example.org'])
    assert.deepEqual(buildForwardEmail(email, config).replyTo, ['biuro@example.org'])
  })

  it('falls back to the original From', () => {
    assert.deepEqual(chooseReplyTo(receivedEmail({ reply_to: null }), config), ['jan.kowalski@example.org'])
    assert.deepEqual(chooseReplyTo(receivedEmail({ reply_to: [] }), config), ['jan.kowalski@example.org'])
  })

  it('ignores unusable Reply-To entries and our own domain', () => {
    assert.deepEqual(chooseReplyTo(receivedEmail({ reply_to: ['garbage'] }), config), ['jan.kowalski@example.org'])
    assert.deepEqual(chooseReplyTo(receivedEmail({ reply_to: ['kontakt@gorkaguesser.pl'] }), config), [
      'jan.kowalski@example.org',
    ])
  })

  it('omits replyTo when there is no usable address at all', () => {
    const payload = buildForwardEmail(receivedEmail({ from: 'garbage', reply_to: null }), config)
    assert.equal('replyTo' in payload, false)
  })

  it('dedupes and caps the list', () => {
    const many = ['a@example.org', 'A@example.org', 'b@example.org', 'c@example.org', 'd@example.org', 'e@example.org', 'f@example.org']
    assert.deepEqual(chooseReplyTo(receivedEmail({ reply_to: many }), config), [
      'a@example.org',
      'b@example.org',
      'c@example.org',
      'd@example.org',
      'e@example.org',
    ])
  })
})

describe('header injection', () => {
  const config = makeConfig()

  it('strips CR, LF and other controls from header values', () => {
    assert.equal(cleanHeader('Hello\r\nBcc: evil@example.net'), 'Hello Bcc: evil@example.net')
    assert.equal(cleanHeader('a\u2028b\u0000c\td'), 'a b c d')
  })

  it('keeps the subject on one line and prefixes it once', () => {
    const payload = buildForwardEmail(receivedEmail({ subject: 'Hej\r\nBcc: evil@example.net\nX-Test: 1' }), config)
    assert.equal(payload.subject, '[kontakt] Hej Bcc: evil@example.net X-Test: 1')
    assert.doesNotMatch(payload.subject, /[\r\n]/)
    assert.equal(buildSubject('[kontakt] Re: coś'), '[kontakt] Re: coś')
    assert.equal(buildSubject(''), '[kontakt] (bez tematu)')
    assert.equal(buildSubject(null), '[kontakt] (bez tematu)')
    assert.ok(buildSubject('x'.repeat(1000)).length < 320)
  })

  it('never lets a Reply-To carry an extra header', () => {
    const email = receivedEmail({ reply_to: ['evil@example.net\r\nBcc: victim@example.net'] })
    const replyTo = chooseReplyTo(email, config)
    assert.deepEqual(replyTo, ['jan.kowalski@example.org'])
    const fromInjection = receivedEmail({ reply_to: null, from: 'Jan <jan@example.org>\r\nBcc: victim@example.net' })
    for (const address of chooseReplyTo(fromInjection, config)) assert.doesNotMatch(address, /[\r\n]|victim/)
  })

  it('keeps the header lines of the text body on one line each', () => {
    const payload = buildForwardEmail(
      receivedEmail({ from: 'Jan\r\nX: 1 <jan@example.org>', subject: 'a\nb' }),
      config,
    )
    const header = payload.text.split('-'.repeat(40))[0]
    assert.match(header, /^Od: Jan X: 1 <jan@example\.org>$/m)
    assert.match(header, /^Temat: a b$/m)
  })
})

describe('escaping', () => {
  const config = makeConfig()

  it('escapes the five HTML specials', () => {
    assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;')
  })

  it('escapes every header value in the HTML block', () => {
    const payload = buildForwardEmail(
      receivedEmail({
        from: '"<script>alert(1)</script>" <jan@example.org>',
        subject: '<img src=x onerror=alert(1)>',
        to: ['kontakt@gorkaguesser.pl', '<b>x</b>@example.org'],
      }),
      config,
    )
    const block = payload.html.slice(0, payload.html.indexOf('<p>Cześć!</p>'))
    assert.doesNotMatch(block, /<script>|<img|<b>x/)
    assert.match(block, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
    assert.match(block, /&lt;img src=x onerror=alert\(1\)&gt;/)
  })

  it('puts the block right after <body> and keeps $ patterns literal', () => {
    const payload = buildForwardEmail(
      receivedEmail({ subject: "cena $& $' $1", html: '<html><body class="a"><p>treść</p></body></html>' }),
      config,
    )
    assert.ok(payload.html.startsWith('<html><body class="a"><div'))
    assert.match(payload.html, /cena \$&amp; \$&#39; \$1/)
    assert.match(payload.html, /<p>treść<\/p><\/body><\/html>$/)
  })

  it('wraps a text-only message in an escaped <pre>', () => {
    const payload = buildForwardEmail(receivedEmail({ html: null, text: 'a < b && c > d\n<script>x</script>' }), config)
    assert.match(payload.html, /<pre[^>]*>a &lt; b &amp;&amp; c &gt; d\n&lt;script&gt;x&lt;\/script&gt;<\/pre>$/)
    assert.match(payload.text, /a < b && c > d\n<script>x<\/script>$/)
  })

  it('handles a message with no body at all', () => {
    const payload = buildForwardEmail(receivedEmail({ html: null, text: null }), config)
    assert.match(payload.text, /\(pusta wiadomość\)$/)
    assert.match(payload.html, /<p>\(pusta wiadomość\)<\/p>$/)
  })

  it('lists Od, Do, Data and Temat above the original text', () => {
    const payload = buildForwardEmail(receivedEmail(), config)
    const [header, body] = payload.text.split(`${'-'.repeat(40)}\n\n`)
    assert.match(header, /^Od: Jan Kowalski <jan\.kowalski@example\.org>$/m)
    assert.match(header, /^Do: kontakt@gorkaguesser\.pl$/m)
    assert.match(header, /^Data: 12 grudnia 2026 11:00$/m)
    assert.match(header, /^Temat: Pytanie o grę$/m)
    assert.equal(body, 'Cześć!')
  })
})

describe('attachments', () => {
  const smallCap = (bytes) => ({ ...makeConfig(), maxAttachmentBytes: bytes })

  it('downloads, base64-encodes and attaches files under the cap', async () => {
    const config = makeConfig()
    const pdf = Buffer.from('%PDF-1.4 tiny')
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47])
    const { client, calls } = fakeClient({
      email: receivedEmail({ attachments: [{ id: 'a1' }, { id: 'a2' }] }),
      list: () =>
        ok({
          object: 'list',
          has_more: false,
          data: [
            attachmentItem('a1', 'raport.pdf', pdf.length),
            attachmentItem('a2', 'logo.png', png.length, {
              content_type: 'image/png',
              content_disposition: 'inline',
              content_id: '<logo123>',
            }),
          ],
        }),
    })
    const fetch = fakeFetch({
      'https://files.example.net/a1': { body: pdf },
      'https://files.example.net/a2': { body: png },
    })
    const result = await handleEvent(receivedEvent(), { client, config, fetchImpl: fetch.impl })
    assert.equal(result.outcome, 'forwarded')
    assert.equal(result.attachments, 2)
    assert.deepEqual(calls.get[0].options, { html_format: 'cid' })
    const { attachments } = calls.send[0].payload
    assert.deepEqual(attachments, [
      { filename: 'raport.pdf', content: pdf.toString('base64'), contentType: 'application/pdf' },
      { filename: 'logo.png', content: png.toString('base64'), contentType: 'image/png', contentId: 'logo123' },
    ])
  })

  it('skips files past the 25 MB total and lists them', async () => {
    const config = smallCap(10)
    const { client } = fakeClient({
      list: () =>
        ok({
          object: 'list',
          has_more: false,
          data: [attachmentItem('a1', 'a.txt', 6), attachmentItem('a2', 'duzy.zip', 6), attachmentItem('a3', 'b.txt', 4)],
        }),
    })
    const fetch = fakeFetch({
      'https://files.example.net/a1': { body: Buffer.from('aaaaaa') },
      'https://files.example.net/a2': { body: Buffer.from('zzzzzz') },
      'https://files.example.net/a3': { body: Buffer.from('bbbb') },
    })
    const { attachments, skipped } = await collectAttachments(client, EMAIL_ID, config, fetch.impl)
    assert.deepEqual(attachments.map((a) => a.filename), ['a.txt', 'b.txt'])
    assert.deepEqual(skipped, [{ filename: 'duzy.zip', reason: 'limit' }])
    // The oversized file is never downloaded.
    assert.equal(fetch.calls.includes('https://files.example.net/a2'), false)

    const payload = buildForwardEmail(receivedEmail(), config, { attachments, skipped })
    assert.match(payload.text, /Pominięte załączniki \(razem ponad 0 MB\): duzy\.zip/)
    assert.match(payload.html, /Pominięte załączniki/)
  })

  it('states the real cap in the note', () => {
    const payload = buildForwardEmail(receivedEmail(), makeConfig(), { skipped: [{ filename: 'x.zip', reason: 'limit' }] })
    assert.match(payload.text, /razem ponad 25 MB\): x\.zip/)
  })

  it('stops a download that turns out bigger than declared', async () => {
    const config = smallCap(8)
    const { client } = fakeClient({
      list: () => ok({ object: 'list', has_more: false, data: [attachmentItem('a1', 'klamczuch.bin', 2)] }),
    })
    const fetch = fakeFetch({ 'https://files.example.net/a1': { body: Buffer.alloc(64, 1) } })
    const { attachments, skipped } = await collectAttachments(client, EMAIL_ID, config, fetch.impl)
    assert.equal(attachments.length, 0)
    assert.deepEqual(skipped, [{ filename: 'klamczuch.bin', reason: 'limit' }])
  })

  it('skips a file whose download fails, and still forwards the mail', async () => {
    const config = makeConfig()
    const { client, calls } = fakeClient({
      email: receivedEmail({ attachments: [{ id: 'a1' }, { id: 'a2' }] }),
      list: () =>
        ok({ object: 'list', has_more: false, data: [attachmentItem('a1', 'ok.txt', 2), attachmentItem('a2', 'zepsuty.txt', 2)] }),
    })
    const fetch = fakeFetch({ 'https://files.example.net/a1': { body: Buffer.from('ok') }, 'https://files.example.net/a2': { throws: true } })
    const result = await handleEvent(receivedEvent(), { client, config, fetchImpl: fetch.impl })
    assert.equal(result.outcome, 'forwarded')
    assert.equal(result.attachments, 1)
    assert.equal(result.skipped, 1)
    assert.match(calls.send[0].payload.text, /Nie udało się pobrać załączników: zepsuty\.txt/)
  })

  it('times out a hanging download', async () => {
    const config = { ...makeConfig(), attachmentTimeoutMs: 50 }
    assert.ok(ATTACHMENT_TIMEOUT_MS > 1000)
    const { client } = fakeClient({
      list: () => ok({ object: 'list', has_more: false, data: [attachmentItem('a1', 'wolny.txt', 2)] }),
    })
    const hanging = (url, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')))
      })
    const { skipped } = await collectAttachments(client, EMAIL_ID, config, hanging)
    assert.deepEqual(skipped, [{ filename: 'wolny.txt', reason: 'download' }])
  })

  it('cleans file names and refuses non-http download URLs', async () => {
    const config = makeConfig()
    const { client } = fakeClient({
      list: () =>
        ok({
          object: 'list',
          has_more: false,
          data: [
            attachmentItem('a1', '..\\../evil\r\nX: 1.txt', 2),
            attachmentItem('a2', null, 2),
            attachmentItem('a3', 'plik.txt', 2, { download_url: 'file:///etc/passwd' }),
          ],
        }),
    })
    const fetch = fakeFetch({
      'https://files.example.net/a1': { body: Buffer.from('ab') },
      'https://files.example.net/a2': { body: Buffer.from('cd') },
    })
    const { attachments, skipped } = await collectAttachments(client, EMAIL_ID, config, fetch.impl)
    assert.deepEqual(attachments.map((a) => a.filename), ['.._.._evil X: 1.txt', 'zalacznik-2'])
    assert.deepEqual(skipped, [{ filename: 'plik.txt', reason: 'download' }])
    assert.equal(fetch.calls.includes('file:///etc/passwd'), false)
  })

  it('follows list pagination', async () => {
    const config = makeConfig()
    const pages = {
      first: ok({ object: 'list', has_more: true, data: [attachmentItem('a1', '1.txt', 1)] }),
      a1: ok({ object: 'list', has_more: false, data: [attachmentItem('a2', '2.txt', 1)] }),
    }
    const { client, calls } = fakeClient({ list: (options) => pages[options.after ?? 'first'] })
    const fetch = fakeFetch({
      'https://files.example.net/a1': { body: Buffer.from('1') },
      'https://files.example.net/a2': { body: Buffer.from('2') },
    })
    const { attachments } = await collectAttachments(client, EMAIL_ID, config, fetch.impl)
    assert.equal(attachments.length, 2)
    assert.deepEqual(calls.list.map((c) => c.after), [undefined, 'a1'])
  })

  it('does not call the attachment API for a mail without attachments', async () => {
    const { client, calls } = fakeClient()
    await handleEvent(receivedEvent(), { client, config: makeConfig() })
    assert.equal(calls.list.length, 0)
    assert.equal('attachments' in calls.send[0].payload, false)
  })
})

describe('idempotency', () => {
  it('sends with gg-fwd-<email_id> as the idempotency key', async () => {
    const { client, calls } = fakeClient()
    await handleEvent(receivedEvent(), { client, config: makeConfig() })
    assert.deepEqual(calls.send[0].options, { idempotencyKey: `gg-fwd-${EMAIL_ID}` })
    assert.equal(idempotencyKey('abc'), 'gg-fwd-abc')
  })

  it('builds the same payload for a retried webhook', async () => {
    const { client, calls } = fakeClient()
    const config = makeConfig()
    await handleEvent(receivedEvent(), { client, config })
    await handleEvent(receivedEvent(), { client, config })
    assert.deepEqual(calls.send[0], calls.send[1])
  })

  it('treats a reused key as already sent', async () => {
    const { client } = fakeClient({ send: [fail('invalid_idempotent_request', 409)] })
    const result = await handleEvent(receivedEvent(), { client, config: makeConfig() })
    assert.equal(result.status, 200)
    assert.equal(result.outcome, 'duplicate')
  })

  it('asks for a retry while the same key is still in flight', async () => {
    const { client } = fakeClient({ send: [fail('concurrent_idempotent_requests', 409)] })
    const result = await handleEvent(receivedEvent(), { client, config: makeConfig() })
    assert.equal(result.status, 500)
  })
})

describe('error paths', () => {
  const config = makeConfig()

  it('ignores other event types without calling the API', async () => {
    const { client, calls } = fakeClient()
    const result = await handleEvent({ type: 'email.delivered', data: { email_id: EMAIL_ID } }, { client, config })
    assert.deepEqual(result, { status: 200, outcome: 'ignored', type: 'email.delivered' })
    assert.equal(calls.get.length + calls.send.length, 0)
  })

  it('rejects something that is not an event', async () => {
    const { client } = fakeClient()
    assert.equal((await handleEvent(undefined, { client, config })).status, 400)
    assert.equal((await handleEvent({ data: {} }, { client, config })).status, 400)
  })

  it('skips an event with a malformed email id', async () => {
    const { client, calls } = fakeClient()
    const result = await handleEvent(receivedEvent({ email_id: '../../domains' }), { client, config })
    assert.equal(result.status, 200)
    assert.equal(result.reason, 'bad-email-id')
    assert.equal(calls.get.length, 0)
  })

  it('retries (500) when fetching the email fails temporarily', async () => {
    for (const error of [fail('internal_server_error', 500), fail('rate_limit_exceeded', 429), fail('application_error', null)]) {
      const { client, calls } = fakeClient({ get: () => error })
      const result = await handleEvent(receivedEvent(), { client, config })
      assert.equal(result.status, 500)
      assert.equal(result.outcome, 'retry')
      assert.equal(calls.send.length, 0)
    }
  })

  it('retries when the SDK call throws', async () => {
    const { client } = fakeClient({
      get: () => {
        throw new Error('socket hang up')
      },
    })
    const result = await handleEvent(receivedEvent(), { client, config })
    assert.equal(result.status, 500)
    assert.equal(result.errorName, 'exception')
  })

  it('retries on configuration errors the owner can fix', async () => {
    for (const error of [fail('restricted_api_key', 401), fail('invalid_from_address', 422), fail('validation_error', 403)]) {
      const { client } = fakeClient({ send: [error] })
      const result = await handleEvent(receivedEvent(), { client, config })
      assert.equal(result.status, 500, error.error.name)
    }
  })

  it('retries when the email is not found yet (race or a key from another team)', async () => {
    const { client, calls } = fakeClient({ get: () => fail('not_found', 404) })
    const result = await handleEvent(receivedEvent(), { client, config })
    assert.equal(result.status, 500)
    assert.equal(result.outcome, 'retry')
    assert.equal(result.step, 'receiving.get')
    assert.equal(result.errorName, 'not_found')
    assert.equal(calls.send.length, 0)
  })

  it('gives up (200, failed) on a permanent error', async () => {
    const sendFail = fakeClient({ send: [fail('validation_error', 422)] })
    const sent = await handleEvent(receivedEvent(), { client: sendFail.client, config })
    assert.equal(sent.status, 200)
    assert.equal(sent.outcome, 'failed')
  })

  it('resends without attachments when Resend rejects them', async () => {
    const { client, calls } = fakeClient({
      email: receivedEmail({ attachments: [{ id: 'a1' }] }),
      list: () => ok({ object: 'list', has_more: false, data: [attachmentItem('a1', 'program.exe', 2)] }),
      send: [fail('invalid_attachment', 422)],
    })
    const fetch = fakeFetch({ 'https://files.example.net/a1': { body: Buffer.from('MZ') } })
    const result = await handleEvent(receivedEvent(), { client, config, fetchImpl: fetch.impl })
    assert.equal(result.status, 200)
    assert.equal(result.outcome, 'forwarded')
    assert.equal(calls.send.length, 2)
    assert.equal(calls.send[1].options.idempotencyKey, `gg-fwd-${EMAIL_ID}-text`)
    assert.equal('attachments' in calls.send[1].payload, false)
    assert.match(calls.send[1].payload.text, /Resend odrzucił załączniki: program\.exe/)
    assert.equal(calls.send[1].payload.to, FORWARD_TO)
  })

  it('retries when listing attachments fails temporarily', async () => {
    const { client, calls } = fakeClient({
      email: receivedEmail({ attachments: [{ id: 'a1' }] }),
      list: () => fail('internal_server_error', 503),
    })
    const result = await handleEvent(receivedEvent(), { client, config })
    assert.equal(result.status, 500)
    assert.equal(result.step, 'attachments.list')
    assert.equal(calls.send.length, 0)
  })

  it('forwards the text when the attachment list is refused for good', async () => {
    const { client, calls } = fakeClient({
      email: receivedEmail({ attachments: [{ id: 'a1', filename: 'skan.pdf' }] }),
      list: () => fail('not_found', 404),
    })
    const result = await handleEvent(receivedEvent(), { client, config })
    assert.equal(result.outcome, 'forwarded')
    assert.match(calls.send[0].payload.text, /Nie udało się pobrać załączników: skan\.pdf/)
  })

  it('classifies Resend errors', () => {
    assert.equal(isRetryable({ name: 'internal_server_error', statusCode: 500 }), true)
    assert.equal(isRetryable({ name: 'application_error', statusCode: null }), true)
    assert.equal(isRetryable({ name: 'validation_error', statusCode: 422 }), false)
    assert.equal(isRetryable({ name: 'not_found', statusCode: 404 }), false)
    assert.equal(isRetryable(null), true)
  })
})

describe('configuration', () => {
  it('reports every missing required variable', () => {
    const { errors } = loadConfig({})
    assert.ok(errors.includes('RESEND_API_KEY is missing'))
    assert.ok(errors.includes('RESEND_WEBHOOK_SECRET is missing'))
    assert.ok(errors.includes('FORWARD_TO is missing'))
  })

  it('applies the defaults', () => {
    const config = makeConfig()
    assert.equal(config.forwardFrom, 'GórkaGuesser kontakt <kontakt@gorkaguesser.pl>')
    assert.equal(config.forwardFromDomain, 'gorkaguesser.pl')
    assert.deepEqual(config.forwardAddresses, ['kontakt@gorkaguesser.pl'])
    assert.equal(config.forwardTo, FORWARD_TO)
    assert.equal(config.maxAttachmentBytes, 25 * 1024 * 1024)
    assert.equal(config.port, 8080)
    assert.equal(config.baseUrl, undefined)
  })

  it('refuses a FORWARD_TO that would loop or relay', () => {
    const base = { RESEND_API_KEY: 'k', RESEND_WEBHOOK_SECRET: SECRET }
    assert.ok(loadConfig({ ...base, FORWARD_TO: 'kontakt@gorkaguesser.pl' }).errors.length > 0)
    assert.ok(loadConfig({ ...base, FORWARD_TO: 'ja@sub.gorkaguesser.pl' }).errors.length > 0)
    assert.ok(loadConfig({ ...base, FORWARD_TO: 'a@example.com, b@example.com' }).errors.length > 0)
    assert.ok(loadConfig({ ...base, FORWARD_TO: 'nie-adres' }).errors.length > 0)
  })

  it('validates the secret, the base URL and the address list', () => {
    const base = { RESEND_API_KEY: 'k', FORWARD_TO }
    assert.ok(loadConfig({ ...base, RESEND_WEBHOOK_SECRET: 'whsec_***' }).errors.length > 0)
    assert.ok(loadConfig({ ...base, RESEND_WEBHOOK_SECRET: SECRET, RESEND_BASE_URL: 'ftp://x' }).errors.length > 0)
    assert.ok(loadConfig({ ...base, RESEND_WEBHOOK_SECRET: SECRET, FORWARD_ADDRESSES: 'kontakt@gorkaguesser.pl, zle' }).errors.length > 0)
    const withBase = loadConfig({ ...base, RESEND_WEBHOOK_SECRET: SECRET, RESEND_BASE_URL: 'http://127.0.0.1:9999/' })
    assert.deepEqual(withBase.errors, [])
    assert.equal(withBase.config.baseUrl, 'http://127.0.0.1:9999')
  })
})
