'use client'

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import { GGPanel, GGShowMore, ggTabClass, useCollapsedList } from '@/components/gg'
import { ItemArt, ITEM_CARD } from '@/components/ItemArt'
import { CHAT_STICKERS_LIVE } from '@/lib/chatStickers'
import type { Wardrobe, WardrobeEntry } from '@/features/shop/types'
import { BoostCard } from './BoostCard'
import type { InventoryItem, Profile } from './types'

const BTN_EQUIP =
  'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-3 font-display text-[12px] uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70'
const BTN_EQUIPPED =
  'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70'
const OWNED_NOTE =
  'inline-flex min-h-[32px] items-center border-2 border-dashed border-[var(--gg-sketch)] px-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]'

/**
 * One tab per kind of cosmetic, in the shop's order. Naklejki are owned, not
 * worn (you send them in the chat), so that tab has no equip button.
 */
const EQUIP_TABS = [
  { key: 'avatar_frame', label: 'Ramki' },
  { key: 'title', label: 'Tagi' },
  { key: 'name_style', label: 'Nicki' },
  { key: 'font', label: 'Czcionki' },
  { key: 'profile_theme', label: 'Motywy' },
  { key: 'guess_pin', label: 'Pinezki' },
  { key: 'sticker', label: 'Naklejki' },
  { key: 'consumable', label: 'Zużywalne' },
] as const
type EquipTab = (typeof EQUIP_TABS)[number]['key']

/** What the backpack lists: the wardrobe's entries, or the profile's as a fallback. */
type Entry = InventoryItem & { item: InventoryItem['item'] & Partial<WardrobeEntry['item']> }

/**
 * How much of a tab the backpack shows before the "pokaż więcej" band. Two
 * rows either way: the grid runs two cards wide on a phone and four on a
 * laptop, so a big collection no longer pushes the rest of the profile a
 * screen and a half down.
 */
const PREVIEW = { mobile: 4, desktop: 8 }

function isConsumable(inv: Entry) {
  return inv.item.itemType === 'consumable' || inv.item.category === 'boost'
}

function itemsForTab(inventory: Entry[], tab: EquipTab) {
  const items = tab === 'consumable'
    ? inventory.filter(isConsumable)
    : inventory.filter((i) => i.item.category === tab)
  // What you are wearing leads, so the collapsed preview always shows it
  // rather than hiding it somewhere down the list.
  return items.slice().sort((a, b) => Number(b.isEquipped) - Number(a.isEquipped))
}

/**
 * The backpack on your own profile: everything you own, by kind, with Załóż
 * and Zdejmij next to each wearable. Reads GET /api/shop/wardrobe, which knows
 * every slot (nick styles and pins included); until it answers, the profile's
 * own inventory stands in.
 */
