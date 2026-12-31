/**
 * npm run legal:check   (tsx scripts/checkLegal.ts [--list])
 *
 * Holds lib/legalRegistry.ts to the code, offline and without a database.
 *
 *  1. Scans app, components, features, lib (minus lib/generated), server.ts,
 *     proxy.ts and auth.config.ts for every browser storage and cookie key it
 *     can resolve statically:
 *       - localStorage / sessionStorage getItem, setItem, removeItem
 *         (bare, window.*, globalThis.*),
 *       - cookie jars: `<x>.cookies.get|set|has|delete` and the jar returned
 *         by `cookies()` from next/headers,
 *       - `document.cookie = 'name=...'`,
 *       - the `storageKey` prop (next-themes),
 *       - storage calls written inside a string (inline <script> bodies),
 *       - constants whose name says STORAGE or COOKIE (THEME_STORAGE_KEY,
 *         DEVICE_COOKIE, FLOW_COOKIE_NAME ...).
 *     An argument may be a literal, a const in the same file, an imported
 *     const (followed through '@/' and relative imports and re-exports), a
 *     template or a `+` of those, a ternary of them, or `KEYS[id]` of a const
 *     object, which counts as every key in it.
 *  2. Fails when the code uses a key the registry does not list, when a
 *     registry entry marked `source: code` is no longer used anywhere, when the
 *     storage kind disagrees (localStorage in code, sessionStorage in the
 *     registry), or when a key argument cannot be resolved at all.
 *  3. Verifies every `evidence` (a file, a snippet in it, or a package.json
 *     dependency) on storage entries, data categories and processors, so
 *     library-set cookies and third parties drop out of the pages only when
 *     the integration really leaves the code.
 *  4. Checks that AD_PLACES names exactly the placements AdSlot accepts.
 *
 * `--list` prints every key found and where, which is the quickest way to
 * see what a new feature writes.
 */

import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import {
  AD_PLACES,
  DATA_CATEGORIES,
  PROCESSORS,
  STORAGE_ENTRIES,
  type Evidence,
  type StorageMechanism,
} from '../lib/legalRegistry'

const ROOT = path.resolve(__dirname, '..')
const SCAN_DIRS = ['app', 'components', 'features', 'lib']
const SCAN_FILES = ['server.ts', 'proxy.ts', 'auth.config.ts']
const SKIP_DIRS = new Set(['node_modules', '.next', 'generated'])
/**
 * The registry and the pages that print it: they name every key on purpose,
 * so scanning them would let the registry find itself.
 */
const SKIP_PATHS = ['lib/legalRegistry.ts', 'app/(public)/(site)/cookies/', 'app/(public)/(site)/privacy/']

const STORAGE_METHODS = new Set(['getItem', 'setItem', 'removeItem'])
const COOKIE_METHODS = new Set(['get', 'set', 'has', 'delete'])
/** A constant that names a key: THEME_STORAGE_KEY, DEVICE_COOKIE, FLOW_COOKIE_NAME. */
const KEY_CONST_RE = /(?:^|_)(STORAGE|COOKIE)(?:_|$)/
/** Storage calls and cookie writes spelled out inside a string (inline scripts). */
const INLINE_STORAGE_RE = /\b(localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*['"]([^'"]+)['"]/g
const INLINE_COOKIE_RE = /document\.cookie\s*=\s*['"]\s*([^=;'"\s]+)\s*=/g

type FoundKind = StorageMechanism | 'storage'
type Via = 'call' | 'jsx' | 'inline' | 'constant'

interface Hit {
  key: string
  kind: FoundKind
  via: Via
  where: string
}

interface Problem {
  where: string
  what: string
}

const hits: Hit[] = []
const unresolved: Problem[] = []
const strangeReceivers: Problem[] = []

/* ── Files ─────────────────────────────────────────────────────────────── */

function rel(abs: string): string {
  return path.relative(ROOT, abs).split(path.sep).join('/')
}

function skipped(relPath: string): boolean {
  return SKIP_PATHS.some((p) => (p.endsWith('/') ? relPath.startsWith(p) : relPath === p))
}

function walk(dir: string, out: string[]): void {
  if (!fs.existsSync(dir)) return
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), out)
    } else if (/\.(tsx?|mts)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      out.push(path.join(dir, entry.name))
    }
  }
}

