'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { Btn, Tape } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { UserAvatar } from '@/components/UserAvatar'
import { useAppState } from '@/features/app-state/AppStateProvider'
import type { Welcome, WelcomeAnswer, YearReview } from '@/lib/apiTypes'
import { faceOf } from '@/lib/redesign/faces'
import { sfx } from '@/lib/redesign/sfx'
import { paintYear, YEAR_FOOT, yearFacts, type YearCard } from './paintYear'

const DISCORD = 'https://discord.gg/EeStgVSB4R'
const FILE = 'gorka-wrapped.png'
/** A phone under this height, in the layout's own pixels: 390 x 664 is what Safari leaves of an iPhone. */
const LOW = 760

const NEWS = [
  { icon: 'ic-pin', name: 'Nowy ekran Graj', note: 'Jeden tryb naraz i wielki przycisk' },
  { icon: 'ic-compass', name: 'Mapy od nowa', note: 'Plany pięter narysowane na czysto' },
  { icon: 'ic-star', name: 'Profile z motywami', note: 'Motywy, czcionki, tytuły i plecak' },
  { icon: 'ic-trophy', name: 'Wynik jako obrazek', note: 'Karta z Twoim profilem do wysłania' },
]

/**
 * The cards after the update, once per account. `due`: the page says that this account has not seen them. They are asked for once `ready`, and
 * until it is known whether there are any, `over` stays false, so nothing else jumps out in their place.
 */
export function useWelcome(due: boolean, ready: boolean): { welcome: Welcome | null; over: boolean; close: () => void } {
  const [welcome, setWelcome] = useState<Welcome | null>()
  useEffect(() => {
    if (!due || !ready || welcome !== undefined) return
    const stop = new AbortController()
    fetch('/api/welcome', { cache: 'no-store', signal: stop.signal })
      .then(async (r) => setWelcome(r.ok ? ((await r.json()) as WelcomeAnswer).welcome : null))
      .catch(() => {
        if (!stop.signal.aborted) setWelcome(null)
      })
    return () => stop.abort()
  }, [due, ready, welcome])
  const close = () => {
    setWelcome(null)
    void fetch('/api/welcome', { method: 'POST', keepalive: true }).catch(() => {})
  }
  return { welcome: (due && welcome) || null, over: !due || welcome === null, close }
}

type Step = 'discord' | 'year' | 'new'

