'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'

/**
 * What is open, kept in the address (/shop?cat=ramki&item=12), so a reload, "back" from another page and a link sent to a friend land in the
 * same place. The function it returns writes there without asking the server. `follow` hears about every address somebody else wrote: a link
 * to the shop pressed while the shop is on the screen.
 */
export function useAddress(follow: (query: URLSearchParams) => void) {
  const query = useSearchParams()
  const here = query.toString()
  const [seen, setSeen] = useState(here)
  /** written by us and still on the way: the router tells about them a moment later */
  const [own, setOwn] = useState<readonly string[]>([])

  if (seen !== here) {
    setSeen(here)
    if (own.includes(here)) setOwn(own.slice(own.indexOf(here) + 1))
    else follow(query)
  }

  return (next: Record<string, string | number | null>) => {
    const to = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(next)) {
      if (value === null) to.delete(key)
      else to.set(key, String(value))
    }
    const line = to.toString()
    if (line === window.location.search.slice(1)) return
    setOwn((all) => [...all, line])
    window.history.replaceState(null, '', line ? `/shop?${line}` : '/shop')
  }
}
