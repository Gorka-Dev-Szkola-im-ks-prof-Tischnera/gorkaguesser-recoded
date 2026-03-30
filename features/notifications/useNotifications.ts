'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

export interface NotificationItem {
  id: number
  type: string
  title: string
  body: string
  link: string | null
  read: boolean
  createdAt: string
}

export function useNotifications(initialUnreadCount: number) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount)
  const [loading, setLoading] = useState(false)
  const fetchedRef = useRef(false)

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications')
      if (!res.ok) return
      const data = await res.json()
      setNotifications(data.notifications)
      setUnreadCount(data.unreadCount)
    } catch {
      // silently ignore network errors
    }
  }, [])

  useEffect(() => {
    if (!fetchedRef.current) {
      fetchedRef.current = true
      fetchNotifications()
    }

    const interval = setInterval(fetchNotifications, 60_000)
    const onFocus = () => fetchNotifications()
    window.addEventListener('focus', onFocus)

    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [fetchNotifications])

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    setUnreadCount(0)
    try {
      await fetch('/api/notifications/mark-all-read', { method: 'POST' })
    } catch {
      // optimistic — ignore failure
    }
  }, [])

  const markOneRead = useCallback(async (id: number) => {
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n))
    setUnreadCount((prev) => Math.max(0, prev - 1))
    try {
      await fetch(`/api/notifications/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: true }),
      })
    } catch {
      // optimistic — ignore failure
    }
  }, [])

  const clearAll = useCallback(async () => {
    setNotifications([])
    setUnreadCount(0)
    try {
      await fetch('/api/notifications', { method: 'DELETE' })
    } catch {
      // optimistic — ignore failure
    }
  }, [])

  return { notifications, unreadCount, loading, markAllRead, markOneRead, clearAll }
}
