import Image from 'next/image'
import Link from 'next/link'
import { SearchBar } from '@/components/SearchBar'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { ggArt, ggAvatar, ggIcon, ggSvg } from '@/lib/ggAssets'
import { GGButton, GGHeading, GGMeta, GGNum, GGSurface } from '@/components/gg'

interface Props {
  searchParams: Promise<{ q?: string }>
}

/* The inline SearchBar is shared chrome; these descendant overrides pull its
   input onto the die-cut sketch field the design draws, without editing it. */
const FIELD_SKIN = [
  '[&_.rounded-xl]:rounded-none',
  '[&_input]:border-[3px] [&_input]:border-dashed [&_input]:border-[var(--gg-sketch)]',
  '[&_input]:bg-[var(--gg-card)] [&_input]:px-[42px] [&_input]:py-3',
  '[&_input]:font-mono [&_input]:text-[13px] [&_input]:font-bold',
  '[&_input]:uppercase [&_input]:tracking-[1px] [&_input]:text-[var(--gg-ink)]',
  '[&_input:focus]:border-solid [&_input:focus]:border-[var(--gg-pink)]',
  '[&_svg]:text-[var(--gg-pink)]',
].join(' ')

export default async function SearchPage({ searchParams }: Props) {
  // Open to logged-out visitors: the listing is public data, so a guest gets
  // the same results plus a nudge to sign in. Nothing here needs the session.
  const session = await auth()
  const isGuest = !session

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
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-9">
      <GGHeading level={1} className="mb-5" style={{ textShadow: '3px 3px 0 var(--gg-cyan)' }}>
        Szukaj graczy
      </GGHeading>

      {/* Search field + die-cut magnifier block */}
      <div className="mb-7 flex items-stretch gap-3">
        <div className={`relative min-w-0 flex-1 ${FIELD_SKIN}`}>
          <SearchBar variant="inline" />
        </div>
        <span
          aria-hidden
          className="flex h-[52px] w-[52px] flex-none rotate-[1.5deg] items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggSvg('magnifying-glass')} alt="" draggable={false} className="gg-inkart w-7" />
        </span>
      </div>

      {/* Guest banner — search works logged out, everything social does not. */}
      {isGuest && (
        <GGSurface
          variant="deep"
          tilt="r"
          className="mb-6 flex flex-wrap items-center gap-3 px-4 py-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('object', 'key')} alt="" aria-hidden draggable={false} className="w-9 flex-none" />
          <span className="min-w-0 flex-1 font-ui text-sm font-bold text-white">
            Przeglądasz jako gość
            <span className="mt-0.5 block font-mono text-[10px] font-bold tracking-[1px] text-[#9587AE]">
              ZALOGUJ SIĘ, ŻEBY DODAWAĆ ZNAJOMYCH I WYSYŁAĆ PREZENTY
            </span>
          </span>
          <GGButton as={Link} href="/login?callbackUrl=%2Fsearch" size="sm" className="flex-none text-sm">
            Zaloguj się
          </GGButton>
        </GGSurface>
      )}

      {query.length >= 2 ? (
        <>
          <GGMeta className="mb-4">
            {users.length === 0
              ? `Brak wyników dla "${query}"`
              : `${users.length} wynik${users.length === 1 ? '' : users.length < 5 ? 'i' : 'ów'} dla "${query}"`
            }
          </GGMeta>

          {users.length === 0 ? (
            <GGSurface variant="sketch" className="flex flex-col items-center gap-2.5 px-5 py-14">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggArt('emptyNoResults')} alt="" aria-hidden draggable={false} className="w-[120px] opacity-80" />
              <span className="font-hand text-2xl text-[var(--gg-muted)]">nikogo tu nie ma</span>
              <GGMeta>SPRÓBUJ INNEJ NAZWY</GGMeta>
            </GGSurface>
          ) : (
            <div className="flex flex-col gap-2.5">
              {users.map((u, i) => (
                <GGSurface
                  key={u.id}
                  as={Link}
                  href={`/profile/${u.username}`}
                  className={`flex items-center gap-3 px-4 py-3 no-underline shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-[3px] ${i % 2 ? 'rotate-[0.3deg]' : '-rotate-[0.3deg]'}`}
                >
                  <span className="relative h-14 w-14 flex-none overflow-hidden rounded-full border-[3px] border-[var(--gg-edge)] bg-[var(--gg-track)] shadow-[2px_3px_0_var(--gg-shadow)]">
                    {u.avatarUrl ? (
                      <Image src={u.avatarUrl} alt="" width={56} height={56} className="h-full w-full object-cover" unoptimized />
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={ggAvatar(u.id)} alt="" aria-hidden draggable={false} className="h-full w-full object-cover" />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-ui text-[15px] font-bold text-[var(--gg-ink)]">{u.username}</span>
                      {u.isAdmin && (
                        <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-[7px] py-0.5 font-mono text-[9px] font-bold leading-none tracking-[1px] text-white">ADMIN</span>
                      )}
                      {u.isModerator && !u.isAdmin && (
                        <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-[7px] py-0.5 font-mono text-[9px] font-bold leading-none tracking-[1px] text-[#141118]">MOD</span>
                      )}
                    </span>
                    <GGMeta className="mt-1">
                      {u.gamesPlayed} GIER · {u.totalScore.toLocaleString('pl-PL')} PKT
                    </GGMeta>
                  </span>

                  <GGNum className="flex-none text-[15px] text-[#B18FE0]">LVL {u.level}</GGNum>
                </GGSurface>
              ))}
            </div>
          )}
        </>
      ) : (
        <GGSurface variant="sketch" className="flex flex-col items-center gap-2.5 px-5 py-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggSvg('magnifying-glass')} alt="" aria-hidden draggable={false} className="gg-inkart w-20 opacity-55" />
          <span className="font-hand text-2xl text-[var(--gg-muted)]">kogo szukamy?</span>
          <GGMeta>WPISZ MIN. 2 ZNAKI, ABY WYSZUKAĆ</GGMeta>
        </GGSurface>
      )}
    </div>
  )
}
