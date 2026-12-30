'use client'

import type { ComponentProps } from 'react'

/** A link to another part of the sign-in screen. It has a real address (a new tab, a bookmark), but a plain click only changes the paper. */
export function InPlace({ onGo, ...link }: ComponentProps<'a'> & { href: string; onGo: () => void }) {
  return (
    <a
      {...link}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        onGo()
      }}
    />
  )
}
