'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-8">
        <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-300 text-sm transition-colors">
          <ArrowLeft className="h-4 w-4" /> Powrót
        </button>

        <div>
          <h1 className="font-display text-3xl uppercase tracking-[1px] text-slate-50">Warunki korzystania</h1>
          <p className="text-slate-500 text-sm mt-1">Ostatnia aktualizacja: marzec 2026</p>
        </div>

        <div className="space-y-6 text-slate-300 text-sm leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">1. Opis serwisu</h2>
            <p>GórkaGuesser to gra edukacyjna polegająca na odgadywaniu miejsc na terenie szkoły na podstawie zdjęć panoramicznych. Serwis przeznaczony jest dla uczniów i pracowników szkoły.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">2. Zasady konta</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Każda osoba może posiadać jedno konto.</li>
              <li>Zabrania się udostępniania konta innym osobom.</li>
              <li>Nazwa użytkownika nie może zawierać wulgaryzmów ani treści obraźliwych.</li>
              <li>Administrator może zablokować lub usunąć konto naruszające regulamin.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">3. Dodawanie treści</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Przesyłane zdjęcia panoramiczne muszą być wykonane wyłącznie na terenie szkoły.</li>
              <li>Zabrania się przesyłania zdjęć przedstawiających osoby bez ich zgody.</li>
              <li>Wszystkie lokacje przechodzą weryfikację przez moderatora przed opublikowaniem.</li>
              <li>Administrator zastrzega sobie prawo do usunięcia dowolnej treści bez podania przyczyny.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">4. Odpowiedzialność</h2>
            <p>Serwis dostarczany jest w stanie „takim jaki jest", bez gwarancji ciągłości działania. Twórcy nie ponoszą odpowiedzialności za ewentualne przerwy w działaniu lub utratę danych.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">5. Zmiany regulaminu</h2>
            <p>Regulamin może być zmieniany. O istotnych zmianach użytkownicy będą informowani za pośrednictwem serwisu.</p>
          </section>
        </div>

        <div className="pt-4 border-t border-slate-800 flex gap-4 text-xs text-slate-600">
          <Link href="/privacy" className="hover:text-slate-400 transition-colors">Polityka prywatności</Link>
          <Link href="/regulamin" className="hover:text-slate-400 transition-colors">Regulamin</Link>
        </div>
      </div>
    </div>
  )
}