export function InventoryPanel({
  profile,
  setProfile,
  cardStyle,
  innerStyle,
}: {
  profile: Profile
  setProfile: Dispatch<SetStateAction<Profile | null>>
  cardStyle: React.CSSProperties | undefined
  innerStyle: React.CSSProperties | undefined
}) {
  const [equipTab, setEquipTab] = useState<EquipTab>('avatar_frame')
  const [wardrobe, setWardrobe] = useState<Wardrobe | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const loadWardrobe = useCallback(async () => {
    try {
      const res = await fetch('/api/shop/wardrobe', { cache: 'no-store' })
      if (!res.ok) return
      const j = (await res.json()) as Wardrobe
      if (j && Array.isArray(j.inventory)) setWardrobe(j)
    } catch {
      // Keep the profile's inventory on screen.
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fire-on-mount fetch; state is only set after the await, as in FriendsPanel
    void loadWardrobe()
  }, [loadWardrobe])

  const reload = useCallback(() => {
    void loadWardrobe()
    fetch('/api/profile').then((r) => r.json()).then(setProfile).catch(() => {})
  }, [loadWardrobe, setProfile])

  const inventory: Entry[] = wardrobe ? wardrobe.inventory : profile.inventory
  const tabItems = itemsForTab(inventory, equipTab)
  const { visible, hidden, expanded, toggle } = useCollapsedList(tabItems, {
    ...PREVIEW,
    resetKey: equipTab,
  })

  async function post(url: string, body: object, ok: string, id: number) {
    if (busyId != null) return
    setBusyId(id)
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success(ok)
        reload()
      } else {
        toast.error(j.error ?? 'Nie udało się. Spróbuj jeszcze raz.')
      }
    } catch {
      toast.error('Brak połączenia. Spróbuj jeszcze raz.')
    } finally {
      setBusyId(null)
    }
  }

  const equip = (inv: Entry) => post('/api/shop/equip', { itemId: inv.itemId }, 'Założono!', inv.itemId)
  const unequip = (inv: Entry) => post('/api/shop/unequip', { category: inv.item.category }, 'Zdjęto!', inv.itemId)

  return (
    <GGPanel
      tilt="r"
      title="Twoje przedmioty"
      headClassName="flex-wrap"
      action={
        <span role="tablist" aria-label="Rodzaje przedmiotów" className="flex flex-wrap gap-1.5">
          {EQUIP_TABS.map((t) => {
            const count = itemsForTab(inventory, t.key).length
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={equipTab === t.key}
                onClick={() => setEquipTab(t.key)}
                className={cn(ggTabClass(equipTab === t.key, 'lime', 'sm'), 'min-h-[44px] text-[11px]')}
              >
                {t.label}
                {count > 0 && <span className="font-mono text-[11px] opacity-70">{count}</span>}
              </button>
            )
          })}
        </span>
      }
    >
      {tabItems.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-9 text-center" style={cardStyle}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('object', 'backpack')} alt="" aria-hidden draggable={false} className="w-20 opacity-70" />
          <span className="font-hand text-[22px] text-[var(--gg-muted)]">pusty plecak</span>
          <Link
            href="/shop"
            className="inline-flex min-h-[44px] items-center font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] underline decoration-2 underline-offset-4"
          >
            Kosmetyki kupisz w sklepie
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5 p-4" style={cardStyle}>
          {equipTab === 'sticker' && (
            <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
              {CHAT_STICKERS_LIVE
                ? 'Naklejek się nie zakłada: wysyłasz je na czacie, a tu masz całą kolekcję.'
                : 'Naklejek się nie zakłada. Wysyłanie ich na czacie ruszy wkrótce, a tu masz całą kolekcję.'}
            </p>
          )}
          {/* Two fixed columns on a phone: `auto-fill` with a 168px track
              collapsed to a single column on a narrow screen, which is what
              made a full backpack scroll forever. */}
          <div
            id="gg-inventory-grid"
            className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))] sm:gap-3.5"
          >
            {visible.map((inv, i) =>
              equipTab === 'consumable' ? (
                <BoostCard key={inv.itemId} inv={inv} onActivated={reload} />
              ) : (
                <div key={inv.itemId} className={`${ITEM_CARD} ${i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'}`} style={innerStyle}>
                  <ItemArt item={inv.item} />
                  <span className="w-full break-words font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{inv.item.name}</span>
                  {inv.item.category === 'sticker' ? (
                    <span className={OWNED_NOTE}>W kolekcji</span>
                  ) : inv.isEquipped ? (
                    <button
                      type="button"
                      onClick={() => { void unequip(inv) }}
                      disabled={busyId === inv.itemId}
                      aria-label={`Zdejmij: ${inv.item.name}`}
                      title="Kliknij, żeby zdjąć"
                      className={BTN_EQUIPPED}
                    >
                      {busyId === inv.itemId ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <span aria-hidden>✓</span>}
                      Założone
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { void equip(inv) }}
                      disabled={busyId === inv.itemId}
                      aria-label={`Załóż: ${inv.item.name}`}
                      className={BTN_EQUIP}
                    >
                      {busyId === inv.itemId && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                      Załóż
                    </button>
                  )}
                </div>
              )
            )}
          </div>

          {hidden > 0 && (
            <GGShowMore
              expanded={expanded}
              hidden={hidden}
              onToggle={toggle}
              controls="gg-inventory-grid"
            />
          )}
        </div>
      )}
    </GGPanel>
  )
}
