'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { AlertTriangle, ShieldX, CheckCircle2, XCircle, Megaphone, Gift, Bell, UserPlus, UserCheck, ImageOff, MapPinOff, Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import type { NotificationItem } from './useNotifications'

const TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string }> = {
  warn:                { icon: AlertTriangle,  color: 'text-amber-400' },
  ban:                 { icon: ShieldX,        color: 'text-rose-400' },
  report_accepted:     { icon: CheckCircle2,   color: 'text-emerald-400' },
  report_rejected:     { icon: XCircle,        color: 'text-rose-400' },
  announcement:        { icon: Megaphone,      color: 'text-indigo-400' },
  daily_reward:        { icon: Gift,           color: 'text-emerald-400' },
  weekly_reward:       { icon: Gift,           color: 'text-cyan-400' },
  gift_received:       { icon: Gift,           color: 'text-emerald-400' },
  friend_request:      { icon: UserPlus,       color: 'text-indigo-400' },
  friend_accepted:     { icon: UserCheck,      color: 'text-emerald-400' },
  content_removed:     { icon: ImageOff,       color: 'text-rose-400' },
  submission_rejected: { icon: MapPinOff,      color: 'text-rose-400' },
}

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
      className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-1rem)] max-h-[50dvh] sm:max-h-[28rem] overflow-y-auto bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl shadow-2xl z-50"
    >
      <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2 sticky top-0 bg-slate-900 z-10">
        <Bell className="h-4 w-4 text-slate-400" />
        <span className="text-sm font-semibold text-slate-200 flex-1">Powiadomienia</span>
        {notifications.length > 0 && (
          <button
            onClick={onClearAll}
            title="Wyczyść wszystkie"
            className="text-slate-500 hover:text-rose-400 transition-colors p-1 rounded-lg hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="py-12 text-center">
          <Bell className="h-8 w-8 text-slate-700 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">Brak powiadomień</p>
        </div>
      ) : (
        <div>
          {notifications.map((n) => {
            const cfg = TYPE_CONFIG[n.type] ?? { icon: Bell, color: 'text-slate-400' }
            const Icon = cfg.icon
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
                className={`w-full text-left px-4 py-3 border-b border-slate-800/60 last:border-0 flex gap-3 transition-colors cursor-pointer hover:bg-slate-800/40 ${
                  !n.read ? 'bg-indigo-500/5 border-l-2 border-l-indigo-500' : ''
                } ${n.link ? 'hover:bg-slate-700/60' : ''}`}
              >
                <div className={`shrink-0 mt-0.5 ${cfg.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-100 leading-tight">{n.title}</p>
                  <p className={`text-xs text-slate-400 mt-0.5 leading-relaxed ${isExpanded ? '' : 'line-clamp-2'}`}>
                    {n.body}
                  </p>
                  {isLong && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-600 mt-0.5">
                      {isExpanded
                        ? <><ChevronUp className="h-3 w-3" /> Zwiń</>
                        : <><ChevronDown className="h-3 w-3" /> Rozwiń</>
                      }
                    </span>
                  )}
                  <p className="text-xs text-slate-600 mt-1">{timeAgo(n.createdAt)}</p>
                </div>
                {!n.read && (
                  <div className="shrink-0 mt-1.5 w-2 h-2 rounded-full bg-indigo-500" />
                )}
              </div>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
