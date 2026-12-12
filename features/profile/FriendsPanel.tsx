'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ggIcon } from '@/lib/ggAssets'
import { GGChip, GGMeta, GGPanel } from '@/components/gg'
import { PlayerChip } from '@/components/player'
import { usePresence, useRealtimeStore } from '@/components/realtime'
import type { FriendEntry, FriendsPayload, RequestEntry } from '@/lib/friendsShape'
import { PresenceTape } from './PresenceTape'
import { friendAction } from './friendApi'

/** The own profile's friends card: requests to answer, then up to this many friends (online first). */
const SHOWN = 8

export function FriendsPanel({ cardStyle }: { cardStyle: React.CSSProperties | undefined }) {
  const [friends, setFriends] = useState<FriendEntry[]>([])
  const [pendingIncoming, setPendingIncoming] = useState<RequestEntry[]>([])
  const connected = useRealtimeStore((s) => s.connected)
  const live = usePresence(friends.map((f) => f.id))
  const statusOf = (f: FriendEntry) => (connected ? live.get(f.id)?.status ?? f.status : f.status)

  const fetchFriends = useCallback(async () => {
    const res = await fetch('/api/friends')
    if (res.ok) {
      const d: FriendsPayload = await res.json()
      setFriends(d.friends)
      setPendingIncoming(d.incoming)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fire-on-mount fetch, same shape as the page's own pre-refactor effect
    fetchFriends()
  }, [fetchFriends])

  async function respondFriendRequest(userId: number, action: 'accept' | 'reject') {
    const res = await friendAction(userId, action)
    if (res.ok) {
      toast.success(action === 'accept' ? 'Zaakceptowano zaproszenie!' : 'Odrzucono zaproszenie')
      fetchFriends()
    } else {
      toast.error(res.error)
    }
  }

  return (
    <GGPanel
      tilt="r"
      title="Znajomi"
      action={<GGChip tone="lime" className="shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">{friends.length}</GGChip>}
    >
      <div style={cardStyle}>
        {pendingIncoming.length > 0 && (
          <div className="border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-3">
            <GGMeta className="mb-2">ZAPROSZENIA ({pendingIncoming.length})</GGMeta>
            <div className="flex flex-col gap-2.5">
              {pendingIncoming.map((p) => (
                <div key={p.id} className="flex items-center gap-1">
                  <PlayerChip player={p} size="sm" level={p.level} className="flex-1" />
                  <button
                    type="button"
                    onClick={() => respondFriendRequest(p.id, 'accept')}
                    aria-label={`Akceptuj zaproszenie od ${p.displayName || p.username}`}
                    className="flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => respondFriendRequest(p.id, 'reject')}
                    aria-label={`Odrzuć zaproszenie od ${p.displayName || p.username}`}
                    className="flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ggIcon('fun', 'cross')} alt="" aria-hidden draggable={false} className="w-6" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {friends.length === 0 && pendingIncoming.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-7 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('emoji', 'fist-bump')} alt="" aria-hidden draggable={false} className="w-10 opacity-70" />
            <GGMeta className="text-[11px]">ZERO ZNAJOMYCH.<br />ZAPROŚ KOGOŚ Z KLASY</GGMeta>
            <Link
              href="/znajomi?tab=sugestie"
              className="mt-1 inline-flex min-h-11 items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] no-underline shadow-[2px_2px_0_var(--gg-shadow)]"
            >
              Znajdź znajomych
            </Link>
          </div>
        ) : (
          <>
            {[...friends]
              .sort((a, b) => Number(statusOf(a) === 'offline') - Number(statusOf(b) === 'offline'))
              .slice(0, SHOWN)
              .map((f) => (
                <div
                  key={f.id}
                  className="flex items-center gap-2 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-1 transition-colors last:border-0 hover:bg-[var(--gg-paper)]"
                >
                  <PlayerChip player={f} size="sm" level={f.level} online={statusOf(f) !== 'offline'} className="flex-1" />
                  <PresenceTape status={statusOf(f)} />
                </div>
              ))}
            <Link
              href="/znajomi"
              className="flex min-h-11 items-center justify-center gap-2 border-t-2 border-dashed border-[var(--gg-rule)] px-3.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline hover:text-[var(--gg-pink)]"
            >
              {friends.length > SHOWN ? `Wszyscy znajomi (${friends.length})` : 'Znajomi: wyzwij, zaproś, szukaj'}
            </Link>
          </>
        )}
      </div>
    </GGPanel>
  )
}
