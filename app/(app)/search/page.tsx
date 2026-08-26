import Image from 'next/image'
import Link from 'next/link'
import { SearchBar } from '@/components/SearchBar'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { Search, UserRound } from 'lucide-react'

interface Props {
  searchParams: Promise<{ q?: string }>
}

export default async function SearchPage({ searchParams }: Props) {
  const session = await auth()
  if (!session) redirect('/')

  const { q = '' } = await searchParams
  const query = q.trim()

  const users = query.length >= 2
    ? await prisma.user.findMany({
        where: { username: { contains: query }, isBanned: false },
        select: { id: true, username: true, avatarUrl: true, level: true, totalScore: true, gamesPlayed: true, isAdmin: true, isModerator: true },
        take: 20,
        orderBy: { username: 'asc' },
      })
    : []

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
          <Search className="h-5 w-5 text-indigo-400" />
        </div>
        <h1 className="font-display text-2xl uppercase tracking-[1px]">Szukaj graczy</h1>
      </div>

      <SearchBar variant="inline" />

      {query.length >= 2 ? (
        <>
          <p className="text-sm text-slate-500">
            {users.length === 0
              ? `Brak wyników dla "${query}"`
              : `${users.length} wynik${users.length === 1 ? '' : users.length < 5 ? 'i' : 'ów'} dla "${query}"`
            }
          </p>

          <div className="space-y-2">
            {users.map((u) => (
              <Link
                key={u.id}
                href={`/profile/${u.username}`}
                className="flex items-center gap-4 bg-slate-900 hover:bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl px-4 py-3 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/20"
              >
                <div className="w-12 h-12 rounded-full bg-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                  {u.avatarUrl ? (
                    <Image src={u.avatarUrl} alt={u.username} width={48} height={48} className="object-cover" unoptimized />
                  ) : (
                    <span className="text-lg font-bold text-slate-300">{u.username[0].toUpperCase()}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-100">{u.username}</span>
                    {u.isAdmin && (
                      <span className="text-[10px] font-bold bg-rose-600 text-white px-1.5 py-0.5 rounded-md">ADMIN</span>
                    )}
                    {u.isModerator && !u.isAdmin && (
                      <span className="text-[10px] font-bold bg-indigo-600 text-white px-1.5 py-0.5 rounded-md">MOD</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Poziom {u.level} · {u.gamesPlayed} gier · {u.totalScore.toLocaleString()} pkt
                  </p>
                </div>
                <span className="text-xs text-indigo-400 font-medium shrink-0">Zobacz profil →</span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 py-16 text-slate-500">
          <UserRound className="h-12 w-12 opacity-30" />
          <p className="text-sm">Wpisz co najmniej 2 znaki, aby wyszukać gracza</p>
        </div>
      )}
    </div>
  )
}
