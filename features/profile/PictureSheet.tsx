'use client'

import Link from 'next/link'
import { useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { say } from '@/components/redesign/app/say'
import { CoverPhoto, PHOTO_RATIO, ProfileCover, ThemeBackground } from '@/components/redesign/ProfileCover'
import { Btn, BtnLink, Sheet } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import UploadConsentModal from '@/components/UploadConsentModal'
import { Choice, radio, radioKeys } from '@/features/versus/Choice'
import type { OwnProfileAnswer, ProfileChange } from '@/lib/profileSocialTypes'
import { sfx } from '@/lib/redesign/sfx'
import { call } from './api'
import { CropSheet } from './CropSheet'
import { Portrait } from './Portrait'
import { agreedToRules, agreeToRules, formOf, PICTURE_TYPES, refuse, type CutPicture, type PictureKind } from './pictures'

const FITS = [{ value: false, name: 'Wypełnij' }, { value: true, name: 'Cały obrazek' }]
const within = (y: number) => Math.max(0, Math.min(100, Math.round(y)))

/** The photo and the cover in one sheet. What is picked here is only a preview until "Zapisz". */
export function PictureSheet({ me, onChange, onSaved, onClose }: {
  me: OwnProfileAnswer
  /** saves a part of the profile, resolves with the reason it was refused, or null */
  onChange: (part: ProfileChange) => Promise<string | null>
  /** what the server says after an upload */
  onSaved: (part: Partial<Pick<OwnProfileAnswer, 'avatarUrl' | 'bannerUrl' | 'bannerBlurBg' | 'bannerY'>>) => void
  onClose: () => void
}) {
  const { phone, zoom } = useLayout()
  const [own, setOwn] = useState(me.bannerUrl !== null)
  const [whole, setWhole] = useState(me.bannerBlurBg)
  const [y, setY] = useState(me.bannerY)
  const [ratio, setRatio] = useState(PHOTO_RATIO)
  const [photo, setPhoto] = useState<CutPicture | null>(null)
  const [picture, setPicture] = useState<CutPicture | null>(null)
  const [asking, setAsking] = useState<PictureKind | null>(null)
  const [cutting, setCutting] = useState<{ kind: PictureKind; file: File; src: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const wanted = useRef<PictureKind>('avatar')
  const drag = useRef<{ from: number; y: number } | null>(null)

  const locked = own && !me.bannerUnlocked
  const shown = own && !locked ? (picture?.preview ?? me.bannerUrl) : null
  const theme = me.cosmetics.themeName

  const openFiles = (kind: PictureKind) => {
    wanted.current = kind
    input.current?.click()
  }
  const choose = (kind: PictureKind) => (agreedToRules() ? openFiles(kind) : setAsking(kind))
  const chosen = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const why = refuse(file)
    setNo(why)
    if (!why) setCutting({ kind: wanted.current, file, src: URL.createObjectURL(file) })
  }
  const endCut = () => {
    if (cutting) URL.revokeObjectURL(cutting.src)
    setCutting(null)
  }
  const take = (next: CutPicture, all: boolean) => {
    const old = cutting?.kind === 'avatar' ? photo : picture
    if (old) URL.revokeObjectURL(old.preview)
    if (cutting?.kind === 'avatar') setPhoto(next)
    else {
      setPicture(next)
      setWhole(all)
      setY(50)
    }
    endCut()
    sfx.play('stick')
  }
  const leave = () => {
    for (const p of [photo, picture]) if (p) URL.revokeObjectURL(p.preview)
    onClose()
  }

  /** A tap on "Własny obrazek" goes on to the files at once. With the arrow keys it is only picked: the button for a file is right below. */
  const pickOwn = (next: boolean, tapped = false) => {
    setOwn(next)
    setNo(null)
    if (tapped && me.bannerUnlocked && !picture && !me.bannerUrl) choose('banner')
  }

  /** Sends what has changed, one thing after another. Resolves with the reason something was refused. */
  const send = async (): Promise<string | null> => {
    if (photo) {
      const answer = await call<{ avatarUrl: string }>('POST', '/api/profile/avatar', formOf('avatar', photo))
      if (!answer.ok) return answer.error
      setPhoto(null)
      onSaved({ avatarUrl: answer.data.avatarUrl })
    }
    if (locked || (own && !shown)) return null
    if (!own) return me.bannerUrl ? onChange({ bannerUrl: null }) : null
    if (picture) {
      const answer = await call<{ bannerUrl: string; bannerBlurBg: boolean; bannerY: number }>('POST', '/api/profile/banner', formOf('banner', picture, { blurBg: String(whole), bannerY: String(y) }))
      if (answer.ok) onSaved(answer.data)
      return answer.ok ? null : answer.error
    }
    return whole !== me.bannerBlurBg || y !== me.bannerY ? onChange({ bannerBlurBg: whole, bannerY: y }) : null
  }
  const save = async () => {
    if (busy) return
    setBusy(true)
    const before: ProfileChange = { bannerUrl: me.bannerUrl, bannerBlurBg: me.bannerBlurBg, bannerY: me.bannerY }
    const newPhoto = photo !== null
    const refused = await send()
    setBusy(false)
    if (refused) return setNo(refused)
    leave()
    // The server keeps no older photo to go back to, so only a change of the cover can be taken back.
    say(newPhoto ? 'Nowe zdjęcie już wisi' : 'Zapisane', { sound: 'copy', undo: newPhoto ? undefined : () => void onChange(before).then((why) => why && say(why, { bad: true })) })
  }

  // A picture cut to the shape of the print fills it exactly. Older ones, and those kept whole, have a part that can be chosen.
  const loose = shown !== null && Math.abs(ratio / PHOTO_RATIO - 1) > 0.04
  const canDrag = loose && !whole && ratio < PHOTO_RATIO
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!canDrag) return
    drag.current = { from: e.clientY, y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) setY(within(drag.current.y - ((e.clientY - drag.current.from) / zoom) * 0.7))
  }
  const up = () => {
    drag.current = null
  }
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowUp: 5, ArrowDown: -5 }[e.key]
    if (!step) return
    e.preventDefault()
    setY((now) => within(now + step))
  }
  const slider = canDrag && { role: 'slider', tabIndex: 0, 'aria-label': 'Kadr obrazka, od góry do dołu', 'aria-orientation': 'vertical' as const, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': y, onKeyDown: keys }

  return (
    <>
      <Sheet
        name="Zdjęcie i cover"
        note="Podgląd poniżej: tak zobaczą Cię inni"
        onClose={leave}
        footer={<><small>Zmiana motywu zmienia też cover 3D.</small><Btn tone="y" off={busy} onClick={() => void save()}>{busy ? 'Zapisuję…' : 'Zapisz'}</Btn></>}
      >
        <div className={`setg picpv wp6-pv ${canDrag ? 'drag' : ''}`} {...slider} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <ThemeBackground theme={theme} />
          {shown
            ? <div className="wp6-pvph"><CoverPhoto key={shown} src={shown} whole={whole} y={y} phone={phone} onSize={setRatio} /></div>
            : <ProfileCover theme={theme} height={phone ? 132 : 172} />}
          <i className="pcut" />
          <Portrait avatarUrl={photo?.preview ?? me.avatarUrl} username={me.username} frameEffect={me.cosmetics.frameEffect} size={88} />
        </div>
        <div className="setg">
          <small className="optk">Cover<em>{own ? (me.bannerUnlocked ? 'odblokowane' : 'do odblokowania w sklepie') : (theme ?? 'bez motywu')}</em></small>
          <div className="segx" role="radiogroup" aria-label="Cover" onKeyDown={radioKeys}>
            <button {...radio(!own)} className={own ? '' : 'on'} onClick={() => pickOwn(false)}>3D z motywu</button>
            <button {...radio(own)} className={own ? 'on' : ''} onClick={(e) => pickOwn(true, e.detail > 0)}>Własny obrazek</button>
          </div>
        </div>
        {locked && (
          <div className="setg">
            <p className="picn">Własny obrazek zamiast covera kupujesz raz, na zawsze: to „Odblokowanie banera”.</p>
            <BtnLink tone="l" small wrap={{ alignSelf: 'flex-start' }} href="/shop?category=unlock">Zobacz w sklepie</BtnLink>
          </div>
        )}
        {loose && (
          <div className="setg">
            <small className="optk">Kadr<em>{whole ? 'reszta to rozmyte tło' : !canDrag ? 'boki wychodzą poza ramkę' : phone ? 'przesuń obrazek palcem' : 'przesuń obrazek myszką'}</em></small>
            <Choice label="Kadr" options={FITS} value={whole} onPick={setWhole} />
          </div>
        )}
        <div className="setg">
          <small className="optk">Wgraj<em>JPG, PNG albo WebP</em></small>
          <div className="picr">
            <Btn tone="c" small className="wp6-ink" onClick={() => choose('avatar')}>Nowe zdjęcie</Btn>
            {own && !locked && <Btn tone="c" small className="wp6-ink" onClick={() => choose('banner')}>Nowy obrazek</Btn>}
          </div>
          {no && <p role="alert" className="wp6-no-text">{no}</p>}
          <p className="picn">GIF działa, gdy masz <Link href="/shop?category=unlock">„Animowany avatar” albo „Animowany baner”</Link>. Nie wgrywaj zdjęć innych osób bez ich zgody.</p>
        </div>
        <input ref={input} type="file" hidden accept={PICTURE_TYPES} onChange={chosen} />
      </Sheet>
      {asking && (
        <UploadConsentModal
          onAccepted={() => {
            agreeToRules()
            openFiles(asking)
            setAsking(null)
          }}
          onCancel={() => setAsking(null)}
        />
      )}
      {cutting && <CropSheet kind={cutting.kind} file={cutting.file} src={cutting.src} onDone={take} onClose={endCut} />}
    </>
  )
}
