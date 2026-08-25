'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { applyNpa, removeNpa, grantConsent, denyConsent } from '@/components/CookieConsent'

type Consent = 'accepted' | 'rejected'

export default function PrivacyPage() {
  const [consent, setConsent] = useState<Consent | null | 'loading'>('loading')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('gdpr_consent') as Consent | null
    setConsent(stored)
  }, [])

  function handleAccept() {
    localStorage.setItem('gdpr_consent', 'accepted')
    grantConsent()
    removeNpa()
    setConsent('accepted')
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  function handleReject() {
    localStorage.setItem('gdpr_consent', 'rejected')
    denyConsent()
    applyNpa()
    setConsent('rejected')
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-8">
        <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-300 text-sm transition-colors">
          <ArrowLeft className="h-4 w-4" /> Powrót
        </button>

        <div>
          <h1 className="font-display text-3xl uppercase tracking-[1px] text-slate-50">Polityka prywatności</h1>
          <p className="text-slate-500 text-sm mt-1">Ostatnia aktualizacja: kwiecień 2026</p>
        </div>

        <div className="space-y-6 text-slate-300 text-sm leading-relaxed">

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">1. Jakie dane zbieramy</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-slate-200">Konto:</strong> nazwa użytkownika, adres e-mail, zaszyfrowane hasło, opcjonalne bio, linki do Instagrama i Discorda, avatar (zdjęcie profilowe), baner profilu.</li>
              <li><strong className="text-slate-200">Postęp i statystyki gry:</strong> łączny wynik, zdobyte monety, gemy, poziom doświadczenia, liczba rozegranych gier, liczba wygranych, trofea i tier rankingowy.</li>
              <li><strong className="text-slate-200">Czas i aktywność:</strong> łączny czas spędzony w grze, data ostatniej aktywności, data rejestracji konta, seria dzienna logowania.</li>
              <li><strong className="text-slate-200">Sesje gry:</strong> tryb gry, modyfikatory rundy, łączny wynik sesji, zarobione monety i XP, liczba rund, czas zakończenia sesji.</li>
              <li><strong className="text-slate-200">Rundy gry:</strong> dane każdej rundy — odgadywana panorama, pozycja gracza na mapie, wynik, odległość od prawidłowej odpowiedzi, czas odpowiedzi, informacja czy podano prawidłowe piętro.</li>
              <li><strong className="text-slate-200">Tryb versus:</strong> liczba wygranych w trybie wieloosobowym, serie zwycięstw, najlepsze serie.</li>
              <li><strong className="text-slate-200">Zadania (questy):</strong> postęp w zadaniach dziennych, tygodniowych i stałych; data ukończenia; data odebrania nagrody.</li>
              <li><strong className="text-slate-200">Ekwipunek i sklep:</strong> zakupione przedmioty kosmetyczne (ramki, motywy, tytuły, czcionki), daty zakupu, lista życzeń, ekwipunek.</li>
              <li><strong className="text-slate-200">Nagrody za poziomowanie:</strong> odebrane nagrody za osiągnięcie kolejnych poziomów.</li>
              <li><strong className="text-slate-200">Reklamy:</strong> historia nagród za oglądanie reklam wideo — typ nagrody, tier, czas przyznania.</li>
              <li><strong className="text-slate-200">Sesje gości:</strong> anonimowe sesje niezalogowanych graczy — brak danych osobowych, przechowywane są jedynie identyfikatory panoram i liczba rund.</li>
              <li><strong className="text-slate-200">Funkcje społeczne:</strong> zaproszenia do znajomych i status znajomości.</li>
              <li><strong className="text-slate-200">Zgłoszenia i moderacja:</strong> zgłoszenia naruszeń przez innych użytkowników (powód, szczegóły, status), ostrzeżenia administracyjne, powód bana (jeśli dotyczy).</li>
              <li><strong className="text-slate-200">Wiadomości pomocy technicznej:</strong> temat i treść wiadomości w systemie zgłoszeń; w przypadku gości: imię i adres e-mail podane dobrowolnie.</li>
              <li><strong className="text-slate-200">Powiadomienia:</strong> treść i status odczytu powiadomień systemowych w aplikacji.</li>
              <li><strong className="text-slate-200">Przesłane treści:</strong> panoramiczne zdjęcia dodane przez użytkownika, poddawane moderacji przez administratorów.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">2. Jak używamy danych</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Do obsługi konta i uwierzytelniania sesji.</li>
              <li>Do wyświetlania tabeli wyników, statystyk gry i publicznych profili graczy.</li>
              <li>Do naliczania nagród (monety, gemy, XP) po ukończeniu gry i zadań.</li>
              <li>Do obsługi systemu poziomu, questów i sklepu z kosmetykami.</li>
              <li>Do zapewnienia funkcji społecznych (znajomi, powiadomienia).</li>
              <li>Do moderowania treści i reagowania na zgłoszenia naruszeń regulaminu.</li>
              <li>Do obsługi próśb w systemie pomocy technicznej.</li>
              <li>Do wysyłania e-maili transakcyjnych (reset hasła, zmiana adresu e-mail).</li>
              <li>Do wewnętrznych analiz jakości gry w panelu administratora — dane zbiorcze, bez udostępniania stronom trzecim.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">3. Udostępnianie danych</h2>
            <p>Dane nie są sprzedawane ani udostępniane podmiotom trzecim w celach marketingowych. Nazwa użytkownika, poziom oraz statystyki gry są widoczne publicznie w tabeli wyników i na publicznym profilu gracza. Dane osobowe (adres e-mail, hasło) nigdy nie są ujawniane publicznie.</p>
          </section>

          <section id="cookies" className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">4. Pliki cookie i reklamy</h2>
            <p>Serwis używa sesyjnych plików cookie niezbędnych do działania logowania.</p>
            <p>Korzystamy z usługi <strong className="text-slate-200">Google AdSense</strong>, która może umieszczać pliki cookie (w tym plik cookie DART) w celu wyświetlania spersonalizowanych reklam na podstawie wizyt użytkownika w tej i innych witrynach internetowych. Możesz zrezygnować ze spersonalizowanych reklam, odrzucając zgody w banerze cookie widocznym przy pierwszej wizycie lub korzystając z sekcji zarządzania poniżej.</p>
            <p>Więcej informacji o tym, jak Google przetwarza dane, znajdziesz w{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2">
                polityce prywatności Google
              </a>. Możesz też zarządzać reklamami w{' '}
              <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2">
                ustawieniach reklam Google
              </a>.
            </p>

            {/* Cookie preference manager */}
            <div className="mt-4 rounded-xl border-2 border-[var(--gg-edge)] bg-slate-900/50 p-4 space-y-4">
              <p className="text-slate-200 font-medium text-sm">Twoje preferencje plików cookie</p>

              {/* Necessary – always on */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-200">Niezbędne</p>
                  <p className="text-xs text-slate-500">Sesja logowania – zawsze włączone</p>
                </div>
                <span className="shrink-0 text-xs font-medium text-green-400 bg-green-400/10 px-2.5 py-1 rounded-md">
                  Włączone
                </span>
              </div>

              {/* Advertising */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-200">Reklamowe (Google AdSense)</p>
                  <p className="text-xs text-slate-500">Spersonalizowane reklamy na podstawie Twojej aktywności</p>
                </div>
                <span className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-md ${
                  consent === 'loading'
                    ? 'text-slate-500 bg-slate-800'
                    : consent === 'accepted'
                    ? 'text-green-400 bg-green-400/10'
                    : consent === 'rejected'
                    ? 'text-yellow-400 bg-yellow-400/10'
                    : 'text-slate-400 bg-slate-800'
                }`}>
                  {consent === 'loading'
                    ? '…'
                    : consent === 'accepted'
                    ? 'Włączone'
                    : consent === 'rejected'
                    ? 'Wyłączone'
                    : 'Brak decyzji'}
                </span>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  onClick={handleReject}
                  disabled={consent === 'rejected'}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 border border-slate-600 hover:border-slate-500 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Tylko niezbędne
                </button>
                <button
                  onClick={handleAccept}
                  disabled={consent === 'accepted'}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Zaakceptuj wszystkie
                </button>
                {saved && (
                  <span className="text-xs text-green-400 font-medium">✓ Zapisano</span>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">5. Podstawa prawna przetwarzania (RODO)</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-slate-200">Wykonanie umowy (art. 6 ust. 1 lit. b RODO)</strong> — przetwarzanie niezbędne do obsługi konta i funkcji gry.</li>
              <li><strong className="text-slate-200">Obowiązek prawny (art. 6 ust. 1 lit. c RODO)</strong> — przechowywanie logów na potrzeby ewentualnych sporów i moderacji.</li>
              <li><strong className="text-slate-200">Uzasadniony interes (art. 6 ust. 1 lit. f RODO)</strong> — zapobieganie nadużyciom, moderacja treści i bezpieczeństwo serwisu.</li>
              <li><strong className="text-slate-200">Zgoda (art. 6 ust. 1 lit. a RODO)</strong> — spersonalizowane reklamy Google AdSense (zgoda może zostać wycofana w każdej chwili w sekcji 4 powyżej).</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">6. Przechowywanie danych</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Dane konta aktywnego przechowujemy przez cały czas jego istnienia.</li>
              <li>Dane sesji gier i poszczególnych rund przechowujemy bezterminowo w celach statystycznych i obsługi tabeli wyników.</li>
              <li>Wątki pomocy technicznej przechowujemy przez 12 miesięcy od ich zamknięcia.</li>
              <li>Anonimowe sesje gości (niezalogowanych) usuwamy po 30 dniach.</li>
              <li>Po usunięciu konta dane osobowe są kasowane w ciągu 30 dni; zagregowane dane anonimowe mogą być przechowywane bezterminowo.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">7. Twoje prawa</h2>
            <p>Zgodnie z RODO przysługują Ci następujące prawa:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-slate-200">Prawo dostępu (art. 15)</strong> — możesz zażądać kopii przechowywanych danych.</li>
              <li><strong className="text-slate-200">Prawo do sprostowania (art. 16)</strong> — możesz poprawić nieprawidłowe dane przez ustawienia profilu lub kontakt z administratorem.</li>
              <li><strong className="text-slate-200">Prawo do usunięcia (art. 17)</strong> — możesz zażądać usunięcia swojego konta i powiązanych danych.</li>
              <li><strong className="text-slate-200">Prawo do ograniczenia przetwarzania (art. 18)</strong> — możesz zażądać wstrzymania przetwarzania w określonym zakresie.</li>
              <li><strong className="text-slate-200">Prawo do przenoszenia danych (art. 20)</strong> — możesz zażądać eksportu swoich danych w ustrukturyzowanym formacie.</li>
              <li><strong className="text-slate-200">Prawo sprzeciwu (art. 21)</strong> — możesz wnieść sprzeciw wobec przetwarzania opartego na uzasadnionym interesie.</li>
              <li><strong className="text-slate-200">Prawo do skargi</strong> — masz prawo złożyć skargę do <strong className="text-slate-200">Prezesa Urzędu Ochrony Danych Osobowych (PUODO)</strong>, jeśli uważasz, że przetwarzanie narusza RODO.</li>
            </ul>
            <p className="mt-2">Aby skorzystać z powyższych praw, skontaktuj się przez formularz kontaktowy dostępny w aplikacji lub wyślij wiadomość do administratora szkoły / osoby zarządzającej serwisem.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-indigo-400 font-semibold text-base">8. Bezpieczeństwo danych</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Hasła przechowywane są wyłącznie w postaci zaszyfrowanej (bcrypt).</li>
              <li>Dane przesyłane są szyfrowanym połączeniem HTTPS.</li>
              <li>Dostęp do bazy danych mają wyłącznie uprawnieni administratorzy systemu.</li>
              <li>Tokeny resetowania hasła wygasają automatycznie po krótkim czasie.</li>
            </ul>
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
