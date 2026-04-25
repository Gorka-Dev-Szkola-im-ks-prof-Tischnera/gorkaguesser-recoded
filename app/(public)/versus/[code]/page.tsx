import type { Metadata } from 'next'
import Link from 'next/link'
import { Swords, Users, AlertCircle } from 'lucide-react'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import GuestJoinButton from './GuestJoinButton'

const OG_IMAGE = 'https://gorkaguesser.pl/opengraph/gorkaguesser_banner_grapg.png'

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params
  const room = await prisma.room.findUnique({
    where: { code: code.toUpperCase() },
    select: { code: true, status: true, currentPlayers: true, maxPlayers: true },
  })

  if (!room) {
    return {
      title: 'Pokój nie istnieje – GórkaGuesser',
      openGraph: { title: 'GórkaGuesser', description: 'Gra w zgadywanie miejsc w szkole', images: [OG_IMAGE] },
    }
  }

  return {
    title: 'Zaproszono Cię do gry – GórkaGuesser',
    description: 'Dołącz do pokoju multiplayer i zagraj ze znajomymi w GórkaGuesser',
    openGraph: {
      title: 'Zaproszono Cię do gry w GórkaGuesser!',
      description: 'Dołącz do pokoju multiplayer i zagraj ze znajomymi w GórkaGuesser',
      url: `https://gorkaguesser.pl/versus/${room.code}`,
      siteName: 'GórkaGuesser',
      images: [{ url: OG_IMAGE, width: 774, height: 442, alt: 'GórkaGuesser – zaproszenie do gry' }],
      locale: 'pl_PL',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Zaproszono Cię do gry w GórkaGuesser!',
      description: 'Dołącz do pokoju multiplayer i zagraj ze znajomymi',
      images: [OG_IMAGE],
    },
  }
}

export default async function VersusInvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const upperCode = code.toUpperCase()

  const [session, room] = await Promise.all([
    auth(),
    prisma.room.findUnique({
      where: { code: upperCode },
      select: { code: true, status: true, currentPlayers: true, maxPlayers: true, gamemode: true },
    }),
  ])

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div
        className="w-full max-w-sm rounded-2xl overflow-hidden"
        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        {/* Header */}
        <div
          className="px-6 py-5 flex items-center gap-3"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(99,102,241,0.08)' }}
        >
          <div className="p-2 rounded-xl" style={{ background: 'rgba(99,102,241,0.2)' }}>
            <Swords className="h-5 w-5 text-indigo-400" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-widest">GórkaGuesser</p>
            <p className="text-sm font-bold text-slate-200">Zaproszenie do gry</p>
          </div>
        </div>

        <div className="px-6 py-6 space-y-5">
          {room ? (
            <>
              {/* Room info */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Kod pokoju</span>
                  <span className="font-mono font-black text-lg text-slate-200 tracking-widest">{room.code}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Gracze</span>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-300">
                    <Users className="h-3.5 w-3.5 text-slate-500" />
                    {room.currentPlayers}/{room.maxPlayers}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Status</span>
                  {room.status === 'waiting' ? (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399', border: '1px solid rgba(16,185,129,0.25)' }}>
                      Oczekuje
                    </span>
                  ) : (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(251,191,36,0.12)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.25)' }}>
                      W trakcie
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-1">
                {session?.user ? (
                  <Link
                    href={`/versus?join=${upperCode}`}
                    className="block w-full py-3 rounded-xl font-bold text-sm text-center text-white transition-colors"
                    style={{ background: 'rgba(99,102,241,0.85)' }}
                  >
                    Dołącz do gry
                  </Link>
                ) : (
                  <>
                    <Link
                      href={`/login?callbackUrl=${encodeURIComponent(`/versus?join=${upperCode}`)}`}
                      className="block w-full py-3 rounded-xl font-bold text-sm text-center text-white transition-colors"
                      style={{ background: 'rgba(99,102,241,0.85)' }}
                    >
                      Zaloguj się i dołącz
                    </Link>
                    <GuestJoinButton code={upperCode} />
                    <p className="text-[11px] text-slate-600 text-center pt-1">
                      Goście nie mogą pisać na czacie
                    </p>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <AlertCircle className="h-8 w-8 text-slate-600" />
              <p className="text-slate-400 font-semibold">Pokój nie istnieje</p>
              <p className="text-slate-600 text-sm">Pokój mógł zostać zamknięty lub link jest nieprawidłowy.</p>
              <Link
                href="/versus"
                className="mt-2 px-4 py-2 rounded-xl text-sm font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
                style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)' }}
              >
                Przejdź do lobby
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
