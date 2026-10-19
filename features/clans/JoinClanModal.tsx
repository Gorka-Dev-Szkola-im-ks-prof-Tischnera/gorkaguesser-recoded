'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { GGButton, GGCheckbox, GGIcon, GGModal } from '@/components/gg'

export interface JoinTarget {
  id: number
  name: string
  color: string
}

/**
 * The join (or switch) dialog. The no-bots pledge is the whole point of it:
 * the button stays disabled until it is ticked, and the server refuses a join
 * without `pledge: true` anyway, so a scripted request cannot skip it.
 */
export default function JoinClanModal({
  target,
  switching,
  rules,
  onClose,
  onJoined,
}: {
  target: JoinTarget
  switching: boolean
  rules: { dailyCap: number; switchCooldownDays: number }
  onClose: () => void
  onJoined: () => void
}) {
  const [pledged, setPledged] = useState(false)
  const [busy, setBusy] = useState(false)

  async function join() {
    setBusy(true)
    try {
      const res = await fetch('/api/clans/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clanId: target.id, pledge: true }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error ?? 'Nie udało się dołączyć')
        return
      }
      toast.success(`Witaj w ${target.name}!`)
      onJoined()
    } finally {
      setBusy(false)
    }
  }

  return (
    <GGModal
      title={switching ? `Zmiana klasy na ${target.name}` : `Dołącz do ${target.name}`}
      onClose={onClose}
      width={520}
      footer={
        <div className="flex flex-wrap justify-end gap-3">
          <GGButton variant="quiet" size="sm" onClick={onClose}>
            Anuluj
          </GGButton>
          <GGButton size="sm" onClick={join} disabled={!pledged || busy}>
            {busy ? 'Chwila…' : switching ? `Przechodzę do ${target.name}` : `Dołączam do ${target.name}`}
          </GGButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span
            className="flex h-14 w-14 flex-none -rotate-3 items-center justify-center border-[3px] border-[var(--gg-edge)] font-display text-xl text-white shadow-[3px_3px_0_var(--gg-shadow)]"
            style={{ background: target.color, textShadow: '2px 2px 0 rgb(0 0 0 / 0.35)' }}
          >
            {target.name}
          </span>
          <p className="m-0 font-ui text-[14px] leading-snug text-[var(--gg-ink)]">
            Każda Twoja gra solo, mecz versus, wygrana z botem i ułożone puzzle dorzucają klasie punkty.
            Razem odblokowujecie 10 nagród karnetu klasy.
          </p>
        </div>

        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 font-ui text-[13px] text-[var(--gg-muted)]">
          <li>· Maksymalnie <b className="text-[var(--gg-ink)]">{rules.dailyCap.toLocaleString('pl-PL')} pkt dziennie</b> od jednej osoby.</li>
          <li>· Klasę zmienisz raz na <b className="text-[var(--gg-ink)]">{rules.switchCooldownDays} dni</b>. Pomyłkę możesz poprawić w ciągu 24 h.</li>
          <li>· Punkty, które dałeś, zostają w klasie, nawet jeśli ją zmienisz.</li>
        </ul>

        {/* The pledge. Wording names the consequence plainly, including alts. */}
        <div className="-rotate-[0.4deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] p-4 text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
          <div className="flex items-center gap-2">
            <GGIcon group="ui" name="shield" size={22} />
            <span className="font-display text-lg uppercase tracking-[1px]" style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}>
              Zakaz botowania
            </span>
          </div>
          <p className="m-0 mt-2 font-ui text-[13px] leading-relaxed">
            Boty, skrypty, autoclickery i makra są zakazane. Jeśli wykryjemy botowanie, zbanujemy
            <b> to konto i wszystkie konta powiązane z Tobą</b> (alty), a punkty z nich zostaną odebrane klasie.
          </p>
        </div>

        <GGCheckbox
          checked={pledged}
          onChange={setPledged}
          label={
            <span className="font-ui text-[14px] font-bold text-[var(--gg-ink)]">
              Rozumiem. Gram sam i nie używam botów ani skryptów.
            </span>
          }
        />
      </div>
    </GGModal>
  )
}
