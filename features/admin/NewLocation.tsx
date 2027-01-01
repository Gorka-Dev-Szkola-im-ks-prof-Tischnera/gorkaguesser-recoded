'use client'

import { useEffect, useState, type DragEvent } from 'react'
import { Note } from './parts'
import { PlaceFields, placeInput, type PlaceForm } from './PlaceFields'
import { send } from './send'
import { useDo } from './useDo'

/** POST /api/admin/panoramas takes no more, and only these. */
const MAX_MB = 50
const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EMPTY: PlaceForm = { name: '', building: 'WF-1', floor: 1, at: null, multi: false, also: [] }

interface Photo {
  file: File
  url: string
  /** width to height, 0 until it is known */
  ratio: number
}

/** A new panorama from the admin's own files. It is in the game at once. */
export function NewLocation() {
  const { busy, note, setNote, run } = useDo<'add'>()
  const [form, setForm] = useState<PlaceForm>(EMPTY)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [over, setOver] = useState(false)

  const url = photo?.url
  useEffect(() => {
    if (!url) return
    const picture = new Image()
    picture.onload = () => setPhoto((now) => (now?.url === url ? { ...now, ratio: picture.naturalWidth / picture.naturalHeight } : now))
    picture.src = url
    return () => URL.revokeObjectURL(url)
  }, [url])

  const take = (file: File | undefined) => {
    if (!file) return
    if (!TYPES.includes(file.type)) return setNote({ bad: true, text: 'To nie jest JPG, PNG ani WEBP.' })
    if (file.size > MAX_MB * 1024 * 1024) return setNote({ bad: true, text: `Ten plik ma ponad ${MAX_MB} MB.` })
    setNote(null)
    setPhoto({ file, url: URL.createObjectURL(file), ratio: 0 })
  }
  const drag = (on: boolean) => (e: DragEvent) => {
    e.preventDefault()
    setOver(on)
  }

  const add = async () => {
    if (!photo) return
    const { validFloors, ...meta } = placeInput(form)
    const data = new FormData()
    data.append('panorama', photo.file)
    data.append('meta', JSON.stringify(meta))
    const made = await run('add', async () => {
      const added = await send<{ id: number }>('/api/admin/panoramas', 'POST', data)
      if (!added.ok || validFloors.length < 2) return added
      // Adding takes one floor; the others are a change of the new one.
      const stored = await send(`/api/admin/panoramas/${added.data.id}`, 'PUT', { validFloors })
      return stored.ok ? added : { ...stored, error: 'Panorama jest dodana, ale bez dodatkowych pięter. Otwórz ją na liście i zapisz jeszcze raz.' }
    }, 'Panorama dodana! Jest już w puli losowania.')
    if (!made) return
    // The next one is most often taken in the same building.
    setForm({ ...EMPTY, building: form.building, floor: form.floor })
    setPhoto(null)
  }

  const need = [!photo && 'plik', !form.name.trim() && 'nazwa', !form.at && 'pinezka'].filter(Boolean)
  const odd = photo && photo.ratio > 0 && Math.abs(photo.ratio - 2) > 0.02
  return (
    <>
      <h3>Nowa panorama</h3>
      <p>Trzy rzeczy i lokalizacja trafia do gry.</p>
      <div className="grp">
        <b>1. Plik panoramy</b>
        <label className={`drop ${photo ? 'got' : ''} ${over ? 'wp13-into' : ''}`} onDragOver={drag(true)} onDragLeave={drag(false)} onDrop={(e) => { drag(false)(e); take(e.dataTransfer.files[0]) }}>
          <span className={`thumb big ${photo ? '' : 'none'}`} style={photo ? { backgroundImage: `url(${photo.url})` } : undefined} />
          <span>{photo ? `${photo.file.name} · kliknij, żeby zmienić` : 'Wybierz plik albo upuść go tutaj'}<small>JPG, PNG albo WEBP · 2:1 · do {MAX_MB} MB</small></span>
          <input className="sr-only" type="file" accept={TYPES.join(',')} aria-label="Plik panoramy" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {odd && <p className="wp13-gap">To zdjęcie nie jest dwa razy szersze niż wyższe, więc w grze będzie zniekształcone.</p>}
      </div>
      <PlaceFields form={form} from={2} onChange={(change) => { setNote(null); setForm((now) => ({ ...now, ...change })) }} />
      <div className="grp">
        <div className="row2">
          <button type="button" className="b" disabled={busy !== null || need.length > 0} onClick={add}>Dodaj panoramę</button>
          <span className="wp13-quiet" role="status">{busy ? 'Wysyłam zdjęcie, to może chwilę potrwać' : need.length ? `Brakuje: ${need.join(', ')}` : 'Gotowe do dodania'}</span>
        </div>
        <Note note={note} />
      </div>
    </>
  )
}
