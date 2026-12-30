'use client'

import Link, { useLinkStatus } from 'next/link'
import { useEffect, useRef, type ReactNode } from 'react'

/** The tabs of the panel. In a narrow window they are one row, so the open one is moved into sight, and the page under them starts from its top. */
export function NavTabs({ open, children }: { open: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    row.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    row.current?.closest('.wp13-frame')?.scrollTo(0, 0)
  }, [open])
  return <div ref={row} className="wp13-tabs">{children}</div>
}

/** One tab. The next page is asked for only when it is pressed: nobody opens all of them, and each one costs a few queries. */
export function NavTab({ href, name, on, waits, what }: { href: string; name: string; on: boolean; /** how many things wait there */ waits?: number; /** and what they are, for a screen reader */ what?: string }) {
  return (
    <Link href={href} prefetch={false} className={`nav2 ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
      <Name>{name}</Name>
      {!!waits && <i>{waits > 99 ? '99+' : waits}<span className="sr-only"> {what}</span></i>}
    </Link>
  )
}

function Name({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus()
  return <span className={pending ? 'wp13-going' : ''}>{children}</span>
}
