'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { PanelReport } from '@/features/admin/load/reports'
import { Dialog, Note } from '@/features/admin/parts'
import { REPORT_REASONS } from '@/features/admin/reasons'
import { send } from '@/features/admin/send'
import { useDo } from '@/features/admin/useDo'
import { clock, day, moment } from '@/features/admin/when'
import { PlayerActions, WARNINGS, type Target } from './PlayerActions'

/** Everything about one report, and everything staff can do about it. A ban or a warning from here settles it as right by itself. */
export function ReportCard({ report, startWithBan, isAdmin, now, onPenalty, onSettle, onClose }: { report: PanelReport; startWithBan: boolean; isAdmin: boolean; now: string; /** a ban or a warning was given here, so nothing else may be decided about it */ onPenalty: () => void; onSettle: (verdict: 'valid' | 'false') => void; onClose: () => void }) {
  const { note, run } = useDo()
  const [about, setAbout] = useState<Target>(report.about)
  const [state, setState] = useState(report.state)
  const reason = REPORT_REASONS[report.reason] ?? report.reason

  const heard = async (change: Partial<Target>, what: string) => {
    setAbout({ ...about, ...change })
    if (state !== 'pending' || (what !== 'ban' && what !== 'warn')) return
    onPenalty()
    if (await run('settle', () => send(`/api/reports/${report.id}`, 'PUT', { action: 'valid' }), 'Zgłoszenie zamknięte jako słuszne.')) setState('valid')
  }
  const profile = (nick: string) => <Link href={`/profile/${encodeURIComponent(nick)}`} target="_blank">{nick}</Link>

  return (
    <Dialog name={`Zgłoszenie na ${about.username}`} note={`${reason}, ${moment(report.createdAt, now)}`} onClose={onClose}>
      {report.details && <blockquote className="wp13-said">{report.details}</blockquote>}
      <div className="kv">
        <span>Zgłasza</span><span>{profile(report.by.username)}, wcześniej słusznie {report.by.good}, niesłusznie {report.by.bad}</span>
        <span>Na kogo</span><span>{profile(about.username)}{about.isBanned && ', zbanowany'}</span>
        <span>Ostrzeżenia</span><span>{about.warnCount} z {WARNINGS}</span>
        {about.mutedUntil && <><span>Czat</span><span>wyciszony do {day(about.mutedUntil, now)}, {clock(about.mutedUntil)}</span></>}
        {report.reviewedBy && <><span>Rozpatrzył</span><span>{report.reviewedBy}, {report.state === 'valid' ? 'słuszne' : 'odrzucone'}</span></>}
      </div>
      <div className="grp"><b>Co z graczem</b><PlayerActions player={about} byAdmin={isAdmin} now={now} why={reason} start={startWithBan ? 'ban' : undefined} onDone={heard} /></div>
      {state === 'pending' && (
        <div className="grp">
          <b>Zamknij zgłoszenie</b>
          <div className="row2">
            <button type="button" className="b g" onClick={() => onSettle('valid')}>Słuszne</button>
            <button type="button" className="b g" onClick={() => onSettle('false')}>Odrzuć</button>
          </div>
          <p className="wp13-gap">Zgłaszający dostanie powiadomienie: podziękowanie albo to, że zgłoszenie było fałszywe.</p>
        </div>
      )}
      <Note note={note} />
    </Dialog>
  )
}
