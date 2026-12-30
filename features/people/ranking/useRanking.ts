'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import type { LeaderboardPayload } from '@/app/(app)/leaderboard/leaderboardData'
import { readQuery, toAddress, toRequest, type RankQuery } from './boards'

interface Loaded {
  at: string
  query: RankQuery
  data: LeaderboardPayload
}

/**
 * The board that the address asks for. The first one comes from the server with the page; the next ones are fetched when the address changes,
 * so a sort, a page and a season can be sent as a link and the back button finds them again. While another order of the same board is on its
 * way the old rows stay (`waiting`); another board starts empty, because its columns are different.
 */
export function useRanking(first: { at: string; data: LeaderboardPayload | null }) {
  const params = useSearchParams()
  const query = useMemo(() => readQuery(params), [params])
  const at = toAddress(query)
  // `first.at` and not the address of now: going back brings the old page out of the router's cache, whatever the address has become since
  const [loaded, setLoaded] = useState<Loaded | null>(() => first.data && { at: first.at, query: readQuery(new URLSearchParams(first.at)), data: first.data })
  const [failed, setFailed] = useState<string | null>(first.data ? null : first.at)
  const here = loaded?.at === at
  const broken = failed === at

  useEffect(() => {
    if (here || broken) return
    const stop = new AbortController()
    fetch(toRequest(query), { signal: stop.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: LeaderboardPayload) => setLoaded({ at, query, data }))
      .catch(() => {
        if (!stop.signal.aborted) setFailed(at)
      })
    return () => stop.abort()
  }, [here, broken, at, query])

  const board = loaded && (here || (!broken && loaded.query.kind === query.kind && loaded.query.season === query.season)) ? loaded : null
  return {
    query,
    board,
    waiting: !here && !broken,
    failed: broken,
    retry: () => setFailed(null),
    go: (next: RankQuery) => window.history.replaceState(null, '', `/leaderboard${toAddress(next)}`),
  }
}
