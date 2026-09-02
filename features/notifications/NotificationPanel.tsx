'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ggIcon } from '@/lib/ggAssets'
import { GGMeta, ggStagger } from '@/components/gg'
import type { NotificationItem } from './useNotifications'

/**
 * Every notification type gets a piece of the design's own icon art. The
 * design draws these as a 38px die-cut square, so the art carries the meaning
 * that a lucide glyph used to.
 */
const TYPE_ART: Record<string, string> = {
  warn:                ggIcon('ui', 'bubble-alert'),
  ban:                 ggIcon('emoji', 'skull'),
  report_accepted:     ggIcon('fun', 'checkmark'),
  report_rejected:     ggIcon('fun', 'cross'),
  announcement:        ggIcon('ui', 'bubble-dots'),
  daily_reward:        ggIcon('ui', 'bubble-treasure'),
  weekly_reward:       ggIcon('fun', 'treasure-chest'),
  gift_received:       ggIcon('fun', 'gift'),
  friend_request:      ggIcon('emoji', 'fist-bump'),
  friend_accepted:     ggIcon('emoji', 'thumbs-up'),
  content_removed:     ggIcon('object', 'trash-can'),
  submission_rejected: ggIcon('nature', 'map-pin'),
}

const FALLBACK_ART = ggIcon('ui', 'bubble-dots')

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'przed chwilą'
  if (min < 60) return `${min} min temu`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} godz. temu`
  const d = Math.floor(h / 24)
  return `${d} dni temu`
}

interface Props {
  notifications: NotificationItem[]
  onMarkOne: (id: number) => void
  onClearAll: () => void
}

export default function NotificationPanel({ notifications, onMarkOne, onClearAll }: Props) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const router = useRouter()

  const unread = notifications.filter((n) => !n.read).length

  function toggleExpand(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }}
      transition={{ duration: 0.15 }}
      /* Below `sm` the bell sits mid-rail (search, theme toggle and avatar are
         still to its right), so a 330px box anchored to the bell's right edge
         ran off the LEFT of the screen and the panel was cut in half. On phones
         it therefore drops out of the bell's flow and pins itself to the
         viewport instead: 68px is the sticky bar (h-14 + its 4px bottom rule)
         plus a hair of breathing room. From `sm` up it is the old dropdown. */
      className="fixed inset-x-3 top-[68px] z-50 -rotate-[0.7deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),7px_8px_0_var(--gg-shadow)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[330px] sm:max-w-[calc(100vw-1.5rem)]"
    >
      {/* Title bar */}
      <div className="gg-panel-head py-2.5">
        <span className="font-num text-[13px] tracking-[2px] text-white">POWIADOMIENIA</span>
        <span className="flex items-center gap-2">
          {unread > 0 && (
            <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-[7px] py-px font-mono text-[10px] font-bold leading-tight tracking-[1px] text-[#141118]">
              {unread} NOWE
            </span>
          )}
          {notifications.length > 0 && (
            <button
              onClick={onClearAll}
              title="Wyczyść wszystkie"
              aria-label="Wyczyść wszystkie"
              className="flex cursor-pointer items-center border-0 bg-transparent p-0 opacity-70 transition-transform duration-150 hover:rotate-[-8deg] hover:opacity-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggIcon('object', 'trash-can')}
                alt=""
                aria-hidden
                draggable={false}
                className="w-[19px]"
              />
            </button>
          )}
        </span>
      </div>

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-3.5 py-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggIcon('emoji', 'ghost')}
            alt=""
            aria-hidden
            draggable={false}
            className="w-[54px] opacity-75"
          />
          <span className="font-hand text-[22px] text-[var(--gg-muted)]">cisza w eterze</span>
          <GGMeta>Zero nowych powiadomień</GGMeta>
        </div>
      ) : (
        /* Anchored to the top of the screen on mobile, the list can use the
           whole gap down to the bottom nav (13rem covers the bar above, the
           panel's own title bar and the dock below). */
        <div className="max-h-[calc(100dvh-13rem)] overflow-y-auto sm:max-h-[28rem]">
          {notifications.map((n, i) => {
            const art = TYPE_ART[n.type] ?? FALLBACK_ART
            const isExpanded = expanded.has(n.id)
            const isLong = n.body.length > 100

            return (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.read) onMarkOne(n.id)
                  if (n.link) {
                    router.push(n.link)
                  } else if (isLong) {
                    toggleExpand(n.id)
                  }
                }}
                className={`gg-stagger relative flex w-full cursor-pointer gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-3 text-left transition-colors last:border-b-0 hover:bg-[var(--gg-track)] ${
                  !n.read ? 'bg-[rgb(255_61_154_/_0.07)]' : ''
                }`}
                style={ggStagger(i, 6)}
              >
                {!n.read && (
                  <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-[var(--gg-pink)]" />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={art}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="mt-0.5 h-[34px] w-[34px] flex-none object-contain"
                />

                <div className="min-w-0 flex-1">
                  <p className="m-0 font-ui text-[13px] font-bold leading-tight text-[var(--gg-ink)]">
                    {n.title}
                  </p>
                  <p
                    className={`m-0 mt-1 font-ui text-[11px] leading-relaxed text-[var(--gg-muted)] ${
                      isExpanded ? '' : 'line-clamp-2'
                    }`}
                  >
                    {n.body}
                  </p>
                  {isLong && (
                    <span className="mt-1 inline-block font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-link)]">
                      {isExpanded ? '▲ Zwiń' : '▼ Rozwiń'}
                    </span>
                  )}
                  <span className="mt-1.5 block font-mono text-[9px] tracking-[1px] text-[var(--gg-meta)]">
                    {timeAgo(n.createdAt)}
                  </span>
                </div>

                {!n.read && (
                  <span
                    aria-hidden
                    className="mt-1.5 h-2.5 w-2.5 flex-none rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]"
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
