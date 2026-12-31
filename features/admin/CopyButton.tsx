'use client'

import { useEffect, useRef, useState } from 'react'

/** Puts `text` on the clipboard and says so on the button for a moment. */
export function CopyButton({ text, what, name = 'Kopiuj' }: { text: string; /** what it copies, for a screen reader */ what: string; name?: string }) {
  const [said, setSaid] = useState<'Skopiowane' | 'Nie da się' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    const ok = await navigator.clipboard?.writeText(text).then(() => true, () => false)
    setSaid(ok ? 'Skopiowane' : 'Nie da się')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setSaid(null), 1800)
  }
  return (
    <>
      <button type="button" className="b g s" aria-label={`${name}: ${what}`} onClick={copy}>{said ?? name}</button>
      <span className="sr-only" role="status">{said && `${what}: ${said.toLowerCase()}`}</span>
    </>
  )
}
