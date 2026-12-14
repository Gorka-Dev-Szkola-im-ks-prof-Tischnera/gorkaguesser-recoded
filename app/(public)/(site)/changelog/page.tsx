import Link from 'next/link'
import { GGButton } from '@/components/gg'
import { ggIcon, type GGIconGroup } from '@/lib/ggAssets'
import { sitePageMetadata } from '@/components/site/metadata'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

export const metadata = sitePageMetadata({
  title: 'Lista zmian',
  description:
    'Co nowego w GórkaGuesserze: nowe tryby, poprawki, zmiany balansu i plany, wersja po wersji.',
  path: '/changelog',
})

/* ── Change tags ──────────────────────────────────────────────────────────
   The design labels every line of a release with a hard little tag instead of
   an icon-and-colour heading. These are the six kinds this changelog uses.
   ─────────────────────────────────────────────────────────────────────────── */
type TagKey = 'NOWE' | 'POPRAWKA' | 'ZMIANA' | 'BALANS' | 'UWAGA' | 'PLANY'

const TAGS: Record<TagKey, { bg: string; ink: string; icon: [GGIconGroup, string] }> = {
  NOWE: { bg: 'var(--gg-lime)', ink: '#141118', icon: ['fun', 'rocket'] },
  POPRAWKA: { bg: 'var(--gg-yellow)', ink: '#141118', icon: ['emoji', 'ladybug'] },
  ZMIANA: { bg: 'var(--gg-cyan)', ink: '#141118', icon: ['fun', 'paintbrush'] },
  BALANS: { bg: 'var(--gg-purple)', ink: '#ffffff', icon: ['object', 'ruler'] },
  UWAGA: { bg: 'var(--gg-orange)', ink: '#141118', icon: ['ui', 'bubble-alert'] },
  PLANY: { bg: 'var(--gg-track)', ink: 'var(--gg-ink)', icon: ['nature', 'shooting-star'] },
}

