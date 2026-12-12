'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName, PlayerTag } from '@/components/player'
import { ItemArt } from '@/components/ItemArt'
import {
  GGButton, GGChip, GGCurrencyIcon, GGIcon, GGMeta, GGModal, GGNum,
} from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import GiftCeremony, { type GiftPhase } from './GiftCeremony'
import type { GiftItem, GiftRecipient, GiftResult } from './types'

/* eslint-disable @next/next/no-img-element -- design art from /public. */

type Step = 'picking' | 'confirming' | 'ceremony'

interface RecipientsResponse {
  recipients: GiftRecipient[]
  price: number
  currency: string
  salePercent: number
}

/**
 * The whole gifting flow, from either entry point.
 *
 * Opened from a friend's wishlist the recipient is already known and it starts
 * on the confirmation; opened from a shop tile it starts on the friend picker.
 * Either way the price and the per-friend eligibility come from
 * `/api/gifts/recipients`, which shares its rules with `POST /api/gifts` — so a
 * name this picker offers is a gift the API will accept.
 */
export default function GiftFlowModal({
  item,
  recipient: presetRecipient,
  onClose,
  onGifted,
}: {
  item: GiftItem
  /** Skips the picker. Pass when the flow starts on someone's profile. */
  recipient?: GiftRecipient | null
  onClose: () => void
  onGifted?: (result: GiftResult) => void
}) {
  const app = useAppStateOptional()
  const [step, setStep] = useState<Step>(presetRecipient ? 'confirming' : 'picking')
  const [chosen, setChosen] = useState<GiftRecipient | null>(presetRecipient ?? null)
  const [data, setData] = useState<RecipientsResponse | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState('')
  const [sending, setSending] = useState(false)
  const [phase, setPhase] = useState<GiftPhase>('sending')
  const [result, setResult] = useState<GiftResult | null>(null)
  const [balance, setBalance] = useState<{ coins: number; gems: number } | null>(
    app?.isAuthenticated ? { coins: app.coins, gems: app.gems } : null,
  )

  // One request answers "what does it cost" and "who can have it".
  useEffect(() => {
    let alive = true
    fetch(`/api/gifts/recipients?itemId=${item.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: RecipientsResponse | null) => {
        if (!alive) return
        if (d && Array.isArray(d.recipients)) setData(d)
        else setLoadFailed(true)
      })
      .catch(() => { if (alive) setLoadFailed(true) })
    return () => { alive = false }
  }, [item.id])

  // Outside the app shell (or before the provider settles) there is no cached
  // balance, so fall back to the profile endpoint rather than showing nothing.
  useEffect(() => {
    if (balance) return
    let alive = true
    fetch('/api/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && typeof d.coins === 'number') setBalance({ coins: d.coins, gems: d.gems })
      })
      .catch(() => {})
    return () => { alive = false }
  }, [balance])

  // Keep the confirmation honest: once the list lands, replace the recipient we
  // were handed with the server's own verdict on them.
  useEffect(() => {
    if (!data || !chosen) return
    const fresh = data.recipients.find((r) => r.id === chosen.id)
    if (fresh && fresh !== chosen) setChosen((prev) => (prev && prev.id === fresh.id ? fresh : prev))
    // Only re-runs when the payload changes; `chosen` is read, not tracked, to
    // avoid looping on our own write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const price = data?.price ?? item.price
  const currency = (data?.currency ?? item.currency) === 'coins' ? 'coins' : 'gems'
  const salePercent = data?.salePercent ?? 0
  const isCoins = currency === 'coins'
  const held = balance ? (isCoins ? balance.coins : balance.gems) : null
  const canAfford = held !== null && held >= price
  const balanceAfter = held !== null ? held - price : null

  const filtered = useMemo(() => {
    const list = data?.recipients ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (r) => r.displayName.toLowerCase().includes(q) || r.username.toLowerCase().includes(q),
    )
  }, [data, search])

  const handleSend = useCallback(async () => {
    if (!chosen) return
    setSending(true)
    setPhase('sending')
    setStep('ceremony')
    try {
      const res = await fetch('/api/gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiverId: chosen.id, itemId: item.id }),
      })
      const j = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(j?.error ?? 'Nie udało się wysłać prezentu')
        setStep('confirming')
        return
      }
      const gift = j.gift as GiftResult
      setResult(gift)
      setPhase('delivered')
      // Settle the navbar counters straight away — the money is already gone.
      app?.bump(isCoins ? { coins: -gift.spent.amount } : { gems: -gift.spent.amount })
      setBalance(gift.balance)
      onGifted?.(gift)
    } catch {
      toast.error('Błąd połączenia')
      setStep('confirming')
    } finally {
      setSending(false)
    }
  }, [chosen, item.id, app, isCoins, onGifted])

  // ── Ceremony ─────────────────────────────────────────────────────────────
  if (step === 'ceremony' && chosen) {
    return (
      <GiftCeremony
        item={result?.item ?? item}
        recipient={result?.receiver ? { ...chosen, ...result.receiver } : chosen}
        phase={phase}
        onDone={onClose}
      />
    )
  }

  const priceRow = (
    <span className="inline-flex items-baseline gap-2">
      {salePercent > 0 && (
        <span className="font-mono text-[11px] font-bold text-[var(--gg-meta)] line-through">
          {item.price.toLocaleString('pl-PL')}
        </span>
      )}
      <span className="inline-flex items-center gap-1.5">
        <GGCurrencyIcon kind={isCoins ? 'coins' : 'gems'} size={16} />
        <GGNum className={`text-lg ${isCoins ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>
          {price.toLocaleString('pl-PL')}
        </GGNum>
      </span>
    </span>
  )

  // ── Friend picker ────────────────────────────────────────────────────────
  if (step === 'picking') {
    return (
      <GGModal title="Komu podarować?" onClose={onClose} width={520}>
        <div className="flex flex-col gap-4 p-5">
          {/* What is being sent */}
          <div className="flex -rotate-[0.4deg] items-center gap-3.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-4 py-3 shadow-[3px_4px_0_var(--gg-shadow)]">
            <ItemArt item={item} size={64} wide={false} />
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate font-ui text-sm font-bold text-[var(--gg-ink)]">{item.name}</p>
              <span className="mt-1 flex items-center gap-2">{priceRow}</span>
            </div>
          </div>

          {!data && !loadFailed && (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" />
            </div>
          )}

          {loadFailed && (
            <p className="m-0 -rotate-1 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
              Nie udało się wczytać znajomych
            </p>
          )}

          {data && data.recipients.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-4 py-7 text-center">
              <img src={ggArt('emptyBag')} alt="" aria-hidden draggable={false} className="w-[84px]" />
              <span className="font-hand text-[22px] text-[var(--gg-muted)]">nie masz jeszcze znajomych</span>
              <GGMeta>PREZENTY WYSYŁA SIĘ TYLKO ZNAJOMYM</GGMeta>
              <GGButton as={Link} href="/search" size="sm" className="mt-1 text-sm">
                Znajdź graczy
              </GGButton>
            </div>
          )}

          {data && data.recipients.length > 0 && (
            <>
              {data.recipients.length > 6 && (
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Szukaj znajomego…"
                  aria-label="Szukaj znajomego"
                  className="w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-ui text-sm text-[var(--gg-ink)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]"
                />
              )}

              <ul className="m-0 flex max-h-[46vh] list-none flex-col gap-2 overflow-y-auto p-0 pr-1">
                {filtered.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      disabled={!r.giftable}
                      onClick={() => { setChosen(r); setStep('confirming') }}
                      title={r.missing?.length ? r.missing.join(' · ') : undefined}
                      className={`flex w-full items-center gap-3 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-3 py-2.5 text-left shadow-[3px_3px_0_var(--gg-shadow)] transition-transform duration-150 ${
                        r.giftable
                          ? 'cursor-pointer hover:-translate-x-0.5 hover:-translate-y-0.5'
                          : 'cursor-not-allowed opacity-55'
                      }`}
                    >
                      <span className="relative flex-none">
                        <UserAvatar avatarUrl={r.avatarUrl} username={r.username} size={38} frameEffect={r.cosmetics?.frameEffect ?? null} />
                        {r.isOnline && (
                          <span
                            aria-label="Online"
                            className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)]"
                          />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <PlayerName
                            name={r.displayName}
                            nameEffect={r.cosmetics?.nameEffect}
                            fontName={r.cosmetics?.fontName}
                            className="font-ui text-sm font-bold text-[var(--gg-ink)]"
                          />
                          <PlayerTag title={r.cosmetics?.title} className="max-w-[50%] flex-none" />
                        </span>
                        <GGMeta className="truncate text-[11px]">@{r.username}{typeof r.level === 'number' ? ` · LVL ${r.level}` : ''}</GGMeta>
                      </span>
                      {r.wishlisted ? (
                        <GGChip tone="lime" tilt className="flex-none">
                          <GGIcon group="fun" name="gift" size={12} /> NA LIŚCIE
                        </GGChip>
                      ) : r.blockBadge ? (
                        <span className="flex-none border-2 border-dashed border-[var(--gg-sketch)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                          {r.blockBadge}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
                {filtered.length === 0 && (
                  <li className="px-1 py-4">
                    <GGMeta>NIKT NIE PASUJE DO WYSZUKIWANIA</GGMeta>
                  </li>
                )}
              </ul>
            </>
          )}
        </div>
      </GGModal>
    )
  }

  // ── Confirmation ─────────────────────────────────────────────────────────
  const blocked = chosen?.giftable === false
  const canSend = !!chosen && !blocked && canAfford && !sending && !!data

  return (
    <GGModal
      title="Podaruj przedmiot"
      onClose={onClose}
      width={430}
      footer={
        <>
          <GGButton
            variant="ghost"
            size="sm"
            onClick={() => (presetRecipient ? onClose() : setStep('picking'))}
          >
            {presetRecipient ? 'Anuluj' : 'Zmień odbiorcę'}
          </GGButton>
          <GGButton onClick={handleSend} disabled={!canSend} size="sm" className="text-sm">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="gift" size={18} />}
            Podaruj
          </GGButton>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        {/* Item */}
        <div className="flex -rotate-[0.4deg] items-center gap-3.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-4 py-3 shadow-[3px_4px_0_var(--gg-shadow)]">
          <ItemArt item={item} size={68} wide={false} />
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate font-ui text-sm font-bold text-[var(--gg-ink)]">{item.name}</p>
            <span className="mt-1 flex flex-wrap items-center gap-2">
              {priceRow}
              {salePercent > 0 && (
                <GGChip tone="pink" tilt className="flex-none">-{salePercent}%</GGChip>
              )}
            </span>
          </div>
        </div>

        {/* Recipient */}
        {chosen && (
          <div className="flex items-center gap-3 border-2 border-dashed border-[var(--gg-sketch)] px-3 py-2.5">
            <UserAvatar avatarUrl={chosen.avatarUrl} username={chosen.username} size={36} frameEffect={chosen.cosmetics?.frameEffect ?? null} />
            <div className="min-w-0 flex-1">
              <GGMeta className="text-[11px]">DLA</GGMeta>
              <p className="m-0 flex min-w-0 items-center gap-1.5 font-ui text-sm font-bold text-[var(--gg-ink)]">
                <PlayerName name={chosen.displayName} nameEffect={chosen.cosmetics?.nameEffect} fontName={chosen.cosmetics?.fontName} />
                <PlayerTag title={chosen.cosmetics?.title} className="max-w-[50%] flex-none" />
              </p>
            </div>
            {chosen.wishlisted && (
              <GGChip tone="lime" tilt className="flex-none">
                <GGIcon group="fun" name="gift" size={12} /> NA LIŚCIE ŻYCZEŃ
              </GGChip>
            )}
          </div>
        )}

        {/* Balance */}
        {balance && (
          <div className="flex flex-col gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <GGMeta className="inline">TWOJE ŚRODKI</GGMeta>
              <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="coins" size={13} />
                <GGNum className="text-[13px] text-[var(--gg-yellow)]">{balance.coins.toLocaleString('pl-PL')}</GGNum>
              </span>
              <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="gems" size={13} />
                <GGNum className="text-[13px] text-[var(--gg-cyan)]">{balance.gems.toLocaleString('pl-PL')}</GGNum>
              </span>
            </div>
            {canAfford && balanceAfter !== null && (
              <div className="flex items-center justify-between gap-2">
                <GGMeta className="inline">SALDO PO PREZENCIE</GGMeta>
                <span className="flex items-center gap-1.5">
                  <GGCurrencyIcon kind={isCoins ? 'coins' : 'gems'} size={14} />
                  <GGNum className="text-base text-[var(--gg-ink)]">{balanceAfter.toLocaleString('pl-PL')}</GGNum>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Refusals — same wording the API would answer with. */}
        {blocked && chosen && (
          <p className="m-0 -rotate-1 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
            {chosen.blockBadge ?? 'Nie można tego podarować'}
            {chosen.missing?.length ? `: ${chosen.missing.join(', ')}` : ''}
          </p>
        )}

        {!canAfford && balance && !blocked && (
          <p className="m-0 -rotate-1 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]">
            Niewystarczające środki
          </p>
        )}

        {loadFailed && (
          <p className="m-0 -rotate-1 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
            Nie udało się pobrać ceny, spróbuj ponownie
          </p>
        )}
      </div>
    </GGModal>
  )
}
