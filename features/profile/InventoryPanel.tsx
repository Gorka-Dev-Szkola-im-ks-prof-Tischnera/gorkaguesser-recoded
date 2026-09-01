'use client'

import { useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { ggIcon } from '@/lib/ggAssets'
import { GGMeta, GGPanel, ggTabClass } from '@/components/gg'
import { ItemArt, ITEM_CARD } from '@/components/ItemArt'
import { BoostCard } from './BoostCard'
import type { InventoryItem, Profile } from './types'

const BTN_EQUIP =
  'cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-3 py-1.5 font-display text-[11px] uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5'
const BTN_EQUIPPED =
  'cursor-pointer -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118] transition-transform duration-150 hover:-translate-y-0.5'

const EQUIP_TABS = [
  { key: 'avatar_frame', label: 'Ramki' },
  { key: 'profile_theme', label: 'Motywy' },
  { key: 'title', label: 'Tytuły' },
  { key: 'font', label: 'Czcionki' },
  { key: 'consumable', label: 'Zużywalne' },
] as const
type EquipTab = (typeof EQUIP_TABS)[number]['key']

function isConsumable(inv: InventoryItem) {
  return inv.item.itemType === 'consumable' || inv.item.category === 'boost'
}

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

  const consumables = profile.inventory.filter(isConsumable)
  const tabItems = equipTab === 'consumable'
    ? consumables
    : profile.inventory.filter((i) => i.item.category === equipTab)

  async function handleEquipItem(itemId: number) {
    const res = await fetch('/api/shop/equip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId }),
    })
    const j = await res.json()
    if (res.ok) {
      toast.success('Założono!')
      fetch('/api/profile').then((r) => r.json()).then(setProfile)
    } else {
      toast.error(j.error)
    }
  }

  async function handleUnequipItem(category: string) {
    const res = await fetch('/api/shop/unequip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category }),
    })
    const j = await res.json()
    if (res.ok) {
      toast.success('Zdjęto!')
      fetch('/api/profile').then((r) => r.json()).then(setProfile)
    } else {
      toast.error(j.error)
    }
  }

  return (
    <GGPanel
      tilt="r"
      title="Twoje przedmioty"
      headClassName="flex-wrap"
      action={
        <span role="tablist" className="flex flex-wrap gap-1.5">
          {EQUIP_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={equipTab === t.key}
              onClick={() => setEquipTab(t.key)}
              className={ggTabClass(equipTab === t.key, 'lime', 'sm')}
            >
              {t.label}
            </button>
          ))}
        </span>
      }
    >
      {tabItems.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-9" style={cardStyle}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('object', 'backpack')} alt="" aria-hidden draggable={false} className="w-20 opacity-70" />
          <span className="font-hand text-[22px] text-[var(--gg-muted)]">pusty plecak</span>
          <GGMeta>KOSMETYKI KUPISZ W SKLEPIE</GGMeta>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3.5 p-4" style={cardStyle}>
          {tabItems.map((inv, i) =>
            equipTab === 'consumable' ? (
              <BoostCard
                key={inv.itemId}
                inv={inv}
                onActivated={() => fetch('/api/profile').then((r) => r.json()).then(setProfile)}
              />
            ) : (
              <div key={inv.itemId} className={`${ITEM_CARD} ${i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'}`} style={innerStyle}>
                <ItemArt item={inv.item} />
                <span className="font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{inv.item.name}</span>
                {inv.isEquipped ? (
                  <button
                    type="button"
                    onClick={() => handleUnequipItem(inv.item.category)}
                    title="Kliknij aby zdjąć"
                    className={BTN_EQUIPPED}
                  >
                    ✓ Założone
                  </button>
                ) : (
                  <button type="button" onClick={() => handleEquipItem(inv.itemId)} className={BTN_EQUIP}>
                    Załóż
                  </button>
                )}
              </div>
            )
          )}
        </div>
      )}
    </GGPanel>
  )
}
