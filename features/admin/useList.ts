'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useOptimistic, useTransition } from 'react'

/** What a long list shows. It lives in the address, so a reload, a link and the way back keep it. */
export interface ListQuery {
  /** the search */
  q: string
  /** the filter, '' for everything */
  stan: string
  /** a second filter, where one is not enough */
  typ: string
  strona: number
}

/** Changes the list: `show({ stan: 'ukryte' })`. The server looks for the rows; until they come `now` already has the new choice. */
export function useList(query: ListQuery) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  const [now, setNow] = useOptimistic(query)

  const show = (change: Partial<ListQuery>) => {
    // Another search or filter starts from its first page.
    const next = { ...now, strona: 1, ...change }
    const address = new URLSearchParams(params)
    for (const key of ['q', 'stan', 'typ', 'strona'] as const) {
      const value = key === 'strona' && next.strona === 1 ? '' : String(next[key])
      if (value) address.set(key, value)
      else address.delete(key)
    }
    start(() => {
      setNow(next)
      router.replace(`${pathname}?${address}`, { scroll: false })
    })
  }

  return { now, pending, show }
}
