import { NextResponse } from 'next/server'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'

const exec = promisify(execFile)

const TARGETS = {
  shop:    'prisma/shopSeed.ts',
  rewards: 'prisma/seedSummerRewards.ts',
  season:  'prisma/seedSeasonPlanLekcji.ts',
  quests:  'prisma/seedQuests.ts',
  chests:  'prisma/chestSeed.ts',
} as const
type Target = keyof typeof TARGETS

const bodySchema = z.object({
  target: z.enum(['all', 'shop', 'rewards', 'season', 'quests', 'chests']).default('all'),
  confirm: z.literal(true),
})

// Runs the same TypeScript seed scripts that `npm run db:seed:*` runs, but in
// the live server process so an admin can re-seed from the browser/curl
// without shell access. Each script is run sequentially in the order that
// satisfies their dependencies (shop boosters → battle-pass rewards → quests).
export async function POST(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: z.infer<typeof bodySchema>
  try {
    body = bodySchema.parse(await request.json())
  } catch {
    return NextResponse.json({ error: 'Body wymaga { target, confirm: true }' }, { status: 400 })
  }

  /* `all` used to expand to ['shop','rewards','quests'], silently skipping
     chests even though they are in TARGETS — so a button wired to `all` never
     re-seeded a chest tier. Chests go last: their drop tables reference shop
     items by id. */
  const order: Target[] = body.target === 'all' ? ['shop', 'rewards', 'season', 'quests', 'chests'] : [body.target]
  const results: { target: Target; ok: boolean; output: string }[] = []

  for (const target of order) {
    try {
      const { stdout, stderr } = await exec('npx', ['tsx', TARGETS[target]], {
        env: process.env,
        cwd: process.cwd(),
        maxBuffer: 8 * 1024 * 1024,
      })
      results.push({ target, ok: true, output: [stdout, stderr].filter(Boolean).join('\n').trim() })
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string; message?: string }
      results.push({
        target,
        ok: false,
        output: [e.stdout, e.stderr, e.message].filter(Boolean).join('\n').trim(),
      })
      return NextResponse.json({ ok: false, results }, { status: 500 })
    }
  }

  return NextResponse.json({ ok: true, results })
}
