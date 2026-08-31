'use client'

import { useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGCurrencyIcon, GGEmptyState } from '@/components/gg'
import { TH, TAPE, META_LINE, MICRO_BTN, FIELD, CTA_LIME, CTA_YELLOW } from './styleTokens'
import StatCard from './StatCard'
import type { AdminCode } from './types'

/** The 'Kody' tab: totals, code generation, manual add, and the searchable code list. */
export default function CodesTab({
  codes,
  setCodes,
  codesLoading,
}: {
  codes: AdminCode[]
  setCodes: Dispatch<SetStateAction<AdminCode[]>>
  codesLoading: boolean
}) {
  const [genCount, setGenCount] = useState('5')
  const [genCoins, setGenCoins] = useState('100')
  const [genGems, setGenGems] = useState('0')
  const [generating, setGenerating] = useState(false)
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([])
  const [manualCode, setManualCode] = useState('')
  const [manualType, setManualType] = useState<'one_time' | 'permanent'>('one_time')
  const [manualCoins, setManualCoins] = useState('0')
  const [manualGems, setManualGems] = useState('0')
  const [addingCode, setAddingCode] = useState(false)
  const [codeSearch, setCodeSearch] = useState('')

  async function handleGenerateCodes() {
    const count = parseInt(genCount)
    const coins = parseInt(genCoins) || 0
    const gems = parseInt(genGems) || 0
    if (!count || count < 1) return
    setGenerating(true)
    try {
      const res = await fetch('/api/admin/codes/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count, coins, gems }),
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error ?? 'Błąd'); return }
      setGeneratedCodes(data.codes)
      const fresh = await fetch('/api/admin/codes').then((r) => r.json())
      setCodes(fresh)
      toast.success(`Wygenerowano ${data.codes.length} kodów`)
    } catch { toast.error('Błąd połączenia') }
    finally { setGenerating(false) }
  }

  async function handleAddCode() {
    const coins = parseInt(manualCoins) || 0
    const gems = parseInt(manualGems) || 0
    setAddingCode(true)
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: manualCode || undefined, type: manualType, coins, gems }),
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error ?? 'Błąd'); return }
      setCodes((prev) => [data, ...prev])
      setManualCode('')
      setManualCoins('0')
      setManualGems('0')
      toast.success(`Dodano kod: ${data.code}`)
    } catch { toast.error('Błąd połączenia') }
    finally { setAddingCode(false) }
  }

  async function handleDeactivateCode(id: number) {
    try {
      const res = await fetch(`/api/admin/codes/${id}`, { method: 'DELETE' })
      if (!res.ok) { toast.error('Nie udało się dezaktywować'); return }
      setCodes((prev) => prev.map((c) => c.id === id ? { ...c, isActive: false } : c))
      toast.success('Kod dezaktywowany')
    } catch { toast.error('Błąd połączenia') }
  }

  return (
    <>
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard tilt={-0.5} icon={<GGIcon group="object" name="key" size={22} />} label="Wszystkich" value={codes.length} />
        <StatCard tilt={0.5} icon={<GGIcon group="fun" name="hourglass" size={22} />} label="Jednorazowe aktywne" value={codes.filter((c) => c.type === 'one_time' && c.isActive).length} accent="var(--gg-yellow)" />
        <StatCard tilt={-0.4} icon={<GGIcon group="fun" name="treasure-chest" size={22} />} label="Stałe aktywne" value={codes.filter((c) => c.type === 'permanent' && c.isActive).length} accent="var(--gg-purple)" />
      </div>

      {/* Generate one-time codes */}
      <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">GENERUJ KODY JEDNORAZOWE</span>
        </div>
        <div className="space-y-3.5 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-[120px] flex-1 flex-col gap-1.5">
              <span className="gg-meta">ILE KODÓW</span>
              <input type="number" min={1} max={100} value={genCount} onChange={(e) => setGenCount(e.target.value)} placeholder="5" className={FIELD} />
            </label>
            <label className="flex min-w-[120px] flex-1 flex-col gap-1.5">
              <span className="gg-meta">MONETY</span>
              <input type="number" min={0} value={genCoins} onChange={(e) => setGenCoins(e.target.value)} placeholder="100" className={FIELD} />
            </label>
            <label className="flex min-w-[120px] flex-1 flex-col gap-1.5">
              <span className="gg-meta">GEMY</span>
              <input type="number" min={0} value={genGems} onChange={(e) => setGenGems(e.target.value)} placeholder="0" className={FIELD} />
            </label>
            <button type="button" onClick={handleGenerateCodes} disabled={generating} className={CTA_LIME}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Generuj
            </button>
          </div>
          {generatedCodes.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-3">
                <span className="gg-meta">
                  WYGENEROWANO <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{generatedCodes.length}</span> KODÓW
                </span>
                <button type="button" onClick={() => navigator.clipboard.writeText(generatedCodes.join('\n'))} className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                  Kopiuj wszystkie
                </button>
              </div>
              <div className="gg-graph-lite flex max-h-40 flex-wrap gap-1.5 overflow-y-auto border-[3px] border-[var(--gg-edge)] p-3">
                {generatedCodes.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => navigator.clipboard.writeText(c)}
                    title="Kliknij, aby skopiować"
                    className="cursor-pointer select-all border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-2 py-1 font-mono text-[11px] font-bold tracking-[2px] text-white shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add single code manually */}
      <div className="gg-surface rotate-[0.3deg] overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">DODAJ KOD RĘCZNIE</span>
        </div>
        <div className="space-y-3.5 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">KOD (PUSTE = AUTO)</span>
              <input value={manualCode} onChange={(e) => setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="AB3CK" maxLength={16} className={`${FIELD} font-bold tracking-[2px]`} />
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="gg-meta">TYP</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setManualType('one_time')} aria-pressed={manualType === 'one_time'} className={`${MICRO_BTN} flex-1 justify-center px-2 py-2.5 ${manualType === 'one_time' ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                  Jednorazowy
                </button>
                <button type="button" onClick={() => setManualType('permanent')} aria-pressed={manualType === 'permanent'} className={`${MICRO_BTN} flex-1 justify-center px-2 py-2.5 ${manualType === 'permanent' ? 'bg-[var(--gg-purple)] text-white' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                  Stały
                </button>
              </div>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">MONETY</span>
              <input type="number" min={0} value={manualCoins} onChange={(e) => setManualCoins(e.target.value)} placeholder="0" className={FIELD} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">GEMY</span>
              <input type="number" min={0} value={manualGems} onChange={(e) => setManualGems(e.target.value)} placeholder="0" className={FIELD} />
            </label>
          </div>
          <button type="button" onClick={handleAddCode} disabled={addingCode} className={CTA_YELLOW}>
            {addingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Dodaj kod
          </button>
        </div>
      </div>

      {/* Code list */}
      <div className="gg-surface overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">LISTA KODÓW</span>
          <input
            value={codeSearch}
            onChange={(e) => setCodeSearch(e.target.value)}
            placeholder="SZUKAJ KODU…"
            className="w-[180px] border-[3px] border-dashed border-[#5E4F7C] bg-transparent px-2.5 py-1 font-mono text-[10px] font-bold tracking-[1px] text-white outline-none placeholder:text-[#9587AE] focus:border-solid focus:border-[var(--gg-pink)]"
          />
        </div>
        {codesLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-[var(--gg-pink)]" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px]">
              <thead>
                <tr className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)]">
                  <th className={`px-4 py-2 text-left ${TH}`}>Kod</th>
                  <th className={`px-4 py-2 text-left ${TH}`}>Typ</th>
                  <th className={`px-4 py-2 text-left ${TH}`}>Nagroda</th>
                  <th className={`px-4 py-2 text-left ${TH}`}>Status</th>
                  <th className={`px-4 py-2 text-left ${TH}`}>Użycia</th>
                  <th className={`px-4 py-2 ${TH}`}><span className="sr-only">Akcje</span></th>
                </tr>
              </thead>
              <tbody>
                {codes
                  .filter((c) => !codeSearch || c.code.includes(codeSearch.toUpperCase()))
                  .map((c) => (
                  <tr key={c.id} className="border-b-2 border-dashed border-[var(--gg-rule)] transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]">
                    <td className="px-4 py-2.5 font-mono text-[12px] font-bold tracking-[2px] text-[var(--gg-ink)]">{c.code}</td>
                    <td className="px-4 py-2.5">
                      <span className={`${TAPE} ${c.type === 'one_time' ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-purple)] text-white'}`}>
                        {c.type === 'one_time' ? 'Jednorazowy' : 'Stały'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="flex flex-wrap items-center gap-1.5">
                        {c.coins > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <GGCurrencyIcon kind="coins" size={13} />
                            <span className="font-num text-[14px] text-[var(--gg-yellow)] tabular-nums">{c.coins}</span>
                          </span>
                        )}
                        {c.gems > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <GGCurrencyIcon kind="gems" size={13} />
                            <span className="font-num text-[14px] text-[var(--gg-cyan)] tabular-nums">{c.gems}</span>
                          </span>
                        )}
                        {c.coins === 0 && c.gems === 0 && <span className="gg-meta">—</span>}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`${TAPE} ${c.isActive ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                        {c.isActive ? 'Aktywny' : 'Nieaktywny'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-num text-[14px] text-[var(--gg-ink)] tabular-nums">{c._count.redemptions}</span>
                      {c.type === 'one_time' && c.redemptions[0] && (
                        <span className={`ml-1.5 ${META_LINE}`}>({c.redemptions[0].user.username})</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeactivateCode(c.id)}
                        title="Dezaktywuj kod"
                        className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                      >
                        <GGIcon group="fun" name="cross" size={18} alt="Dezaktywuj kod" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {codes.filter((c) => !codeSearch || c.code.includes(codeSearch.toUpperCase())).length === 0 && (
              <GGEmptyState
                className="py-11"
                icon={<GGIcon group="object" name="key" size={42} className="opacity-60" />}
                title="brak kodów"
                hint="WYGENERUJ PIERWSZĄ PACZKĘ"
              />
            )}
          </div>
        )}
      </div>
    </>
  )
}