const CHANGELOG_ENTRIES: {
  version: string
  date: string
  status: string
  big?: boolean
  sections: { title: string; tag: TagKey; items: string[] }[]
}[] = [
  {
    version: '3.0.0',
    date: '12 grudnia 2026',
    status: 'test',
    big: true,
    sections: [
      {
        title: 'Nowa Górka',
        tag: 'ZMIANA',
        items: [
          'Gra wygląda jak gra: na górze pasek z avatarem, poziomem, monetami i serią, na dole dok z wielkim GRAJ',
          'Menu główne z kafelkami trybów, ekrany ładowania z poradami i płynne przejścia między ekranami',
          'Jedne Ustawienia: motyw, mniej ruchu, wysoki kontrast, efekt końca czasu, power-upy i widoczność online',
        ],
      },
      {
        title: 'Nowy ekran rundy',
        tag: 'NOWE',
        items: [
          'Plany pięter narysowane od nowa: ostre na każdym ekranie, a na telefonie mapa otwiera się na całą wysokość',
          'Skróty klawiszowe: M albo Tab otwiera mapę, cyfry od 1 do 5 zmieniają piętro, Spacja zgaduje, a ? pokazuje całą listę',
          'Gdy czas ucieka, ekran czerwienieje, drży i bije serce. Efekt wyłączysz w Ustawieniach',
          'Odliczanie 3-2-1 przed rundą, podium jak na stadionie i ocena od S do C po grze solo',
        ],
      },
      {
        title: 'Sezon „Plan lekcji”',
        tag: 'NOWE',
        items: [
          'Nowy karnet na 100 poziomów: 88 kosmetyków, skrzynki i boosty',
          'Karnet rośnie z punktów karnetu, które wpadają przy każdym XP. Nowy sezon nie zeruje poziomu konta',
          'Ramki z przedmiotów szkolnych, style tytułów i nicku, czcionki, motywy, pinezki i naklejki do czatu',
        ],
      },
      {
        title: 'Nowy sklep',
        tag: 'NOWE',
        items: [
          'Codzienna rotacja z odliczaniem, „Wraca za ~N dni” przy rzeczach spoza półki i Stała oferta, która nie znika',
          'Przymierzalnia pokazuje każdy kosmetyk na twoim wyglądzie, a zestawy są 20% taniej',
          'Zero ekskluzywów: wszystko z karnetu trafia też do sklepu',
        ],
      },
      {
        title: 'Gra online: 5 nowych trybów i power-upy',
        tag: 'NOWE',
        items: [
          'Pojedynek, Blitz, Klasa na klasę, Razem na Węglarza i Nagła śmierć. Razem z Klasykiem, Utratą HP i Najlepszym wynikiem to osiem trybów',
          'Szybki mecz ma dwie kolejki: Klasyk i Blitz',
          'Power-upy za mocne rundy: +15 s, Podpowiedź piętra, Zawężenie, Tarcza i Czysty obraz. Odpalasz je klawiszem Q albo E albo stuknięciem',
          'Power-upy wyłączysz dla siebie w Ustawieniach, a host dla całego pokoju',
        ],
      },
      {
        title: 'Znajomi, profile i odznaki',
        tag: 'NOWE',
        items: [
          'Widać, kto jest online, w lobby albo w grze. „Wyzwij” wysyła pojedynek, a „Zaproś znajomych” ściąga ekipę do pokoju',
          'Strona Znajomi: zaproszenia, wyszukiwarka, sugestie, blokowanie i kod QR z twoim linkiem',
          'Profil z serią, wynikami z każdego trybu, klasą, wspólnymi znajomymi i Gablotą na trzy przedmioty',
          '14 odznak za serie, poziomy i wygrane, a za potwierdzony błąd odznaka Łowca bugów',
          'Czat w pokoju: naklejki, szybkie reakcje, zgłaszanie wiadomości i ostatnie 30 linijek po powrocie',
        ],
      },
      {
        title: 'Spacer po szkole',
        tag: 'NOWE',
        items: [
          'W Eksploruj chodzisz po strzałkach na podłodze, każda z podpisem, dokąd prowadzi',
          '„Jak dojść do…”: wpisz salę, a plan poprowadzi cię najkrótszą drogą, także po schodach',
          'Na telefonie mały plan w rogu i lżejsze zdjęcia 360',
        ],
      },
      {
        title: 'Logowanie i kontakt',
        tag: 'ZMIANA',
        items: [
          '„Zaloguj szkolnym kontem” jest teraz na pierwszym miejscu, a nowe konta zakłada się przez GorkaAPI',
          'Stare konta z hasłem logują się dalej przez „Mam stare konto”',
          'Formularz kontaktu ma kategorie i działa też bez konta',
        ],
      },
      {
        title: 'Poprawki',
        tag: 'POPRAWKA',
        items: [
          'Odświeżenie strony nie wyrzuca już z pokoju, a krótki zanik sieci nie zabiera miejsca',
          'Czas w grze solo liczy się od chwili, gdy panorama jest na ekranie',
          'Utrata HP zaczyna od 1000 HP, a pieczątka WIN trafia tylko do zwycięzcy',
          'Czat nie pokazuje już dziwnych znaczków zamiast cudzysłowów',
          'Wyszukiwarka graczy nie patrzy na wielkość liter',
          'Zegar rundy online liczy według serwera, nawet gdy telefon ma źle ustawioną godzinę',
          'Po meczu online monety, gemy i poziom na górnym pasku odświeżają się od razu',
        ],
      },
      {
        title: 'Wersja testowa',
        tag: 'UWAGA',
        items: [
          'To wersja do testów przed startem sezonu. Coś nie działa? Napisz przez Kontakt, kategoria „błąd”',
        ],
      },
    ],
  },
  {
    version: '2.3.0',
    date: '19 października 2026',
    status: 'release',
    big: true,
    sections: [
      {
        title: 'Klasy: graj dla swojej klasy',
        tag: 'NOWE',
        items: [
          'Zapisz się do swojej klasy w zakładce Klasy. Każda gra solo, mecz versus, wygrana z botem i ułożone puzzle dorzucają klasie punkty',
          'Każda klasa ma własny karnet z 10 nagrodami, które odblokowujecie razem. Karnety różnią się między klasami, a na końcu czeka tytuł z nazwą Twojej klasy',
          'Ranking wszystkich klas i strona każdej klasy z listą osób, które dały jej najwięcej',
          'Nagrody odbierasz, gdy dasz klasie co najmniej 150 pkt w sezonie. Jedna osoba może dać maksymalnie 1 500 pkt dziennie',
          'Po grze solo widzisz, ile punktów poszło dla Twojej klasy',
        ],
      },
      {
        title: 'Zakaz botowania',
        tag: 'UWAGA',
        items: [
          'Dołączając do klasy, potwierdzasz, że grasz sam i nie używasz botów ani skryptów',
          'Wykrycie botowania kończy się banem konta i wszystkich kont, które moderator uznał za Twoje, a punkty z nich są odbierane klasie',
          'Serwer sam mierzy czas każdej rundy. Podejrzane gry trafiają do moderatora, który podejmuje decyzję',
          'Granie z tej samej szkolnej sieci czy tego samego komputera w pracowni nikogo nie blokuje',
        ],
      },
    ],
  },
  {
    version: '2.2.0',
    date: '12 października 2026',
    status: 'release',
    big: true,
    sections: [
      {
        title: 'Eksploruj: strzałki na podłodze, jak w Google Street View',
        tag: 'NOWE',
        items: [
          'Zamiast rzędu przycisków pod widokiem 360 strzałki leżą teraz na podłodze i obracają się razem z tobą. Ta, która wskazuje w głąb korytarza, zawsze jest na górze kółka',
          'Klikasz strzałkę albo podłogę w jej stronę: kamera skręca, robisz krok i następne zdjęcie wchodzi płynnie, patrząc tam, dokąd szedłeś',
          'Po najechaniu strzałka mówi, dokąd prowadzi, np. „Bistro · 5 m”, i od razu zaczyna wczytywać tamto zdjęcie',
          'Strzałki działają też z klawiatury: Tab i Enter',
        ],
      },
      {
        title: 'Plan szkoły jak w aplikacji z mapami',
        tag: 'ZMIANA',
        items: [
          'Miejsce, w którym stoisz, jest zaznaczone na planie razem ze stożkiem widoku, który obraca się, gdy rozglądasz się w 360',
          'Widoki 360 to teraz małe kropki zamiast dużych pinezek, które zasłaniały nazwy sal',
          'Nazwy sal są pełne: koniec z „SALA RELIGIJNO…” i „ŁAZ…”',
          'Kliknięcie sali otwiera najlepszy widok 360 i od razu patrzy w jej stronę. Karta sali jest na planie, a na telefonie na dole ekranu',
          'Piętra są w kolumnie przy planie, a pod planem jest lista wszystkich sal na piętrze',
          'Na telefonie w rogu widoku 360 jest mały plan. Dotknij go, żeby wrócić do dużego',
        ],
      },
      {
        title: 'Dla adminów: kierunek zdjęcia w dwa kliknięcia',
        tag: 'NOWE',
        items: [
          '„Ustaw kierunek” w widoku 360: spójrz na coś, co widać na planie, i kliknij to samo miejsce na planie. Strzałki od razu stają na podłodze',
          'Przyciski ±2° i ±10° pozwalają dopasować kierunek, aż strzałki celują w przejścia',
          'Panoramy 26–30 przy stołówce mają już ustawiony kierunek',
        ],
      },
    ],
  },
  {
    version: '2.1.0',
    date: '7 września 2026',
    status: 'release',
    big: true,
    sections: [
      {
        title: 'Karnet ma teraz 100 poziomów',
        tag: 'NOWE',
        items: [
          'Tor nagród nie kończy się już na 50. Sezon to pełne 100 poziomów, a druga połowa jest tą mocniejszą: najlepsze ramki, motywy i tytuły czekają właśnie tam',
          'Poziom 50 to teraz Półmetek, a poziom 100 to Finał sezonu z Ramką Mityczną',
          'Nowe ramki na drugą połowę: Przypływu, Burzy, Kwitnąca, Magmowa, Runiczna, Kwantowa, Feniksa i Mityczna',
          'Nowe motywy profilu: Wulkaniczna Otchłań, Cyfrowy Deszcz, Burzowy Front, Runiczna Komnata, Złoty Świt i Mityczny Panteon',
          'Nowe tytuły z toru: Kartograf, Bywalec, Tropiciel, Weteran Sezonu, Nawigator, Łowca Poziomów, Arcymistrz i Legenda Sezonu',
          'Na torze pojawiły się też czcionki, skrzynki oraz odblokowania animowanego avatara i animowanego banera, więc druga połowa to nie same monety',
          'Każda ramka ma swój motyw z tego samego żywiołu gdzieś dalej na torze, więc przejście całego sezonu daje pasujące komplety, a nie zbieraninę',
        ],
      },
      {
        title: 'Ramki wyglądają wreszcie jak to, czym są',
        tag: 'ZMIANA',
        items: [
          'Wcześniej każda ramka to był ten sam obracający się pierścień, a na kilku dodatkowo te same świecące kulki. Słoneczna i Otchłani różniły się tylko kolorem',
          'Teraz każdy efekt ma własny motyw: Słoneczna wyrzuca promienie, Lodowa narasta kryształami lodu, Sopli obwiesza się soplami, Otchłani wciąga macki do środka, Pryzmatu rozszczepia światło na wiązki, Feniksa bije skrzydłami, Magmowa świeci przez pęknięcia skorupy',
          'Gwiezdna ma wreszcie prawdziwe czterobelkowe gwiazdy zamiast okrągłych kropek',
          'Ramki są rysowane jako grafika wektorowa, więc wyglądają tak samo ostro na małym awatarze w rankingu i na dużym na profilu',
          'Wszystko to nadal wyłącza się razem z „Mniej ruchu” w Ustawieniach dostępności',
        ],
      },
      {
        title: 'Poruszanie się po torze',
        tag: 'ZMIANA',
        items: [
          'Nad torem jest pasek skoków po dziesiątkach: klikasz „71–80” i tor przewija się od razu tam, zamiast przeciągania przez siedemdziesiąt kart',
          'Tor jest podzielony na rozdziały co dziesięć poziomów, a pasek postępu ma podziałki, więc widać gdzie jesteś bez liczenia',
          'Kafelek nagrody pokazuje teraz prawdziwy przedmiot: czcionka jest napisana swoim krojem, a tytuł ma swoją plakietkę zamiast emotki',
        ],
      },
    ],
  },
  {
    version: '2.0.4',
    date: '6 września 2026',
    status: 'release',
    sections: [
      {
        title: 'Logowanie przez GorkaAPI',
        tag: 'NOWE',
        items: [
          'Na ekranie logowania jest drugi sposób: „Zaloguj przez GorkaAPI”. Otwiera się okienko, logujesz się swoim szkolnym kontem i okienko samo się zamyka',
          'Nie masz jeszcze konta w Górka Guesser? Pierwsze logowanie przez GorkaAPI od razu je zakłada, z Twoją nazwą, klasą i adresem ze szkoły',
          'Masz już konto na hasło? W Profilu wybierz „Migruj do GorkaAPI” i połącz je ze szkolnym kontem',
          'Nie musisz nic robić, jeśli nie chcesz. Logowanie hasłem działa dokładnie tak jak wcześniej',
        ],
      },
      {
        title: 'Przekierowanie po zalogowaniu',
        tag: 'POPRAWKA',
        items: [
          'Spreparowany link do ekranu logowania mógł po poprawnym zalogowaniu wyrzucić Cię na obcą stronę. Teraz po zalogowaniu trafiasz wyłącznie pod adres w Górka Guesser',
        ],
      },
      {
        title: 'Bezpieczeństwo połączonych kont',
        tag: 'UWAGA',
        items: [
          'Sam adres e-mail nigdy nie łączy kont automatycznie. Jeśli Twój szkolny adres należy już do konta na hasło, zobaczysz prośbę o zalogowanie się hasłem i połączenie kont świadomie w Profilu',
          'Konto założone przez GorkaAPI nie ma jeszcze hasła, więc „Odłącz” jest wyłączone, dopóki go nie ustawisz. Inaczej można by stracić dostęp do własnego konta',
          'W Profilu takie konto widzi „Ustaw hasło” zamiast „Zmień hasło”, bez pola na stare hasło',
        ],
      },
    ],
  },
  {
    version: '2.0.3',
    date: '3 września 2026',
    status: 'release',
    sections: [
      {
        title: 'Eksploruj: klikanie na planie działa na komputerze',
        tag: 'POPRAWKA',
        items: [
          'Sale, pinezki i przyciski zoomu na planie nie reagowały na kliknięcie myszą. Teraz reagują, a przeciąganie dalej przesuwa plan',
          'Na szerokim ekranie plan był ucięty do górnej połowy. Teraz mieści się cały i jest wyśrodkowany, także po zmianie rozmiaru okna',
          'Kółko myszy przybliża plan i nie przewija już przy okazji całej strony',
          'Wyszukana sala i otwarty widok 360 są dosuwane na środek planu, zamiast podświetlać coś poza ekranem',
        ],
      },
      {
        title: 'Zaznaczanie miejsc w edytorze planu',
        tag: 'NOWE',
        items: [
          'Pinezka jak ta z wyniku puzzli: jeden punkt z podpisem, dla drzwi, szafek albo miejsca, które nie ma obrysu',
          'Prostokąt sali rysujesz przeciągnięciem po planie, a rogi zaznaczonego znacznika łapiesz i zmieniasz jego rozmiar',
          'Zaznaczony znacznik przeciągasz palcem lub myszą, żeby poprawić miejsce. Zapis dopiero po „Zapisz”',
          'Nowe znaczniki są od razu widoczne dla wszystkich; nadal można je ukryć',
        ],
      },
    ],
  },
  {
    version: '2.0.2',
    date: '1 września 2026',
    status: 'release',
    big: true,
    sections: [
      {
        title: 'Puzzle: widzisz w końcu, co układałeś',
        tag: 'NOWE',
        items: [
          'Po zakończeniu rundy otwiera się cała panorama: obracasz ją palcem i widzisz całe miejsce, nie tylko wycinek',
          'Różowa ramka na panoramie pokazuje dokładnie ten fragment, który był pocięty na kawałki',
          'Druga zakładka to plan piętra z Twoją pinezką i prawidłowym miejscem obok siebie',
          'Wracasz na stronę później tego samego dnia? Panorama i odpowiedź nadal tam są',
        ],
      },
      {
        title: 'Zdjęcie w puzzlach jest trzy razy szersze',
        tag: 'ZMIANA',
        items: [
          'Wycinek panoramy był wąski: jakieś 27 stopni, czyli jedna szafka i zero kontekstu',
          'Teraz to najszersze ujęcie, jakie się mieści bez zniekształceń: około 81 stopni, czyli widać cały korytarz',
          'Nowe dni tworzą się od razu w nowym kroju; dni, w które nikt jeszcze nie grał, przebudują się same w nocy',
        ],
      },
      {
        title: 'Puzzle i Eksploruj pod telefon',
        tag: 'ZMIANA',
        items: [
          'Tablica z kawałkami dopasowuje się teraz do kształtu ekranu: na telefonie zdjęcie jest o jakąś jedną trzecią większe',
          'Plansza puzzli i plan szkoły są wyższe: zniknął limit, który na wysokich telefonach marnował kawałek ekranu',
          'Plan w Eksploruj przybliżasz dwoma palcami, a przybliżanie trzyma się miejsca, w które celujesz, zamiast uciekać w róg',
          'Przy otwartym widoku 360 telefon pokazuje jedną rzecz naraz: plan albo panoramę, z przełącznikiem u góry',
          'Eksploruj ma wreszcie przycisk powrotu na stronę główną',
          'Większe przyciski wszędzie tam, gdzie klika się kciukiem: zoom, przełączniki pięter, strzałki przejścia',
        ],
      },
    ],
  },
  {
    version: '2.0.1',
    date: '1 września 2026',
    status: 'release',
    big: true,
    sections: [
      {
        title: 'Eksploruj: plan szkoły z widokami 360',
        tag: 'NOWE',
        items: [
          'Wszystkie zapisane lokalizacje są teraz widoczne na planie szkoły jako pinezki',
          'Kliknij pinezkę, żeby stanąć w tym miejscu w widoku 360, jak w Mapach Google',
          'Strzałki pod panoramą prowadzą do sąsiednich zdjęć na tym samym piętrze, z nazwą i odległością w metrach',
          'Nazwa i opis miejsca zawsze widoczne nad widokiem',
          'Wyszukiwarka sal: wpisz numer albo nazwę i mapa przeniesie Cię na miejsce',
          'Admin może dodawać etykiety bezpośrednio w widoku 360: patrzysz na drzwi, klikasz i opisujesz, co za nimi jest',
          'Obszary na mapie mogą być teraz prostokątami, a nie tylko kołami, bo sala to prostokąt',
          'Obszar można powiązać z widokiem 360, więc opis sali otwiera od razu zdjęcie',
        ],
      },
      {
        title: 'Codzienne puzzle od nowa',
        tag: 'NOWE',
        items: [
          'Zdjęcie jest teraz pocięte na nierówne kawałki, jak nożyczkami, i rozsypane na tablicy',
          'Kawałki przeciągasz palcem albo myszą, tablicę przybliżasz dwoma palcami lub kółkiem',
          'Zegar na górze liczy czas od startu',
          'Nie musisz układać zdjęcia, żeby zgadywać: mapa jest dostępna od pierwszej sekundy',
          'Ułożenie całego zdjęcia daje +20% monet i XP',
          '„Obróć kamerę”: raz na rundę zmienia ujęcie panoramy i rozsypuje zdjęcie od nowa, na wypadek gdy trafi się biała ściana',
          'Dwa rankingi: znajomi oraz wszyscy, którzy dziś rozwiązali puzzle, z czasami',
          'Za ukończone puzzle dostajesz skrzynkę, osobną od codziennej',
          'Puzzle tworzą się teraz same, tydzień do przodu, tuż przed północą',
        ],
      },
      {
        title: 'Poprawki',
        tag: 'POPRAWKA',
        items: [
          '„Zaakceptuj wszystkie” w oknie cookies nie zamykało banera, już naprawione',
          'Ikona strony nie ma już czarnego tła',
          'Monety i gemy mają nowe ikony w nagłówku, na stronie głównej i wszędzie indziej',
          'Przycisk powrotu w regulaminie i polityce prywatności prowadzi teraz na ekran główny zamiast donikąd',
          'Usunięto brzydką nakładkę konfetti ze skrzynek',
          'Plan piętra nie pojawia się już pusty po przełączeniu zakładki',
        ],
      },
      {
        title: 'Bezpieczeństwo rozgrywki',
        tag: 'ZMIANA',
        items: [
          'Gra nie wysyła już nazwy ani numeru panoramy do przeglądarki: bez tego dałoby się odczytać odpowiedź z Eksploruj',
        ],
      },
    ],
  },
  {
    version: '2.0.0',
    date: '1 września 2026',
    status: 'release',
    big: true,
    sections: [
      {
        title: 'Nowy wygląd całej gry',
        tag: 'ZMIANA',
        items: [
          'Kompletne przeprojektowanie stylu: twarde kontury, taśmy, papierowe karty i ręczne pismo zamiast gładkich kart',
          'Nowa paleta: róż, fiolet, limonka i cyjan, spójna na każdym ekranie',
          'Nowe kroje pisma: nagłówki, liczby, tekst i odręczne dopiski mają teraz osobne role',
          'Ekran główny, gra, wyniki, sklep, profil, ranking, karnet i panele admina przerobione na nowy styl',
          'Ręcznie rysowane ikony i naklejki zamiast zestawu emoji',
          'Maskotka Blob z zestawem min pojawia się w wynikach, pustych stanach i błędach',
          'Nowe tła, ziarno i tekstury zamiast płaskich gradientów',
          'Tryb jasny i ciemny dopracowane osobno, a nie jeden wyprowadzony z drugiego',
          'Strony regulaminu, polityki prywatności i listy zmian dostały wspólny, czytelny układ',
        ],
      },
    ],
  },
  {
    version: '1.0.0',
    date: '22 maja 2026',
    status: 'release',
    big: true,
    sections: [
      {
        title: 'Oficjalna Premiera – Koniec Bety',
        tag: 'NOWE',
        items: [
          'GórkaGuesser wychodzi z fazy Otwartej Bety – witaj w oficjalnej wersji!',
          'Sezon 2026/2027 – nowy karnet sezonowy z 25 nagrodami',
          '5 nowych ramek profilowych z motywem letnim (Letnia, Srebrna Letnia, Złota, Diamentowa, Energetyczna)',
          '5 nowych motywów tła profilu (Letni, Zachód Słońca, Niebiański, Neonowy Letni, Kosmiczny Letni)',
          'Boostery XP i Coinów są teraz w pełni funkcjonalne – aktywuj je z ekwipunku na profilu',
          'XP Boost x2 (24h) podwaja zdobywane doświadczenie przez 24 godziny',
          'Coins Boost x1.5 (12h) zwiększa zarobki monet o 50% przez 12 godzin',
          'Aktywne boostery wyświetlane z licznikiem czasu na profilu',
        ],
      },
      {
        title: 'Rebalans systemu poziomów',
        tag: 'BALANS',
        items: [
          'Mnożnik XP na poziom zmieniony z 1.5× na 1.07× – progresja jest teraz znacznie płynniejsza',
          'XP zdobywane za każdą monetę podwojone (0.5 → 1.0 XP/monetę)',
          'Osiągnięcie poziomu 50 wymaga teraz ok. 250 gier (wcześniej matematycznie niemożliwe)',
          'Osiągnięcie poziomu 13 wymaga teraz ok. 15 gier zamiast ponad 100',
          'Wszystkie konta graczy zostały przeliczone na nową skalę poziomów',
        ],
      },
    ],
  },
  {
    version: '1.2.0',
    date: '25 kwietnia 2026',
    status: 'release',
    sections: [
      {
        title: 'Nowości',
        tag: 'NOWE',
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
        ],
      },
      {
        title: 'Naprawione błędy',
        tag: 'POPRAWKA',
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
        ],
      },
      {
        title: 'Ulepszenia',
        tag: 'ZMIANA',
        items: [
          'Własna domena gorkaguesser.pl zastępuje adres Railway – gra jest teraz dostępna pod normalnym linkiem',
          'gorkaguesser.pl/discord przekierowuje na serwer Discord',
          'Ulepszona mapa wyników Versus – czytelniejsze pinezki i podsumowanie odległości',
          'Optymalizacja zużycia zasobów serwera – dostosowanie do budżetu Railway $5/miesiąc',
          'HUD z trybu Versus zastosowany również w trybie Solo i grze dla gości',
        ],
      },
    ],
  },
  {
    version: '1.1.0',
    date: '21 kwietnia 2026',
    status: 'release',
    sections: [
      {
        title: 'Nowości',
        tag: 'NOWE',
        items: [
          'Tryby ograniczeń panoramy w Versus: Bez zoomu (+20% 💎), Nie ruszaj się (+25% 💎), Hardcore (+50% 💎)',
          'Nowy system nagród – monety zależą od modyfikatorów, gemy od trudności trybu i presji czasu',
          'Ekran podsumowania solo pokazuje teraz zarobione gemy z prawdziwą ikonką',
          'Ikonki nagród na ekranach końcowych (monety, gemy, XP) wyświetlają się z właściwymi obrazkami i kolorami',
          'Top 3 w rankingu widoczne na telefonie – z tłem profilu, odznaką tytułu oraz tagami admin/mod',
          'Zielona kropka "Szybka gra" na stronie głównej świeci się tylko gdy są aktywne pokoje Versus',
          'Favicon GórkaGuesser zamiast domyślnego logo Vercel',
        ],
      },
      {
        title: 'Naprawione błędy',
        tag: 'POPRAWKA',
        items: [
          'Cena promocyjna w sklepie była wyświetlana, ale przy zakupie pobierana była pełna kwota',
          'Wyniki poprzedniej gry solo były widoczne po powrocie do menu i ponownym wejściu w solo',
          'Na telefonie scrollowanie do przycisków po zakończeniu gry solo powodowało skakanie ekranu w górę',
          'Maksymalny wynik na ekranie końcowym był zawsze liczony z 2500 pkt (5 rund), niezależnie od wybranej liczby rund',
          'Chat w lobby Versus było niemożliwe do zamknięcia na telefonie po otwarciu klawiatury',
          'Przycisk "Stwórz pokój" był zasłonięty przez dolną belkę systemową telefonu',
          'Pokoje widoczne na liście Versus po próbie dołączenia pokazywały błąd "pokój nie istnieje" – naprawiono przez czyszczenie przestarzałych rekordów przy restarcie serwera',
        ],
      },
      {
        title: 'Ulepszenia',
        tag: 'ZMIANA',
        items: [
          'Przycisk zamknięcia chatu w Versus przeniesiony do wiersza z polem tekstowym – dostępny nawet gdy klawiatura zajmuje pół ekranu',
          'Ustawienia gry solo zapamiętują ostatnio wybrany tryb i modyfikatory między sesjami',
          'Tryby panoramy w Versus (bez zoomu / bez ruchu / hardcore) są teraz synchronizowane między pokojami',
        ],
      },
    ],
  },
  {
    version: '0.1.0',
    date: '16 kwietnia 2026',
    status: 'beta',
    sections: [
      {
        title: 'Nowości',
        tag: 'NOWE',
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
        ],
      },
      {
        title: 'Ważne informacje',
        tag: 'UWAGA',
        items: [
          'Aplikacja jest w fazie OTWARTEJ BETY – mogą pojawić się błędy',
          'Niektóre sekcje (sklep, karnet) są niedokończone i będą uzupełniane',
          'Postęp z okresu beta będzie zachowany po premierze',
          'Możesz zgłaszać błędy i sugestie w sekcji kontaktu',
          'Dołącz do naszego Discorda: discord.gg/EeStgVSB4R',
        ],
      },
      {
        title: 'Znane problemy',
        tag: 'POPRAWKA',
        items: [
          'Niektóre linki na stronie mogą nie działać',
          'Chat w trybie Versus może mieć problemy z bardzo długimi wiadomościami',
          'Sklep zawiera tylko podstawowe kosmetyki – trwa rozszerzanie oferty',
          'Panel admina jest dostępny tylko dla wyznaczonych moderatorów',
        ],
      },
      {
        title: 'Plany na przyszłość',
        tag: 'PLANY',
        items: [
          'Więcej trybów gry (Battle Royale, Time Attack)',
          'System turniejów i mistrzostw',
          'Integracja z Discord',
          'Mobile app (iOS/Android)',
          'Lokalizacja do większej liczby języków',
          'System czatów prywatnych',
          'Nowe efekty i animacje',
        ],
      },
    ],
  },
]

