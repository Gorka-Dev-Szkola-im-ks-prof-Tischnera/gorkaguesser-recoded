import Link from 'next/link'
import { ArrowLeft, Sparkles, Bug, Wrench, AlertCircle, Check } from 'lucide-react'
import Footer from '@/components/Footer'

const CHANGELOG_ENTRIES = [
  {
    version: '0.1.0',
    date: '16 kwietnia 2026',
    status: 'beta',
    sections: [
      {
        title: 'Nowości',
        icon: Sparkles,
        color: 'text-violet-400',
        items: [
          'Oficjalne otwarcie GórkaGuesser w fazie Otwartej Bety',
          'Tryb Solo – 5 rund z systemem XP i monet',
          'Tryb Versus – multiplayer do 10 graczy w jednym pokoju',
          'System poziomów z nagrodami',
          'Sklep z kosmetykami (avatary, bannery, ramki)',
          'Karnet sezonowy z progresywnym odkrywaniem',
          'System questów dziennych i tygodniowych',
          'Rankingi sezonowe z snapshoty Top 100',
          'System znajomych i powiadomień real-time',
          'Panel moderacji do zarządzania zgłoszeniami',
          'Funkcja przesyłania lokalizacji (dla moderatorów)',
          'Profil użytkownika z historią i statystykami',
        ]
      },
      {
        title: 'Ważne informacje',
        icon: AlertCircle,
        color: 'text-amber-400',
        items: [
          'Aplikacja jest w fazie OTWARTEJ BETY – mogą pojawić się błędy',
          'Niektóre sekcje (sklep, karnet) są niedokończone i będą uzupełniane',
          'Postęp z okresu beta będzie zachowany po premierze',
          'Możesz zgłaszać błędy i sugestie w sekcji kontaktu',
          'Dołącz do naszego Discorda: wkrótce',
        ]
      },
      {
        title: 'Znane problemy',
        icon: Bug,
        color: 'text-rose-400',
        items: [
          'Niektóre linki na stronie mogą nie działać',
          'Chat w trybie Versus może mieć problemy z bardzo długimi wiadomościami',
          'Sklep zawiera tylko podstawowe kosmetyki – trwa rozszerzanie oferty',
          'Panel admina jest dostępny tylko dla wyznaczonych moderatorów',
        ]
      },
      {
        title: 'Plany na przyszłość',
        icon: Wrench,
        color: 'text-emerald-400',
        items: [
          'Więcej trybów gry (Battle Royale, Time Attack)',
          'System turniejów i mistrzostw',
          'Integracja z Discord',
          'Mobile app (iOS/Android)',
          'Lokalizacja do większej liczby języków',
          'System czatów prywatnych',
          'Nowe efekty i animacje',
        ]
      }
    ]
  }
]

export default function ChangelogPage() {
  return (
    <>
      <div className="min-h-screen bg-slate-950">
        {/* Header */}
        <div className="border-b border-slate-800/60 bg-gradient-to-b from-slate-900 to-slate-950 sticky top-0 z-40">
          <div className="max-w-4xl mx-auto px-4 py-6">
            <Link href="/home" className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-300 transition-colors text-sm font-medium mb-4">
              <ArrowLeft className="h-4 w-4" />
              Wróć do domu
            </Link>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-100">Changelog</h1>
            <p className="text-slate-400 mt-2">Historia zmian i aktualizacji GórkaGuesser</p>
          </div>
        </div>

        {/* Content */}
        <div className="max-w-4xl mx-auto px-4 py-8 space-y-12">
          {CHANGELOG_ENTRIES.map((entry) => (
            <div key={entry.version} className="space-y-6">
              {/* Version header */}
              <div className="flex items-center gap-4 pb-4 border-b border-slate-800/40">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h2 className="text-2xl font-black text-slate-100">v{entry.version}</h2>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-violet-500/20 border border-violet-500/30 text-violet-300">
                      {entry.status === 'beta' ? 'OTWARTA BETA' : 'WYDANIE'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">{entry.date}</p>
                </div>
                <div className="text-4xl">🚀</div>
              </div>

              {/* Sections */}
              <div className="grid gap-6">
                {entry.sections.map((section) => {
                  const Icon = section.icon
                  return (
                    <div key={section.title} className="bg-gradient-to-br from-slate-900/60 to-slate-950 border border-slate-800/40 rounded-xl p-6 hover:border-slate-700/60 transition-colors">
                      <div className="flex items-center gap-3 mb-4">
                        <div className={`p-2 rounded-lg bg-slate-800/40 ${section.color}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <h3 className={`text-lg font-bold ${section.color}`}>{section.title}</h3>
                      </div>
                      <ul className="space-y-2">
                        {section.items.map((item, i) => (
                          <li key={i} className="flex items-start gap-3 text-slate-300 text-sm leading-relaxed">
                            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-slate-600 shrink-0 block" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}

          {/* CTA */}
          <div className="bg-gradient-to-r from-violet-600/20 to-indigo-600/20 border border-violet-500/20 rounded-xl p-8 text-center mt-12">
            <h3 className="text-xl font-bold text-slate-100 mb-2">Chcesz nam pomóc?</h3>
            <p className="text-slate-400 mb-4">Znalazłeś błąd? Masz sugestię? Skontaktuj się z nami!</p>
            <Link href="/contact" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold transition-colors">
              Napisz do nas
            </Link>
          </div>
        </div>
      </div>

      <Footer />
    </>
  )
}
