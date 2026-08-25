import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { signOut } from '@/lib/auth'
import { notFound } from 'next/navigation'
import { ShieldX } from 'lucide-react'

export default async function BannedPage() {
  const session = await auth()

  if (!session?.user?.id) notFound()

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { isBanned: true, banReason: true },
  })

  if (!user?.isBanned) notFound()

  const banReason = user.banReason ?? null

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="max-w-sm w-full text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center mx-auto">
          <ShieldX className="h-10 w-10 text-rose-400" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">Konto zablokowane</h1>
          <p className="text-slate-400 text-sm">Twoje konto w GórkaGuesser zostało zablokowane.</p>
          {banReason && (
            <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-xl px-4 py-3 mt-4 text-left">
              <p className="text-slate-500 text-xs font-medium mb-1">Powód:</p>
              <p className="text-slate-300 text-sm">{banReason}</p>
            </div>
          )}
        </div>

        <p className="text-slate-600 text-xs leading-relaxed">
          Jeśli uważasz, że to błąd, skontaktuj się z administratorem szkoły.
        </p>

        <form
          action={async () => {
            'use server'
            await signOut({ redirectTo: '/login' })
          }}
        >
          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 border-2 border-[var(--gg-edge)] text-slate-300 text-sm font-semibold transition-colors"
          >
            Wyloguj się
          </button>
        </form>
      </div>
    </div>
  )
}
