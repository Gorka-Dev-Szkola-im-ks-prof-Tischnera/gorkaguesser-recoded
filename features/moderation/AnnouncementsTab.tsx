'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGEmptyState } from '@/components/gg'

interface Announcement {
  id: number
  title: string
  body: string
  createdAt: string
  author: { username: string }
}

/** Mono micro-caption that must keep its own casing (nicks, timestamps). */
const META_LINE = 'font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]'

/** The loud pink primary — the design's WYŚLIJ button. */
const SUBMIT_BTN =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60'

/** Dashed sketch input — every field in the design is drawn, not moulded. */
const SKETCH_INPUT =
  'w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]'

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
        <form onSubmit={handlePost} className="gg-surface -rotate-[0.3deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="flex items-center gap-2 font-num text-[13px] tracking-[2px] text-white">
              <GGIcon group="ui" name="bubble-alert" size={16} /> NOWE OGŁOSZENIE
            </span>
          </div>
          <div className="flex flex-col gap-3.5 p-4">
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">TYTUŁ</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tytuł ogłoszenia…"
                maxLength={100}
                required
                className={`${SKETCH_INPUT} font-ui text-sm font-bold`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">TREŚĆ</span>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Treść ogłoszenia…"
                maxLength={1000}
                rows={3}
                required
                className={`${SKETCH_INPUT} resize-none font-ui text-sm leading-relaxed`}
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <span className="gg-meta">
                <span className="font-num text-[13px] text-[var(--gg-ink)] tabular-nums">{body.length}</span> / 1000
              </span>
              <button
                type="submit"
                disabled={posting || !title.trim() || !body.trim()}
                className={SUBMIT_BTN}
                style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
              >
                {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="rocket" size={16} />}
                Opublikuj
              </button>
            </div>
          </div>
        </form>
      )}

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-pink)]" />
        </div>
      ) : announcements.length === 0 ? (
        <div className="gg-sketch">
          <GGEmptyState
            className="py-12"
            icon={<GGIcon group="ui" name="bubble-dots" size={46} className="opacity-70" />}
            title="cisza w eterze"
            hint="BRAK OGŁOSZEŃ"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a, i) => (
            <div key={a.id} className={`gg-surface space-y-2 p-4 ${i % 2 ? 'rotate-[0.3deg]' : '-rotate-[0.3deg]'}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">{a.title}</h4>
                <div className="flex flex-none items-center gap-2">
                  <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]">ADMIN</span>
                  <span className="gg-meta">
                    {new Date(a.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>
              <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">{a.body}</p>
              <p className={META_LINE}>{a.author.username}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
