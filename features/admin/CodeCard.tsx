'use client'

import { useState } from 'react'
import { CopyButton } from './CopyButton'
import type { PanelCode } from './load/codes'
import { Ask, Dialog, Note } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { moment } from './when'
import { count, many, purse } from './words'

/** One code: what it gives, who took it, and switching it off. */
export function CodeCard({ code, now, onClose }: { code: PanelCode; now: string; onClose: () => void }) {
  const { busy, note, run } = useDo()
  const [asking, setAsking] = useState(false)

  const facts = [
    ['Nagroda', purse(code) || 'nic'],
    ['Kto może użyć', code.once ? 'tylko pierwsza osoba' : 'każdy po razie'],
    ['Dodany', moment(code.createdAt, now)],
    ['Wygasa', code.expiresAt ? moment(code.expiresAt, now) : 'bez terminu'],
  ]
  return (
    <Dialog name={code.code} note="Gracz wpisuje go na stronie Zarabiaj." onClose={onClose}>
      <div className="row2">
        <CopyButton text={code.code} what={`kod ${code.code}`} name="Kopiuj kod" />
        {code.state === 'active' && <button type="button" className="b g s" aria-expanded={asking} onClick={() => setAsking(!asking)}>Wyłącz kod</button>}
      </div>
      {asking && code.state === 'active' && <Ask text={`Wyłączyć kod ${code.code}? Nikt już z niego nie skorzysta i nie da się go włączyć z powrotem.`} yes="Tak, wyłącz" busy={busy !== null} onYes={async () => { if (await run('off', () => send(`/api/admin/codes/${code.id}`, 'DELETE'), 'Kod wyłączony.')) setAsking(false) }} onNo={() => setAsking(false)} />}
      <Note note={note} />
      <div className="kv">{facts.flatMap(([name, value]) => [<span key={name}>{name}</span>, <span key={`${name}=`}>{value}</span>])}</div>
      <div className="grp">
        <b>{code.uses ? `Skorzystało ${many(code.uses, 'osoba', 'osoby', 'osób')}` : 'Nikt jeszcze nie skorzystał'}</b>
        <div className="log">{code.usedBy.map((u) => <div key={u.username}><span>{u.username}</span><span className="wp13-quiet">{moment(u.at, now)}</span></div>)}</div>
        {code.uses > code.usedBy.length && <small className="wp13-quiet">i jeszcze {count(code.uses - code.usedBy.length)}</small>}
      </div>
    </Dialog>
  )
}
