'use client'

import { useCallback, useEffect, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import type { ProfileItem } from '@/lib/profileSocialTypes'
import { call } from './api'

/** What a list of the shop, somebody's wish list and your own have in common. */
export interface Wish extends ProfileItem {
  price: number
  currency: string
}

/** As many wishes that can still come true as the server takes. */
export const MAX_WISHES = 10

/** Your own wish list: friends see it and can give from it. */
export function useWishes() {
  const [list, setList] = useState<Wish[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    () => call<Wish[]>('GET', '/api/wishlist').then((answer) => {
      if (answer.ok) setList(answer.data)
      setError(answer.ok ? null : answer.error)
    }),
    [],
  )
  useEffect(() => {
    void load()
  }, [load])

  const add = async (item: Wish) => {
    setList((l) => [...(l ?? []).filter((x) => x.id !== item.id), item])
    const answer = await call('POST', `/api/wishlist/${item.id}`)
    if (answer.ok) return
    setList((l) => (l ?? []).filter((x) => x.id !== item.id))
    say(answer.error, { bad: true })
  }

  const remove = async (item: Wish) => {
    setList((l) => (l ?? []).filter((x) => x.id !== item.id))
    say(`Z listy znika: ${item.name}`, { sound: 'close', undo: () => void add(item) })
    const answer = await call('DELETE', `/api/wishlist/${item.id}`)
    if (answer.ok) return
    say(answer.error, { bad: true })
    void load()
  }

  // A thing of a finished season stays on the list until it is taken off, but it takes nobody's place.
  const left = MAX_WISHES - (list?.filter((x) => !x.season?.gone).length ?? 0)
  return { list, error, left, load, add, remove }
}
export type WishList = ReturnType<typeof useWishes>
