'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { ggAvatar, ggSvg } from '@/lib/ggAssets'
import { GGNum } from '@/components/gg'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName } from '@/components/player/PlayerName'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'

interface SearchResult {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  level: number
  /** From /api/search (lib/cosmetics.ts): frame, nickname style, font. */
  cosmetics?: PlayerCosmetics
}

interface SearchBarProps {
  variant?: 'navbar' | 'inline'
}

/** One hit in the dropdown — die-cut avatar, name, level numeral. */
function ResultRow({
  user,
  label,
  sub,
  onSelect,
}: {
  user: SearchResult
  label: string
  sub: string
  onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      className="flex w-full items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 text-left transition-colors last:border-b-0 hover:bg-[var(--gg-track)]"
    >
      <span aria-hidden className="relative h-9 w-9 flex-none">
        <UserAvatar
          avatarUrl={user.avatarUrl ?? ggAvatar(user.id)}
          username={user.username}
          size={36}
          frameEffect={user.cosmetics?.frameEffect ?? null}
        />
      </span>
      <span className="min-w-0 flex-1">
        <PlayerName
          name={label}
          nameEffect={user.cosmetics?.nameEffect}
          fontName={user.cosmetics?.fontName}
          className="font-ui text-sm font-bold text-[var(--gg-ink)]"
        />
        <span className="mt-0.5 block truncate font-mono text-[11px] tracking-[1px] text-[var(--gg-meta)]">
          {sub}
        </span>
      </span>
      <GGNum className="flex-none text-[13px] text-[var(--gg-link)] dark:text-[#B18FE0]">LVL {user.level}</GGNum>
    </button>
  )
}

/**
 * The results dropdown: a die-cut panel with the dark title bar bolted on top.
 * Module-level so it keeps its identity between keystrokes and the entrance
 * animation does not replay on every render.
 */
function ResultsPanel({ count, children }: { count: number; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      className="absolute right-0 top-full z-50 mt-2.5 w-72 max-w-[calc(100vw-1.5rem)] -rotate-[0.7deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),7px_8px_0_var(--gg-shadow)]"
    >
      <div className="gg-panel-head py-2">
        <span className="font-num text-[13px] tracking-[2px] text-white">GRACZE</span>
        <GGNum className="border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-px text-[11px] text-[#141118]">
          {count}
        </GGNum>
      </div>
      {children}
    </motion.div>
  )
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
              animate={{ width: 190, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="relative pr-2">
                <input
                  ref={inputRef}
                  value={query}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                  placeholder="SZUKAJ GRACZA"
                  aria-label="Szukaj gracza"
                  className="h-[34px] w-full border-2 border-[var(--gg-edge)] bg-[#241B33] px-2.5 pr-8 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] outline-none transition-colors placeholder:text-[#9587AE] focus:border-[var(--gg-pink)]"
                />
                {loading ? (
                  <Loader2 className="absolute right-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#9587AE]" />
                ) : query ? (
                  <button
                    onClick={() => { setQuery(''); setResults([]) }}
                    aria-label="Wyczyść"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer font-mono text-sm font-bold text-[#9587AE] transition-colors hover:text-[var(--gg-pink)]"
                  >
                    ×
                  </button>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <button
          onClick={() => setOpen((v) => !v)}
          title="Szukaj"
          aria-label="Szukaj"
          aria-expanded={open}
          className={`flex h-[34px] w-[34px] flex-none cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150 hover:rotate-6 ${
            open ? 'bg-[var(--gg-yellow)]' : 'bg-[#241B33]'
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggSvg('magnifying-glass')}
            alt=""
            aria-hidden
            draggable={false}
            className={`w-4 ${open ? '' : 'invert'}`}
          />
        </button>

        {/* Results dropdown */}
        <AnimatePresence>
          {results.length > 0 && open && (
            <ResultsPanel count={results.length}>
              {results.map((u) => (
                <ResultRow
                  key={u.id}
                  user={u}
                  label={u.username}
                  sub={`Poziom ${u.level}`}
                  onSelect={() => handleSelect(u.username)}
                />
              ))}
            </ResultsPanel>
          )}
        </AnimatePresence>
      </div>
    )
  }

  // Inline variant (search page)
  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggSvg('magnifying-glass')}
          alt=""
          aria-hidden
          draggable={false}
          className="gg-inkart pointer-events-none absolute left-3.5 top-1/2 z-10 w-4 -translate-y-1/2 opacity-70"
        />
        <input
          ref={inputRef}
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Szukaj gracza..."
          aria-label="Szukaj gracza"
          className="gg-field py-2.5 pl-10 pr-10 font-mono text-[13px] font-bold uppercase tracking-[1px]"
        />
        {loading ? (
          <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--gg-meta)]" />
        ) : query ? (
          <button
            onClick={() => { setQuery(''); setResults([]) }}
            aria-label="Wyczyść"
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer font-mono text-lg font-bold leading-none text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        ) : null}
      </div>

      <AnimatePresence>
        {results.length > 0 && (
          <ResultsPanel count={results.length}>
            {results.map((u) => (
              <ResultRow
                key={u.id}
                user={u}
                label={u.displayName || u.username}
                sub={`@${u.username}`}
                onSelect={() => handleSelect(u.username)}
              />
            ))}
          </ResultsPanel>
        )}
      </AnimatePresence>
    </div>
  )
}
