// HTTP entry point of the mail forwarder: plain node:http, two routes.
//
//   GET  /health          -> 200 {"status":"ok"} (Railway health check)
//   POST /resend/inbound  -> Resend webhook: verify the signature on the raw
//                            body, then hand the event to forward.mjs
//
// Response bodies are fixed strings; error details only go to the log, and
// the log never carries message bodies or full addresses.

import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { Resend } from 'resend'
import { handleEvent, loadConfig, maskAddress } from './forward.mjs'

export const MAX_BODY_BYTES = 1024 * 1024
export const INBOUND_PATH = '/resend/inbound'

function defaultLog(entry) {
  console.log(JSON.stringify({ time: new Date().toISOString(), ...entry }))
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  })
  res.end(payload)
}

class BodyTooLarge extends Error {}

/** Reads the raw request body as a string, rejecting once it passes `limit`. */
function readRawBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    let done = false
    const finish = (fn, value) => {
      if (done) return
      done = true
      req.off('data', onData)
      req.off('end', onEnd)
      req.off('error', onError)
      fn(value)
    }
    const onData = (chunk) => {
      total += chunk.length
      if (total > limit) {
        req.pause()
        finish(reject, new BodyTooLarge())
        return
      }
      chunks.push(chunk)
    }
    const onEnd = () => finish(resolve, Buffer.concat(chunks).toString('utf8'))
    const onError = (error) => finish(reject, error)
    req.on('data', onData)
    req.on('end', onEnd)
    req.on('error', onError)
  })
}

function rejectTooLarge(req, res) {
  // Stop the upload: answer, then drop the connection.
  res.on('finish', () => req.destroy())
  sendJson(res, 413, { status: 'too_large' }, { Connection: 'close' })
}

function signatureHeaders(req) {
  // Resend signs with Svix, which sends svix-*; the Standard Webhooks names
  // (webhook-*) are accepted too.
  const pick = (name) => {
    const value = req.headers[`svix-${name}`] ?? req.headers[`webhook-${name}`]
    return typeof value === 'string' && value ? value : null
  }
  return { id: pick('id'), timestamp: pick('timestamp'), signature: pick('signature') }
}

async function handleInbound(req, res, { config, client, fetchImpl, log }) {
  const declared = Number(req.headers['content-length'])
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    log({ route: INBOUND_PATH, outcome: 'rejected', reason: 'too-large' })
    rejectTooLarge(req, res)
    return
  }

  let rawBody
  try {
    rawBody = await readRawBody(req, MAX_BODY_BYTES)
  } catch (error) {
    if (error instanceof BodyTooLarge) {
      log({ route: INBOUND_PATH, outcome: 'rejected', reason: 'too-large' })
      rejectTooLarge(req, res)
      return
    }
    sendJson(res, 400, { status: 'bad_request' })
    return
  }

  const headers = signatureHeaders(req)
  let event
  try {
    if (!headers.id || !headers.timestamp || !headers.signature) throw new Error('missing headers')
    event = client.webhooks.verify({ payload: rawBody, headers, webhookSecret: config.webhookSecret })
  } catch {
    log({ route: INBOUND_PATH, outcome: 'rejected', reason: 'bad-signature' })
    sendJson(res, 401, { status: 'unauthorized' })
    return
  }

  const result = await handleEvent(event, { client, config, fetchImpl })
  log({ route: INBOUND_PATH, ...result })
  const word = result.status === 200 ? 'ok' : result.status === 400 ? 'bad_request' : 'error'
  sendJson(res, result.status, { status: word })
}

/**
 * Builds the HTTP server. `client` is a Resend instance (or anything with the
 * same webhooks/emails surface); `fetchImpl` downloads attachments.
 */
export function createServer({ config, client, fetchImpl = globalThis.fetch, log = defaultLog }) {
  const deps = { config, client, fetchImpl, log }
  const server = http.createServer((req, res) => {
    route(req, res, deps).catch((error) => {
      // Only the error class: messages can carry addresses or mail content.
      const errorName = typeof error?.name === 'string' ? error.name.slice(0, 60) : 'unknown'
      log({ route: req.url?.split('?')[0]?.slice(0, 100) ?? '', outcome: 'error', reason: 'unhandled', errorName })
      if (!res.headersSent) sendJson(res, 500, { status: 'error' })
      else res.destroy()
    })
  })
  server.headersTimeout = 20_000
  server.requestTimeout = 120_000
  return server
}

async function route(req, res, deps) {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname
  if (path === '/health') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { status: 'method_not_allowed' }, { Allow: 'GET, HEAD' })
      return
    }
    sendJson(res, 200, { status: 'ok' })
    return
  }
  if (path === INBOUND_PATH) {
    if (req.method !== 'POST') {
      sendJson(res, 405, { status: 'method_not_allowed' }, { Allow: 'POST' })
      return
    }
    await handleInbound(req, res, deps)
    return
  }
  sendJson(res, 404, { status: 'not_found' })
}

function main() {
  const { config, errors } = loadConfig(process.env)
  if (errors.length) {
    console.error(`mail-forwarder: refusing to start:\n  - ${errors.join('\n  - ')}`)
    process.exit(1)
  }
  const client = new Resend(config.apiKey, config.baseUrl ? { baseUrl: config.baseUrl } : undefined)
  const server = createServer({ config, client })
  server.listen(config.port, () => {
    defaultLog({
      msg: 'mail-forwarder listening',
      port: config.port,
      forwardAddresses: config.forwardAddresses,
      forwardTo: maskAddress(config.forwardTo),
    })
  })
  const stop = () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 10_000).unref()
  }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : ''
if (entry === import.meta.url) main()
