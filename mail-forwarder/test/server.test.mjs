// End-to-end tests of server.mjs with the real Resend SDK, pointed at a mock
// Resend API on localhost through its baseUrl option (RESEND_BASE_URL).

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import http from 'node:http'
import { once } from 'node:events'
import { after, before, beforeEach, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Resend } from 'resend'
import { loadConfig } from '../forward.mjs'
import { MAX_BODY_BYTES, createServer } from '../server.mjs'

const FORWARD_TO = 'twoj-adres@example.com'
const SECRET = `whsec_${Buffer.from('server-test-signing-secret-42').toString('base64')}`
const API_KEY = 're_test_key_not_real'
const EMAIL_ID = 'b7f2c1d0-1111-4222-8333-944455556666'
const SERVER_PATH = fileURLToPath(new URL('../server.mjs', import.meta.url))

function signedHeaders(payload, { secret = SECRET, id = 'msg_test_1', timestamp = Math.floor(Date.now() / 1000) } = {}) {
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const signature = crypto.createHmac('sha256', key).update(`${id}.${timestamp}.${payload}`).digest('base64')
  return {
    'content-type': 'application/json',
    'svix-id': id,
    'svix-timestamp': String(timestamp),
    'svix-signature': `v1,${signature}`,
  }
}

function receivedEvent(extra = {}) {
  return JSON.stringify({
    type: 'email.received',
    created_at: '2026-12-12T10:00:00.000Z',
    data: {
      email_id: EMAIL_ID,
      created_at: '2026-12-12T10:00:00.000Z',
      from: 'Ola Nowak <ola.nowak@example.org>',
      to: ['kontakt@gorkaguesser.pl'],
      bcc: [],
      cc: [],
      received_for: ['kontakt@gorkaguesser.pl'],
      message_id: '<m1@example.org>',
      subject: 'Błąd w grze',
      attachments: [{ id: 'att-1', filename: 'zrzut.png', content_type: 'image/png', content_disposition: 'attachment', content_id: null }],
      ...extra,
    },
  })
}

// A tiny stand-in for api.resend.com: just the routes the forwarder uses.
function startMockApi() {
  const state = { sends: [], requests: [], sendStatus: 200 }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks).toString('utf8')
    state.requests.push({ method: req.method, url: req.url, auth: req.headers.authorization })
    const json = (status, value) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(value))
    }
    const base = `http://127.0.0.1:${server.address().port}`
    if (req.method === 'GET' && req.url === `/emails/receiving/${EMAIL_ID}?html_format=cid`) {
      return json(200, {
        object: 'email',
        id: EMAIL_ID,
        to: ['kontakt@gorkaguesser.pl'],
        from: 'Ola Nowak <ola.nowak@example.org>',
        created_at: '2026-12-12T10:00:00.000Z',
        subject: 'Błąd w grze',
        bcc: null,
        cc: null,
        reply_to: null,
        received_for: ['kontakt@gorkaguesser.pl'],
        html: null,
        text: 'Mapa się nie ładuje <script>',
        headers: { 'message-id': '<m1@example.org>' },
        message_id: '<m1@example.org>',
        attachments: [{ id: 'att-1', filename: 'zrzut.png', size: png.length, content_type: 'image/png', content_id: null, content_disposition: 'attachment' }],
      })
    }
    if (req.method === 'GET' && req.url.startsWith(`/emails/receiving/${EMAIL_ID}/attachments`)) {
      return json(200, {
        object: 'list',
        has_more: false,
        data: [
          {
            id: 'att-1',
            filename: 'zrzut.png',
            size: png.length,
            content_type: 'image/png',
            content_disposition: 'attachment',
            download_url: `${base}/files/att-1`,
            expires_at: '2026-12-12T11:00:00.000Z',
          },
        ],
      })
    }
    if (req.method === 'GET' && req.url === '/files/att-1') {
      res.writeHead(200, { 'content-type': 'image/png', 'content-length': png.length })
      return res.end(png)
    }
    if (req.method === 'POST' && req.url === '/emails') {
      state.sends.push({ body: JSON.parse(body), idempotencyKey: req.headers['idempotency-key'] })
      if (state.sendStatus !== 200) {
        return json(state.sendStatus, { name: 'internal_server_error', statusCode: state.sendStatus, message: `boom for ${FORWARD_TO}` })
      }
      return json(200, { id: 'sent-email-1' })
    }
    json(404, { name: 'not_found', statusCode: 404, message: 'no route' })
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, state, png, url: `http://127.0.0.1:${server.address().port}` }))
  })
}