/* ── Modules and constant resolution ───────────────────────────────────── */

interface ModuleInfo {
  abs: string
  sf: ts.SourceFile
  /** Every `const NAME = expr` in the file, any scope. */
  consts: Map<string, ts.Expression[]>
  /** local name -> where it comes from. */
  imports: Map<string, { spec: string; name: string }>
  /** `export * from '...'` */
  starExports: string[]
}

const modules = new Map<string, ModuleInfo>()

function loadModule(abs: string): ModuleInfo {
  const cached = modules.get(abs)
  if (cached) return cached
  const text = fs.readFileSync(abs, 'utf8')
  const kind = abs.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, kind)
  const info: ModuleInfo = { abs, sf, consts: new Map(), imports: new Map(), starExports: [] }

  const collect = (node: ts.Node): void => {
    if (
      ts.isVariableDeclarationList(node) &&
      (node.flags & ts.NodeFlags.Const) !== 0
    ) {
      for (const d of node.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer) {
          const list = info.consts.get(d.name.text) ?? []
          list.push(d.initializer)
          info.consts.set(d.name.text, list)
        }
      }
    }
    ts.forEachChild(node, collect)
  }
  collect(sf)

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text
      const clause = stmt.importClause
      if (!clause) continue
      if (clause.name) info.imports.set(clause.name.text, { spec, name: 'default' })
      const nb = clause.namedBindings
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          info.imports.set(el.name.text, { spec, name: (el.propertyName ?? el.name).text })
        }
      }
    } else if (ts.isExportDeclaration(stmt) && stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text
      if (!stmt.exportClause) info.starExports.push(spec)
      else if (ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          info.imports.set(el.name.text, { spec, name: (el.propertyName ?? el.name).text })
        }
      }
    }
  }
  modules.set(abs, info)
  return info
}

function resolveModule(fromAbs: string, spec: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = path.join(ROOT, spec.slice(2))
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(fromAbs), spec)
  else return null
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return null
}

function unwrap(expr: ts.Expression): ts.Expression {
  let e = expr
  for (;;) {
    if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isSatisfiesExpression(e)) {
      e = e.expression
    } else if (ts.isTypeAssertionExpression(e)) {
      e = e.expression
    } else {
      return e
    }
  }
}

function product(parts: string[][]): string[] {
  return parts.reduce<string[]>((acc, options) => acc.flatMap((a) => options.map((o) => a + o)), [''])
}

/** Every string value an expression can take, or null when it is not static. */
function resolveExpr(expr: ts.Expression, mod: ModuleInfo, seen: Set<string>): string[] | null {
  const e = unwrap(expr)
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return [e.text]
  if (ts.isTemplateExpression(e)) {
    const parts: string[][] = [[e.head.text]]
    for (const span of e.templateSpans) {
      const v = resolveExpr(span.expression, mod, seen)
      if (!v) return null
      parts.push(v, [span.literal.text])
    }
    return product(parts)
  }
  if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const l = resolveExpr(e.left, mod, seen)
    const r = resolveExpr(e.right, mod, seen)
    return l && r ? product([l, r]) : null
  }
  if (ts.isConditionalExpression(e)) {
    const a = resolveExpr(e.whenTrue, mod, seen)
    const b = resolveExpr(e.whenFalse, mod, seen)
    return a && b ? [...a, ...b] : null
  }
  if (ts.isElementAccessExpression(e)) return resolveTable(e.expression, mod, seen)
  if (ts.isIdentifier(e)) return resolveName(e.text, mod, seen)
  return null
}

/** `KEYS[id]`: any value of the const object KEYS in the same file. */
function resolveTable(expr: ts.Expression, mod: ModuleInfo, seen: Set<string>): string[] | null {
  const name = unwrap(expr)
  const decls = ts.isIdentifier(name) ? mod.consts.get(name.text) : undefined
  const table = decls?.length === 1 ? unwrap(decls[0]) : null
  if (!table || !ts.isObjectLiteralExpression(table)) return null
  const values = table.properties.map((p) => (ts.isPropertyAssignment(p) ? resolveExpr(p.initializer, mod, new Set(seen)) : null))
  return values.some((v) => v === null) ? null : values.flatMap((v) => v ?? [])
}

