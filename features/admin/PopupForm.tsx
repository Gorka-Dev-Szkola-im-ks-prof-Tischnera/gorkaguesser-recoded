'use client'

import { useState } from 'react'
import { POPUP_AUDIENCES, POPUP_BODY_MAX, POPUP_TITLE_MAX, type AdminPopup, type PopupIcon, type PopupInput } from '@/lib/apiTypes'
import { Ask, Note } from './parts'
import { AUDIENCE, POPUP_TARGETS, targetName, type PopupsAnswer } from './popupWords'
import { send } from './send'
import { useDo } from './useDo'
import { clock, longDay } from './when'

const URL = '/api/admin/popups'
const ICONS: { id: PopupIcon; name: string }[] = [
  { id: 'star', name: 'Gwiazda' }, { id: 'coin', name: 'Moneta' }, { id: 'fist', name: 'Żółwik' }, { id: 'peace', name: 'Znak pokoju' },
  { id: 'puzzle', name: 'Puzzel' }, { id: 'gift', name: 'Prezent' },
]
const EMPTY: PopupInput = { icon: 'star', title: '', body: '', audience: 'all', target: '/home', active: true }

/** A new pop-up, or one that is out already. What it will look like is above the fields and changes as one types. */
export function PopupForm({ popup, ids, onSaved, onGone }: { popup: AdminPopup | null; /** the list as it is, a new one goes on top of it */ ids: number[]; onSaved: (next: PopupsAnswer) => void; onGone: (next: PopupsAnswer) => void }) {
  const { busy, note, setNote, run } = useDo<'save' | 'again' | 'remove'>()
  const [asking, setAsking] = useState<'again' | 'remove' | null>(null)
  const [form, setForm] = useState<PopupInput>(popup ?? EMPTY)
  const set = (change: Partial<PopupInput>) => {
    setNote(null)
    setForm({ ...form, ...change })
  }

  const { icon, audience, target, active } = form
  const title = form.title.trim()
  const body = form.body.trim()
  const input: PopupInput = { icon, title, body, audience, target, active }
  const need = [!title && 'tytuł', !body && 'treść'].filter(Boolean)
  const changed = !popup || title !== popup.title || body !== popup.body || icon !== popup.icon || audience !== popup.audience || target !== popup.target
  const targets = POPUP_TARGETS.some((t) => t.to === target) ? POPUP_TARGETS : [...POPUP_TARGETS, { to: target, name: targetName(target) }]

  const publish = async () => {
    const made = await run('save', async () => {
      const added = await send<PopupsAnswer>(URL, 'POST', input)
      // The server puts it at the end, and one that is new should be seen first.
      const id = added.ok ? added.data.popups.find((p) => !ids.includes(p.id))?.id : undefined
      if (!added.ok || id === undefined || !ids.length) return added
      const sorted = await send<PopupsAnswer>(URL, 'PUT', { ids: [id, ...ids] })
      return sorted.ok ? sorted : added
    }, 'Wyszedł. Zobaczą go też ci, którzy wyciszyli stare.')
    if (!made) return
    onSaved(made)
    setForm(EMPTY)
  }
  const save = async () => {
    if (!popup) return publish()
    const next = await run('save', () => send<PopupsAnswer>(`${URL}/${popup.id}`, 'PATCH', { icon, title, body, audience, target }), 'Zapisane.')
    if (next) onSaved(next)
  }
  const again = async () => {
    if (!popup) return
    const next = await run('again', () => send<PopupsAnswer>(`${URL}/${popup.id}`, 'PATCH', { ...(changed && { icon, title, body, audience, target }), active: true, republish: true }), 'Wyszedł jeszcze raz. Zobaczą go też ci, którzy wyciszyli stare.')
    if (!next) return
    setAsking(null)
    onSaved(next)
  }
  const remove = async () => {
    if (!popup) return
    const next = await run('remove', () => send<PopupsAnswer>(`${URL}/${popup.id}`, 'DELETE'))
    if (next) onGone(next)
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save() }}>
      <h3>{popup ? 'Zmień popup' : 'Nowy popup'}</h3>
      <div className="ppv wp13-gap" aria-hidden="true">
        <span className={`ppi q-${icon}`} />
        <h4>{title || 'Tytuł popupu'}</h4>
        <p>{body || 'Tu pojawi się treść. Krótko, bo nikt nie czyta ściany tekstu.'}</p>
        <span className="go2">{targetName(target)}</span>
      </div>
      <label className="grp wp13-label"><b>Tytuł</b><input className="inp wp13-full" type="text" value={form.title} maxLength={POPUP_TITLE_MAX} placeholder="np. Turniej w piątek" onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="grp wp13-label"><b>Treść, jedno albo dwa zdania</b><textarea className="inp" rows={3} value={form.body} maxLength={POPUP_BODY_MAX} placeholder="np. Finał o 12:30 na sali. Wpadnij kibicować." onChange={(e) => set({ body: e.target.value })} /></label>
      <div className="grp" role="group" aria-label="Obrazek">
        <b>Obrazek</b>
        <div className="icp">{ICONS.map((x) => <button key={x.id} type="button" className={`q-${x.id} ${x.id === icon ? 'on' : ''}`} aria-label={x.name} aria-pressed={x.id === icon} onClick={() => set({ icon: x.id })} />)}</div>
      </div>
      <div className="grp" role="group" aria-label="Kto widzi">
        <b>Kto widzi</b>
        <div className="row2">{POPUP_AUDIENCES.map((x) => <button key={x} type="button" className={`b s ${x === audience ? '' : 'g'}`} aria-pressed={x === audience} onClick={() => set({ audience: x })}>{AUDIENCE[x]}</button>)}</div>
      </div>
      <div className="grp" role="group" aria-label="Przycisk prowadzi do">
        <b>Przycisk prowadzi do</b>
        <div className="row2">{targets.map((t) => <button key={t.to} type="button" className={`b s ${t.to === target ? '' : 'g'}`} aria-pressed={t.to === target} onClick={() => set({ target: t.to })}>{t.name}</button>)}</div>
      </div>
      <div className="grp">
        <div className="row2">
          <button type="submit" className="b" disabled={busy !== null || need.length > 0 || !changed}>{popup ? 'Zapisz' : 'Wypuść'}</button>
          {popup && <button type="button" className="b g" aria-expanded={asking === 'again'} disabled={busy !== null || need.length > 0} onClick={() => setAsking(asking === 'again' ? null : 'again')}>Opublikuj jeszcze raz</button>}
          {popup && <button type="button" className="b g" aria-expanded={asking === 'remove'} disabled={busy !== null} onClick={() => setAsking(asking === 'remove' ? null : 'remove')}>Usuń</button>}
          {(need.length > 0 || !popup) && <span className="wp13-quiet">{need.length ? `Brakuje: ${need.join(', ')}` : 'Pójdzie na górę listy'}</span>}
        </div>
        {asking === 'again' && <Ask text={`Pokazać „${title}” jeszcze raz, też tym, którzy wyciszyli popupy?`} yes="Tak, opublikuj" busy={busy !== null} onYes={again} onNo={() => setAsking(null)} />}
        {asking === 'remove' && <Ask text={`Usunąć „${popup?.title}” na dobre, razem z licznikiem kliknięć?`} yes="Tak, usuń" busy={busy !== null} onYes={remove} onNo={() => setAsking(null)} />}
        {popup && <p className="wp13-gap">Ostatnio wyszedł {longDay(popup.publishedAt)} o {clock(popup.publishedAt)}.</p>}
        <Note note={note} />
      </div>
    </form>
  )
}
