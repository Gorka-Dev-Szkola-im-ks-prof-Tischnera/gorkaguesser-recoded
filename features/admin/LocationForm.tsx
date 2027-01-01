'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import type { BrokenLinkDTO } from '@/lib/panoramaLinkTypes'
import type { LocationState, PanelLocation } from './load/locations'
import { panoramaCopy } from './LocationThumb'
import { Ask, Dialog, Field, Loading, Note } from './parts'
import { PlaceFields, placeInput, type PlaceForm } from './PlaceFields'
import { send } from './send'
import { useDo } from './useDo'
import { longDay } from './when'

const PanoramaViewer = dynamic(() => import('@/features/game/PanoramaViewer'), { ssr: false, loading: () => <Loading /> })

const ABOUT: Record<LocationState, string> = {
  visible: 'Edycja istniejącej lokalizacji.',
  hidden: 'Ukryta, więc nie losuje się w żadnej grze.',
  pending: 'Zgłoszenie od gracza. Sprawdź zdjęcie i pinezkę.',
  rejected: 'Odrzucone zgłoszenie. Zdjęcia już nie ma, został sam wpis.',
}

/** One panorama: its photo, name and pin, and whether the game draws it. A player's submission is approved or rejected here. */
export function LocationForm({ place, isAdmin, onChange }: { place: PanelLocation; isAdmin: boolean; onChange: (change: Partial<PanelLocation>) => void }) {
  const { busy, note, setNote, run } = useDo<'save' | 'state' | 'reject'>()
  const [form, setForm] = useState<PlaceForm>({ name: place.name, building: place.building, floor: place.floor, at: { x: place.x, y: place.y }, multi: place.also.length > 0, also: place.also })
  const [looking, setLooking] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [broken, setBroken] = useState<BrokenLinkDTO[]>([])

  const { id, state } = place
  const url = `/api/admin/panoramas/${id}`
  const photo = panoramaCopy(id)
  const set = (change: Partial<PlaceForm>) => {
    setNote(null)
    setForm((now) => ({ ...now, ...change }))
  }

  const store = () => send<{ brokenLinks?: BrokenLinkDTO[] }>(url, 'PUT', placeInput(form))
  const saved = (): Partial<PanelLocation> => ({ name: form.name.trim(), building: form.building, floor: form.floor, ...form.at, also: form.multi ? form.also : [] })
  const save = async () => {
    const done = await run('save', store, 'Zapisano.')
    if (!done) return
    setBroken(done.brokenLinks ?? [])
    onChange(saved())
  }
  const show = async (on: boolean) => {
    const done = await run('state', () => send(url, on ? 'PUT' : 'DELETE', on ? { isActive: true } : undefined), on ? 'Panorama wróciła do puli.' : 'Panorama ukryta. Nie wylosuje się w żadnej grze.')
    if (done) onChange({ state: on ? 'visible' : 'hidden' })
  }
  const approve = async () => {
    const done = await run('state', async () => {
      // What was corrected goes in first: the approval itself does not take the other floors.
      const stored = await store()
      return stored.ok ? send(`/api/moderate/submissions/${id}`, 'PUT', { action: 'approve' }) : stored
    }, 'Zatwierdzone. Panorama jest już w puli losowania.')
    if (done) onChange({ ...saved(), state: 'visible' })
  }
  const reject = async () => {
    const done = await run('reject', () => send(`/api/moderate/submissions/${id}`, 'PUT', { action: 'reject', rejectionReason: reason.trim() }), 'Odrzucone. Autor dostał powiadomienie z powodem.')
    if (!done) return
    setRejecting(false)
    onChange({ state: 'rejected', rejectionReason: reason.trim() })
  }

  const ready = form.name.trim() && form.at
  return (
    <>
      <h3>{place.name}</h3>
      <p>{ABOUT[state]}</p>
      {state === 'rejected' ? <p className="wp13-gap">Powód: {place.rejectionReason ?? 'nie podano'}</p> : (
        <>
          <button type="button" className="thumb wide wp13-photo" style={{ backgroundImage: `url(${photo})` }} aria-label={`Rozejrzyj się: ${place.name}`} onClick={() => setLooking(true)}><span className="b g s">Rozejrzyj się</span></button>
          {state === 'pending' && (
            <div className="kv">
              <span>Zgłosił</span><span>{place.by ? <Link href={`/profile/${encodeURIComponent(place.by)}`}>{place.by}</Link> : 'nie wiadomo kto'}, {longDay(place.createdAt)}</span>
              {place.notes && <><span>Od autora</span><span>{place.notes}</span></>}
            </div>
          )}
          <PlaceFields form={form} onChange={set} />
          <div className="grp">
            <div className="row2">
              {state === 'pending' ? (
                <>
                  <button type="button" className="b" disabled={busy !== null || !ready} onClick={approve}>Zatwierdź i opublikuj</button>
                  <button type="button" className="b g" aria-expanded={rejecting} disabled={busy !== null} onClick={() => setRejecting(!rejecting)}>Odrzuć</button>
                </>
              ) : (
                <>
                  <button type="button" className="b" disabled={busy !== null || !ready} onClick={save}>Zapisz</button>
                  {isAdmin && <button type="button" className="b g" disabled={busy !== null} onClick={() => show(state === 'hidden')}>{state === 'hidden' ? 'Przywróć panoramę' : 'Ukryj panoramę'}</button>}
                </>
              )}
            </div>
            {rejecting && (
              <Ask text={`Odrzucić „${place.name}”? Zdjęcie zniknie na dobre, a autor przeczyta powód.`} yes="Tak, odrzuć" busy={busy !== null} off={!reason.trim()} onYes={reject} onNo={() => setRejecting(false)}>
                <Field name="Powód" wide><textarea className="inp" rows={3} value={reason} maxLength={500} placeholder="np. zdjęcie jest rozmazane" onChange={(e) => setReason(e.target.value)} /></Field>
              </Ask>
            )}
            <Note note={note} />
            {broken.length > 0 && <BrokenLinks links={broken} onDone={() => setBroken([])} />}
          </div>
        </>
      )}
      {state === 'rejected' && <Note note={note} />}
      {looking && (
        <Dialog name={place.name} note="Przeciągnij, żeby się rozejrzeć." wide onClose={() => setLooking(false)}>
          <div className="wp13-sphere"><PanoramaViewer panoramaPath={photo} className="wp13-full" /></div>
        </Dialog>
      )}
    </>
  )
}

