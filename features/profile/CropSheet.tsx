'use client'

import { useRef, useState } from 'react'
import ReactCrop, { centerCrop, makeAspectCrop, type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { Btn, Sheet } from '@/components/redesign/ui'
import { PHOTO_RATIO, PHOTO_RATIO_PHONE } from '@/components/redesign/ProfileCover'
import { Choice } from '@/features/versus/Choice'
import { cut, isGif, type CutPicture, type PictureKind } from './pictures'

const KEEPS = [{ value: false, name: 'Wytnij pasek' }, { value: true, name: 'Cały obrazek' }]
/** How much of a cut strip a phone leaves out on each side, in percent of it. */
const OFF_PHONE = `${((1 - PHOTO_RATIO_PHONE / PHOTO_RATIO) / 2) * 100}%`

const ALL: PercentCrop = { unit: '%', x: 0, y: 0, width: 100, height: 100 }
const corner = (where: string) => `Strzałki przesuwają ${where} zaznaczenia`
const NAMES = {
  cropArea: 'Strzałki przesuwają zaznaczenie',
  nwDragHandle: corner('lewy górny róg'),
  nDragHandle: corner('górną krawędź'),
  neDragHandle: corner('prawy górny róg'),
  eDragHandle: corner('prawą krawędź'),
  seDragHandle: corner('prawy dolny róg'),
  sDragHandle: corner('dolną krawędź'),
  swDragHandle: corner('lewy dolny róg'),
  wDragHandle: corner('lewą krawędź'),
}

/**
 * Which part of the chosen file is used. An avatar is a circle. A cover is a strip in the shape it will hang in (PHOTO_RATIO), or the whole
 * picture on a blurred copy of itself. A GIF is always a strip, because the server makes it that size.
 */
export function CropSheet({ kind, file, src, onDone, onClose }: {
  kind: PictureKind
  file: File
  /** object URL of `file` */
  src: string
  /** `whole`: nothing was cut off, show all of it */
  onDone: (picture: CutPicture, whole: boolean) => void
  onClose: () => void
}) {
  const img = useRef<HTMLImageElement>(null)
  const [part, setPart] = useState<PercentCrop>()
  const [broken, setBroken] = useState(false)
  const [busy, setBusy] = useState(false)
  const [whole, setWhole] = useState(false)
  const gif = isGif(file)
  const aspect = kind === 'avatar' ? 1 : PHOTO_RATIO

  const begin = ({ naturalWidth: w, naturalHeight: h }: HTMLImageElement) => {
    // as big as it fits: a picture wider than the strip is cut at the sides
    const wide = w / h > aspect
    const size = kind === 'avatar' ? 80 : 100
    setPart(centerCrop(makeAspectCrop(wide ? { unit: '%', height: size } : { unit: '%', width: size }, aspect, w, h), w, h))
  }
  const done = async () => {
    if (!img.current || !part?.width || !part.height) return
    setBusy(true)
    const picture = await cut(kind, file, img.current, whole ? ALL : part)
    setBusy(false)
    if (picture) onDone(picture, whole)
    else setBroken(true)
  }

  return (
    <Sheet
      name={kind === 'avatar' ? 'Przytnij zdjęcie' : 'Przytnij obrazek'}
      note={gif ? 'GIF przytnie się razem z animacją' : whole ? 'Reszta ramki to jego rozmyta kopia' : 'Przesuń zaznaczenie albo złap je za róg'}
      width={720}
      onClose={onClose}
      footer={<><Btn tone="c" small className="wp6-ink" onClick={onClose}>Anuluj</Btn><Btn tone="y" off={busy || broken || !part?.width} onClick={() => void done()}>Gotowe</Btn></>}
    >
      {kind === 'banner' && !gif && !broken && <div className="setg"><Choice label="Co pokazać" options={KEEPS} value={whole} onPick={setWhole} /></div>}
      <div className="setg wp6-crop">
        {broken
          ? <p role="alert" className="wp6-no-text">Nie da się otworzyć tego pliku. Wybierz inny: JPG, PNG albo WebP.</p>
          : (
            <ReactCrop
              crop={whole ? ALL : part}
              onChange={(_, percent) => setPart(percent)}
              aspect={whole ? undefined : aspect}
              disabled={whole}
              circularCrop={kind === 'avatar'}
              minWidth={24}
              minHeight={kind === 'avatar' ? 24 : undefined}
              keepSelection
              ariaLabels={NAMES}
              renderSelectionAddon={() => kind === 'banner' && !whole && <><i className="wp6-tel" style={{ left: OFF_PHONE }} /><i className="wp6-tel" style={{ right: OFF_PHONE }} /></>}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a local file, there is nothing to optimise */}
              <img ref={img} src={src} alt="Wybrany obrazek" onLoad={(e) => begin(e.currentTarget)} onError={() => setBroken(true)} />
            </ReactCrop>
          )}
      </div>
      {kind === 'banner' && !whole && !broken && <p className="picn">Na telefonie widać część między kreskami.</p>}
    </Sheet>
  )
}