/** The start of a cookie string up to the first part only known at run time. Its name is enough. */
function cookieStart(expr: ts.Expression, mod: ModuleInfo): string[] | null {
  const e = unwrap(expr)
  if (!ts.isTemplateExpression(e)) return null
  let texts = [e.head.text]
  for (const span of e.templateSpans) {
    const v = texts.every((t) => t.includes('=')) ? null : resolveExpr(span.expression, mod, new Set())
    if (!v) break
    texts = product([texts, v, [span.literal.text]])
  }
  return texts
}

function resolveName(name: string, mod: ModuleInfo, seen: Set<string>): string[] | null {
  const id = `${mod.abs}#${name}`
  if (seen.has(id)) return null
  seen.add(id)
  const decls = mod.consts.get(name)
  if (decls && decls.length === 1) return resolveExpr(decls[0], mod, seen)
  if (decls && decls.length > 1) return null
  const imp = mod.imports.get(name)
  if (imp) {
    const target = resolveModule(mod.abs, imp.spec)
    return target ? resolveName(imp.name, loadModule(target), seen) : null
  }
  for (const spec of mod.starExports) {
    const target = resolveModule(mod.abs, spec)
    if (!target) continue
    const v = resolveName(name, loadModule(target), seen)
    if (v) return v
  }
  return null
}

/* ── Scanning one file ─────────────────────────────────────────────────── */

function whereOf(mod: ModuleInfo, node: ts.Node): string {
  const { line } = mod.sf.getLineAndCharacterOfPosition(node.getStart(mod.sf))
  return `${rel(mod.abs)}:${line + 1}`
}

function storageKindOf(obj: ts.Expression, mod: ModuleInfo): StorageMechanism | null {
  const text = obj.getText(mod.sf).replace(/\s+/g, '')
  if (/(^|\.)localStorage$/.test(text)) return 'localStorage'
  if (/(^|\.)sessionStorage$/.test(text)) return 'sessionStorage'
  return null
}

/** A call to `cookies` imported from next/headers. */
function isNextCookiesCall(expr: ts.Expression, mod: ModuleInfo): boolean {
  let e = unwrap(expr)
  if (ts.isAwaitExpression(e)) e = unwrap(e.expression)
  if (!ts.isCallExpression(e) || !ts.isIdentifier(e.expression)) return false
  const imp = mod.imports.get(e.expression.text)
  return imp?.spec === 'next/headers' && imp.name === 'cookies'
}

/** `request.cookies`, `response.cookies`, the jar from `cookies()`, or `(await cookies())`. */
function isCookieJar(obj: ts.Expression, mod: ModuleInfo): boolean {
  const e = unwrap(obj)
  if (ts.isPropertyAccessExpression(e) && e.name.text === 'cookies') return true
  if (isNextCookiesCall(e, mod)) return true
  if (ts.isIdentifier(e)) {
    const decls = mod.consts.get(e.text)
    return Boolean(decls && decls.length === 1 && isNextCookiesCall(decls[0], mod))
  }
  return false
}

