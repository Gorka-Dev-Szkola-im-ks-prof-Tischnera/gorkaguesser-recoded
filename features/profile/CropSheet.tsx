'use client'

import { useRef, useState, type SyntheticEvent } from 'react'
import ReactCrop, { centerCrop, makeAspectCrop, type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { Btn, Sheet } from '@/components/redesign/ui'
import { cut, isGif, type CutPicture, type PictureKind } from './pictures'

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
 * Which part of the chosen file is used. An avatar is a circle. A cover may have any shape, what is in view is then set by dragging it,
 * but a GIF is always cut 4 : 1, because the server makes it that size.
 */
export function CropSheet({ kind, file, src, onDone, onClose }: {
  kind: PictureKind
  file: File
  /** object URL of `file` */
  src: string
  onDone: (picture: CutPicture) => void
  onClose: () => void
}) {
  const img = useRef<HTMLImageElement>(null)
  const [part, setPart] = useState<PercentCrop>()
  const [broken, setBroken] = useState(false)
  const [busy, setBusy] = useState(false)
  const gif = isGif(file)
  const aspect = kind === 'avatar' ? 1 : gif ? 4 : undefined

  const begin = (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget
    setPart(aspect ? centerCrop(makeAspectCrop({ unit: '%', width: kind === 'avatar' ? 80 : 100 }, aspect, w, h), w, h) : { unit: '%', x: 0, y: 0, width: 100, height: 100 })
  }
  const done = async () => {
    if (!img.current || !part?.width || !part.height) return
    setBusy(true)
    const picture = await cut(kind, file, img.current, part)
    setBusy(false)
    if (picture) onDone(picture)
    else setBroken(true)
  }

  return (
    <Sheet
      name={kind === 'avatar' ? 'Przytnij zdjęcie' : 'Przytnij obrazek'}
      note={gif ? 'GIF przytnie się razem z animacją' : 'Przesuń zaznaczenie albo złap je za róg'}
      width={720}
      onClose={onClose}
      footer={<><Btn tone="c" small className="wp6-ink" onClick={onClose}>Anuluj</Btn><Btn tone="y" off={busy || broken || !part?.width} onClick={() => void done()}>Gotowe</Btn></>}
    >
      <div className="setg wp6-crop">
        {broken
          ? <p role="alert" className="wp6-no-text">Nie da się otworzyć tego pliku. Wybierz inny: JPG, PNG albo WebP.</p>
          : (
            <ReactCrop crop={part} onChange={(_, percent) => setPart(percent)} aspect={aspect} circularCrop={kind === 'avatar'} minWidth={24} minHeight={24} keepSelection ariaLabels={NAMES}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a local file, there is nothing to optimise */}
              <img ref={img} src={src} alt="Wybrany obrazek" onLoad={begin} onError={() => setBroken(true)} />
            </ReactCrop>
          )}
      </div>
    </Sheet>
  )
}