function rawRequest(port, { method = 'POST', path = '/resend/inbound', headers = {}, body, chunks }) {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers })
    let settled = false
    req.on('response', async (res) => {
      const parts = []
      try {
        for await (const part of res) parts.push(part)
      } catch {
        // the server may cut the connection after answering
      }
      settled = true
      resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString('utf8') })
    })
    req.on('error', () => {
      if (!settled) setTimeout(() => !settled && resolve({ status: 0, body: '' }), 200)
    })
    if (chunks) {
      ;(async () => {
        for (const chunk of chunks) {
          if (req.destroyed) break
          if (!req.write(chunk)) await once(req, 'drain').catch(() => {})
        }
        req.end()
      })()
    } else {
      req.end(body)
    }
  })
}

describe('server', () => {
  let api
  let server
  let port
  const logs = []

  before(async () => {
    api = await startMockApi()
    const { config, errors } = loadConfig({
      RESEND_API_KEY: API_KEY,
      RESEND_WEBHOOK_SECRET: SECRET,
      FORWARD_TO,
      RESEND_BASE_URL: api.url,
    })
    assert.deepEqual(errors, [])
    const client = new Resend(config.apiKey, { baseUrl: config.baseUrl })
    server = createServer({ config, client, log: (entry) => logs.push(entry) })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    port = server.address().port
  })

  after(async () => {
    await new Promise((resolve) => server.close(resolve))
    await new Promise((resolve) => api.server.close(resolve))
  })

  beforeEach(() => {
    api.state.sends.length = 0
    api.state.requests.length = 0
    api.state.sendStatus = 200
    logs.length = 0
  })

  it('answers the health check without secrets', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/health`)
    assert.equal(res.status, 200)
    const text = await res.text()
    assert.deepEqual(JSON.parse(text), { status: 'ok' })
    for (const secret of [API_KEY, SECRET, FORWARD_TO]) assert.equal(text.includes(secret), false)
  })

  it('forwards a signed email.received event through the Resend API', async () => {
    const payload = receivedEvent()
    const res = await fetch(`http://127.0.0.1:${port}/resend/inbound`, { method: 'POST', headers: signedHeaders(payload), body: payload })
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { status: 'ok' })

    assert.equal(api.state.sends.length, 1)
    const { body, idempotencyKey } = api.state.sends[0]
    assert.equal(idempotencyKey, `gg-fwd-${EMAIL_ID}`)
    assert.equal(body.to, FORWARD_TO)
    assert.equal(body.from, 'GórkaGuesser kontakt <kontakt@gorkaguesser.pl>')
    assert.deepEqual(body.reply_to, ['ola.nowak@example.org'])
    assert.equal(body.subject, '[kontakt] Błąd w grze')
    assert.deepEqual(body.headers, { 'X-GG-Forwarded': '1' })
    assert.match(body.html, /<pre[^>]*>Mapa się nie ładuje &lt;script&gt;<\/pre>$/)
    assert.deepEqual(body.attachments, [
      { content: api.png.toString('base64'), filename: 'zrzut.png', content_type: 'image/png' },
    ])
    assert.ok(api.state.requests.every((r) => r.url.startsWith('/files/') || r.auth === `Bearer ${API_KEY}`))

    assert.equal(logs.length, 1)
    assert.equal(logs[0].outcome, 'forwarded')
    assert.equal(logs[0].from, 'o***@example.org')
    const logText = JSON.stringify(logs)
    assert.equal(logText.includes('ola.nowak'), false)
    assert.equal(logText.includes('Mapa'), false)
    assert.equal(logText.includes(FORWARD_TO), false)
  })

  it('accepts the Standard Webhooks header names too', async () => {
    const payload = receivedEvent()
    const svix = signedHeaders(payload)
    const headers = {
      'content-type': 'application/json',
      'webhook-id': svix['svix-id'],
      'webhook-timestamp': svix['svix-timestamp'],
      'webhook-signature': svix['svix-signature'],
    }
    const res = await fetch(`http://127.0.0.1:${port}/resend/inbound`, { method: 'POST', headers, body: payload })
    assert.equal(res.status, 200)
    assert.equal(api.state.sends.length, 1)
  })

  it('rejects a bad, missing or stale signature with 401 and sends nothing', async () => {
    const payload = receivedEvent()
    const cases = [
      signedHeaders(payload, { secret: `whsec_${Buffer.from('some-other-secret').toString('base64')}` }),
      { 'content-type': 'application/json' },
      signedHeaders(payload, { timestamp: Math.floor(Date.now() / 1000) - 3600 }),
      // signature over a different body
      signedHeaders(receivedEvent({ subject: 'inny' })),
    ]
    for (const headers of cases) {
      const res = await fetch(`http://127.0.0.1:${port}/resend/inbound`, { method: 'POST', headers, body: payload })
      assert.equal(res.status, 401)
      assert.deepEqual(await res.json(), { status: 'unauthorized' })
    }
    assert.equal(api.state.sends.length, 0)
    assert.equal(api.state.requests.length, 0)
  })

  it('acknowledges other event types without touching the API', async () => {
    const payload = JSON.stringify({ type: 'email.delivered', created_at: '2026-12-12T10:00:00.000Z', data: { email_id: EMAIL_ID } })
    const res = await fetch(`http://127.0.0.1:${port}/resend/inbound`, { method: 'POST', headers: signedHeaders(payload), body: payload })
    assert.equal(res.status, 200)
    assert.equal(api.state.requests.length, 0)
  })

  it('answers 500 with no details when Resend fails, so the webhook is retried', async () => {
    api.state.sendStatus = 503
    const payload = receivedEvent()
    const res = await fetch(`http://127.0.0.1:${port}/resend/inbound`, { method: 'POST', headers: signedHeaders(payload), body: payload })
    assert.equal(res.status, 500)
    const text = await res.text()
    assert.deepEqual(JSON.parse(text), { status: 'error' })
    assert.equal(text.includes('boom'), false)
    assert.equal(logs[0].outcome, 'retry')
    assert.equal(JSON.stringify(logs).includes(FORWARD_TO), false)
  })

  it('refuses a body over 1 MB with 413 (declared length)', async () => {
    const res = await rawRequest(port, {
      headers: { 'content-type': 'application/json', 'content-length': String(MAX_BODY_BYTES + 1) },
      chunks: [Buffer.alloc(1024, 0x20)],
    })
    assert.equal(res.status, 413)
    assert.equal(api.state.requests.length, 0)
  })

  it('refuses a chunked body that grows past 1 MB with 413', async () => {
    const chunk = Buffer.alloc(64 * 1024, 0x20)
    const res = await rawRequest(port, {
      headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' },
      chunks: Array.from({ length: 20 }, () => chunk),
    })
    assert.equal(res.status, 413)
    assert.equal(api.state.requests.length, 0)
  })

  it('returns 404 and 405 for anything else', async () => {
    assert.equal((await fetch(`http://127.0.0.1:${port}/`)).status, 404)
    assert.equal((await fetch(`http://127.0.0.1:${port}/resend/inbound`)).status, 405)
    assert.equal((await fetch(`http://127.0.0.1:${port}/health`, { method: 'POST' })).status, 405)
  })
})

