'use client'

import { useState } from 'react'
import { validateTitleName } from '@/components/tags/tagStyles'
import { kindOf, RARITIES, RARITY_NAME, rarityOf } from '@/features/shop/shopCatalog'
import { CosmeticSale } from './CosmeticSale'
import { CATEGORIES, EFFECTS, FROM_CODE, ITEM_TYPES } from './cosmeticWords'
import type { PanelCosmetic } from './load/cosmetics'
import { Check, Dialog, Field, Note, Segs } from './parts'
import { PicturePick } from './PicturePick'
import { send } from './send'
import { useDo } from './useDo'
import { fromLocalInput, toLocalInput } from './when'

const CURRENCIES = [{ id: 'coins', name: 'Monety' }, { id: 'gems', name: 'Klejnoty' }]

interface Draft {
  name: string
  description: string
  icon: string
  category: string
  itemType: string
  rarity: string
  price: string
  currency: string
  titleEffect: string
  particleColor: string
  isActive: boolean
  isPermanent: boolean
  isDailyFree: boolean
  isLimitedEdition: boolean
  /** as <input type="datetime-local"> holds it */
  limitedUntil: string
  keepAfterSeason: boolean
}

const EMPTY: Draft = {
  name: '', description: '', icon: '📦', category: 'avatar_frame', itemType: 'cosmetic', rarity: 'common', price: '100', currency: 'coins', titleEffect: '', particleColor: '',
  isActive: true, isPermanent: false, isDailyFree: false, isLimitedEdition: false, limitedUntil: '', keepAfterSeason: false,
}

const draftOf = (item: PanelCosmetic): Draft => ({
  ...item, price: String(item.price), rarity: rarityOf(item), titleEffect: item.titleEffect ?? '', particleColor: item.particleColor ?? '',
  limitedUntil: item.limitedUntil ? toLocalInput(item.limitedUntil) : '',
})