function record(mod: ModuleInfo, node: ts.Node, arg: ts.Expression | undefined, kind: FoundKind, via: Via, what: string): void {
  const where = whereOf(mod, node)
  if (!arg) return
  let target: ts.Expression = arg
  // cookies.set({ name: 'x', value }) form
  if (ts.isObjectLiteralExpression(unwrap(arg))) {
    const nameProp = (unwrap(arg) as ts.ObjectLiteralExpression).properties.find(
      (p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && p.name.getText(mod.sf) === 'name',
    )
    if (!nameProp) return
    target = nameProp.initializer
  }
  const values = resolveExpr(target, mod, new Set())
  if (!values) {
    unresolved.push({ where, what: `${what}(${target.getText(mod.sf)})` })
    return
  }
  for (const key of values) hits.push({ key, kind, via, where })
}

function scanFile(abs: string): void {
  const mod = loadModule(abs)

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text
      const obj = node.expression.expression
      if (STORAGE_METHODS.has(method)) {
        const kind = storageKindOf(obj, mod)
        if (kind) record(mod, node, node.arguments[0], kind, 'call', `${kind}.${method}`)
        else strangeReceivers.push({ where: whereOf(mod, node), what: `${obj.getText(mod.sf)}.${method}(...)` })
      } else if (COOKIE_METHODS.has(method) && node.arguments.length > 0 && isCookieJar(obj, mod)) {
        record(mod, node, node.arguments[0], 'cookie', 'call', `cookies.${method}`)
      }
    }

    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      node.left.getText(mod.sf).replace(/\s+/g, '').endsWith('document.cookie')
    ) {
      const texts = resolveExpr(node.right, mod, new Set()) ?? cookieStart(node.right, mod)
      const names = texts?.map((t) => /^\s*([^=;\s]+)\s*=/.exec(t)?.[1]).filter((n): n is string => Boolean(n))
      if (names && names.length > 0) {
        for (const key of names) hits.push({ key, kind: 'cookie', via: 'call', where: whereOf(mod, node) })
      } else {
        unresolved.push({ where: whereOf(mod, node), what: `document.cookie = ${node.right.getText(mod.sf).slice(0, 60)}` })
      }
    }

    if (ts.isJsxAttribute(node) && node.name.getText(mod.sf) === 'storageKey' && node.initializer) {
      const init = node.initializer
      const expr = ts.isStringLiteral(init) ? init : ts.isJsxExpression(init) ? init.expression : undefined
      record(mod, node, expr, 'localStorage', 'jsx', 'storageKey=')
    }

    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      const text = node.text
      for (const m of text.matchAll(INLINE_STORAGE_RE)) {
        hits.push({ key: m[2], kind: m[1] as StorageMechanism, via: 'inline', where: whereOf(mod, node) })
      }
      for (const m of text.matchAll(INLINE_COOKIE_RE)) {
        hits.push({ key: m[1], kind: 'cookie', via: 'inline', where: whereOf(mod, node) })
      }
    }

    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && KEY_CONST_RE.test(node.name.text)) {
      const values = resolveExpr(node.initializer, mod, new Set())
      if (values) {
        const kind: FoundKind = /COOKIE/.test(node.name.text) ? 'cookie' : 'storage'
        for (const key of values) hits.push({ key, kind, via: 'constant', where: whereOf(mod, node) })
      }
    }

    ts.forEachChild(node, visit)
  }
  visit(mod.sf)
}

/* ── Evidence ──────────────────────────────────────────────────────────── */

let packageJson: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } | null = null

function checkEvidence(ev: Evidence): string | null {
  if ('dependency' in ev) {
    packageJson ??= JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
    const deps = { ...packageJson?.dependencies, ...packageJson?.devDependencies }
    return deps[ev.dependency] ? null : `package.json has no dependency "${ev.dependency}"`
  }
  const abs = path.join(ROOT, ev.file)
  if (!fs.existsSync(abs)) return `${ev.file} does not exist`
  if (ev.includes && !fs.readFileSync(abs, 'utf8').includes(ev.includes)) {
    return `${ev.file} no longer contains ${JSON.stringify(ev.includes)}`
  }
  return null
}

/* ── Main ──────────────────────────────────────────────────────────────── */

