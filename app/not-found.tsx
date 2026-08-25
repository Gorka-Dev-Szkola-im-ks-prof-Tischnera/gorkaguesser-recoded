import Link from 'next/link'
import { Home, MapPin } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="max-w-sm w-full text-center space-y-6">

        {/* Giant 404 with icon overlay */}
        <div className="relative">
          <p className="text-[8rem] font-black text-slate-800 leading-none select-none">404</p>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
              <MapPin className="h-8 w-8 text-indigo-400" />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">Nie znaleziono strony</h1>
          <p className="text-slate-400 text-sm">Ta lokacja nie istnieje lub nie masz do niej dostępu.</p>
        </div>

        <Link
          href="/home"
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-6 py-2.5 rounded-xl transition-all"
        >
          <Home className="h-4 w-4" />
          Wróć do strony głównej
        </Link>

      </div>
    </div>
  )
}
