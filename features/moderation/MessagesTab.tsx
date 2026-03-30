'use client'

import { useEffect, useState, useRef } from 'react'
import { toast } from 'sonner'
import { MessageCircle, CheckCircle2, XCircle, RefreshCw, Send, ChevronLeft, User, Clock } from 'lucide-react'

interface ThreadSummary {
  id: number
  subject: string
  status: string
  createdAt: string
  updatedAt: string
  guestName: string | null
  guestEmail: string | null
  user: { id: number; username: string; avatarUrl: string | null } | null
  messages: { body: string; isAdmin: boolean; createdAt: string }[]
}

interface Message {
  id: number
  body: string
  isAdmin: boolean
  createdAt: string
  guestName: string | null
  author: { id: number; username: string; avatarUrl: string | null; isAdmin: boolean } | null
}

interface Thread extends ThreadSummary {
  messages: Message[]
}

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  closed: 'bg-slate-700 text-slate-400 border-slate-600',
  solved: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
}
const STATUS_LABELS: Record<string, string> = { open: 'Otwarte', closed: 'Zamknięte', solved: 'Rozwiązane' }

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'przed chwilą'
  if (m < 60) return `${m} min temu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} godz. temu`
  return `${Math.floor(h / 24)} dni temu`
}

export default function MessagesTab({ defaultThreadId }: { defaultThreadId?: number }) {
  const [threads, setThreads] = useState<ThreadSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [activeThread, setActiveThread] = useState<Thread | null>(null)
  const [threadLoading, setThreadLoading] = useState(false)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => { fetchThreads() }, [])

  useEffect(() => {
    if (defaultThreadId && threads.length > 0) openThread(defaultThreadId)
  }, [defaultThreadId, threads])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeThread?.messages])

  async function fetchThreads() {
    setLoading(true)
    const res = await fetch('/api/contact')
    const data = await res.json()
    setThreads(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  async function openThread(id: number) {
    setThreadLoading(true)
    const res = await fetch(`/api/contact/threads/${id}`)
    const data = await res.json()
    setActiveThread(data)
    setThreadLoading(false)
  }

  async function sendReply() {
    if (!reply.trim() || !activeThread) return
    setSending(true)
    const res = await fetch(`/api/contact/threads/${activeThread.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: reply.trim() }),
    })
    if (res.ok) {
      const msg = await res.json()
      setActiveThread(t => t ? { ...t, messages: [...t.messages, msg] } : t)
      setReply('')
      setThreads(ts => ts.map(t => t.id === activeThread.id ? { ...t, updatedAt: new Date().toISOString() } : t))
    } else {
      const err = await res.json()
      toast.error(err.error ?? 'Błąd wysyłania')
    }
    setSending(false)
  }

  async function setStatus(status: string) {
    if (!activeThread) return
    setStatusUpdating(true)
    const res = await fetch(`/api/contact/threads/${activeThread.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      setActiveThread(t => t ? { ...t, status } : t)
      setThreads(ts => ts.map(t => t.id === activeThread.id ? { ...t, status } : t))
      toast.success(STATUS_LABELS[status])
    } else {
      toast.error('Błąd aktualizacji')
    }
    setStatusUpdating(false)
  }

  if (activeThread) {
    return (
      <div className="flex flex-col h-[70vh]">
        {/* Thread header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800 mb-3">
          <div className="flex items-start gap-3">
            <button onClick={() => setActiveThread(null)} className="mt-0.5 text-slate-500 hover:text-white transition-colors">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div>
              <p className="font-semibold text-slate-200 text-sm">{activeThread.subject}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeThread.user ? activeThread.user.username : (activeThread.guestName ?? 'Anonim')}
                {activeThread.guestEmail && ` · ${activeThread.guestEmail}`}
                {' · '}{timeAgo(activeThread.createdAt)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_STYLES[activeThread.status]}`}>
              {STATUS_LABELS[activeThread.status]}
            </span>
            {activeThread.status !== 'solved' && (
              <button onClick={() => setStatus('solved')} disabled={statusUpdating}
                className="p-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-400 transition-colors" title="Oznacz jako rozwiązane">
                <CheckCircle2 className="w-4 h-4" />
              </button>
            )}
            {activeThread.status !== 'closed' ? (
              <button onClick={() => setStatus('closed')} disabled={statusUpdating}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors" title="Zamknij">
                <XCircle className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={() => setStatus('open')} disabled={statusUpdating}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors" title="Otwórz ponownie">
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {threadLoading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" /></div>
          ) : activeThread.messages.map(msg => (
            <div key={msg.id} className={`flex gap-2.5 ${msg.isAdmin ? 'flex-row-reverse' : ''}`}>
              <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className={`max-w-[75%] ${msg.isAdmin ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  msg.isAdmin
                    ? 'bg-indigo-600 text-white rounded-tr-sm'
                    : 'bg-slate-800 text-slate-200 rounded-tl-sm'
                }`}>
                  {msg.body}
                </div>
                <span className="text-xs text-slate-600 px-1">
                  {msg.isAdmin ? (msg.author?.username ?? 'Moderator') : (msg.author?.username ?? msg.guestName ?? 'Użytkownik')}
                  {' · '}{timeAgo(msg.createdAt)}
                </span>
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Reply box */}
        {activeThread.status !== 'closed' ? (
          <div className="flex gap-2 pt-3 border-t border-slate-800">
            <textarea
              value={reply}
              onChange={e => setReply(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply() } }}
              placeholder="Napisz odpowiedź... (Enter = wyślij)"
              rows={2}
              className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
            <button onClick={sendReply} disabled={sending || !reply.trim()}
              className="px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white transition-colors self-end py-2">
              <Send className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <p className="text-center text-xs text-slate-600 pt-3 border-t border-slate-800">Wątek zamknięty — otwórz ponownie, aby odpowiedzieć.</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{threads.length} zgłoszeń</p>
        <button onClick={fetchThreads} className="text-xs text-slate-500 hover:text-white flex items-center gap-1 transition-colors">
          <RefreshCw className="w-3 h-3" /> Odśwież
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : threads.length === 0 ? (
        <div className="text-center py-16 text-slate-600">
          <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Brak wiadomości kontaktowych</p>
        </div>
      ) : threads.map(t => (
        <button key={t.id} onClick={() => openThread(t.id)}
          className="w-full text-left p-4 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/50 hover:border-slate-600 transition-all">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs px-1.5 py-0.5 rounded border ${STATUS_STYLES[t.status]}`}>
                  {STATUS_LABELS[t.status]}
                </span>
                <span className="text-sm font-medium text-slate-200 truncate">{t.subject}</span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {t.messages[0]?.body ?? ''}
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-xs text-slate-500">{t.user?.username ?? t.guestName ?? 'Anonim'}</p>
              <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1 justify-end">
                <Clock className="w-3 h-3" />{timeAgo(t.updatedAt)}
              </p>
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}
