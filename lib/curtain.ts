import { readdirSync, readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

/**
 * The curtain before a launch.
 *
 * With LAUNCH_AT in the future the game runs behind the page with the countdown: the server is up, the database is ready, and every
 * visitor gets the files of `countdown/` instead of the game. At LAUNCH_AT the next request is the game, with no deploy and no restart.
 * An open countdown asks /api/health when it reaches zero and reloads by itself (countdown/assets/countdown.js).
 *
 * The rules are those of countdown/Caddyfile, which serves the same folder on its own. Without LAUNCH_AT none of this is loaded.
 */

const FOLDER = 'countdown'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
}
const TEXT = /\.(html|css|js|txt|xml)$/

/** Everything from this server, nothing inline: the page was written for it. */
const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}

/** Addresses of the game with a page of their own here. Temporary, because the game takes them back. */
const MOVED: Record<string, string> = {
  '/privacy': '/prywatnosc',
  '/contact': '/kontakt',
  '/changelog': '/nowosci',
  '/discord': 'https://discord.gg/EeStgVSB4R',
  '/dostepnosc': '/faq#granie',
  '/terms': '/regulamin',
  '/branding': '/o-nas#marka',
  '/earn': '/monety',
}
/** The rest of the game leads to the countdown (PAGE_SEGMENTS in proxy.ts without the pages that are here too). */
const GAME =
  /^\/(admin|banned|confirm-email|forgot-password|game|gorkaapi|guest-game|home|klasy|leaderboard|lern-map|level-rewards|link|login|moderate|play|profile|puzzle|queue|referrals|register|reset-password|search|sezony|shop|submit-location|verify-email|verify-required|versus|znajomi)(\/.*)?$/

interface Page {
  body: Buffer
  zipped?: Buffer
  type: string
  cache: string
}

/** When the curtain goes up, or null when there is none. A date nobody can read is no curtain: better an open game than a closed one. */
export function launchTime(raw = process.env.LAUNCH_AT): number | null {
  if (!raw?.trim()) return null
  const at = Date.parse(raw.trim())
  if (Number.isNaN(at)) {
    console.error(`[curtain] LAUNCH_AT is not a date: ${raw}`)
    return null
  }
  return at
}

export const curtainDown = (now = Date.now()): boolean => (launchTime() ?? 0) > now

/** The public files by address. In memory, so an address can never reach anything else on the disk. */
function readPages(): Map<string, Page> {
  const root = join(process.cwd(), FOLDER)
  const pages = new Map<string, Page>()
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const file = join(entry.parentPath, entry.name)
    const path = `/${relative(root, file).split(sep).join('/')}`
    const type = TYPES[extname(path)]
    // The page itself, its assets and its fonts. The notes, the tools and the server's own settings stay private.
    if (!type || !/^\/([^/]+\.(html|txt|xml|ico)|(assets|fonts)\/.+)$/.test(path)) continue
    const body = readFileSync(file)
    const lasting = /^\/(assets|fonts)\//.test(path) && !/\.(css|js)$|\/drop-/.test(path)
    const page: Page = { body, type, cache: lasting ? 'public, max-age=86400' : 'no-cache' }
    if (TEXT.test(path)) page.zipped = gzipSync(body)
    pages.set(path === '/index.html' ? '/' : path.replace(/\.html$/, ''), page)
  }
  return pages
}

/** Answers with the countdown while the curtain is down. `false` means: this one is for the game. */
export function hangCurtain(): (req: IncomingMessage, res: ServerResponse) => boolean {
  const at = launchTime()
  if (at === null || at <= Date.now()) return () => false
  let pages: Map<string, Page> | null = readPages()
  if (!pages.has('/')) throw new Error(`[curtain] there is no ${FOLDER}/index.html`)
  console.log(`> Countdown until ${new Date(at).toISOString()}, then the game`)

  return (req, res) => {
    if (!pages) return false
    if (Date.now() >= at) {
      pages = null
      console.log('> The curtain is up: the game is open')
      return false
    }

    let path = '/'
    let raw = '/'
    let query = ''
    try {
      const url = new URL(req.url ?? '/', 'http://curtain')
      raw = url.pathname
      path = decodeURIComponent(raw)
      query = url.search
    } catch {
      path = '/404'
    }

    // Railway asks this before it lets the deploy in. A browser gets a 404: the countdown takes an "ok" for the running game and reloads.
    if (path === '/api/health' && !req.headers['sec-fetch-mode']) return false

    const head = (status: number, more: Record<string, string | number>) => res.writeHead(status, { ...HEADERS, 'Cache-Control': 'no-cache', ...more })
    const plain = (status: number) => {
      head(status, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(req.method === 'HEAD' ? undefined : String(status))
      return true
    }
    const go = (to: string, status = 302) => {
      head(status, { Location: to })
      res.end()
      return true
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return plain(path.startsWith('/api') ? 404 : 405)
    if (/^\/(api|_next)(\/|$)/.test(path)) return plain(404)
    if (path === '/index' || path === '/index.html') return go('/')
    // Still encoded, because a header takes no other characters.
    if (raw.length > 1 && raw.endsWith('/')) return go(`/${raw.replace(/^\/+|\/+$/g, '')}${query}`)
    if (path.endsWith('.html') && path !== '/404.html' && pages.has(path.slice(0, -5))) return go(path.slice(0, -5))
    const moved = MOVED[path] ?? MOVED[/^\/(branding|earn)\//.exec(path)?.[0].slice(0, -1) ?? '']
    if (moved) return go(moved)
    if (GAME.test(path)) return go('/')

    const page = path === '/404' ? undefined : pages.get(path)
    if (!page && /^\/(assets|fonts)\//.test(path)) return plain(404)
    const { body, zipped, type, cache } = page ?? pages.get('/404')!
    const status = page ? 200 : 404
    const base = { 'Content-Type': type, 'Cache-Control': page ? cache : 'no-cache', Vary: 'Accept-Encoding' }

    // Safari plays a video only from a server that can send a piece of it.
    const range = page && !zipped ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '') : null
    if (range && (range[1] || range[2])) {
      const last = body.length - 1
      const from = range[1] ? Number(range[1]) : Math.max(0, body.length - Number(range[2]))
      const to = range[1] && range[2] ? Math.min(Number(range[2]), last) : last
      if (from > to) {
        head(416, { 'Content-Range': `bytes */${body.length}` })
        res.end()
        return true
      }
      head(206, { ...base, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${body.length}`, 'Content-Length': to - from + 1 })
      res.end(req.method === 'HEAD' ? undefined : body.subarray(from, to + 1))
      return true
    }

    const small = zipped && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
    const sent = small ? zipped : body
    head(status, { ...base, 'Content-Length': sent.length, ...(small ? { 'Content-Encoding': 'gzip' } : { 'Accept-Ranges': 'bytes' }) })
    res.end(req.method === 'HEAD' ? undefined : sent)
    return true
  }
}
