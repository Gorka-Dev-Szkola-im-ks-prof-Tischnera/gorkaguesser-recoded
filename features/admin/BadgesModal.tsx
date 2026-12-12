'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { BadgeArt } from '@/components/badges'
import { BADGES, GRANTABLE_BADGE_IDS, type BadgeId, type GrantableBadgeId } from '@/lib/badges'
import { CTA_LIME, FIELD, META_LINE, MICRO_BTN, MODAL_BOX, MODAL_SCRIM, TAPE } from './styleTokens'
import type { AdminUser } from './types'

interface BadgeView { id: BadgeId; grantedAt: string | null; reason: string | null }

/**
 * "Odznaki" for one player (Użytkownicy tab): grant or revoke the hand-given
 * badges (Oficjalny współtwórca, Moderator, Łowca bugów) with a reason, and
 * see every derived badge they already earn. POST/DELETE /api/admin/badges;
 * a grant notifies the player once.
 */
export default function BadgesModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [badges, setBadges] = useState<BadgeView[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [reasons, setReasons] = useState<Partial<Record<GrantableBadgeId, string>>>({})
  const [busy, setBusy] = useState<GrantableBadgeId | null>(null)

  useEffect(() => {
    let alive = true
    fetch(`/api/admin/badges?userId=${user.id}`)
      .then(async (r) => {
        const j = await r.json().catch(() => null)
        if (!alive) return
        if (r.ok && Array.isArray(j?.badges)) setBadges(j.badges)
        else setFailed(true)
      })
      .catch(() => alive && setFailed(true))
    return () => { alive = false }
  }, [user.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function act(badgeId: GrantableBadgeId, grant: boolean) {
    const reason = (reasons[badgeId] ?? '').trim()
    if (grant && reason.length < 3) { toast.error('Podaj powód (min. 3 znaki)'); return }
    setBusy(badgeId)
    try {
      const res = await fetch('/api/admin/badges', {
        method: grant ? 'POST' : 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, badgeId, reason }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(typeof j.error === 'string' ? j.error : 'Nie udało się'); return }
      if (Array.isArray(j.badges)) setBadges(j.badges)
      if (grant) toast.success(j.granted ? `Przyznano: ${BADGES[badgeId].name}` : 'Gracz już ma tę odznakę')
      else toast.success(j.removed ? `Odebrano: ${BADGES[badgeId].name}` : 'Nie było czego odebrać')
      setReasons((r) => ({ ...r, [badgeId]: '' }))
    } catch {
      toast.error('Błąd połączenia')
    } finally {
      setBusy(null)
    }
  }

  const byId = new Map((badges ?? []).map((b) => [b.id, b]))
  const derivedOnly = (badges ?? []).filter((b) => !b.grantedAt && !(GRANTABLE_BADGE_IDS as readonly string[]).includes(b.id))

  return (
    <div className={MODAL_SCRIM} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gg-admin-badges-title"
        className={`${MODAL_BOX} w-full max-w-[520px]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gg-panel-head">
          <span id="gg-admin-badges-title" className="font-num text-[13px] tracking-[2px] text-white">
            ODZNAKI · {(user.displayName || user.username).toUpperCase()}
          </span>
          <button type="button" onClick={onClose} aria-label="Zamknij" className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center border-0 bg-transparent font-mono text-lg font-bold text-white">
            ×
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4">
          {!badges && !failed && (
            <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-[var(--gg-pink)]" /></div>
          )}
          {failed && <p className="font-ui text-sm text-[var(--gg-pink)]">Nie udało się wczytać odznak.</p>}

          {badges && GRANTABLE_BADGE_IDS.map((id) => {
            const def = BADGES[id]
            const has = byId.get(id)
            const granted = !!has?.grantedAt
            const fromRole = !!has && !granted
            return (
              <div key={id} className="flex flex-col gap-2 border-b-2 border-dashed border-[var(--gg-rule)] pb-3 last:border-b-0">
                <div className="flex items-center gap-2.5">
                  <BadgeArt id={id} size={40} className="flex-none" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{def.name}</span>
                    <span className={META_LINE}>{def.how}</span>
                  </span>
                  {granted ? (
                    <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>MA</span>
                  ) : fromRole ? (
                    <span className={`${TAPE} bg-[var(--gg-cyan)] text-[#141118]`}>Z ROLI</span>
                  ) : null}
                </div>
                {granted && has?.reason && (
                  <p className="m-0 font-hand text-[16px] leading-tight text-[var(--gg-muted)]">„{has.reason}”</p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {granted ? (
                    <button
                      type="button"
                      disabled={busy === id}
                      onClick={() => act(id, false)}
                      className={`${MICRO_BTN} min-h-11 px-3 bg-[var(--gg-pink)] text-white`}
                    >
                      {busy === id && <Loader2 className="h-3 w-3 animate-spin" />}
                      Odbierz
                    </button>
                  ) : (
                    <>
                      <input
                        value={reasons[id] ?? ''}
                        onChange={(e) => setReasons((r) => ({ ...r, [id]: e.target.value }))}
                        placeholder="Powód dla gracza"
                        aria-label={`Powód: ${def.name}`}
                        maxLength={300}
                        className={`${FIELD} min-w-0 flex-1`}
                      />
                      <button
                        type="button"
                        disabled={busy === id || (reasons[id] ?? '').trim().length < 3}
                        onClick={() => act(id, true)}
                        className={`${CTA_LIME} min-h-11 px-3 text-[13px]`}
                      >
                        {busy === id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Przyznaj
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}

          {derivedOnly.length > 0 && (
            <div className="flex flex-col gap-2 pt-1">
              <span className="gg-meta">ZDOBYTE W GRZE</span>
              <div className="flex flex-wrap gap-2">
                {derivedOnly.map((b) => (
                  <span key={b.id} title={BADGES[b.id].how} className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2 py-1 font-ui text-[12px] font-bold text-[var(--gg-ink)]">
                    <BadgeArt id={b.id} size={20} />
                    {BADGES[b.id].name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
