'use client'

import { useEffect, useRef, useState, type PointerEvent as Press } from 'react'
import { POPUPS_A_DAY, type AdminPopup } from '@/lib/apiTypes'
import type { PopupsData } from './load/popups'
import { Note, Side, Switch, Table } from './parts'
import { PopupForm } from './PopupForm'
import { AUDIENCE, targetName, type PopupsAnswer } from './popupWords'
import { send } from './send'
import { useDo } from './useDo'
import { useDraft } from './useDraft'
import { longDay } from './when'
import { count } from './words'

const HEAD = [<span key="order"><span className="sr-only">Kolejność</span></span>, 'Popup', 'Kto widzi', 'Prowadzi do', <span key="hits" className="num">Kliknięcia</span>, 'Włączony']

/** Popupy: what jumps out at a player after they come in, from the top of the list. */
export function PopupsTab({ data }: { data: PopupsData }) {
  // Every change answers with the whole list, so it shows at once; the page's own data follows and takes over again.
  const [answer, setAnswer] = useState<{ after: PopupsData; popups: AdminPopup[] } | null>(null)
  const popups = answer?.after === data ? answer.popups : data.popups
  const put = (next: PopupsAnswer) => setAnswer({ after: data, popups: next.popups })

  const { busy, note, setNote, run } = useDo<`on${number}`>()
  const order = useDraft<{ ids: number[] }, PopupsAnswer>('/api/admin/popups', 'PUT', put)
  const [open, setOpen] = useState<number | 'new' | null>(null)
  const [round, setRound] = useState(0)

  const ids = order.draft?.ids ?? popups.map((p) => p.id)
  const { list, held, grip } = useSorting(ids, (next) => order.change({ ids: next }))
  const byId = new Map(popups.map((p) => [p.id, p]))
  const rows = held.flatMap((id) => byId.get(id) ?? [])
  const edited = typeof open === 'number' ? byId.get(open) : undefined

  const move = (id: number, by: number) => {
    const at = ids.indexOf(id)
    const next = ids.filter((x) => x !== id)
    next.splice(at + by, 0, id)
    order.change({ ids: next })
  }
  const flip = async (popup: AdminPopup, active: boolean) => {
    const next = await run(`on${popup.id}`, () => send<PopupsAnswer>(`/api/admin/popups/${popup.id}`, 'PATCH', { active }))
    if (next) put(next)
  }

  return (
    <div className="cols wp13-form">
      <div>
        <div className="bar2">
          <small className="wp13-quiet">Każdy widzi najwyżej {POPUPS_A_DAY} dziennie, od góry listy. Kto wyciszył, zobaczy dopiero coś, co wyjdzie później.</small>
          <button type="button" className="b wp13-end" onClick={() => { setOpen('new'); setRound(round + 1) }}>Nowy popup</button>
        </div>
        <div ref={list}>
          <Table cols="92px 1.4fr 1.3fr 1fr .8fr .6fr" head={HEAD} empty={!rows.length && 'Nie ma żadnego popupu, więc nic nikomu nie wyskoczy.'}>
            {rows.map((p, k) => {
              const on = busy === `on${p.id}` ? !p.active : p.active
              return (
                <div key={p.id} data-row={p.id} className={`tr ${edited?.id === p.id ? 'sel' : ''} ${on ? '' : 'off'}`}>
                  <span className="wp13-order">
                    <span className="wp13-grip" aria-hidden="true" {...grip(p.id)} />
                    <button type="button" aria-label={`Wyżej: ${p.title}`} aria-disabled={k === 0 || undefined} onClick={() => k > 0 && move(p.id, -1)}>▲</button>
                    <button type="button" aria-label={`Niżej: ${p.title}`} aria-disabled={k === rows.length - 1 || undefined} onClick={() => k < rows.length - 1 && move(p.id, 1)}>▼</button>
                  </span>
                  <button type="button" className="wp13-open" aria-label={`Edytuj: ${p.title}`} aria-pressed={edited?.id === p.id} onClick={() => setOpen(p.id)}><b>{p.title}</b><span className="by">od {longDay(p.publishedAt, data.now)}</span></button>
                  <span data-l="Kto widzi">{AUDIENCE[p.audience]}</span>
                  <span data-l="Prowadzi do">{targetName(p.target)}</span>
                  <span className="num" data-l="Kliknięcia">{p.views ? `${Math.round((p.opens / p.views) * 100)}%` : '0%'}<span className="by">{count(p.opens)} z {count(p.views)}</span></span>
                  <span data-l="Włączony"><Switch name={`Włączony: ${p.title}`} on={on} disabled={busy !== null} onFlip={(active) => flip(p, active)} /></span>
                </div>
              )
            })}
          </Table>
        </div>
        <Note note={order.note ?? note} />
      </div>
      <Side name={edited ? `Popup: ${edited.title}` : 'Nowy popup'} open={open !== null} onClose={() => setOpen(null)}>
        <PopupForm
          key={edited ? edited.id : `new${round}`}
          popup={edited ?? null}
          ids={ids}
          onSaved={put}
          onGone={(next) => { put(next); setOpen(null); setNote({ text: 'Popup usunięty.' }) }}
        />
      </Side>
    </div>
  )
}

/**
 * Dragging rows by their grip. The list sorts itself while the finger or the mouse moves; letting go stores it, Escape puts it back. For
 * the keyboard there are the arrows next to the grip.
 */
function useSorting(ids: number[], onOrder: (ids: number[]) => void) {
  const list = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: number; ids: number[] } | null>(null)

  // On the window: sorting moves the row in the document, and an element that moves there loses the pointer.
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      const others = [...(list.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])].filter((row) => row.dataset.row !== String(drag.id))
      const above = others.filter((row) => {
        const { top, height } = row.getBoundingClientRect()
        return top + height / 2 < e.clientY
      }).length
      const next = drag.ids.filter((x) => x !== drag.id)
      next.splice(above, 0, drag.id)
      if (next.some((x, k) => x !== drag.ids[k])) setDrag({ id: drag.id, ids: next })
    }
    const drop = () => {
      setDrag(null)
      if (drag.ids.some((x, k) => x !== ids[k])) onOrder(drag.ids)
    }
    const undo = () => setDrag(null)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') undo()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', drop)
    window.addEventListener('pointercancel', undo)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', drop)
      window.removeEventListener('pointercancel', undo)
      window.removeEventListener('keydown', key)
    }
  })

  const grip = (id: number) => ({
    'data-held': drag?.id === id || undefined,
    onPointerDown: (e: Press) => {
      if (e.button !== 0) return
      e.preventDefault()
      setDrag({ id, ids })
    },
  })

  return { list, held: drag?.ids ?? ids, grip }
}
