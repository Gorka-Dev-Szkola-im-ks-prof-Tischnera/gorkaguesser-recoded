'use client'

import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGCurrencyIcon } from '@/components/gg'
import { SKETCH_BTN, CTA_LIME, CTA_PINK } from './styleTokens'
import StepUpField, { EMPTY_STEP_UP, type StepUpValue } from './StepUpField'
import { STEP_UP_PHRASES } from './stepUpPhrases'

/** The 'Sezon' tab: export-ZIP, import-players, and the season-reset risk zone. */
export default function SeasonTab() {
  const [exportingZip, setExportingZip] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importRestoreCoins, setImportRestoreCoins] = useState(false)
  const [importRestoreGems, setImportRestoreGems] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ updated: number; skipped: number; total: number; errors: string[] } | null>(null)
  const importFileRef = useRef<HTMLInputElement>(null)
  const [resettingSeason, setResettingSeason] = useState(false)
  // The reset is a step-up action: the route checks the admin's own password,
  // or for a GorkaAPI-only account a fresh login plus a typed phrase.
  const [stepUp, setStepUp] = useState<StepUpValue>(EMPTY_STEP_UP)
  const [resetError, setResetError] = useState<string | null>(null)
  const onStepUp = useCallback((v: StepUpValue) => { setStepUp(v); setResetError(null) }, [])
  const [lastSeasonReset, setLastSeasonReset] = useState<{ closedName: string; newName: string; snapshotCount: number } | null>(null)

  async function handleExportZip() {
    setExportingZip(true)
    try {
      const res = await fetch('/api/admin/season-export')
      if (!res.ok) { toast.error('Błąd eksportu'); return }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const cd = res.headers.get('Content-Disposition') ?? ''
      const match = cd.match(/filename="([^"]+)"/)
      a.href = url
      a.download = match?.[1] ?? 'gorkaguesser-backup.zip'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Plik ZIP pobrany')
    } catch { toast.error('Błąd połączenia') }
    finally { setExportingZip(false) }
  }

  async function handleSeasonReset(e: React.FormEvent) {
    e.preventDefault()
    if (!stepUp.ready) { setResetError('Najpierw potwierdź reset powyżej.'); return }
    if (!confirm('Na pewno? Ta operacja jest nieodwracalna i wyzeruje wyniki sezonu wszystkich graczy.')) return
    setResettingSeason(true)
    setResetError(null)
    try {
      const res = await fetch('/api/admin/season-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true, password: stepUp.password, phrase: stepUp.phrase }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        const closedName = typeof j.closedName === 'string' ? j.closedName : `Sezon ${j.closedSeason}`
        const newName = typeof j.newName === 'string' ? j.newName : `Sezon ${j.newSeason}`
        toast.success(`${closedName} zakończony. ${newName} rozpoczęty.`)
        setLastSeasonReset({ closedName, newName, snapshotCount: Number(j.snapshotCount) || 0 })
        setStepUp(EMPTY_STEP_UP)
      } else {
        const msg = typeof j.error === 'string' ? j.error : 'Błąd resetu sezonu'
        setResetError(msg)
        toast.error(msg)
      }
    } catch {
      setResetError('Błąd połączenia')
      toast.error('Błąd połączenia')
    } finally {
      setResettingSeason(false)
    }
  }

  async function handleImportPlayers(e: React.FormEvent) {
    e.preventDefault()
    if (!importFile) { toast.error('Wybierz plik players.json'); return }
    setImporting(true)
    setImportResult(null)
    try {
      const text = await importFile.text()
      let parsed: { players?: unknown }
      try { parsed = JSON.parse(text) } catch { toast.error('Nieprawidłowy plik JSON'); return }
      const players = Array.isArray(parsed) ? parsed : (parsed.players ?? [])
      if (!Array.isArray(players) || players.length === 0) { toast.error('Brak graczy w pliku'); return }
      const res = await fetch('/api/admin/import-players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ players, restoreCoins: importRestoreCoins, restoreGems: importRestoreGems }),
      })
      const j = await res.json()
      if (res.ok) {
        setImportResult(j)
        toast.success(`Zaimportowano ${j.updated} graczy (pominięto ${j.skipped})`)
      } else {
        toast.error(j.error ?? 'Błąd importu')
      }
    } catch { toast.error('Błąd przetwarzania pliku') }
    finally { setImporting(false) }
  }

  return (
    <>
      {/* Export card */}
      <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">EKSPORT SEZONU (ZIP)</span>
        </div>
        <div className="space-y-3.5 p-4">
          <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
            Pobiera archiwum ZIP z danymi wszystkich graczy i historią sezonów.
            Zawiera plik <code className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1 font-mono text-[11px] text-[var(--gg-ink)]">players.json</code> do późniejszego importu
            oraz wyniki każdego zakończonego sezonu.
          </p>
          <button
            type="button"
            disabled={exportingZip}
            onClick={handleExportZip}
            className={SKETCH_BTN}
          >
            {exportingZip ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="ui" name="arrow-down" size={14} />}
            Pobierz kopię zapasową (.zip)
          </button>
        </div>
      </div>

      {/* Import card */}
      <div className="gg-surface rotate-[0.4deg] overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">IMPORT GRACZY</span>
        </div>
        <div className="space-y-4 p-4">
          <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
            Przywraca statystyki graczy z pliku <code className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1 font-mono text-[11px] text-[var(--gg-ink)]">players.json</code> pobranego
            wcześniej jako ZIP. Gracze są dopasowywani po nazwie użytkownika, konta, których nie ma w bazie, są pomijane.
          </p>
          <form onSubmit={handleImportPlayers} className="space-y-3.5">
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">PLIK PLAYERS.JSON</span>
              <input
                ref={importFileRef}
                type="file"
                accept=".json,application/json"
                required
                onChange={(e) => { setImportFile(e.target.files?.[0] ?? null); setImportResult(null) }}
                className="block w-full cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] p-2.5 font-mono text-[11px] text-[var(--gg-muted)] file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1 file:font-mono file:text-[11px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]"
              />
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={importRestoreCoins}
                  onChange={(e) => setImportRestoreCoins(e.target.checked)}
                  className="h-4 w-4 accent-[var(--gg-yellow)]"
                />
                <GGCurrencyIcon kind="coins" size={14} />
                <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Przywróć monety</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={importRestoreGems}
                  onChange={(e) => setImportRestoreGems(e.target.checked)}
                  className="h-4 w-4 accent-[var(--gg-cyan)]"
                />
                <GGCurrencyIcon kind="gems" size={14} />
                <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Przywróć gemy</span>
              </label>
            </div>
            <p className="border-l-[3px] border-[var(--gg-cyan)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">
              Zawsze przywracane: poziom, XP, wynik, liczba gier, wygrane, trofea.<br />
              Monety i gemy domyślnie pominięte (zaznacz powyżej jeśli chcesz je też przywrócić).
            </p>
            <button
              type="submit"
              disabled={importing || !importFile}
              className={CTA_LIME}
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="ui" name="arrow-up" size={16} />}
              Importuj graczy
            </button>
          </form>
          {importResult && (
            <div className="gg-graph-lite space-y-1.5 border-[3px] border-[var(--gg-edge)] p-3.5">
              <span className="gg-meta">WYNIK IMPORTU</span>
              <p className="font-ui text-[13px] text-[var(--gg-muted)]">
                Zaktualizowano: <span className="font-num text-[16px] text-[var(--gg-lime)] tabular-nums">{importResult.updated}</span>
              </p>
              <p className="font-ui text-[13px] text-[var(--gg-muted)]">
                Pominięto (nie znaleziono): <span className="font-num text-[16px] text-[var(--gg-ink)] tabular-nums">{importResult.skipped}</span>
              </p>
              <span className="gg-meta">PLIK ZAWIERAŁ {importResult.total} REKORDÓW</span>
              {importResult.errors.length > 0 && (
                <div className="mt-2 space-y-0.5 border-t-2 border-dashed border-[var(--gg-rule)] pt-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-pink)]">BŁĘDY ({importResult.errors.length})</span>
                  {importResult.errors.map((e, i) => (
                    <p key={i} className="font-mono text-[11px] text-[var(--gg-pink)]">{e}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Season reset card — the design's risk zone */}
      <div className="gg-surface -rotate-[0.4deg] overflow-hidden lg:col-span-2" style={{ borderColor: 'var(--gg-pink)' }}>
        <div className="flex items-center justify-between gap-2.5 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4.5 py-3">
          <span className="font-num text-[13px] tracking-[2px] text-white">STREFA RYZYKA · RESET SEZONU</span>
        </div>
        <div className="space-y-4 p-4">
          <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
            Zamyka aktualny sezon, zapisuje top 100 graczy w historii i zeruje wyniki,
            liczniki gier i wygrane. Kolejny zaplanowany sezon startuje od razu. Poziomy
            konta, doświadczenie, monety, klejnoty, kosmetyki i odebrane nagrody zostają,
            a punkty karnetu liczą się od zera w nowym sezonie.
          </p>
          <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
            Zmiana sezonu: nowy sezon zaczyna się sam w dniu startu (nazwa, karnet, sklep),
            ale ranking nie zamyka się sam. Tego dnia wykonaj reset tutaj: zapisze wyniki
            poprzedniego sezonu w historii i wyzeruje tablicę.
          </p>
          <p className="border-l-[3px] border-[var(--gg-yellow)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">
            Zalecane: najpierw pobierz kopię zapasową ZIP powyżej, a dopiero potem wykonaj reset.
          </p>
          <form onSubmit={handleSeasonReset} className="space-y-3.5">
            <StepUpField
              phrase={STEP_UP_PHRASES.seasonReset}
              value={stepUp}
              onChange={onStepUp}
              invalid={!!resetError}
              errorId="season-reset-error"
            />
            {resetError && (
              <p id="season-reset-error" role="alert" className="font-ui text-[12px] font-bold text-[var(--gg-pink)]">
                {resetError}
              </p>
            )}
            <button
              type="submit"
              disabled={resettingSeason || !stepUp.ready}
              className={CTA_PINK}
              style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
            >
              {resettingSeason && <Loader2 className="h-4 w-4 animate-spin" />}
              Zakończ sezon teraz
            </button>
          </form>
          {lastSeasonReset && (
            <p className="gg-meta">
              OSTATNI RESET: {lastSeasonReset.closedName.toUpperCase()} → {lastSeasonReset.newName.toUpperCase()}
              {' '}· <span className="font-num text-[15px] text-[var(--gg-ink)] tabular-nums">{lastSeasonReset.snapshotCount}</span> GRACZY W HISTORII
            </p>
          )}
        </div>
      </div>
    </>
  )
}