/** What is missing or wrong, in the order of the fields. */
function problemOf(draft: Draft): string | null {
  if (!draft.name.trim()) return 'Wpisz nazwę'
  if (draft.category === 'title') {
    const title = validateTitleName(draft.name)
    if (!title.ok) return title.error
  }
  if (!draft.description.trim()) return 'Wpisz opis'
  if (!/^\d+$/.test(draft.price)) return 'Wpisz cenę'
  if (draft.particleColor && !/^#[\da-f]{6}$/i.test(draft.particleColor)) return 'Kolor cząsteczek wygląda tak: #a78bfa'
  return null
}

/** What the form sends. */
function formOf(draft: Draft, files: { image: File | null; particle: File | null }): FormData {
  const form = new FormData()
  for (const [key, value] of Object.entries(draft)) form.set(key, typeof value === 'string' ? value.trim() : String(value))
  form.set('limitedUntil', draft.isLimitedEdition ? fromLocalInput(draft.limitedUntil) : '')
  form.set('titleEffect', draft.category === 'title' ? draft.titleEffect : '')
  if (files.image) form.set('imageFile', files.image)
  if (files.particle) form.set('particleFile', files.particle)
  return form
}

/** A new thing for the shop, or one that is there already. */
export function CosmeticFormModal({ item, now, onClose }: { item: PanelCosmetic | null; now: string; onClose: () => void }) {
  const { busy, note, setNote, run } = useDo<'save'>()
  const [draft, setDraft] = useState<Draft>(item ? draftOf(item) : EMPTY)
  const [files, setFiles] = useState<{ image: File | null; particle: File | null }>({ image: null, particle: null })
  const set = (change: Partial<Draft>) => {
    setNote(null)
    setDraft({ ...draft, ...change })
  }
  const problem = problemOf(draft)
  const categories = CATEGORIES.filter((c) => item || !FROM_CODE.includes(c.id))

  const save = async () => {
    const body = formOf(draft, files)
    if (item) {
      if (await run('save', () => send(`/api/admin/cosmetics/${item.id}`, 'PUT', body), 'Zapisano.')) setFiles({ image: null, particle: null })
      return
    }
    if (await run('save', () => send('/api/admin/cosmetics', 'POST', body), `Dodano: ${draft.name.trim()}. Możesz dodać następny.`)) {
      setDraft(EMPTY)
      setFiles({ image: null, particle: null })
    }
  }

  return (
    <Dialog wide name={item ? item.name : 'Nowy kosmetyk'} note={item ? `${kindOf(item)}${item.season ? `, sezon ${item.season.name}` : ''}` : 'Ramki, motywy i czcionki są w kodzie i szuka się ich po nazwie, więc nazwa musi się zgadzać.'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!problem) void save() }}>
        <div className="wp13-fields">
          <Field wide name="Nazwa"><input className="inp" type="text" value={draft.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field name="Typ">
            <select className="inp" value={draft.category} onChange={(e) => set({ category: e.target.value })}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field name="Jak działa">
            <select className="inp" value={draft.itemType} onChange={(e) => set({ itemType: e.target.value })}>
              {ITEM_TYPES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field wide name="Opis"><input className="inp" type="text" value={draft.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} /></Field>
          <Field name="Cena"><input className="inp" type="text" inputMode="numeric" value={draft.price} maxLength={9} onChange={(e) => set({ price: e.target.value.replace(/\D/g, '') })} /></Field>
          <div className="wp13-field"><span>Waluta</span><Segs name="Waluta" value={draft.currency} items={CURRENCIES} onPick={(currency) => set({ currency })} /></div>
          <Field name="Rzadkość">
            <select className="inp" value={draft.rarity} onChange={(e) => set({ rarity: e.target.value })}>
              {RARITIES.map((r) => <option key={r} value={r}>{RARITY_NAME[r]}</option>)}
            </select>
          </Field>
          {draft.category === 'title' && (
            <Field name="Wygląd tytułu">
              <select className="inp" value={draft.titleEffect} onChange={(e) => set({ titleEffect: e.target.value })}>
                <option value="">Zwykły</option>
                {EFFECTS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </Field>
          )}
        </div>

        <div className="grp wp13-fields">
          <PicturePick name="Obrazek" file={files.image} now={item?.imageUrl ?? null} onPick={(image) => setFiles({ ...files, image })} onRefuse={(text) => setNote({ text, bad: true })} />
          <Field name="Emoji, gdy nie ma obrazka"><input className="inp" type="text" value={draft.icon} maxLength={8} onChange={(e) => set({ icon: e.target.value })} /></Field>
        </div>

        <div className="grp wp13-fields">
          <Check name="W sklepie" note="Wyłączone nie jest nigdzie na sprzedaż, a kto je ma, ten je ma." on={draft.isActive} onFlip={(isActive) => set({ isActive })} />
          <Check name="Stała oferta" note="Zawsze na sprzedaż, bez codziennej rotacji." on={draft.isPermanent} onFlip={(isPermanent) => set({ isPermanent })} />
          <Check name="Raz dziennie za darmo" note="Każdy odbiera jedno dziennie." on={draft.isDailyFree} onFlip={(isDailyFree) => set({ isDailyFree })} />
          {item?.season && <Check name="Zostaje po sezonie" note={item.season.gone ? 'Wróci do sklepu od razu, choć sezon się skończył.' : `Nie zniknie ze sklepu, kiedy skończy się sezon ${item.season.name}.`} on={draft.keepAfterSeason} onFlip={(keepAfterSeason) => set({ keepAfterSeason })} />}
          <Check name="Edycja limitowana" note="Na sprzedaż bez rotacji, do dnia, który wybierzesz." on={draft.isLimitedEdition} onFlip={(isLimitedEdition) => set({ isLimitedEdition })} />
          {draft.isLimitedEdition && <Field name="Do kiedy" note="Puste: bez końca."><input className="inp" type="datetime-local" value={draft.limitedUntil} onChange={(e) => set({ limitedUntil: e.target.value })} /></Field>}
        </div>

        <details className="grp">
          <summary>Cząsteczki</summary>
          <div className="wp13-fields wp13-gap">
            <Field name="Kolor">
              <span className="wp13-colour">
                <input className="inp" type="text" aria-label="Kolor cząsteczek, zapis szesnastkowy" placeholder="#a78bfa" value={draft.particleColor} maxLength={7} onChange={(e) => set({ particleColor: e.target.value })} />
                <input type="color" aria-label="Wybierz kolor cząsteczek" value={/^#[\da-f]{6}$/i.test(draft.particleColor) ? draft.particleColor : '#a78bfa'} onChange={(e) => set({ particleColor: e.target.value })} />
              </span>
            </Field>
            <PicturePick name="Obrazek cząsteczki" file={files.particle} now={item?.particleImageUrl ?? null} onPick={(particle) => setFiles({ ...files, particle })} onRefuse={(text) => setNote({ text, bad: true })} />
          </div>
        </details>

        <div className="grp row2">
          <button type="submit" className="b" disabled={problem !== null || busy !== null}>{busy ? 'Zapisuję…' : item ? 'Zapisz' : 'Dodaj do sklepu'}</button>
          {problem && <small className="wp13-quiet">{problem}</small>}
        </div>
        <Note note={note} />
      </form>
      {item && item.price > 0 && <CosmeticSale item={item} now={now} />}
    </Dialog>
  )
}
