'use client'

import { useState } from 'react'
import type { PanelReport, ReportsData } from '@/features/admin/load/reports'
import { Decided, Note, Pager, Pill, SearchBox, Segs, Table } from '@/features/admin/parts'
import { REPORT_REASONS } from '@/features/admin/reasons'
import { send, sendLast } from '@/features/admin/send'
import { useLater } from '@/features/admin/useLater'
import { useList, type ListQuery } from '@/features/admin/useList'
import { ago } from '@/features/admin/when'
import { count } from '@/features/admin/words'
import { WARNINGS } from './PlayerActions'
import { ReportCard } from './ReportCard'

const HEAD = ['Zgłasza', 'Na kogo', 'Powód', 'Kiedy', 'Decyzja']

/** What one press on a row does, and what the row says then. */
type Verdict = 'false' | 'valid' | 'warn'
const VERDICT: Record<Verdict, { name: string; tone: '' | 'ok' | 'w2' }> = {
  false: { name: 'Odrzucone', tone: '' }, valid: { name: 'Słuszne', tone: 'ok' }, warn: { name: 'Ostrzeżenie', tone: 'w2' },
}

const reasonOf = (r: PanelReport) => REPORT_REASONS[r.reason] ?? r.reason
/** What PUT /api/reports/[id] takes: whoever gets a warning was reported rightly. */
const review = (verdict: Verdict) => ({ action: verdict === 'false' ? 'false' : 'valid' })

/** Zgłoszenia: who complained about whom. Each row can be settled where it stands; its name opens everything else. */
export function ReportsTab({ data, query, isAdmin }: { data: ReportsData; query: ListQuery; isAdmin: boolean }) {
  const { now, pending, show } = useList(query)
  const [open, setOpen] = useState<{ report: PanelReport; ban: boolean } | null>(null)

  /** A warning is two requests: the player's, then the report's. */
  const { decisions, note, decide, undo } = useLater<{ verdict: Verdict; report: PanelReport }>({
    request: async (id, { verdict, report }) => {
      const warned = verdict === 'warn' ? await send(`/api/moderate/users/${report.about.id}/warn`, 'POST', { reason: reasonOf(report) }) : null
      const answer = warned && !warned.ok ? warned : await send(`/api/reports/${id}`, 'PUT', review(verdict))
      return answer.ok ? answer : { ...answer, error: `Zgłoszenie na ${report.about.username}: ${answer.error}` }
    },
    leave: (id, { verdict, report }) => {
      if (verdict === 'warn') sendLast(`/api/moderate/users/${report.about.id}/warn`, 'POST', { reason: reasonOf(report) })
      sendLast(`/api/reports/${id}`, 'PUT', review(verdict))
    },
  })
  const settle = (report: PanelReport, verdict: Verdict) => decide(report.id, { verdict, report })
  const filters = [{ id: '', name: `Do rozpatrzenia (${data.pending})` }, { id: 'wszystkie', name: 'Wszystkie' }]

  return (
    <>
      <div className="bar2">
        <SearchBox name="Szukaj zgłoszenia" hint="Szukaj po nicku" value={query.q} onSearch={(q) => show({ q })} />
        <Segs name="Filtr zgłoszeń" value={now.stan} items={filters} onPick={(stan) => show({ stan })} />
        <small className="wp13-quiet" role="status">{count(data.total)} z {count(data.all)}</small>
      </div>
      <Table cols="1fr 1fr 1.6fr .7fr 1.7fr" head={HEAD} busy={pending} empty={!data.rows.length && (query.q ? 'Nikogo takiego tu nie ma.' : 'Czysto. Żadne zgłoszenie nie czeka.')}>
        {data.rows.map((r) => {
          const decided = r.state === 'pending' ? decisions.get(r.id) : undefined
          return (
            <div key={r.id} className={`tr ${decided || r.state !== 'pending' ? 'off' : ''}`}>
              <span data-l="Zgłasza">{r.by.username}</span>
              <span data-l="Na kogo" className="wp13-title"><button type="button" className="wp13-open" aria-label={`Szczegóły zgłoszenia na ${r.about.username}`} onClick={() => setOpen({ report: r, ban: false })}><b>{r.about.username}</b></button>{r.about.isBanned && <span className="by">zbanowany</span>}{!r.about.isBanned && r.about.warnCount > 0 && <span className="by">ostrzeżenia: {r.about.warnCount} z {WARNINGS}</span>}</span>
              <span data-l="Powód" className="wp13-clip">{reasonOf(r)}{r.details && `: ${r.details}`}</span>
              <span data-l="Kiedy">{ago(r.createdAt, data.now)}</span>
              <span data-l="Decyzja" className="row2">
                {decided ? (
                  <Decided {...VERDICT[decided.what.verdict]} sent={decided.sent} onUndo={() => undo(r.id)} />
                ) : r.state === 'pending' ? (
                  <Verdicts report={r} isAdmin={isAdmin} onSettle={(verdict) => settle(r, verdict)} onAsk={(ban) => setOpen({ report: r, ban })} />
                ) : (
                  <><Pill tone={VERDICT[r.state].tone}>{VERDICT[r.state].name}</Pill>{r.reviewedBy && <small className="wp13-quiet">{r.reviewedBy}</small>}</>
                )}
              </span>
            </div>
          )
        })}
      </Table>
      <Note note={note} />
      <Pager page={data.page} pages={data.pages} disabled={pending} onPage={(strona) => show({ strona })} />
      {open && (
        <ReportCard
          report={open.report}
          startWithBan={open.ban}
          isAdmin={isAdmin}
          now={data.now}
          onPenalty={() => undo(open.report.id)}
          onSettle={(verdict) => {
            setOpen(null)
            settle(open.report, verdict)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}

/** The buttons of a row that waits. A ban, and a warning that turns into one, cannot be taken back in the row: they open the question. */
function Verdicts({ report: { about }, isAdmin, onSettle, onAsk }: { report: PanelReport; isAdmin: boolean; onSettle: (verdict: Verdict) => void; onAsk: (ban: boolean) => void }) {
  const untouchable = about.isAdmin || (about.isModerator && !isAdmin)
  const button = (name: string, act: () => void, tone = 'g') => <button type="button" className={`b ${tone} s`} aria-label={`${name}: ${about.username}`} onClick={act}>{name}</button>
  return (
    <>
      {button('Odrzuć', () => onSettle('false'))}
      {untouchable || about.isBanned ? button('Słuszne', () => onSettle('valid')) : (
        <>
          {button('Ostrzeżenie', () => (about.warnCount + 1 >= WARNINGS ? onAsk(false) : onSettle('warn')))}
          {button('Ban', () => onAsk(true), 'r')}
        </>
      )}
    </>
  )
}
