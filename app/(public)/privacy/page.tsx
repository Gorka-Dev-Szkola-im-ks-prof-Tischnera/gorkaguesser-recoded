'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-8">
        <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-300 text-sm transition-colors">
          <ArrowLeft className="h-4 w-4" /> Powrót
        </button>

        <div>
          <h1 className="text-3xl font-extrabold text-slate-50">Polityka prywatności</h1>
          <p className="text-slate-500 text-sm mt-1">Ostatnia aktualizacja: marzec 2026</p>
        </div>

        <div className="space-y-6 text-slate-300 text-sm leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">1. Jakie dane zbieramy</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-slate-200">Konto:</strong> nazwa użytkownika, adres e-mail, hasło (przechowywane w postaci zaszyfrowanej).</li>
              <li><strong className="text-slate-200">Aktywność w grze:</strong> wyniki rund, zdobyte punkty, monety, gemy, poziom doświadczenia.</li>
              <li><strong className="text-slate-200">Przesłane treści:</strong> zdjęcia panoramiczne dodane przez użytkownika.</li>
              <li><strong className="text-slate-200">Avatar:</strong> opcjonalne zdjęcie profilowe przesłane przez użytkownika.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">2. Jak używamy danych</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Do obsługi konta i uwierzytelnienia.</li>
              <li>Do wyświetlania tabeli wyników i statystyk gry.</li>
              <li>Do moderacji przesłanych treści.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">3. Udostępnianie danych</h2>
            <p>Dane nie są udostępniane podmiotom trzecim. Nazwa użytkownika i statystyki gry są widoczne publicznie w tabeli wyników.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">4. Pliki cookie i reklamy</h2>
            <p>Serwis używa sesyjnych plików cookie niezbędnych do działania logowania.</p>
            <p>Korzystamy z usługi <strong className="text-slate-200">Google AdSense</strong>, która może umieszczać pliki cookie (w tym plik cookie DART) w celu wyświetlania spersonalizowanych reklam na podstawie wizyt użytkownika w tej i innych witrynach internetowych. Możesz zrezygnować ze spersonalizowanych reklam, odrzucając zgody w banerze cookie widocznym przy pierwszej wizycie lub odwiedzając{' '}
              <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2">
                ustawienia reklam Google
              </a>.
            </p>
            <p>Więcej informacji o tym, jak Google przetwarza dane, znajdziesz w{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2">
                polityce prywatności Google
              </a>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">5. Usunięcie danych</h2>
            <p>Aby usunąć swoje konto i powiązane dane, skontaktuj się z administratorem szkoły lub osobą zarządzającą serwisem.</p>
          </section>
        </div>

        <div className="pt-4 border-t border-slate-800 flex gap-4 text-xs text-slate-600">
          <Link href="/terms" className="hover:text-slate-400 transition-colors">Warunki korzystania</Link>
          <Link href="/regulamin" className="hover:text-slate-400 transition-colors">Regulamin</Link>
        </div>
      </div>
    </div>
  )
}
