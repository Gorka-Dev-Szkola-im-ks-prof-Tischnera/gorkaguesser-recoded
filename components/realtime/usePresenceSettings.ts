'use client'

import { useEffect, useState } from 'react'
import { isInvitePolicy, type InvitePolicy } from '@/lib/socket/realtimeContract'

export interface PresenceSettings {
  showOnline: boolean
  invitePolicy: InvitePolicy
}

export interface PresenceSettingsState {
  /** Null until loaded (or signed out). */
  value: PresenceSettings | null
  saving: boolean
  failed: boolean
  save: (patch: Partial<PresenceSettings>) => void
}

/**
 * The two privacy rows in Ustawienia ("Pokazuj, że jestem online", "Kto może
 * mnie zapraszać"), through /api/presence/settings: read when the sheet
 * opens, saved at once, put back if the save fails. The route also tells the
 * socket server, so friends see the change within a couple of seconds.
 */
export function usePresenceSettings(open: boolean, authed: boolean): PresenceSettingsState {
  const [value, setValue] = useState<PresenceSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!open || !authed) return
    let alive = true
    fetch('/api/presence/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { showOnline?: unknown; invitePolicy?: unknown } | null) => {
        if (!alive || !data) return
        if (typeof data.showOnline === 'boolean' && isInvitePolicy(data.invitePolicy)) {
          setValue({ showOnline: data.showOnline, invitePolicy: data.invitePolicy })
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [open, authed])

  function save(patch: Partial<PresenceSettings>) {
    if (!value) return
    const before = value
    setValue({ ...value, ...patch })
    setSaving(true)
    setFailed(false)
    fetch('/api/presence/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { showOnline?: unknown; invitePolicy?: unknown }) => {
        if (typeof data.showOnline === 'boolean' && isInvitePolicy(data.invitePolicy)) {
          setValue({ showOnline: data.showOnline, invitePolicy: data.invitePolicy })
        }
      })
      .catch(() => {
        setValue(before)
        setFailed(true)
      })
      .finally(() => setSaving(false))
  }

  return { value, saving, failed, save }
}
