'use client'

import { useEffect, useRef, useState } from 'react'
import { useLayout } from '@/components/redesign/useLayout'
import type { Mark } from './pages'

/** How far below the top edge of the page a heading counts as being read, in the layout's pixels. */
const READ_LINE = 190
/** A jump passes other parts on its way: the mark stays on the one that was picked until the scrolling is over. */
const JUMP_MS = 900

/** Which part is being read: the last one whose top has gone past the reading line, or the last of all at the very end. */
function useReading(marks: Mark[]) {
  const { zoom, phone } = useLayout()
  const [on, setOn] = useState(marks[0]?.id)
  const until = useRef(0)
  useEffect(() => {
    const page = document.getElementById('tresc')
    if (!page) return
    const look = () => {
      if (performance.now() < until.current) return
      const line = page.getBoundingClientRect().top + READ_LINE * zoom
      const passed = marks.filter((m) => (document.getElementById(m.id)?.getBoundingClientRect().top ?? Infinity) < line)
      const atEnd = page.scrollTop > 0 && page.scrollTop + page.clientHeight >= page.scrollHeight - 4
      setOn((atEnd ? marks[marks.length - 1] : (passed[passed.length - 1] ?? marks[0]))?.id)
    }
    const first = requestAnimationFrame(look)
    page.addEventListener('scroll', look, { passive: true })
    return () => {
      cancelAnimationFrame(first)
      page.removeEventListener('scroll', look)
    }
  }, [marks, zoom, phone])
  const pick = (id: string) => {
    until.current = performance.now() + JUMP_MS
    setOn(id)
  }
  return { on, pick }
}

/** Links to the parts of a page. The one being read is marked. Plain fragment links, so they work before any script has loaded. */
export function Contents({ marks, numbered = true }: { marks: Mark[]; numbered?: boolean }) {
  const { on, pick } = useReading(marks)
  return (
    <ol className="gtocl">
      {marks.map((m, k) => (
        <li key={m.id}>
          <a href={`#${m.id}`} className={m.id === on ? 'on' : undefined} aria-current={m.id === on ? 'location' : undefined} onClick={() => pick(m.id)}>
            {numbered && <i aria-hidden>{k + 1}</i>}{m.name}
          </a>
        </li>
      ))}
    </ol>
  )
}
