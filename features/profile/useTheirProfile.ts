'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePresence, useRealtimeStore } from '@/components/realtime'
import type { ProfileSocial, PublicProfileAnswer } from '@/lib/profileSocialTypes'
import { call } from './api'

/** Somebody else's profile. `missing`: nobody has this nick, or the account is banned, which reads the same to everybody but the staff. */
export function useTheirProfile(username: string) {
  const [who, setWho] = useState<PublicProfileAnswer | null>(null)
  const [refused, setRefused] = useState<{ text: string; missing: boolean } | null>(null)
  const load = useCallback(
    () => call<PublicProfileAnswer>('GET', `/api/users/${encodeURIComponent(username)}`).then((answer) => {
      if (answer.ok) setWho(answer.data)
      setRefused(answer.ok ? null : { text: answer.error, missing: answer.status === 404 })
    }),
    [username],
  )
  useEffect(() => {
    void load()
  }, [load])
  return { who, setWho, load, error: refused?.text ?? null, missing: refused?.missing ?? false }
}

/**
 * What they do right now, as this viewer may see it: live once the socket is up, the server's snapshot until then. Hidden, blocked and
 * away all read "offline", and so does everybody to a guest.
 */
export function usePresenceOf(userId: number, snapshot: ProfileSocial['presence'], enabled: boolean): ProfileSocial['presence'] {
  const connected = useRealtimeStore((s) => s.connected)
  const live = usePresence(enabled ? [userId] : [])
  const now = enabled && connected ? live.get(userId) : undefined
  return now ? { status: now.status, room: now.room ?? null } : snapshot
}
