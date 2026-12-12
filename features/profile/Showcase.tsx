'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GGButton, GGIcon, GGModal, GG_RARITY, type GGRarity } from '@/components/gg'
import { ItemArt } from '@/components/ItemArt'
import { BadgeArt } from '@/components/badges'
import { BADGES, BADGE_TIER_LABELS, SHOWCASE_MAX, type ShowcaseEntry } from '@/lib/badges'
import type { ProfileBadge, ShowcaseItem, ShowcaseView } from '@/lib/profileSocialTypes'
import type { InventoryItem } from './types'
import './profileSocial.css'

/* Categories worth pinning: things with a look. Boosts, chests and unlocks are not. */
const PINNABLE = new Set(['avatar_frame', 'profile_theme', 'title', 'guess_pin', 'font', 'name_style', 'sticker', 'cosmetic'])

const TILTS = ['-rotate-[1.5deg]', 'rotate-1', '-rotate-[0.6deg]']

const TAPE =
  'inline-block border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold uppercase leading-tight tracking-[1px]'

function rarityOf(r: string | undefined): GGRarity {
  return r && r in GG_RARITY ? (r as GGRarity) : 'common'
}

function toItem(inv: InventoryItem): ShowcaseItem {
  const i = inv.item
  return {
    id: i.id,
    name: i.name,
    icon: i.icon,
    imageUrl: i.imageUrl,
    category: i.category,
    rarity: i.rarity ?? 'common',
    frameEffect: i.frameEffect ?? null,
    titleEffect: i.titleEffect ?? null,
    pinEffect: i.pinEffect ?? null,
    nameEffect: i.nameEffect ?? null,
    stickerId: i.stickerId ?? null,
  }
}

/** One slot on the shelf: the art, the name, a tape. */
function Slot({ entry, index, style }: { entry: ShowcaseView; index: number; style?: CSSProperties }) {
  if (entry.kind === 'badge') {
    const def = BADGES[entry.id]
    return (
      <li className={cn('gg-prof-slot', TILTS[index % TILTS.length])} style={{ ['--i' as string]: index }}>
        <div
          style={style}
          className="flex h-full flex-col items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-2 pb-3 pt-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
        >
          <BadgeArt id={entry.id} size={64} label={def.name} />
          <span className="line-clamp-2 font-ui text-[13px] font-bold leading-tight text-[var(--gg-ink)]">{def.name}</span>
          <span className={cn(TAPE, 'bg-[var(--gg-pink)] text-white')}>Odznaka · {BADGE_TIER_LABELS[def.tier]}</span>
        </div>
      </li>
    )
  }
  const r = GG_RARITY[rarityOf(entry.item.rarity)]
  return (
    <li className={cn('gg-prof-slot', TILTS[index % TILTS.length])} style={{ ['--i' as string]: index }}>
      <div
        style={style}
        className="flex h-full flex-col items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-2 pb-3 pt-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
      >
        <ItemArt item={entry.item} size={72} wide={false} />
        <span className="line-clamp-2 font-ui text-[13px] font-bold leading-tight text-[var(--gg-ink)]">{entry.item.name}</span>
        <span className={TAPE} style={{ background: r.bg, color: r.ink }}>{r.label}</span>
      </div>
    </li>
  )
}

/**
 * "Gablota": up to three badges or cosmetics the player pinned, in their
 * order. On the own profile (`editor` set) an empty shelf invites a pin and
 * "Zmień gablotę" opens the picker; PUT /api/profile/showcase checks every
 * entry is still theirs. Renders nothing on someone else's empty shelf.
 */
export function Showcase({
  showcase,
  editor,
  onSaved,
  cardStyle,
  className,
}: {
  showcase: ShowcaseView[]
  /** Own profile: what may be pinned. */
  editor?: { badges: ProfileBadge[]; inventory: InventoryItem[] } | null
  onSaved?: (next: ShowcaseView[]) => void
  cardStyle?: CSSProperties
  className?: string
}) {
  const [open, setOpen] = useState(false)
  if (showcase.length === 0 && !editor) return null

  return (
    <section className={className} aria-labelledby="gg-showcase-title">
      <div className="mb-3 flex items-center gap-3">
        <h2
          id="gg-showcase-title"
          className="m-0 inline-block -rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
        >
          Gablota
        </h2>
        <span aria-hidden className="h-0 flex-1 border-t-[3px] border-dashed border-[var(--gg-rule)]" />
        {editor && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="gg-press inline-flex min-h-11 cursor-pointer items-center gap-1.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]"
          >
            <GGIcon group="fun" name="paintbrush" size={16} />
            {showcase.length === 0 ? 'Przypnij' : 'Zmień'}
          </button>
        )}
      </div>

      {showcase.length === 0 ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="gg-graph flex min-h-[120px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-5 text-center"
        >
          <span className="font-hand text-[22px] leading-tight text-[var(--gg-muted)]">pusta gablota</span>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Przypnij do {SHOWCASE_MAX} odznak albo kosmetyków
          </span>
        </button>
      ) : (
        <ul className="m-0 grid list-none grid-cols-3 gap-2.5 p-0 sm:gap-4">
          {showcase.map((e, i) => <Slot key={`${e.kind}:${e.id}`} entry={e} index={i} style={cardStyle} />)}
        </ul>
      )}

      {open && editor && (
        <ShowcaseEditor
          current={showcase}
          badges={editor.badges}
          inventory={editor.inventory}
          onClose={() => setOpen(false)}
          onSaved={(next) => { onSaved?.(next); setOpen(false) }}
        />
      )}
    </section>
  )
}

