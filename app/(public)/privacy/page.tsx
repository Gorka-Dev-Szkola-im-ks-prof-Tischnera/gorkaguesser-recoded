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
          <h1 className="text-3xl font-extrabold text-slate-50">Polityka prywatności</h1>
          <p className="text-slate-500 text-sm mt-1">Ostatnia aktualizacja: kwiecień 2026</p>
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
            <div className="mt-4 rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 space-y-4">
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
