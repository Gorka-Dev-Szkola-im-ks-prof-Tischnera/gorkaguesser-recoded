import { auth, signOut } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ShieldAlert } from 'lucide-react'
import VerifyRequiredClient from './VerifyRequiredClient'

export default async function VerifyRequiredPage() {
  const session = await auth()

  if (!session?.user?.email) redirect('/login')

  return (
    <div className="min-h-screen bg-[#0d0a1a] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-[#130d2b] border border-[#2d1f5e] rounded-2xl overflow-hidden shadow-2xl">
          {/* Accent bar */}
          <div className="h-1 bg-red-600" />

          <div className="px-8 py-8 text-center">
            <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center mx-auto mb-5">
              <ShieldAlert className="h-8 w-8 text-red-400" />
            </div>

            <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50 mb-2">Weryfikacja wymagana</h1>
            <p className="text-slate-400 text-sm leading-relaxed mb-1">
              Twój 3-dniowy okres próbny minął.
            </p>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Zweryfikuj adres e-mail, aby kontynuować grę i zachować konto w rankingach.
            </p>

            <VerifyRequiredClient email={session.user.email} />

            {/* Logout */}
            <div className="mt-4 pt-4 border-t border-[#2d1f5e]">
              <form
                action={async () => {
                  'use server'
                  await signOut({ redirectTo: '/login' })
                }}
              >
                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border-2 border-[var(--gg-edge)] text-slate-400 text-sm font-medium transition-colors"
                >
                  Wyloguj się
                </button>
              </form>
            </div>

            <p className="mt-4 text-xs text-slate-600">
              Potrzebujesz pomocy?{' '}
              <a href="/contact" className="text-violet-400 hover:text-violet-300 transition-colors">
                Skontaktuj się z nami
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
