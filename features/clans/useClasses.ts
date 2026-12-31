'use client'

import { useCallback, useEffect, useState } from 'react'
import type { ClassDetail, ClassesPayload } from './types'

const DAY = 86_400_000

export interface Classes extends ClassesPayload {
  /** Days until the player may change their class, 0 when they may now. Counted when the answer came. */
  wait: number
  /** they have just joined and may still correct a mistake */
  grace: boolean
}

/** Every class by its points, the rules, and where the player belongs. */
export function useClasses() {
  const [data, setData] = useState<Classes | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/clans', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const got = (await res.json()) as ClassesPayload
      const left = got.mine ? Date.parse(got.mine.switchOpensAt) - Date.now() : 0
      setData({ ...got, wait: got.mine && !got.mine.canSwitch ? Math.max(1, Math.ceil(left / DAY)) : 0, grace: !!got.mine?.canSwitch && left > 0 })
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => {
    const first = setTimeout(load, 0)
    return () => clearTimeout(first)
  }, [load])
  return { data, failed: failed && !data, load }
}

/** One class from the inside. What was seen before is shown again at once and refreshed behind it. */
export function useClass(slug: string | null) {
  const [got, setGot] = useState<Readonly<Record<string, ClassDetail | 'missing' | 'failed'>>>({})
  const load = useCallback(async (which: string) => {
    let answer: ClassDetail | 'missing' | 'failed'
    try {
      const res = await fetch(`/api/clans/${encodeURIComponent(which)}`, { cache: 'no-store' })
      answer = res.ok ? await res.json() : res.status === 404 ? 'missing' : 'failed'
    } catch {
      answer = 'failed'
    }
    setGot((was) => (answer === 'failed' && typeof was[which] === 'object' ? was : { ...was, [which]: answer }))
  }, [])
  useEffect(() => {
    if (!slug) return
    const first = setTimeout(() => load(slug), 0)
    return () => clearTimeout(first)
  }, [slug, load])
  const now = slug ? got[slug] : undefined
  return {
    detail: typeof now === 'object' ? now : null,
    missing: now === 'missing',
    failed: now === 'failed',
    reload: useCallback(async () => {
      if (slug) await load(slug)
    }, [slug, load]),
  }
}
