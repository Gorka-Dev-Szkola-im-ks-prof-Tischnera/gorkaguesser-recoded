'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { Megaphone, Loader2, Send } from 'lucide-react'

interface Announcement {
  id: number
  title: string
  body: string
  createdAt: string
  author: { username: string }
}

export default function AnnouncementsTab() {
  const { data: session } = useSession()
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [posting, setPosting] = useState(false)

  useEffect(() => {
    fetch('/api/announcements')
      .then((r) => r.json())
      .then(setAnnouncements)
      .finally(() => setLoading(false))
  }, [])

  async function handlePost(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !body.trim()) return
    setPosting(true)
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), body: body.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        setAnnouncements((prev) => [j, ...prev])
        setTitle(''); setBody('')
        toast.success('Ogłoszenie opublikowane i wysłane do wszystkich użytkowników')
      } else {
        toast.error(j.error)
      }
    } finally {
      setPosting(false)
    }
  }

  return (
    <div className="mt-4 space-y-6">
      {/* Post form — admin only */}
      {session?.user.isAdmin && (
        <form onSubmit={handlePost} className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <Megaphone className="h-4 w-4 text-indigo-400" />
            <h3 className="font-semibold text-slate-200 text-sm">Nowe ogłoszenie</h3>
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tytuł ogłoszenia..."
            maxLength={100}
            required
            className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Treść ogłoszenia..."
            maxLength={1000}
            rows={3}
            required
            className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 resize-none"
          />
          <div className="flex items-center justify-between">
            <span className="text-slate-600 text-xs">{body.length}/1000</span>
            <button
              type="submit"
              disabled={posting || !title.trim() || !body.trim()}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
            >
              {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Opublikuj
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-12 text-center">
          <p className="text-3xl mb-3">📣</p>
          <p className="text-slate-300 font-semibold">Brak ogłoszeń</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-semibold text-slate-100">{a.title}</h4>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full font-semibold">ADMIN</span>
                  <span className="text-xs text-slate-500">
                    {new Date(a.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed">{a.body}</p>
              <p className="text-slate-600 text-xs">{a.author.username}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
