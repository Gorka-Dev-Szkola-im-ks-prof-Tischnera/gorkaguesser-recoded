'use client'

import { useState, useEffect, useRef } from 'react'
import { Bell } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNotifications } from './useNotifications'
import NotificationPanel from './NotificationPanel'

interface Props {
  initialUnreadCount: number
}

export default function NotificationBell({ initialUnreadCount }: Props) {
  const { notifications, unreadCount, markAllRead, markOneRead, clearAll } = useNotifications(initialUnreadCount)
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
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  function handleToggle() {
    if (!open) {
      setOpen(true)
      if (unreadCount > 0) markAllRead()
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
        className="relative p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
        aria-label="Powiadomienia"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-xs flex items-center justify-center font-bold leading-none">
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