function ChangeTag({ tag }: { tag: TagKey }) {
  const t = TAGS[tag]
  return (
    <span
      className="inline-flex flex-none items-center gap-1.5 border-2 border-[var(--gg-edge)] px-[7px] py-[3px] font-mono text-[11px] font-bold uppercase tracking-[1.5px] shadow-[1px_1px_0_var(--gg-shadow)]"
      style={{ background: t.bg, color: t.ink }}
    >
      <img
        src={ggIcon(t.icon[0], t.icon[1])}
        alt=""
        aria-hidden
        draggable={false}
        width={12}
        height={12}
        className="w-3 select-none"
      />
      {tag}
    </span>
  )
}

export default function ChangelogPage() {
  return (
    <div className="mx-auto w-full max-w-[860px] px-4 pb-14 pt-8 sm:px-[clamp(1rem,4vw,2.5rem)]">
      {/* Header */}
      <h1
        className="m-0 font-display text-[clamp(2rem,4.4vw,3rem)] uppercase leading-[1.02] tracking-[1px] text-[var(--gg-ink)]"
        style={{ textShadow: '3px 3px 0 var(--gg-lime)' }}
      >
        Lista zmian
      </h1>
      <p className="mb-7 mt-2 font-ui text-[15px] text-[var(--gg-muted)]">
        Historia zmian i aktualizacji GórkaGuesser.
      </p>

      {/* Timeline */}
      <div className="relative pl-[34px]">
        <span
          aria-hidden
          className="absolute bottom-2 left-[11px] top-2 w-1"
          style={{
            background:
              'repeating-linear-gradient(180deg, var(--gg-sketch) 0 12px, transparent 12px 20px)',
          }}
        />
        <div className="flex flex-col gap-5">
          {CHANGELOG_ENTRIES.map((entry, ei) => (
            <div key={entry.version} className="relative">
              <span
                aria-hidden
                className="absolute -left-[30px] top-4 h-4 w-4 border-[3px] border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]"
                style={{ background: ei === 0 ? 'var(--gg-lime)' : 'var(--gg-card)' }}
              />

              <article
                className={`rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${
                  ei % 2 ? 'rotate-[0.3deg]' : '-rotate-[0.3deg]'
                }`}
              >
                {/* Version tape */}
                <div className="mb-3 flex flex-wrap items-center gap-2.5">
                  <h2
                    className="m-0 -rotate-[1.5deg] border-2 border-[var(--gg-edge)] px-2.5 py-[3px] font-num text-[16px] tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]"
                    style={{
                      background: ei === 0 ? 'var(--gg-lime)' : 'var(--gg-paper)',
                      color: ei === 0 ? '#141118' : 'var(--gg-ink)',
                    }}
                  >
                    v{entry.version}
                  </h2>
                  <span className="font-mono text-[11px] uppercase tracking-[1px] text-[var(--gg-meta)]">
                    {entry.date}
                  </span>
                  <span
                    className="border-2 border-[var(--gg-edge)] px-2 py-[2px] font-mono text-[11px] font-bold uppercase tracking-[1.5px]"
                    style={{
                      background:
                        entry.status === 'beta' ? 'var(--gg-purple)' : entry.status === 'test' ? 'var(--gg-orange)' : 'var(--gg-cyan)',
                      color: entry.status === 'beta' ? '#ffffff' : '#141118',
                    }}
                  >
                    {entry.status === 'beta' ? 'Otwarta beta' : entry.status === 'test' ? 'Wersja testowa' : 'Aktualizacja'}
                  </span>
                  {entry.big && (
                    <span className="-rotate-3 font-hand text-[18px] text-[var(--gg-pink)]">grubo!</span>
                  )}
                </div>

                {/* Sections */}
                <div className="flex flex-col gap-4">
                  {entry.sections.map((section) => (
                    <div key={section.title}>
                      <div className="mb-2 flex flex-wrap items-center gap-2.5">
                        <ChangeTag tag={section.tag} />
                        <h3 className="m-0 font-display text-[15px] uppercase tracking-[1px] text-[var(--gg-ink)]">
                          {section.title}
                        </h3>
                        <span
                          aria-hidden
                          className="h-[3px] min-w-6 flex-1"
                          style={{
                            background:
                              'repeating-linear-gradient(90deg, var(--gg-rule) 0 12px, transparent 12px 20px)',
                          }}
                        />
                      </div>
                      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                        {section.items.map((item, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2.5 font-ui text-[13px] leading-[1.45] text-[var(--gg-muted)]"
                          >
                            <span
                              aria-hidden
                              className="mt-[5px] h-2 w-2 flex-none border-2 border-[var(--gg-edge)]"
                              style={{ background: TAGS[section.tag].bg }}
                            />
                            <span className="min-w-0">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="mt-10 rotate-[0.4deg] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] p-7 text-center shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)]">
        <h2
          className="m-0 font-display text-[22px] uppercase tracking-[1px] text-white"
          style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
        >
          Chcesz nam pomóc?
        </h2>
        <p className="mx-auto mb-5 mt-2 max-w-md font-ui text-[14px] text-[#C2B2D8]">
          Znalazłeś błąd? Masz sugestię? Skontaktuj się z nami!
        </p>
        <GGButton as={Link} href="/contact">
          Napisz do nas
        </GGButton>
      </div>
    </div>
  )
}
