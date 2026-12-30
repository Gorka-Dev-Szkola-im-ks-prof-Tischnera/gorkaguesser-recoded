'use client'

/* eslint-disable @next/next/no-img-element -- a picture made in this browser a moment ago */
import { useEffect, useState } from 'react'
import { Btn } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'
import { say } from '@/components/redesign/app/say'
import { sfx } from '@/lib/redesign/sfx'
import { paintCard, type CardData } from './paintCard'

const FILE = 'gorkaguesser-wynik.png'
const COPIED_MS = 2600

/** What was painted last, so the click that copies it need not wait for fonts and pictures: browsers forget a click after a moment. */
let last: { key: string; made: Promise<Blob> } | null = null

export function makeCard(data: CardData): Promise<Blob> {
  const key = JSON.stringify(data)
  if (last?.key !== key) last = { key, made: paintCard(data) }
  return last.made
}

/** Resolves false where a browser cannot put a picture into the clipboard. Call it straight from the click. */
export async function copyCard(data: CardData): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': makeCard(data) })])
    return true
  } catch {
    return false
  }
}

const canSend = () => {
  try {
    return navigator.canShare?.({ files: [new File([''], FILE, { type: 'image/png' })] }) ?? false
  } catch {
    return false
  }
}

/** The picture of the result, ready to be pasted into a chat. `opened` is the copy that the button on the summary has started. */
export function ShareCard({ data, opened, words, onOther, onClose }: {
  data: CardData
  opened: Promise<boolean>
  /** goes along with the file: the score, and the way to the player */
  words: string
  /** another line in the bubble */
  onOther: () => void
  onClose: () => void
}) {
  const ref = useDialog(onClose)
  const [picture, setPicture] = useState<{ url: string; of: CardData } | null>(null)
  const [state, setState] = useState<'idle' | 'copied' | 'cannot'>('idle')
  const [sendable] = useState(canSend)

  useEffect(() => {
    let url = ''
    let on = true
    makeCard(data).then((blob) => {
      if (!on) return
      url = URL.createObjectURL(blob)
      setPicture({ url, of: data })
    }, () => on && say('Nie udało się narysować karty. Spróbuj innej przeglądarki.', { bad: true, id: 'card' }))
    return () => {
      on = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [data])

  function heard(copied: boolean) {
    setState(copied ? 'copied' : 'cannot')
    if (copied) sfx.play('copy')
  }
  useEffect(() => {
    let on = true
    void opened.then((copied) => on && heard(copied))
    return () => {
      on = false
    }
  }, [opened])
  useEffect(() => {
    if (state !== 'copied') return
    const t = window.setTimeout(() => setState('idle'), COPIED_MS)
    return () => window.clearTimeout(t)
  }, [state])

  async function send() {
    try {
      await navigator.share({ files: [new File([await makeCard(data)], FILE, { type: 'image/png' })], text: words })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) say('Tu nie da się wysłać obrazka. Zapisz go i wyślij sam.', { bad: true })
    }
  }

  const label = `Karta wyniku: ${data.total} z ${data.max} punktów, ocena ${data.grade.grade}. Dymek: ${data.line}`
  return (
    <>
      <div className="shade" onClick={onClose} style={{ zIndex: 71 }} />
      <div ref={ref} className="sharebox" role="dialog" aria-modal="true" aria-label="Karta wyniku">
        <div className="sharein">
          <div className="wp2-shareh"><span className="stks"><h2 className="tp">Karta wyniku</h2></span><button type="button" className="flr sm k" aria-label="Zamknij" onClick={onClose}>X</button></div>
          {picture ? <img className="cardcv" src={picture.url} alt={label} /> : <div className="cardcv" role="img" aria-label="Rysuję kartę" />}
          <div className="sharebtns">
            <Btn data-sfx="none" onClick={() => void copyCard(data).then((ok) => {
              heard(ok)
              if (!ok) say('Tu nie da się skopiować obrazka. Zapisz go jako plik.', { bad: true })
            })}>{state === 'copied' ? 'Skopiowano!' : 'Kopiuj obrazek'}</Btn>
            <Btn tone="c" small onClick={onOther}>Inny tekst</Btn>
          </div>
          <p className="sharenote" role="status">{state === 'copied' ? 'Obrazek jest w schowku. Wklej go na Discordzie albo w wiadomości.' : state === 'cannot' ? 'Ta przeglądarka nie kopiuje obrazków. Zapisz kartę jako plik.' : 'Tekst w dymku zależy od oceny. Zmień go i skopiuj kartę jeszcze raz.'}</p>
          <div className="wp2-sharel">
            {picture && <a className="lnk" href={picture.url} download={FILE}>Zapisz jako plik</a>}
            {sendable && <button type="button" className="lnk" onClick={() => void send()}>Wyślij dalej</button>}
          </div>
        </div>
      </div>
    </>
  )
}
