'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { LookAround } from '@/components/site/LookAround'
import { Field, Paper } from '@/components/site/parts'
import { Sent } from '@/components/site/Sent'
import LocationPicker from '@/features/moderation/LocationPicker'
import { AVAILABLE_BUILDINGS, MAP_SIZE_PX, floorLabel, type Building, type Floor, type PlanSpot } from '@/lib/constants'
import { sfx } from '@/lib/redesign/sfx'
import { PHOTO_MB, PHOTO_TYPES, PLACES_A_DAY, faultIn, sendPlace } from './photo'

const NAME_LONGEST = 100
const NOTE_LONGEST = 500
const MIDDLE: PlanSpot & { floor: Floor } = { building: AVAILABLE_BUILDINGS[0], floor: 1, x: MAP_SIZE_PX / 2, y: MAP_SIZE_PX / 2 }

type Required = 'photo' | 'spot' | 'name' | 'agreed'
type Wrong = Partial<Record<Required, string>>
/** In the order they stand on the page; the first wrong one gets the focus. */
const FIELDS: readonly Required[] = ['photo', 'spot', 'name', 'agreed']
const idOf = (field: Required) => `miejsce-${field}`

/** A player's own place: the photo, the point on the plan, a name, a note for the moderators. */
export function PlaceForm() {
  const { phone } = useLayout()
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null)
  const [over, setOver] = useState(false)
  const [spot, setSpot] = useState(MIDDLE)
  const [picked, setPicked] = useState(false)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [wrong, setWrong] = useState<Wrong>({})
  const [refused, setRefused] = useState<string | null>(null)
  /** how much of the file has gone up; `null` while nothing is being sent */
  const [part, setPart] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  /** the file looked at last: a slow check of an earlier one must not win */
  const latest = useRef<File | null>(null)

  const url = photo?.url
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  const right = (field: Required) => setWrong((w) => ({ ...w, [field]: undefined }))

  const take = async (file: File | undefined) => {
    if (!file) return
    latest.current = file
    const next = URL.createObjectURL(file)
    const fault = await faultIn(file, next)
    if (latest.current !== file || fault) URL.revokeObjectURL(next)
    if (latest.current !== file) return
    if (fault) {
      sfx.play('nope')
      setPhoto(null)
      setWrong((w) => ({ ...w, photo: fault }))
      return
    }
    sfx.play('stick')
    setPhoto({ file, url: next })
    right('photo')
  }

  const drop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    void take(e.dataTransfer.files[0])
  }

  /** The picker also calls when only the floor changes; that is not a pin yet. */
  const place = (x: number, y: number, floor: Floor) => {
    setSpot({ ...spot, x, y, floor })
    if (floor !== spot.floor) return
    if (!picked) sfx.play('pin')
    setPicked(true)
    right('spot')
  }

  /** A point on one plan means nothing on the other, so the pin comes off. */
  const enter = (building: Building) => {
    if (building === spot.building) return
    setSpot({ ...MIDDLE, building })
    setPicked(false)
  }

  const again = () => {
    latest.current = null
    setPhoto(null)
    setSpot(MIDDLE)
    setPicked(false)
    setName('')
    setNote('')
    setAgreed(false)
    setDone(false)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (part !== null) return
    const found: Wrong = {
      photo: photo ? undefined : (wrong.photo ?? 'Wybierz zdjęcie 360°.'),
      spot: picked ? undefined : 'Dotknij planu tam, gdzie powstało zdjęcie.',
      name: name.trim() ? undefined : 'Nazwij to miejsce.',
      agreed: agreed ? undefined : 'Bez tego nie możemy przyjąć zdjęcia.',
    }
    const first = FIELDS.find((f) => found[f])
    setWrong(found)
    setRefused(null)
    if (first || !photo) {
      sfx.play('nope')
      const field = document.getElementById(idOf(first ?? 'photo'))
      ;(field?.querySelector<HTMLElement>('.fp-view') ?? field)?.focus()
      return
    }
    const form = new FormData()
    form.append('panorama', photo.file)
    form.append('meta', JSON.stringify({ name: name.trim(), building: spot.building, floor: spot.floor, x: spot.x, y: spot.y, notes: note.trim() || undefined }))
    setPart(0)
    const { status, error } = await sendPlace(form, setPart)
    setPart(null)
    if (status === 201) {
      sfx.play('sent')
      setDone(true)
      return
    }
    sfx.play('nope')
    setRefused(status === 401 ? 'Sesja się skończyła. Zaloguj się i wyślij jeszcze raz.' : (error ?? 'Nie udało się wysłać. Sprawdź internet i spróbuj jeszcze raz.'))
  }

  if (done) {
    return (
      <Sent actions={<><Btn tone="y" onClick={again}>Dodaj kolejne</Btn><BtnLink tone="c" href="/home">Wróć do gry</BtnLink></>}>
        Zdjęcie czeka na moderatora. Gdy je sprawdzi, miejsce trafi do gry.
      </Sent>
    )
  }

  return (
    <form className="wp12-form" onSubmit={submit} noValidate>
      <Paper cls="gdoc">
        <h2><i aria-hidden>1</i>Zdjęcie 360°</h2>
        <label className={`wp12-drop ${over ? 'over' : ''} ${wrong.photo ? 'bad' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
          <input
            id={idOf('photo')}
            type="file"
            accept={PHOTO_TYPES.join(',')}
            aria-invalid={wrong.photo ? true : undefined}
            aria-describedby={`${idOf('photo')}-jakie ${idOf('photo')}-blad`}
            onChange={(e) => {
              void take(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <span aria-hidden className="ic j-globe" />
          <span className="gg-grow">
            <span className="t">{photo ? photo.file.name : 'Wybierz zdjęcie'}</span>
            <small id={`${idOf('photo')}-jakie`}>{photo ? `${phone ? 'Dotknij' : 'Kliknij'}, żeby zmienić.` : `${phone ? '' : 'Albo przeciągnij je tutaj. '}JPG, PNG lub WEBP do ${PHOTO_MB} MB, dwa razy szersze niż wyższe.`}</small>
          </span>
        </label>
        {wrong.photo && <p id={`${idOf('photo')}-blad`} className="wp12-wrong" role="alert">{wrong.photo}</p>}
      </Paper>
      {/* not the viewer of the game: it reads photos with fetch(), which may not read a file that is still on the player's disk (connect-src in next.config.ts) */}
      {photo && (
        <div className="ghw">
          <LookAround key={photo.url} src={photo.url} name="Podgląd Twojego zdjęcia" />
          <span aria-hidden className="ghk">Obróć</span>
        </div>
      )}

      <div className="gwr wp12-still">
        <section className="gsh gdoc" aria-labelledby="miejsce-gdzie">
          <h2 id="miejsce-gdzie"><i aria-hidden>2</i>Gdzie to jest?</h2>
          <p>{picked ? <>Pinezka stoi na piętrze <b>{floorLabel(spot.building, spot.floor)}</b>. Możesz ją przesunąć.</> : `Wybierz ${AVAILABLE_BUILDINGS.length > 1 ? 'budynek, ' : ''}piętro i dotknij planu tam, gdzie powstało zdjęcie.`}</p>
          <div id={idOf('spot')} className="wp12-plan">
            <LocationPicker value={spot} onChange={place} building={spot.building} onBuilding={enter} empty={!picked} />
          </div>
          {picked && <button type="button" className="lnk" onClick={() => setPicked(false)}>Zdejmij pinezkę</button>}
          {wrong.spot && <p className="wp12-wrong" role="alert">{wrong.spot}</p>}
        </section>
      </div>

      <Paper cls="gdoc">
        <h2><i aria-hidden>3</i>Jak się nazywa?</h2>
        <div className="gfm">
          <Field id={idOf('name')} name="Nazwa miejsca" wrong={wrong.name}>
            <input id={idOf('name')} type="text" name="name" maxLength={NAME_LONGEST} placeholder="np. korytarz przy sali 107" autoComplete="off" value={name} aria-invalid={wrong.name ? true : undefined} aria-describedby={wrong.name ? `${idOf('name')}-blad` : undefined} onChange={(e) => { setName(e.target.value); right('name') }} />
          </Field>
          <Field id="miejsce-notka" name="Notka dla moderatora, jeśli chcesz">
            <textarea id="miejsce-notka" name="notes" rows={3} maxLength={NOTE_LONGEST} placeholder="np. zdjęcie zrobione po lekcjach" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {note && <small className="wp12-count">{note.length} / {NOTE_LONGEST}. Notkę widzą tylko moderatorzy.</small>}
          <label className={`agree wp12-agree ${wrong.agreed ? 'bad' : ''}`}>
            <input id={idOf('agreed')} type="checkbox" checked={agreed} aria-invalid={wrong.agreed ? true : undefined} aria-describedby={wrong.agreed ? `${idOf('agreed')}-blad` : undefined} onChange={(e) => { setAgreed(e.target.checked); right('agreed') }} />
            <span>Zdjęcie powstało w szkole, nie widać na nim nikogo, kto się na to nie zgodził, i można go używać w grze. <Link href="/regulamin#przesylanie-tresci">Zasady</Link></span>
          </label>
          {wrong.agreed && <p id={`${idOf('agreed')}-blad`} className="wp12-wrong">{wrong.agreed}</p>}
        </div>
        {refused && <p className="codemsg bad wp12-refused" role="alert">{refused}</p>}
        <div className="gcta">
          <Btn type="submit" data-sfx="none" off={part !== null}>{part === null ? 'Wyślij' : part < 100 ? `Wysyłam ${part}%` : 'Sprawdzam…'}</Btn>
          <small className="wp12-count">Przed publikacją zajrzy tu moderator. Dziennie przyjmiemy {PLACES_A_DAY} miejsc.</small>
        </div>
        <p className="sr-only" role="status">{part !== null && 'Wysyłam zdjęcie.'}</p>
      </Paper>
    </form>
  )
}