/** Three steps, or two for somebody who did not play this year. The box is closed with a button, never by a tap beside it: it does not come back. */
export function WelcomeCards({ year, onClose }: { year: YearReview | null; onClose: () => void }) {
  const { phone, height } = useLayout()
  const [{ i, moved }, setAt] = useState({ i: 0, moved: false })
  const skip = () => {
    sfx.play('close')
    onClose()
  }
  const ref = useDialog(skip)

  const steps: Step[] = year ? ['discord', 'year', 'new'] : ['discord', 'new']
  const step = steps[i]
  const last = i === steps.length - 1
  const go = (to: number) => {
    if (!steps[to]) return
    sfx.play('next')
    setAt({ i: to, moved: true })
  }
  // each card is a new piece of paper, so the button that was under the finger is gone with the old one
  useEffect(() => {
    if (moved) ref.current?.querySelector<HTMLElement>('[data-next]')?.focus({ preventScroll: true })
  }, [i, moved, ref])
  const key = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!by || e.repeat) return
    e.preventDefault()
    go(i + by)
  }

  const { tag, words } = {
    discord: { tag: 'Nie graj sam', words: ['WBIJAJ NA', 'DISCORDA'] },
    year: { tag: `Górka Wrapped ${year?.year}`, words: [`${year?.year}`, 'ZA NAMI!'] },
    new: { tag: 'Poznaj nowy redesign!', words: ['NOWA', 'GÓRKA'] },
  }[step]
  const title = words.join(' ')
  const name = `${tag}: ${title}`
  // the two taller cards fit a low phone with their title in one line
  const lines = phone && height < LOW && step !== 'discord' ? [title] : words
  const seed = { discord: 0, year: 1, new: 2 }[step]
  return (
    <>
      <div className="shade" style={{ zIndex: 45, animation: 'none' }} />
      <div className="wel plwel">
        <div ref={ref} className="popw welw" role="dialog" aria-modal="true" aria-label={name} onKeyDown={key}>
          <p className="sr-only" role="status">{moved ? `Krok ${i + 1} z ${steps.length}. ${name}` : ''}</p>
          <span className="poptag"><Tape style={{ fontSize: 14, padding: '6px 14px 3px', whiteSpace: 'nowrap' }}>{tag}</Tape></span>
          <div key={step} className="popc">
            {step === 'discord' && (
              <div aria-hidden className="welart">
                <span className="spl splg" style={{ left: '50%', top: '50%', width: 190, height: 190, margin: '-95px 0 0 -95px' }} /><span className="ic i-chat" style={{ width: 92, height: 92, rotate: '-8deg' }} />
                <span className="rav av-1" style={{ left: '12%', top: 16 }} /><span className="rav av-2" style={{ right: '14%', top: 8 }} /><span className="rav av-5" style={{ right: '8%', bottom: 4 }} /><span className="rav av-3" style={{ left: '8%', bottom: 0 }} />
              </div>
            )}
            {lines.map((word, k) => <WordArt key={word} text={word} max={step === 'year' ? 50 : 58} width={phone ? 290 : 350} enter={`in-${seed % 2 ? 'b' : 'a'}`} delay={k * 150} seed={k * 3 + seed} />)}
            {step === 'discord' && (
              <>
                <p className="gtxt" style={{ textAlign: 'center' }}>Turnieje, ogłoszenia i nowości, zanim trafią do gry. Tam też zgłosisz błąd i podrzucisz pomysł.</p>
                <div className="welcta"><span className="btnw"><a className="btn cy" href={DISCORD} target="_blank" rel="noopener noreferrer">Dołącz na Discorda</a></span></div>
              </>
            )}
            {step === 'year' && year && <Year year={year} />}
            {step === 'new' && (
              <>
                <div className="lootl">{NEWS.map((x, k) => <div key={x.name} className="lr" style={{ animationDelay: `${150 + k * 110}ms` }}><span aria-hidden className="lri"><span className={`ic ${x.icon}`} /></span><span className="gg-grow"><b>{x.name}</b><small>{x.note}</small></span></div>)}</div>
                <div className="welcta"><Btn data-next onClick={onClose} style={{ minWidth: 200, minHeight: 54, fontSize: 20 }}>Zaczynamy!</Btn><Link className="lnk" href="/changelog" onClick={onClose}>Pełna lista zmian</Link></div>
              </>
            )}
            <div className="welnav">
              {i ? <button type="button" className="lnk" data-sfx="none" onClick={() => go(i - 1)}>Wstecz</button> : <button type="button" className="lnk" data-sfx="none" onClick={skip}>Pomiń</button>}
              <span className="pgd" role="img" aria-label={`Krok ${i + 1} z ${steps.length}`}>{steps.map((s, k) => <i key={s} className={k === i ? 'on' : ''} />)}</span>
              {last ? <span style={{ width: 70 }} /> : <button type="button" className="btn sm k" data-next data-sfx="none" onClick={() => go(i + 1)}>Dalej</button>}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

const canSend = () => {
  try {
    return navigator.canShare?.({ files: [new File([''], FILE, { type: 'image/png' })] }) ?? false
  } catch {
    return false
  }
}

function Year({ year }: { year: YearReview }) {
  const { phone } = useLayout()
  const player = usePlayer()
  const { level } = useAppState()
  const title = player?.cosmetics.title?.name
  const card = useMemo<YearCard>(() => ({
    year: year.year,
    name: player?.displayName ?? '',
    // a new season starts everybody on level 1, which says nothing about the year
    note: [title?.toUpperCase(), level > 1 && `LVL\u00a0${level}`].filter(Boolean).join(' · ') || `@${player?.username}`,
    face: faceOf(player?.avatarUrl, player?.username),
    rank: year.rank,
    facts: yearFacts(year),
  }), [year, player, title, level])

  // painted before anybody asks for it: a browser forgets the click while it waits for fonts and pictures
  const made = useRef<Promise<Blob>>(null)
  useEffect(() => {
    made.current = paintYear(card)
    made.current.catch(() => {})
  }, [card])

  async function share() {
    const picture = made.current ?? paintYear(card)
    try {
      if (phone && canSend()) return await navigator.share({ files: [new File([await picture], FILE, { type: 'image/png' })] })
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })])
      say('Obrazek skopiowany. Wklej go, gdzie chcesz.', { sound: 'photo' })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      await save(picture)
    }
  }

  const { facts, name, note, rank } = card
  // every letter of this font is as wide as the next, so a long nick can be made to fit without measuring it
  const size = Math.max(17, Math.min(30, Math.floor((phone ? 226 : 470) / name.length)))
  return (
    <>
      <div className="wr" role="img" aria-label={`Twoje podsumowanie ${year.year}: miejsce ${rank} w szkole, ${facts.map((f) => (f.name === 'ulubione piętro' ? `${f.name} ${f.value}` : `${f.value} ${f.name}`)).join(', ')}`}>
        <span className="wrgrid" />
        <span className="y y-cd" style={{ right: -20, top: -18, width: 78, height: 78 }} />
        <span className="y y-star" style={{ left: -12, bottom: 34, width: 46, height: 46 }} />
        <b className="wrh">GÓRKA WRAPPED<i>{year.year}</i></b>
        <span className="wrme">
          <span className="fav"><UserAvatar avatarUrl={player?.avatarUrl} username={player?.username ?? ''} size={44} frameEffect={player?.cosmetics.frameEffect} /></span>
          <span className="wrid"><b style={{ fontSize: size }}>{name}</b><em>{note}</em></span>
          <span className="wrbig"><small>miejsce w szkole</small><b>#{rank}</b></span>
        </span>
        <span className="wrstats">{facts.map((f) => <span key={f.name}><b>{f.value}</b><small>{f.name}</small></span>)}</span>
        <span className="wrfoot">{YEAR_FOOT}</span>
      </div>
      <div className="welcta"><Btn tone="y" data-sfx="none" onClick={() => void share()}>Udostępnij obrazek</Btn></div>
    </>
  )
}

/** Where a browser can neither send a picture nor copy it. */
async function save(picture: Promise<Blob>) {
  try {
    const url = URL.createObjectURL(await picture)
    Object.assign(document.createElement('a'), { href: url, download: FILE }).click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    say('Tu nie da się skopiować obrazka, więc masz go jako plik.')
  } catch {
    say('Nie udało się narysować obrazka. Spróbuj w innej przeglądarce.', { bad: true })
  }
}
