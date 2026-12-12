'use client'

import { useState, useEffect, useRef } from 'react'
import { ggIcon } from '@/lib/ggAssets'
import { motion, AnimatePresence } from 'framer-motion'
import { useNotifications } from './useNotifications'
import NotificationPanel from './NotificationPanel'

interface Props {
  initialUnreadCount: number
}

export default function NotificationBell({ initialUnreadCount }: Props) {
  const { notifications, unreadCount, markAllRead, markOneRead, clearAll, refresh } = useNotifications(initialUnreadCount)
  const [open, setOpen] = useState(false)
  const [shake, setShake] = useState(false)
  const prevUnread = useRef(initialUnreadCount)
  const containerRef = useRef<HTMLDivElement>(null)

  // Shake bell when new notifications arrive
  useEffect(() => {
    if (unreadCount > prevUnread.current) {
      setShake(true)
      setTimeout(() => setShake(false), 600)
    }
    prevUnread.current = unreadCount
  }, [unreadCount])

  // Close panel on outside click
  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    // Touch too: the panel covers most of a phone screen, and iOS does not
    // reliably synthesise a mousedown for a tap on inert page chrome.
    document.addEventListener('touchstart', handleClick, { passive: true })
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('touchstart', handleClick)
    }
  }, [open])

  function handleToggle() {
    if (!open) {
      setOpen(true)
      // The list polls once a minute: opening the bell fetches it now, so a
      // friend request sent a moment ago is already there.
      void refresh().then((fresh) => {
        if ((fresh ?? unreadCount) > 0) markAllRead()
      })
    } else {
      setOpen(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <motion.button
        onClick={handleToggle}
        animate={shake ? { rotate: [0, -15, 15, -10, 10, -5, 5, 0] } : {}}
        transition={{ duration: 0.5 }}
        whileHover={{ rotate: -8, scale: 1.1 }}
        className="relative cursor-pointer border-0 bg-transparent p-0"
        aria-label="Powiadomienia"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggIcon('hexbtn', 'alert-rb')}
          alt=""
          aria-hidden
          draggable={false}
          className="block w-9"
          style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}
        />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-1 font-mono text-[11px] font-bold leading-none text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <NotificationPanel
            notifications={notifications}
            onMarkOne={markOneRead}
            onClearAll={clearAll}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
