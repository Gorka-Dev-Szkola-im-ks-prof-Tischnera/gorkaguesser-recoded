'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { Mail, MessageCircle, CheckCircle, Send, MapPin, Clock, ChevronRight } from 'lucide-react'
import Footer from '@/components/Footer'

const CONTACT_CARDS = [
  {
    icon: MessageCircle,
    label: 'Discord',
    value: 'discord.gg/8ZwGyV73E8',
    href: 'https://discord.gg/8ZwGyV73E8',
    iconBg: 'bg-indigo-500/20',
    iconColor: 'text-indigo-400',
  },
  {
    icon: Mail,
    label: 'Email',
    value: 'kontakt@gorkaguesser.pl',
    href: 'mailto:kontakt@gorkaguesser.pl',
    iconBg: 'bg-violet-500/20',
    iconColor: 'text-violet-400',
  },
]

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

interface ThreadSummary {
  id: number
  subject: string
  status: string
  updatedAt: string
  messages: { body: string }[]
}

interface Message {
  id: number
  body: string
  isAdmin: boolean
  createdAt: string
  author: { username: string } | null
  guestName: string | null
}

interface Thread extends ThreadSummary {
  messages: Message[]
}

function ThreadView({ threadId, onBack }: { threadId: number; onBack: () => void }) {
  const [thread, setThread] = useState<Thread | null>(null)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    fetch(`/api/contact/threads/${threadId}`)
      .then(r => r.json())
      .then(setThread)
  }, [threadId])

  async function sendReply() {
    if (!reply.trim() || !thread) return
    setSending(true)
    const res = await fetch(`/api/contact/threads/${thread.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: reply.trim() }),
    })
    if (res.ok) {
      const msg = await res.json()
      setThread(t => t ? { ...t, messages: [...t.messages, msg] } : t)
      setReply('')
    }
    setSending(false)
  }

  if (!thread) return <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6">
      <div className="flex items-start justify-between gap-3 mb-4 pb-4 border-b border-slate-800">
        <div>
          <button onClick={onBack} className="text-xs text-slate-500 hover:text-white mb-2 transition-colors">← Powrót</button>
          <h3 className="font-semibold text-white">{thread.subject}</h3>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full border flex-shrink-0 ${STATUS_STYLES[thread.status]}`}>
          {STATUS_LABELS[thread.status]}
        </span>
      </div>

      <div className="space-y-3 mb-4 max-h-80 overflow-y-auto">
        {thread.messages.map(msg => (
          <div key={msg.id} className={`flex gap-2 ${msg.isAdmin ? 'flex-row-reverse' : ''}`}>
            <div className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm ${
              msg.isAdmin ? 'bg-indigo-600 text-white rounded-tr-sm' : 'bg-slate-800 text-slate-200 rounded-tl-sm'
            }`}>
              <p>{msg.body}</p>
              <p className="text-xs mt-1 opacity-60">
                {msg.isAdmin ? (msg.author?.username ?? 'Moderator') : (msg.author?.username ?? msg.guestName ?? 'Ty')}
                {' · '}{timeAgo(msg.createdAt)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {thread.status !== 'closed' ? (
        <div className="flex gap-2 pt-3 border-t border-slate-800">
          <textarea
            value={reply}
            onChange={e => setReply(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply() } }}
            placeholder="Napisz odpowiedź..."
            rows={2}
            className="flex-1 px-3 py-2 bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
          />
          <button onClick={sendReply} disabled={sending || !reply.trim()}
            className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-slate-700 disabled:text-slate-500 text-white self-end transition-colors">
            <Send className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-slate-600 pt-3 border-t border-slate-800">Wątek zamknięty.</p>
      )}
    </div>
  )
}

export default function ContactPage() {
  const { data: session, status } = useSession()
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [errors, setErrors] = useState<Partial<typeof form>>({})
  const [threads, setThreads] = useState<ThreadSummary[]>([])
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null)

  useEffect(() => {
    if (session?.user?.id) {
      fetch('/api/contact').then(r => r.json()).then(d => setThreads(Array.isArray(d) ? d : []))
    }
  }, [session])

  function validate() {
    const e: Partial<typeof form> = {}
    if (!session && !form.name.trim()) e.name = 'Pole wymagane'
    if (!session && !form.email.trim()) e.email = 'Pole wymagane'
    else if (!session && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Nieprawidłowy email'
    if (!form.subject.trim()) e.subject = 'Pole wymagane'
    if (!form.message.trim()) e.message = 'Pole wymagane'
    return e
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) { setErrors(errs); return }
    setErrors({})
    setLoading(true)
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    setLoading(false)
    if (res.ok) {
      const { threadId } = await res.json()
      setSent(true)
      if (session?.user?.id) {
        fetch('/api/contact').then(r => r.json()).then(d => setThreads(Array.isArray(d) ? d : []))
        setActiveThreadId(threadId)
      }
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }))
    if (errors[e.target.name as keyof typeof errors]) setErrors(er => ({ ...er, [e.target.name]: undefined }))
  }

  if (activeThreadId) {
    return (
      <>
        <div className="min-h-screen bg-slate-950">
          <div className="max-w-2xl mx-auto px-4 py-12">
            <ThreadView threadId={activeThreadId} onBack={() => setActiveThreadId(null)} />
          </div>
        </div>
        <Footer />
      </>
    )
  }

  return (
    <>
      <div className="min-h-screen bg-slate-950">
        {/* Hero */}
        <div className="relative overflow-hidden bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-violet-900/20 via-transparent to-transparent pointer-events-none" />
          <div className="max-w-4xl mx-auto px-4 py-16 relative">
            <div className="flex items-center gap-2 text-violet-400 text-sm font-medium mb-4">
              <MapPin className="w-4 h-4" />
              <span>GórkaGuesser</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">Kontakt</h1>
            <p className="text-slate-400 text-lg max-w-xl">
              Masz pytania, sugestie lub zgłoszenia błędów? Napisz do nas, odpiszemy w ciągu 24–48 godzin.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 py-12 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left — contact info */}
            <div className="flex flex-col gap-4">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1">Znajdź nas</h2>
              {CONTACT_CARDS.map(({ icon: Icon, label, value, href, iconBg, iconColor }) => (
                <a key={label} href={href}
                  className="flex items-start gap-3 p-4 rounded-xl border-2 border-[var(--gg-edge)] bg-slate-900 transition-colors group">
                  <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                    <Icon className={`w-4 h-4 ${iconColor}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 mb-0.5">{label}</p>
                    <p className="text-sm text-slate-300 group-hover:text-white transition-colors truncate">{value}</p>
                  </div>
                </a>
              ))}
              <div className="p-4 rounded-xl bg-violet-900/20 border border-violet-800/40">
                <p className="text-xs text-violet-300 leading-relaxed">
                  <span className="font-semibold">Czas odpowiedzi:</span><br />
                  Zazwyczaj 24–48 godzin. W weekendy może być dłużej.
                </p>
              </div>
            </div>

            {/* Right — form */}
            <div className="lg:col-span-2">
              <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 sm:p-8">
                {sent ? (
                  <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
                    <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <CheckCircle className="w-8 h-8 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl uppercase tracking-[1px] text-white mb-2">Wiadomość wysłana!</h3>
                      <p className="text-slate-400 text-sm max-w-sm">
                        {session ? 'Możesz śledzić swoją rozmowę poniżej.' : 'Odpiszemy na Twój adres email w ciągu 24–48 godzin.'}
                      </p>
                    </div>
                    <button onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }) }}
                      className="mt-2 text-sm text-violet-400 hover:text-violet-300 transition-colors">
                      Wyślij kolejną wiadomość
                    </button>
                  </div>
                ) : (
                  <>
                    <h2 className="text-lg font-semibold text-white mb-6">Wyślij wiadomość</h2>
                    {status === 'loading' ? (
                      <div className="flex justify-center py-12">
                        <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : (
                    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
                      {!session && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1.5">Imię / Nick <span className="text-rose-500">*</span></label>
                            <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="Twoje imię lub nick"
                              className={`w-full px-3.5 py-2.5 bg-slate-800 border rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition ${errors.name ? 'border-rose-500' : 'border-slate-700'}`} />
                            {errors.name && <p className="mt-1 text-xs text-rose-400">{errors.name}</p>}
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1.5">Email <span className="text-rose-500">*</span></label>
                            <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="twoj@email.pl"
                              className={`w-full px-3.5 py-2.5 bg-slate-800 border rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition ${errors.email ? 'border-rose-500' : 'border-slate-700'}`} />
                            {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email}</p>}
                          </div>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Temat <span className="text-rose-500">*</span></label>
                        <select name="subject" value={form.subject} onChange={handleChange}
                          className={`w-full px-3.5 py-2.5 bg-slate-800 border rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500 transition ${errors.subject ? 'border-rose-500' : 'border-slate-700'}`}>
                          <option value="" disabled>Wybierz temat...</option>
                          <option value="Zgłoszenie błędu">Zgłoszenie błędu</option>
                          <option value="Sugestia / pomysł">Sugestia / pomysł</option>
                          <option value="Problem z kontem">Problem z kontem</option>
                          <option value="Pytanie o grę">Pytanie o grę</option>
                          <option value="Współpraca">Współpraca</option>
                          <option value="Inne">Inne</option>
                        </select>
                        {errors.subject && <p className="mt-1 text-xs text-rose-400">{errors.subject}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Wiadomość <span className="text-rose-500">*</span></label>
                        <textarea name="message" value={form.message} onChange={handleChange} rows={5}
                          placeholder="Opisz swój problem lub pytanie..."
                          className={`w-full px-3.5 py-2.5 bg-slate-800 border rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition resize-none ${errors.message ? 'border-rose-500' : 'border-slate-700'}`} />
                        {errors.message && <p className="mt-1 text-xs text-rose-400">{errors.message}</p>}
                      </div>
                      <button type="submit" disabled={loading}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-violet-600 hover:bg-violet-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold rounded-lg transition-colors text-sm">
                        {loading ? (
                          <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Wysyłanie...</>
                        ) : (
                          <><Send className="w-4 h-4" />Wyślij wiadomość</>
                        )}
                      </button>
                    </form>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Past threads — only for logged-in users */}
          {session && threads.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-widest mb-4">Twoje zgłoszenia</h2>
              <div className="space-y-2">
                {threads.map(t => (
                  <button key={t.id} onClick={() => setActiveThreadId(t.id)}
                    className="w-full text-left p-4 rounded-xl bg-slate-900 border-2 border-[var(--gg-edge)] transition-all flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-xs px-1.5 py-0.5 rounded border ${STATUS_STYLES[t.status]}`}>{STATUS_LABELS[t.status]}</span>
                        <span className="text-sm font-medium text-slate-200 truncate">{t.subject}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{t.messages[0]?.body ?? ''}</p>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-slate-600 flex-shrink-0">
                      <Clock className="w-3 h-3" />{timeAgo(t.updatedAt)}
                      <ChevronRight className="w-3.5 h-3.5 ml-1" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <Footer />
    </>
  )
}
