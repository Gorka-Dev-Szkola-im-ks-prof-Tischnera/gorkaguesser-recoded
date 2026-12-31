'use client'

import { useState } from 'react'
import { Ask, Check, Note, type NoteText } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { count, many } from './words'

interface Imported {
  updated: number
  skipped: number
  /** Updated without level, pass and season ranking: the copy is from another season. */
  otherSeason: number
  total: number
  errors: string[]
}

/** A copy of everybody's numbers as a file, and putting such a copy back. */
export function SeasonBackup() {
  return (
    <div className="two wp13-halves">
      <Download />
      <Import />
    </div>
  )
}

function Download() {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<NoteText>(null)

  const download = async () => {
    setBusy(true)
    setNote(null)
    try {
      const res = await fetch('/api/admin/season-export', { cache: 'no-store' })
      if (!res.ok || !res.headers.get('content-type')?.includes('zip')) throw new Error('refused')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await res.blob())
      link.download = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'gorkaguesser-backup.zip'
      link.click()
      URL.revokeObjectURL(link.href)
      setNote({ text: 'Kopia pobrana. Są w niej maile graczy, więc nie wysyłaj jej nikomu.' })
    } catch {
      setNote({ text: 'Nie udało się zrobić kopii. Spróbuj jeszcze raz.', bad: true })
    }
    setBusy(false)
  }

  return (
    <div className="panel">
      <div className="h2">Kopia przed resetem</div>
      <p>Plik ZIP z liczbami i walutą każdego gracza (players.json) oraz rankingami sezonów. Pobierz go, zanim zakończysz sezon.</p>
      <div className="row2 wp13-gap"><button type="button" className="b g" disabled={busy} onClick={download}>{busy ? 'Robię kopię…' : 'Pobierz kopię (.zip)'}</button></div>
      <Note note={note} />
    </div>
  )
}

/** The players of a chosen file, or why there are none. */
async function playersIn(file: File): Promise<unknown[] | string> {
  try {
    const all: unknown = JSON.parse(await file.text())
    const list = Array.isArray(all) ? all : (all as { players?: unknown } | null)?.players
    return Array.isArray(list) && list.length ? list : 'W tym pliku nie ma graczy. Rozpakuj ZIP i wybierz players.json.'
  } catch {
    return 'To nie jest plik players.json z kopii. Rozpakuj ZIP i wybierz właśnie ten.'
  }
}

function Import() {
  const { busy, note, setNote, run } = useDo()
  const [file, setFile] = useState<{ name: string; players: unknown[] } | null>(null)
  const [restore, setRestore] = useState({ restoreCoins: false, restoreGems: false })
  const [failed, setFailed] = useState<string[]>([])
  const [asking, setAsking] = useState(false)

  const choose = async (picked: File | undefined) => {
    setFailed([])
    setNote(null)
    setFile(null)
    setAsking(false)
    if (!picked) return
    const players = await playersIn(picked)
    if (typeof players === 'string') setNote({ text: players, bad: true })
    else setFile({ name: picked.name, players })
  }
  const put = async () => {
    if (!file) return
    const done = await run('import', () => send<Imported>('/api/admin/import-players', 'POST', { players: file.players, ...restore }), (r) =>
      `Przywrócono ${count(r.updated)} z ${count(r.total)}. Pominięto, bo nie ma takiego konta: ${count(r.skipped)}.${r.otherSeason ? ` Bez poziomu, karnetu i rankingu, bo kopia jest z innego sezonu: ${count(r.otherSeason)}.` : ''}`)
    setAsking(false)
    if (!done) return
    setFailed(done.errors)
    setFile(null)
  }

  return (
    <div className="panel">
      <div className="h2">Import graczy</div>
      <p>Przywraca z players.json wyniki, gry, wygrane i trofea z dnia kopii. Szuka po nicku. Poziom, karnet i ranking sezonu wracają tylko z kopii zrobionej w tym samym sezonie.</p>
      <label className={`drop wp13-gap ${file ? 'got' : ''}`}>
        <input type="file" className="sr-only" accept=".json,application/json" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }} />
        <span>{file ? file.name : 'Wybierz players.json'}<small>{file ? many(file.players.length, 'gracz w pliku', 'graczy w pliku', 'graczy w pliku') : 'z rozpakowanej kopii'}</small></span>
      </label>
      <div className="row2 wp13-gap">
        <Check name="Przywróć też monety" on={restore.restoreCoins} onFlip={(restoreCoins) => setRestore({ ...restore, restoreCoins })} />
        <Check name="Przywróć też klejnoty" on={restore.restoreGems} onFlip={(restoreGems) => setRestore({ ...restore, restoreGems })} />
      </div>
      {asking && file ? (
        <Ask
          text={<>Nadpisać liczby {many(file.players.length, 'gracza', 'graczy', 'graczy')} tymi z pliku <b>{file.name}</b>? Tego, co mają teraz, nie da się odzyskać bez nowszej kopii.</>}
          yes={busy ? 'Importuję…' : 'Tak, nadpisz'} busy={busy !== null} onYes={put} onNo={() => setAsking(false)}
        />
      ) : <div className="row2 wp13-gap"><button type="button" className="b" disabled={!file} onClick={() => setAsking(true)}>Importuj graczy</button></div>}
      <Note note={note} />
      {failed.length > 0 && <ul className="chk" aria-label="Błędy importu">{failed.map((line) => <li key={line}>{line}</li>)}</ul>}
    </div>
  )
}
