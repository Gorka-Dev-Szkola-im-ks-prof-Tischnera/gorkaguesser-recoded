'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { GGMeta } from '@/components/gg'
import { PUZZLE_RECIPE } from '@/lib/puzzle'

/**
 * Daily puzzle admin — generate, regenerate, inspect.
 *
 * The crop is chosen by a heuristic (histogram entropy × tonal spread), and a
 * heuristic will occasionally still land on a stretch of wall that is
 * technically varied and practically unsolvable. Somebody has to be able to
 * press "again" without shell access, and to build a week ahead so a missed cron
 * run is not a day with no puzzle.
 *
 * Regeneration is deterministic per date, so pressing it twice on the same day
 * gives the same result — the useful button is "inne zdjęcie", which re-rolls by
 * asking the generator to pick again from the pool.
 *
 * Its own route rather than a ninth tab in the 2,323-line admin component: same
 * `/admin` prefix, so the same guard in proxy.ts applies, and no unreviewable
 * diff in the file every other admin function lives in.
 */

interface Row {
  date: string
  panoramaId: number
  panoramaName: string
  floor: number
  building: string
  crop: { left: number; top: number; size: number }
  /** Which generator recipe cut this day. Older than PUZZLE_RECIPE = due a rebuild. */
  recipe: number
  generated: boolean
  attempts: number
}

const CARD =
  'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'
const BTN =
  'cursor-pointer border-[3px] border-[var(--gg-edge)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'

export default function AdminPuzzlePage() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [today, setToday] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [log, setLog] = useState<string>('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/puzzle')
    if (!res.ok) { setRows([]); return }
    const data = await res.json()
    setRows(data.puzzles ?? [])
    setToday(data.today ?? '')
  }, [])

  useEffect(() => { void load() }, [load])

  const run = useCallback(
    async (label: string, body: Record<string, unknown>) => {
      setBusy(label)
      setLog('')
      try {
        const res = await fetch('/api/admin/puzzle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        const data = await res.json()
        setLog(data.output ?? '')
        if (res.ok) {
          toast.success('Gotowe')
          await load()
        } else {
          toast.error('Nie udało się wygenerować')
        }
      } catch {
        toast.error('Błąd połączenia')
      } finally {
        setBusy(null)
      }
    },
    [load],
  )

  if (rows === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-pink)]" />
      </div>
    )
  }

  const todayRow = rows.find((r) => r.date === today)

  return (
    <div className="mx-auto flex max-w-[900px] flex-col gap-4 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 font-display text-[22px] uppercase tracking-[1px] text-[var(--gg-ink)]">
            Puzzle dnia
          </h1>
          <GGMeta className="mt-0.5 block">Dziś: {today}</GGMeta>
        </div>
        <div className="flex gap-2">
          <Link href="/puzzle" className={`${BTN} bg-[var(--gg-cyan)] no-underline`}>Podgląd</Link>
          <Link href="/admin" className={`${BTN} bg-[var(--gg-paper)] no-underline`}>← Admin</Link>
        </div>
      </div>

      <div className={CARD}>
        <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
          {todayRow?.generated
            ? `Dzisiejsza układanka istnieje: ${todayRow.panoramaName} (${todayRow.building}, piętro ${todayRow.floor}), ${todayRow.attempts} podejść.`
            : 'Na dziś nie ma jeszcze układanki. Wygeneruj ją, zanim ktoś wejdzie na /puzzle.'}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => run('today', { date: today })}
            className={`${BTN} bg-[var(--gg-lime)]`}
          >
            {busy === 'today' ? '…' : 'Wygeneruj na dziś'}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => run('force', { date: today, force: true })}
            className={`${BTN} bg-[var(--gg-yellow)]`}
          >
            {busy === 'force' ? '…' : 'Inne zdjęcie (nadpisz)'}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => run('week', { date: today, ahead: 7 })}
            className={`${BTN} bg-[var(--gg-paper)]`}
          >
            {busy === 'week' ? '…' : 'Zbuduj tydzień do przodu'}
          </button>
        </div>

        <p className="m-0 mt-2.5 font-mono text-[11px] font-bold uppercase leading-relaxed tracking-[1px] text-[var(--gg-meta)]">
          Nadpisanie kasuje wybrane zdjęcie, ale nie kasuje podejść graczy: kto
          już rozwiązał, zachowuje wynik. Rób to rano, zanim ktoś zagra.
        </p>
      </div>

      {log && (
        <pre className={`${CARD} max-h-[220px] overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--gg-ink)]`}>
          {log}
        </pre>
      )}

      <div className={CARD}>
        <GGMeta className="mb-2 block">Ostatnie 14 dni</GGMeta>
        {rows.length === 0 ? (
          <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">Nic jeszcze nie wygenerowano.</p>
        ) : (
          rows.map((r) => (
            <div
              key={r.date}
              className={`flex flex-wrap items-center gap-2 border-b-2 border-dashed border-[var(--gg-rule)] py-2 last:border-b-0 ${
                r.date === today ? 'bg-[var(--gg-paper)]' : ''
              }`}
            >
              <span className="w-[92px] flex-none font-num text-[13px] text-[var(--gg-ink)]">{r.date}</span>
              <span className="min-w-0 flex-1 truncate font-ui text-[12px] text-[var(--gg-ink)]">
                {r.panoramaName}
                <span className="ml-1.5 font-mono text-[11px] uppercase text-[var(--gg-meta)]">
                  {r.building} · p{r.floor} · #{r.panoramaId}
                </span>
              </span>
              {r.recipe < PUZZLE_RECIPE && (
                <span
                  title="Wycięte starszą wersją generatora. Nocny przebieg odbuduje ten dzień, o ile nikt go jeszcze nie grał."
                  className="flex-none border-2 border-[var(--gg-edge)] bg-[var(--gg-orange)] px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]"
                >
                  stary krój
                </span>
              )}
              <span className="flex-none font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                {r.attempts} podejść
              </span>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => run(r.date, { date: r.date, force: true })}
                className={`${BTN} flex-none bg-[var(--gg-yellow)]`}
              >
                {busy === r.date ? '…' : 'Nadpisz'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
