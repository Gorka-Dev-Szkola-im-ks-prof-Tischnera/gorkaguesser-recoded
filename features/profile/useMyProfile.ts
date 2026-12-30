'use client'

import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { openWear } from '@/features/loot'
import type { OwnProfileAnswer, ProfileChange, ProfileItem, SavedProfile } from '@/lib/profileSocialTypes'
import { call, type Answer } from './api'
import { dress, type Pocket } from './pockets'

/**
 * Your own profile, and everything you can change on it. A change is on the screen at once and goes to the server right after; when the
 * server refuses it, the profile is read again and the player hears why.
 */
export function useMyProfile() {
  const router = useRouter()
  const { update: updateSession } = useSession()
  const [me, setMe] = useState<OwnProfileAnswer | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    () => call<OwnProfileAnswer>('GET', '/api/profile').then((answer) => {
      if (answer.ok) setMe(answer.data)
      setError(answer.ok ? null : answer.error)
    }),
    [],
  )
  useEffect(() => {
    void load()
  }, [load])

  // One change after another, so the last one picked is the last one saved. When all of them are in, the island and the other pages follow.
  const line = useRef<Promise<void>>(Promise.resolve())
  const waiting = useRef(0)
  const send = (change: () => Promise<Answer<unknown>>) => {
    waiting.current++
    line.current = line.current.then(change).then(async (answer) => {
      waiting.current--
      if (!answer.ok) {
        say(answer.error, { bad: true })
        await load()
      }
      if (waiting.current === 0) router.refresh()
    })
  }

  const put = (pocket: Pocket, item: ProfileItem | null) => setMe((m) => m && dress(m, pocket, item))
  const putAndSend = (pocket: Pocket, item: ProfileItem | null) => {
    put(pocket, item)
    send(() => (item ? call('POST', '/api/shop/equip', { itemId: item.id }) : call('POST', '/api/shop/unequip', { category: pocket.category })))
  }

  /** Puts `item` on, or takes off what is on. A frame is put on in a scene of its own, which saves it itself. */
  const wear = (pocket: Pocket, item: ProfileItem | null) => {
    const before = me?.[pocket.worn] ?? null
    const undo = () => putAndSend(pocket, before)
    if (item && pocket.category === 'avatar_frame') {
      return openWear({
        item,
        onDone: () => {
          put(pocket, item)
          say(`Założono: ${item.name}`, { undo, sound: null })
          router.refresh()
        },
      })
    }
    putAndSend(pocket, item)
    say(item ? `Założono: ${item.name}` : `Zdjęto: ${before?.name}`, { undo, sound: 'stick' })
  }

  /** Saves some of the profile and shows what the server made of it. The answer is the reason it was refused, or null. */
  const change = async (part: ProfileChange): Promise<string | null> => {
    const answer = await call<SavedProfile>('PATCH', '/api/profile', part)
    if (!answer.ok) return answer.error
    setMe((m) => m && { ...m, ...answer.data })
    if (part.displayName !== undefined) {
      // the name is in the session too, and on the island
      void updateSession({ displayName: answer.data.displayName }).then(() => router.refresh())
    }
    return null
  }

  /** A new photo or cover is up: the island and every list show it too. */
  const pictures = (part: Partial<OwnProfileAnswer>) => {
    setMe((m) => m && { ...m, ...part })
    router.refresh()
  }

  return { me, setMe, error, load, wear, change, pictures }
}

export type MyProfileState = ReturnType<typeof useMyProfile>
