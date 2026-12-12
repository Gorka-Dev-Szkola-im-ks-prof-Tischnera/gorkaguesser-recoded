'use client'

import Link from 'next/link'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerChip } from '@/components/player'
import { BadgeArt, BadgeRow } from '@/components/badges'
import { usePresence, useRealtimeStore } from '@/components/realtime'
import type { ProfileSocial } from '@/lib/profileSocialTypes'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'
import { PresenceTape } from './PresenceTape'

const TAPE =
  'inline-flex min-h-7 flex-none items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase leading-tight tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'

/** "3 wspólnych znajomych" (a masculine-personal noun takes the genitive from 2 up). */
function mutualLabel(n: number) {
  return n === 1 ? '1 wspólny znajomy' : `${n} wspólnych znajomych`
}

/**
 * The status of the profile's owner as the viewer may see it: live from the
 * realtime socket once it is up, the server's snapshot until then. Hidden,
 * blocked and away all read "offline".
 */
export function useProfilePresence(userId: number, snapshot: ProfileSocial['presence'], enabled: boolean): { status: VisibleStatus; room: string | null } {
  const connected = useRealtimeStore((s) => s.connected)
  const live = usePresence(enabled ? [userId] : [])
  const entry = enabled && connected ? live.get(userId) : undefined
  return entry ? { status: entry.status, room: entry.room ?? null } : snapshot
}

/**
 * Under the name on a profile: the badge row, then a line of tapes (online
 * status, class, the GorkaAPI check) and the friends in common as a stack of
 * framed avatars that opens into a list of chips.
 */
export function SocialStrip({
  social,
  status,
  self,
  className,
}: {
  social: ProfileSocial
  /** The owner's status (useProfilePresence); null hides the tape (own profile). */
  status: VisibleStatus | null
  self: boolean
  className?: string
}) {
  const [openMutual, setOpenMutual] = useState(false)
  const mutual = social.mutual && social.mutual.count > 0 ? social.mutual : null
  const verifiedClass = social.gorkaApi.schoolClass

  return (
    <div className={cn('flex flex-col gap-2.5', className)}>
      {social.badges.length > 0 && <BadgeRow ids={social.badges.map((b) => b.id)} max={5} size={26} />}

      <div className="flex flex-wrap items-center gap-2">
        {status && <PresenceTape status={status} className="min-h-7 -rotate-1 py-0.5 shadow-[2px_2px_0_var(--gg-shadow)]" />}
        {social.schoolClass && (
          <span className={cn(TAPE, 'rotate-1 bg-[var(--gg-yellow)] text-[#141118]')}>Klasa {social.schoolClass}</span>
        )}
        {social.gorkaApi.verified && (
          <span
            className={cn(TAPE, '-rotate-[0.6deg] bg-[var(--gg-cyan)] text-[#141118]')}
            title={verifiedClass ? `Szkolne konto GorkaAPI, klasa ${verifiedClass}` : 'Szkolne konto GorkaAPI'}
          >
            <BadgeArt id="gorkaapi_verified" size={18} className="-my-1" />
            Zweryfikowany
          </span>
        )}
        {self && (
          <Link
            href="/znajomi"
            className={cn(TAPE, 'min-h-11 rotate-[0.5deg] bg-[var(--gg-lime)] text-[#141118] no-underline hover:bg-[var(--gg-yellow)]')}
          >
            Twoi znajomi
          </Link>
        )}
      </div>

      {mutual && (
        <div>
          <button
            type="button"
            aria-expanded={openMutual}
            aria-controls="gg-mutual-friends"
            onClick={() => setOpenMutual((v) => !v)}
            className="flex min-h-11 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
          >
            <span aria-hidden className="flex flex-none items-center pl-1">
              {mutual.players.slice(0, 4).map((p, i) => (
                <span key={p.id} className="-ml-2 first:ml-0" style={{ zIndex: 4 - i }}>
                  <UserAvatar avatarUrl={p.avatarUrl} username={p.username} size={28} frameEffect={p.cosmetics.frameEffect} />
                </span>
              ))}
            </span>
            <span className="border-b-2 border-dashed border-[var(--gg-rule)] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)]">
              {mutualLabel(mutual.count)}
            </span>
          </button>
          {openMutual && (
            <ul id="gg-mutual-friends" className="m-0 mt-2 flex list-none flex-col gap-1 border-l-[3px] border-dashed border-[var(--gg-rule)] p-0 pl-3">
              {mutual.players.map((p) => (
                <li key={p.id} className="min-h-11 py-1">
                  <PlayerChip player={p} size="sm" level={p.level} />
                </li>
              ))}
              {mutual.count > mutual.players.length && (
                <li className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                  i {mutual.count - mutual.players.length} więcej
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
