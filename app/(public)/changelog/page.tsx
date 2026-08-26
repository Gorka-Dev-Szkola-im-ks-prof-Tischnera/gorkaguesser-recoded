import Link from 'next/link'
import { ArrowLeft, Sparkles, Bug, Wrench, AlertCircle, Check } from 'lucide-react'
import Footer from '@/components/Footer'

const CHANGELOG_ENTRIES = [
  {
    version: '1.0.0',
    date: '22 maja 2026',
    status: 'release',
    sections: [
      {
        title: 'Oficjalna Premiera – Koniec Bety',
        icon: Sparkles,
        color: 'text-amber-400',
        items: [
          'GórkaGuesser wychodzi z fazy Otwartej Bety – witaj w oficjalnej wersji!',
          'Sezon Lato 2026 – nowy karnet sezonowy z 25 nagrodami',
          '5 nowych ramek profilowych z motywem letnim (Letnia, Srebrna Letnia, Złota, Diamentowa, Energetyczna)',
          '5 nowych motywów tła profilu (Letni, Zachód Słońca, Niebiański, Neonowy Letni, Kosmiczny Letni)',
          'Boostery XP i Coinów są teraz w pełni funkcjonalne – aktywuj je z ekwipunku na profilu',
          'XP Boost x2 (24h) podwaja zdobywane doświadczenie przez 24 godziny',
          'Coins Boost x1.5 (12h) zwiększa zarobki monet o 50% przez 12 godzin',
          'Aktywne boostery wyświetlane z licznikiem czasu na profilu',
        ]
      },
      {
        title: 'Rebalans systemu poziomów',
        icon: Wrench,
        color: 'text-emerald-400',
        items: [
          'Mnożnik XP na poziom zmieniony z 1.5× na 1.07× – progresja jest teraz znacznie płynniejsza',
          'XP zdobywane za każdą monetę podwojone (0.5 → 1.0 XP/monetę)',
          'Osiągnięcie poziomu 50 wymaga teraz ok. 250 gier (wcześniej matematycznie niemożliwe)',
          'Osiągnięcie poziomu 13 wymaga teraz ok. 15 gier zamiast ponad 100',
          'Wszystkie konta graczy zostały przeliczone na nową skalę poziomów',
        ]
      },
    ]
  },
  {
    version: '1.2.0',
    date: '25 kwietnia 2026',
    status: 'release',
    sections: [
      {
        title: 'Nowości',
        icon: Sparkles,
        color: 'text-violet-400',
        items: [
          'Przeprojektowanie HUD gry, ekranów wyników rundy i ekranu podsumowania',
          'Nowy układ lobby Versus – 3 kolumny z awatarem, ramką i tytułem każdego gracza',
          'Awatar, ramka i tytuł gracza widoczne w lobby Versus, HUD i wynikach rundy',
          'Udostępnialne linki do lobby Versus – gracze bez konta mogą dołączyć jako goście',
          'Zalogowani użytkownicy są automatycznie przekierowywani z linku zaproszenia do pokoju',
          'Kadrowanie GIF-ów i modalne kadrowanie bannerów z rozmytym tłem dla profilu',
          'Metatagi Open Graph z fioletowym kolorem motywu dla podglądu Discord',
          'Synchronizacja startowego obrotu panoramy między wszystkimi graczami Versus',
          'Skrót klawiszowy Space do zgadywania',
        ]
      },
      {
        title: 'Naprawione błędy',
        icon: Bug,
        color: 'text-rose-400',
        items: [
          'Nazwa gracza wyświetlała się jako "Gracz" przy dołączaniu przez link zaproszenia – przeprojektowano system pseudonimów gości',
          'Wyświetlanie HP w Versus, live leaderboard, wyniki ostatniej rundy i desynchronizacja panoramy',
          '6 błędów naraz: zdjęcia profilowe, wynik Na Żywo, modyfikatory na mobile, panning/zoom/wyświetlanie mapy',
          'Mobilny UX: miniatura mapy, zwijanie podpowiedzi, desynchronizacja panoramy, pinezki wyników rund',
          'Mobilne UI: pasek skali mapy, ustawienie stresu przy zgadywaniu',
          'Zduplikowany identyfikator bannerBlurBg w interfejsie PublicProfile powodował błąd kompilacji',
          'Problem z typem Buffer w bibliotece sharp (route awatara i bannera)',
          'URL obrazka Open Graph był względny – naprawiono na bezwzględny, aby podgląd w Discord wyświetlał się poprawnie',
          'Strona zaproszenia przeniesiona z grupy (public) do (app), aby naprawić konflikt routingu',
        ]
      },
      {
        title: 'Ulepszenia',
        icon: Wrench,
        color: 'text-emerald-400',
        items: [
          'Własna domena gorkaguesser.pl zastępuje adres Railway – gra jest teraz dostępna pod normalnym linkiem',
          'gorkaguesser.pl/discord przekierowuje na serwer Discord',
          'Ulepszona mapa wyników Versus – czytelniejsze pinezki i podsumowanie odległości',
          'Optymalizacja zużycia zasobów serwera – dostosowanie do budżetu Railway $5/miesiąc',
          'HUD z trybu Versus zastosowany również w trybie Solo i grze dla gości',
        ]
      },
    ]
  },
  {
    version: '1.1.0',
    date: '21 kwietnia 2026',
    status: 'release',
    sections: [
      {
        title: 'Nowości',
        icon: Sparkles,
        color: 'text-violet-400',
        items: [
          'Tryby ograniczeń panoramy w Versus: Bez zoomu (+20% 💎), Nie ruszaj się (+25% 💎), Hardcore (+50% 💎)',
          'Nowy system nagród – monety zależą od modyfikatorów, gemy od trudności trybu i presji czasu',
          'Ekran podsumowania solo pokazuje teraz zarobione gemy z prawdziwą ikonką',
          'Ikonki nagród na ekranach końcowych (monety, gemy, XP) wyświetlają się z właściwymi obrazkami i kolorami',
          'Top 3 w rankingu widoczne na telefonie – z tłem profilu, odznaką tytułu oraz tagami admin/mod',
          'Zielona kropka "Szybka gra" na stronie głównej świeci się tylko gdy są aktywne pokoje Versus',
          'Favicon GórkaGuesser zamiast domyślnego logo Vercel',
        ]
      },
      {
        title: 'Naprawione błędy',
        icon: Bug,
        color: 'text-rose-400',
        items: [
          'Cena promocyjna w sklepie była wyświetlana, ale przy zakupie pobierana była pełna kwota',
          'Wyniki poprzedniej gry solo były widoczne po powrocie do menu i ponownym wejściu w solo',
          'Na telefonie scrollowanie do przycisków po zakończeniu gry solo powodowało skakanie ekranu w górę',
          'Maksymalny wynik na ekranie końcowym był zawsze liczony z 2500 pkt (5 rund), niezależnie od wybranej liczby rund',
          'Chat w lobby Versus było niemożliwe do zamknięcia na telefonie po otwarciu klawiatury',
          'Przycisk "Stwórz pokój" był zasłonięty przez dolną belkę systemową telefonu',
          'Pokoje widoczne na liście Versus po próbie dołączenia pokazywały błąd "pokój nie istnieje" – naprawiono przez czyszczenie przestarzałych rekordów przy restarcie serwera',
        ]
      },
      {
        title: 'Ulepszenia',
        icon: Wrench,
        color: 'text-emerald-400',
        items: [
          'Przycisk zamknięcia chatu w Versus przeniesiony do wiersza z polem tekstowym – dostępny nawet gdy klawiatura zajmuje pół ekranu',
          'Ustawienia gry solo zapamiętują ostatnio wybrany tryb i modyfikatory między sesjami',
          'Tryby panoramy w Versus (bez zoomu / bez ruchu / hardcore) są teraz synchronizowane między pokojami',
        ]
      },
    ]
  },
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
          'Dołącz do naszego Discorda: discord.gg/8ZwGyV73E8',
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
                    <h2 className="font-display text-2xl uppercase tracking-[1px] text-slate-100">v{entry.version}</h2>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${entry.status === 'beta' ? 'bg-violet-500/20 border border-violet-500/30 text-violet-300' : 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'}`}>
                      {entry.status === 'beta' ? 'OTWARTA BETA' : 'AKTUALIZACJA'}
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
                    <div key={section.title} className="bg-gradient-to-br from-slate-900/60 to-slate-950 border-2 border-[var(--gg-edge)] rounded-xl p-6 transition-colors">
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
            <h3 className="font-display text-xl uppercase tracking-[1px] text-slate-100 mb-2">Chcesz nam pomóc?</h3>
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