/** The picker: tap to pin (in tap order), tap again to unpin, at most three. */
function ShowcaseEditor({
  current,
  badges,
  inventory,
  onClose,
  onSaved,
}: {
  current: ShowcaseView[]
  badges: ProfileBadge[]
  inventory: InventoryItem[]
  onClose: () => void
  onSaved: (next: ShowcaseView[]) => void
}) {
  const [picked, setPicked] = useState<ShowcaseEntry[]>(() => current.map((e) => ({ kind: e.kind, id: e.id }) as ShowcaseEntry))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const items = inventory.filter((inv) => PINNABLE.has(inv.item.category))
  const keyOf = (e: ShowcaseEntry) => `${e.kind}:${e.id}`
  const pos = (e: ShowcaseEntry) => picked.findIndex((p) => keyOf(p) === keyOf(e))
  const full = picked.length >= SHOWCASE_MAX

  const toggle = (e: ShowcaseEntry) => {
    setError(null)
    setPicked((prev) => {
      const i = prev.findIndex((p) => keyOf(p) === keyOf(e))
      if (i >= 0) return prev.filter((_, j) => j !== i)
      if (prev.length >= SHOWCASE_MAX) return prev
      return [...prev, e]
    })
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/profile/showcase', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: picked }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(typeof j.error === 'string' ? j.error : 'Nie udało się zapisać')
        return
      }
      const itemById = new Map(items.map((inv) => [inv.item.id, toItem(inv)]))
      const next: ShowcaseView[] = picked.flatMap((e): ShowcaseView[] => {
        if (e.kind === 'badge') return [e]
        const item = itemById.get(e.id)
        return item ? [{ kind: 'item', id: e.id, item }] : []
      })
      toast.success(next.length === 0 ? 'Gablota wyczyszczona' : 'Gablota zapisana')
      onSaved(next)
    } catch {
      setError('Brak połączenia. Spróbuj za chwilę.')
    } finally {
      setSaving(false)
    }
  }

  // A plain render helper (not a component), so the grid keeps its buttons
  // across renders.
  const pick = (entry: ShowcaseEntry, label: string, art: ReactNode) => {
    const p = pos(entry)
    const on = p >= 0
    return (
      <li key={keyOf(entry)}>
        <button
          type="button"
          aria-pressed={on}
          disabled={!on && full}
          onClick={() => toggle(entry)}
          className={cn(
            'relative flex h-full min-h-[112px] w-full cursor-pointer flex-col items-center gap-1.5 border-[3px] px-1.5 pb-2 pt-2.5 text-center disabled:cursor-not-allowed disabled:opacity-40',
            on
              ? 'border-[var(--gg-edge)] bg-[var(--gg-yellow)] shadow-[3px_3px_0_var(--gg-shadow)]'
              : 'border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)]',
          )}
        >
          {on && (
            <span className="absolute -right-2 -top-2 flex h-7 w-7 rotate-6 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] font-num text-[14px] text-white">
              {p + 1}
            </span>
          )}
          {art}
          <span className={cn('line-clamp-2 font-ui text-[12px] font-bold leading-tight', on ? 'text-[#141118]' : 'text-[var(--gg-ink)]')}>
            {label}
          </span>
        </button>
      </li>
    )
  }

  return (
    <GGModal
      title="Twoja gablota"
      onClose={onClose}
      width={560}
      footer={
        <>
          <span className="mr-auto font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            {picked.length} / {SHOWCASE_MAX}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <GGButton onClick={save} disabled={saving} size="sm" className="min-h-11 text-sm">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="checkmark" size={16} />}
            Zapisz
          </GGButton>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-4">
        <p className="m-0 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
          Wybierz do {SHOWCASE_MAX} rzeczy. Kolejność jak klikasz: pierwsza stoi z lewej.
        </p>
        {error && (
          <p role="alert" className="m-0 font-ui text-[13px] font-bold text-[var(--gg-pink)]">{error}</p>
        )}

        <div>
          <h3 className="m-0 mb-2 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">Odznaki</h3>
          {badges.length === 0 ? (
            <p className="m-0 font-hand text-[18px] text-[var(--gg-muted)]">jeszcze żadnej, graj dalej!</p>
          ) : (
            <ul className="m-0 grid list-none grid-cols-3 gap-2.5 p-0 sm:grid-cols-4">
              {badges.map((b) => pick({ kind: 'badge', id: b.id }, BADGES[b.id].name, <BadgeArt id={b.id} size={48} />))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="m-0 mb-2 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">Kosmetyki</h3>
          {items.length === 0 ? (
            <p className="m-0 font-hand text-[18px] text-[var(--gg-muted)]">plecak pusty, zajrzyj do sklepu</p>
          ) : (
            <ul className="m-0 grid list-none grid-cols-3 gap-2.5 p-0 sm:grid-cols-4">
              {items.map((inv) =>
                pick({ kind: 'item', id: inv.item.id }, inv.item.name, <ItemArt item={inv.item} size={52} wide={false} />),
              )}
            </ul>
          )}
        </div>
      </div>
    </GGModal>
  )
}
