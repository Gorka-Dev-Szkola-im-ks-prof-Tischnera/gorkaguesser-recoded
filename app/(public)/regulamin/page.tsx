'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function ReguaminPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-8">
        <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-300 text-sm transition-colors">
          <ArrowLeft className="h-4 w-4" /> Powrót
        </button>

        <div>
          <h1 className="font-display text-3xl uppercase tracking-[1px] text-slate-50">Regulamin</h1>
          <p className="text-slate-500 text-sm mt-1">Ostatnia aktualizacja: marzec 2026</p>
        </div>

        <div className="space-y-6 text-slate-300 text-sm leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§1. Postanowienia ogólne</h2>
            <p>Niniejszy regulamin określa zasady korzystania z serwisu GórkaGuesser, przeznaczonego dla uczniów i pracowników Szkoły Górki. Korzystanie z serwisu oznacza akceptację niniejszego regulaminu.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§2. Rejestracja i konto</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Rejestracja w serwisie jest dobrowolna i bezpłatna.</li>
              <li>Każdy użytkownik może posiadać wyłącznie jedno konto.</li>
              <li>Zabrania się udostępniania danych logowania innym osobom.</li>
              <li>Nazwa użytkownika nie może zawierać wulgaryzmów, treści obraźliwych ani danych osobowych innych osób.</li>
              <li>Użytkownik jest odpowiedzialny za wszelkie działania podjęte z jego konta.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§3. Zasady korzystania z serwisu</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Zabrania się używania botów, skryptów lub innych automatycznych narzędzi.</li>
              <li>Zabrania się celowego zakłócania działania serwisu.</li>
              <li>Zabrania się próby uzyskania nieautoryzowanego dostępu do kont innych użytkowników.</li>
              <li>Użytkownicy zobowiązani są do wzajemnego poszanowania i kultury osobistej.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§4. Przesyłanie treści</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Zdjęcia panoramiczne muszą być wykonane wyłącznie na terenie szkoły.</li>
              <li>Zabrania się przesyłania zdjęć przedstawiających osoby bez ich zgody.</li>
              <li>Wszystkie przesłane lokacje podlegają weryfikacji przez moderatora przed opublikowaniem.</li>
              <li>Administrator zastrzega sobie prawo do usunięcia dowolnej treści naruszającej regulamin.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§5. Sklep i waluta wirtualna</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Monety i gemy są wirtualną walutą serwisu, która nie ma wartości pieniężnej.</li>
              <li>Zakupione przedmioty są przypisane do konta i nie podlegają zwrotowi ani wymianie.</li>
              <li>Administrator zastrzega sobie prawo do modyfikacji oferty sklepu bez wcześniejszego powiadomienia.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§6. Sankcje</h2>
            <p>Naruszenie niniejszego regulaminu może skutkować ostrzeżeniem, czasowym zawieszeniem lub trwałym usunięciem konta, w zależności od wagi naruszenia. Decyzja należy do administratora serwisu.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§7. Zmiany regulaminu</h2>
            <p>Administrator zastrzega sobie prawo do zmiany regulaminu. O istotnych zmianach użytkownicy będą informowani za pośrednictwem serwisu. Dalsze korzystanie z serwisu po wprowadzeniu zmian oznacza ich akceptację.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">§8. Kontakt</h2>
            <p>W sprawach dotyczących regulaminu prosimy o kontakt poprzez stronę <Link href="/contact" className="text-indigo-400 hover:underline">Kontakt</Link> lub bezpośredni kontakt z administratorem szkoły.</p>
          </section>
        </div>

        <div className="pt-4 border-t border-slate-800 flex gap-4 text-xs text-slate-600">
          <Link href="/terms" className="hover:text-slate-400 transition-colors">Warunki korzystania</Link>
          <Link href="/privacy" className="hover:text-slate-400 transition-colors">Polityka prywatności</Link>
        </div>
      </div>
    </div>
  )
}