function main(): number {
  const files: string[] = []
  for (const dir of SCAN_DIRS) walk(path.join(ROOT, dir), files)
  for (const f of SCAN_FILES) if (fs.existsSync(path.join(ROOT, f))) files.push(path.join(ROOT, f))
  const scanned = files.filter((abs) => !skipped(rel(abs)))
  for (const abs of scanned) scanFile(abs)

  const errors: string[] = []

  // Registry lookup by exact key name.
  const byName = new Map<string, (typeof STORAGE_ENTRIES)[number]>()
  for (const entry of STORAGE_ENTRIES) {
    for (const name of entry.names) {
      if (byName.has(name)) errors.push(`registry: "${name}" is listed twice`)
      byName.set(name, entry)
    }
  }

  // 1. Keys in the code that the registry does not list, or lists as another kind.
  const missing = new Map<string, Hit[]>()
  for (const hit of hits) {
    const entry = byName.get(hit.key)
    if (!entry) {
      missing.set(hit.key, [...(missing.get(hit.key) ?? []), hit])
      continue
    }
    const kindOk =
      hit.kind === entry.mechanism ||
      (hit.kind === 'storage' && entry.mechanism !== 'cookie')
    if (!kindOk) {
      errors.push(`kind mismatch: "${hit.key}" is ${hit.kind} at ${hit.where}, the registry says ${entry.mechanism}`)
    }
  }
  for (const [key, list] of missing) {
    errors.push(
      `not in lib/legalRegistry.ts: "${key}" (${list[0].kind}), used at ${list.map((h) => h.where).join(', ')}`,
    )
  }

  // 2. Registry entries the code no longer uses. A constant alone does not
  //    count: the key has to reach an actual storage or cookie call.
  const used = new Set(hits.filter((h) => h.via !== 'constant').map((h) => h.key))
  for (const entry of STORAGE_ENTRIES) {
    if (entry.source.kind === 'code') {
      const gone = entry.names.filter((n) => !used.has(n))
      if (gone.length > 0) errors.push(`no longer found in code: ${gone.map((n) => `"${n}"`).join(', ')}`)
    } else {
      for (const ev of entry.source.evidence) {
        const fail = checkEvidence(ev)
        if (fail) errors.push(`library key ${entry.names.join(', ')}: ${fail}`)
      }
    }
    for (const ev of entry.evidence ?? []) {
      const fail = checkEvidence(ev)
      if (fail) errors.push(`storage ${entry.names[0]}: ${fail}`)
    }
  }

  // 3. Evidence behind the privacy copy.
  for (const cat of DATA_CATEGORIES) {
    for (const ev of cat.evidence ?? []) {
      const fail = checkEvidence(ev)
      if (fail) errors.push(`data category "${cat.id}": ${fail}`)
    }
  }
  for (const p of PROCESSORS) {
    for (const ev of p.evidence) {
      const fail = checkEvidence(ev)
      if (fail) errors.push(`processor "${p.id}": ${fail}`)
    }
  }

  // 4. The ad placements the pages promise are the ones AdSlot accepts.
  const adSlotSrc = fs.readFileSync(path.join(ROOT, 'components/ads/AdSlot.tsx'), 'utf8')
  const placementType = /export type AdPlacement\s*=\s*([^\n]+)/.exec(adSlotSrc)?.[1] ?? ''
  const placements = [...placementType.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()
  const promised = Object.keys(AD_PLACES).sort()
  if (placements.join(',') !== promised.join(',')) {
    errors.push(`AD_PLACES (${promised.join(', ')}) differs from AdSlot's AdPlacement (${placements.join(', ') || 'not found'})`)
  }

  // 5. Anything the scanner could not read is a hole in the check.
  for (const u of unresolved) errors.push(`cannot resolve the key statically: ${u.what} at ${u.where}`)
  for (const s of strangeReceivers) {
    errors.push(`storage-style call on something that is not localStorage or sessionStorage: ${s.what} at ${s.where}`)
  }

  if (process.argv.includes('--list')) {
    const byKey = new Map<string, Hit[]>()
    for (const h of hits) byKey.set(h.key, [...(byKey.get(h.key) ?? []), h])
    for (const [key, list] of [...byKey].sort(([a], [b]) => a.localeCompare(b))) {
      console.log(`${key}  [${[...new Set(list.map((h) => h.kind))].join('/')}]`)
      for (const h of list) console.log(`    ${h.via.padEnd(8)} ${h.where}`)
    }
    console.log('')
  }

  const codeKeys = new Set(hits.map((h) => h.key))
  console.log(
    `legal:check scanned ${scanned.length} files: ${codeKeys.size} keys in code, ` +
      `${STORAGE_ENTRIES.length} storage entries, ${DATA_CATEGORIES.length} data categories, ${PROCESSORS.length} processors.`,
  )
  if (errors.length > 0) {
    console.error(`\n${errors.length} problem(s):`)
    for (const e of errors) console.error(`  - ${e}`)
    console.error('\nFix the code or lib/legalRegistry.ts, then run npm run legal:check again.')
    return 1
  }
  console.log('OK: the legal registry matches the code.')
  return 0
}

process.exit(main())
