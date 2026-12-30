'use client'

import { useEffect, useRef, useState } from 'react'

/** A scaled copy of any panorama, for the panel only. The original has up to 12 000 pixels across. */
export const panoramaCopy = (id: number) => `/api/admin/panoramas/${id}/image`

/*
 * The server makes each copy once, one at a time, and sends the original when too many wait. So a list asks for a few at once, and only
 * for the rows one can see.
 */
const AT_ONCE = 3
const waiting = new Set<() => void>()
let running = 0

function next() {
  for (const go of waiting) {
    if (running >= AT_ONCE) return
    waiting.delete(go)
    running++
    go()
  }
}

export function LocationThumb({ id }: { id: number }) {
  const box = useRef<HTMLSpanElement>(null)
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!box.current) return
    const url = panoramaCopy(id)
    const picture = new Image()
    let mine = false
    const release = () => {
      if (!mine) return
      mine = false
      running--
      next()
    }
    picture.onload = () => {
      setSrc(url)
      release()
    }
    picture.onerror = release
    const go = () => {
      mine = true
      picture.src = url
    }
    const watch = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return
      watch.disconnect()
      waiting.add(go)
      next()
    }, { rootMargin: '120px' })
    watch.observe(box.current)
    return () => {
      watch.disconnect()
      waiting.delete(go)
      picture.onload = null
      release()
    }
  }, [id])

  return <span ref={box} className="thumb" style={src ? { backgroundImage: `url(${src})` } : undefined} />
}