/** Walk links that no longer fit after the pin moved: one now goes through a wall or between floors. Nauka mapy leaves them out. */
function BrokenLinks({ links, onDone }: { links: BrokenLinkDTO[]; onDone: () => void }) {
  const { busy, note, run } = useDo<'remove'>()
  const remove = async () => {
    const done = await run('remove', async () => {
      for (const link of links) {
        const gone = await send(`/api/admin/panorama-links/${link.id}`, 'DELETE')
        if (!gone.ok && gone.status !== 404) return gone
      }
      return { ok: true as const, data: true }
    })
    if (done) onDone()
  }
  return (
    <div className="wp13-ask">
      <p>Po przesunięciu nie pasują połączenia ({links.length}), więc mapa ich nie pokazuje:</p>
      <ul className="chk">{links.map((l) => <li key={l.id}>{l.otherName}: {l.message}</li>)}</ul>
      <div className="row2">
        <button type="button" className="b r s" disabled={busy !== null} onClick={remove}>Usuń je</button>
        <Link className="b g s" href="/admin/lern-map/polaczenia">Popraw w Połączeniach</Link>
        <button type="button" className="b g s" disabled={busy !== null} onClick={onDone}>Zostaw</button>
      </div>
      <Note note={note} />
    </div>
  )
}