describe('unexpected errors', () => {
  it('answers 500 and logs only the error class, never its message', async () => {
    const logs = []
    const client = {
      webhooks: {
        verify: () => {
          // A verified event whose handling blows up with a message that
          // carries an address: the message must not reach the log or reply.
          return {
            get type() {
              throw new TypeError(`boom for ${FORWARD_TO}`)
            },
          }
        },
      },
    }
    const { config } = loadConfig({ RESEND_API_KEY: API_KEY, RESEND_WEBHOOK_SECRET: SECRET, FORWARD_TO })
    const server = createServer({ config, client, log: (entry) => logs.push(entry) })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    try {
      const payload = receivedEvent()
      const res = await fetch(`http://127.0.0.1:${server.address().port}/resend/inbound`, {
        method: 'POST',
        headers: signedHeaders(payload),
        body: payload,
      })
      assert.equal(res.status, 500)
      assert.deepEqual(await res.json(), { status: 'error' })
      assert.deepEqual(logs, [{ route: '/resend/inbound', outcome: 'error', reason: 'unhandled', errorName: 'TypeError' }])
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }
  })
})

function runServerProcess(env) {
  return spawn(process.execPath, [SERVER_PATH], {
    env: { PATH: process.env.PATH, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

describe('boot', () => {
  it('refuses to start without the required variables', async () => {
    const child = runServerProcess({})
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d))
    const [code] = await once(child, 'exit')
    assert.equal(code, 1)
    assert.match(stderr, /refusing to start/)
    assert.match(stderr, /RESEND_API_KEY is missing/)
    assert.match(stderr, /RESEND_WEBHOOK_SECRET is missing/)
    assert.match(stderr, /FORWARD_TO is missing/)
  })

  it('starts with a valid config and serves /health', async () => {
    const probe = http.createServer()
    await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve))
    const freePort = probe.address().port
    await new Promise((resolve) => probe.close(resolve))

    const child = runServerProcess({
      RESEND_API_KEY: API_KEY,
      RESEND_WEBHOOK_SECRET: SECRET,
      FORWARD_TO,
      PORT: String(freePort),
    })
    try {
      let stdout = ''
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no listen line: ${stdout}`)), 5000)
        child.stdout.on('data', (d) => {
          stdout += d
          if (stdout.includes('listening')) {
            clearTimeout(timer)
            resolve()
          }
        })
        child.on('exit', (code) => reject(new Error(`exited ${code}`)))
      })
      assert.equal(stdout.includes(FORWARD_TO), false)
      assert.equal(stdout.includes(API_KEY), false)
      const res = await fetch(`http://127.0.0.1:${freePort}/health`)
      assert.equal(res.status, 200)
    } finally {
      child.kill('SIGTERM')
      await once(child, 'exit')
    }
  })
})
