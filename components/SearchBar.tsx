'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Search, X, Loader2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface SearchResult {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  level: number
}

interface SearchBarProps {
  variant?: 'navbar' | 'inline'
}

export function SearchBar({ variant = 'inline' }: SearchBarProps) {
  const [open, setOpen] = useState(variant === 'inline')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (variant === 'navbar') setOpen(false)
        setResults([])
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [variant])

  // Focus when opened (navbar variant)
  useEffect(() => {
    if (open && variant === 'navbar') inputRef.current?.focus()
  }, [open, variant])

  const search = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (q.length < 2) { setResults([]); return }
    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`)
        if (res.ok) setResults(await res.json())
      } finally {
        setLoading(false)
      }
    }, 250)
  }, [])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setQuery(e.target.value)
    search(e.target.value)
  }

  function handleSelect(username: string) {
    router.push(`/profile/${username}`)
    setQuery('')
    setResults([])
    if (variant === 'navbar') setOpen(false)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setQuery('')
      setResults([])
      if (variant === 'navbar') setOpen(false)
    }
    if (e.key === 'Enter' && query.trim().length >= 2) {
      router.push(`/search?q=${encodeURIComponent(query.trim())}`)
      setQuery('')
      setResults([])
      if (variant === 'navbar') setOpen(false)
    }
  }

  if (variant === 'navbar') {
    return (
      <div ref={containerRef} className="relative flex items-center">
        <AnimatePresence>
          {open ? (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 200, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Szukaj gracza..."
                  className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl pl-8 pr-8 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-500 transition-colors"
                />
                {loading ? (
                  <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500 animate-spin" />
                ) : query ? (
                  <button onClick={() => { setQuery(''); setResults([]) }} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                    <X className="h-3.5 w-3.5 text-slate-500 hover:text-slate-300 transition-colors" />
                  </button>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <button
          onClick={() => setOpen((v) => !v)}
          className={`p-1.5 rounded-lg transition-colors ${open ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Results dropdown */}
        <AnimatePresence>
          {results.length > 0 && open && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="absolute right-0 top-full mt-2 w-64 bg-slate-900 border-2 border-[var(--gg-edge)] rounded-xl shadow-2xl overflow-hidden z-50"
            >
              {results.map((u) => (
                <button
                  key={u.id}
                  onClick={() => handleSelect(u.username)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-800 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                    {u.avatarUrl ? (
                      <Image src={u.avatarUrl} alt={u.username} width={32} height={32} className="object-cover" unoptimized />
                    ) : (
                      <span className="text-xs font-bold text-slate-300">{u.username[0].toUpperCase()}</span>
                    )}
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{u.username}</p>
                    <p className="text-xs text-slate-500">Poziom {u.level}</p>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    )
  }

  // Inline variant (for home page)
  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-400 z-10 pointer-events-none" />
        <input
          ref={inputRef}
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Szukaj gracza..."
          className="w-full bg-slate-800/80 border-2 border-[var(--gg-edge)] rounded-xl pl-9 pr-9 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-500 transition-colors backdrop-blur-sm"
        />
        {loading ? (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 animate-spin" />
        ) : query ? (
          <button onClick={() => { setQuery(''); setResults([]) }} className="absolute right-3 top-1/2 -translate-y-1/2">
            <X className="h-4 w-4 text-slate-500 hover:text-slate-300 transition-colors" />
          </button>
        ) : null}
      </div>

      <AnimatePresence>
        {results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute top-full mt-1.5 w-full bg-slate-900 border-2 border-[var(--gg-edge)] rounded-xl shadow-2xl overflow-hidden z-50"
          >
            {results.map((u) => (
              <button
                key={u.id}
                onClick={() => handleSelect(u.username)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-800 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                  {u.avatarUrl ? (
                    <Image src={u.avatarUrl} alt={u.displayName || u.username} width={32} height={32} className="object-cover" unoptimized />
                  ) : (
                    <span className="text-xs font-bold text-slate-300">{(u.displayName || u.username)[0].toUpperCase()}</span>
                  )}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-slate-100 truncate">{u.displayName || u.username}</p>
                  <p className="text-xs text-slate-500">@{u.username} · Poziom {u.level}</p>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
