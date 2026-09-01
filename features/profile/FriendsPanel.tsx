'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { ggIcon } from '@/lib/ggAssets'
import { GGChip, GGMeta, GGPanel } from '@/components/gg'

interface Friend { id: number; username: string; displayName: string; avatarUrl: string | null; level: number; isOnline: boolean }
interface PendingFriend extends Friend { friendshipId: number }

export function FriendsPanel({ cardStyle }: { cardStyle: React.CSSProperties | undefined }) {
  const [friends, setFriends] = useState<Friend[]>([])
  const [pendingIncoming, setPendingIncoming] = useState<PendingFriend[]>([])

  const fetchFriends = useCallback(async () => {
    const res = await fetch('/api/friends')
    if (res.ok) {
      const d = await res.json()
      setFriends(d.friends)
      setPendingIncoming(d.pendingIncoming)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fire-on-mount fetch, same shape as the page's own pre-refactor effect
    fetchFriends()
  }, [fetchFriends])

  async function respondFriendRequest(userId: number, action: 'accept' | 'reject') {
    const res = await fetch(`/api/friends/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (res.ok) {
      toast.success(action === 'accept' ? 'Zaakceptowano zaproszenie!' : 'Odrzucono zaproszenie')
      fetchFriends()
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
                <div key={p.id} className="flex items-center gap-2.5">
                  <span className="h-8 w-8 flex-none overflow-hidden rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                    {p.avatarUrl ? (
                      <Image src={p.avatarUrl} alt="" width={32} height={32} className="h-full w-full object-cover" unoptimized />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center font-ui text-xs font-black text-[var(--gg-ink)]">
                        {(p.displayName || p.username)[0].toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                    {p.displayName || p.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => respondFriendRequest(p.id, 'accept')}
                    aria-label={`Akceptuj zaproszenie od ${p.displayName || p.username}`}
                    className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => respondFriendRequest(p.id, 'reject')}
                    aria-label={`Odrzuć zaproszenie od ${p.displayName || p.username}`}
                    className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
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
            <GGMeta>ZERO ZNAJOMYCH —<br />ZAPROŚ KOGOŚ Z RANKINGU</GGMeta>
            <Link
              href="/leaderboard"
              className="mt-1 inline-flex items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] no-underline shadow-[2px_2px_0_var(--gg-shadow)]"
            >
              Zobacz ranking
            </Link>
          </div>
        ) : (
          friends.map((f) => (
            <Link
              key={f.id}
              href={`/profile/${f.username}`}
              className="flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 no-underline transition-colors last:border-0 hover:bg-[var(--gg-paper)]"
            >
              <span className="h-7 w-7 flex-none overflow-hidden rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                {f.avatarUrl ? (
                  <Image src={f.avatarUrl} alt="" width={28} height={28} className="h-full w-full object-cover" unoptimized />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-ui text-[11px] font-black text-[var(--gg-ink)]">
                    {(f.displayName || f.username)[0].toUpperCase()}
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                {f.displayName || f.username}
              </span>
              <span
                className={
                  f.isOnline
                    ? 'border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-0.5 font-mono text-[8px] font-bold tracking-[1px] text-[#141118]'
                    : 'border-2 border-dashed border-[var(--gg-sketch)] px-1.5 py-0.5 font-mono text-[8px] font-bold tracking-[1px] text-[var(--gg-meta)]'
                }
              >
                {f.isOnline ? 'ONLINE' : 'OFFLINE'}
              </span>
            </Link>
          ))
        )}
      </div>
    </GGPanel>
  )
}
