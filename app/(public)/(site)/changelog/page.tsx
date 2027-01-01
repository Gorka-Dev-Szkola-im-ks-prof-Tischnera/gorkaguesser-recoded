import AdSlot from '@/components/ads/AdSlot'
import { BtnLink } from '@/components/redesign/ui'
import { sitePageMetadata } from '@/components/site/metadata'
import { Paper, TapeTitle } from '@/components/site/parts'
import { ReadPage } from '@/components/site/ReadPage'

export const metadata = sitePageMetadata({
  title: 'Lista zmian',
  description:
    'Co nowego w GórkaGuesserze: nowe tryby, poprawki, zmiany balansu i plany, wersja po wersji.',
  path: '/changelog',
})

/** What a group of changes is, and the class of its tag. */
const TAGS = {
  NOWE: { name: 'Nowe', cls: 'n' },
  POPRAWKA: { name: 'Poprawka', cls: 'f' },
  ZMIANA: { name: 'Zmiana', cls: 'c' },
  BALANS: { name: 'Balans', cls: 'b' },
  UWAGA: { name: 'Uwaga', cls: 'u' },
  PLANY: { name: 'Plany', cls: 'p' },
} as const

interface Release {
  version: string
  date: string
  /** only for a version that was not for everybody */
  status?: string
  /** heading and first words of a big one */
  name?: string
  intro?: string
  sections: { title: string; tag: keyof typeof TAGS; items: string[] }[]
}

/** The newest first. */
const CHANGELOG_ENTRIES: Release[] = [
  {
    version: '3.2.0',
    date: '1 stycznia 2027',
    name: 'WF i pierwsze poprawki',
    sections: [
      {
        title: 'Mapa',
        tag: 'NOWE',
        items: ['Na planie jest drugi budynek: WF z dwoma piętrami. Strzał w złym budynku to zero punktów'],
      },
      {
        title: 'Konto',
        tag: 'NOWE',
        items: [
          'Konto założysz też bez szkolnego maila: nick, e-mail, hasło i od razu grasz',
          'Kod z maila możesz wpisać później, masz na to 3 dni',
          'Na konto z hasłem wejdziesz nickiem albo mailem',
        ],
      },
      {
        title: 'Solo',
        tag: 'ZMIANA',
        items: ['GRAJ najpierw pokazuje ustawienia gry. Zaznacz „Zapamiętaj mój wybór”, a zacznie od razu'],
      },
      {
        title: 'Profil',
        tag: 'ZMIANA',
        items: [
          'Własny baner wisi jako zdjęcie przyklejone do ściany: widać go całego i nic go nie ucina',
          'Przy wycinaniu banera widać, co zmieści się na telefonie',
          'Cały profil przewija się razem, bez skoków',
        ],
      },
      {
        title: 'Telefon',
        tag: 'ZMIANA',
        items: ['Na niskim ekranie nagłówek zajmuje mniej, więc od razu widać podium, sklep i karnet', 'Najmniejsze napisy są większe'],
      },
      {
        title: 'Linki',
        tag: 'NOWE',
        items: ['Nowy podgląd na Discordzie dla strony, pokoju, profilu i puzzli'],
      },
      {
        title: 'Logowanie',
        tag: 'POPRAWKA',
        items: [
          'Po zalogowaniu od razu jesteś na swoim koncie, nawet jeśli zamkniesz okienko',
          'Gdy logowanie przez GorkaAPI się nie uda, okno zostaje i mówi dlaczego',
        ],
      },
    ],
  },
  {
    version: '3.1.0',
    date: '1 stycznia 2027',
    name: 'Górka po remoncie',
    intro: 'Cała gra narysowana od nowa: naklejki, taśma i papier zamiast kart. Monety, gemy i rzeczy z ekwipunku zostają.',
    sections: [
      {
        title: 'Graj',
        tag: 'NOWE',
        items: [
          'Jeden tryb naraz i jeden wielki przycisk',
          'Gość od razu gra solo, a z kodem pokoju po zalogowaniu trafia prosto do niego',
          'Plany pięter narysowane na czysto i przybliżanie dwoma palcami',
          'Wynik jako obrazek, który wyślesz znajomym',
        ],
      },
      {
        title: 'GorkaCoin',
        tag: 'NOWE',
        items: ['Prawdziwa moneta w sklepie za monety i gemy zdobyte graniem. Sto sztuk, każda z numerem'],
      },
      {
        title: 'Profil, klasy i sklep',
        tag: 'NOWE',
        items: [
          'Profil z motywami, plecakiem i gablotą',
          'Podgląd innych klas: skład tabeli, tydzień i nagrody',
          'Każdą rzecz ze sklepu zobaczysz najpierw na profilu, w rankingu, w lobby i na czacie',
        ],
      },
      {
        title: 'Sezony',
        tag: 'ZMIANA',
        items: [
          'Nowy sezon to nowy start dla wszystkich: poziom, XP i karnet wracają do początku',
          'Przedmioty sezonu są tylko w swoim sezonie. Kto je ma, ten je zachowuje',
          'Ranking miesiąca obok rankingu sezonu, a na stronie Sezony Twoje wyniki z każdego',
        ],
      },
      {
        title: 'Dźwięki',
        tag: 'NOWE',
        items: ['Pinezka, monety, skrzynki i dzwonek na koniec czasu. Wyłączysz je albo ściszysz w Ustawieniach'],
      },
    ],
  },
  {
    version: '3.0.0',
    date: '12 grudnia 2026',
    status: 'Wersja testowa',
    name: 'Największa aktualizacja od startu gry',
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
          'Panoramy 26-30 przy stołówce mają już ustawiony kierunek',
        ],
      },
    ],
  },
  {
    version: '2.1.0',
    date: '7 września 2026',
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
          'Nad torem jest pasek skoków po dziesiątkach: klikasz „71-80” i tor przewija się od razu tam, zamiast przeciągania przez siedemdziesiąt kart',
          'Tor jest podzielony na rozdziały co dziesięć poziomów, a pasek postępu ma podziałki, więc widać gdzie jesteś bez liczenia',
          'Kafelek nagrody pokazuje teraz prawdziwy przedmiot: czcionka jest napisana swoim krojem, a tytuł ma swoją plakietkę zamiast emotki',
        ],
      },
    ],
  },
  {
    version: '2.0.4',
    date: '6 września 2026',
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
    sections: [
      {
        title: 'Oficjalna Premiera: Koniec Bety',
        tag: 'NOWE',
        items: [
          'GórkaGuesser wychodzi z fazy Otwartej Bety: witaj w oficjalnej wersji!',
          'Sezon 2026/2027: nowy karnet sezonowy z 25 nagrodami',
          '5 nowych ramek profilowych z motywem letnim (Letnia, Srebrna Letnia, Złota, Diamentowa, Energetyczna)',
          '5 nowych motywów tła profilu (Letni, Zachód Słońca, Niebiański, Neonowy Letni, Kosmiczny Letni)',
          'Boostery XP i Coinów są teraz w pełni funkcjonalne: aktywuj je z ekwipunku na profilu',
          'XP Boost x2 (24h) podwaja zdobywane doświadczenie przez 24 godziny',
          'Coins Boost x1.5 (12h) zwiększa zarobki monet o 50% przez 12 godzin',
          'Aktywne boostery wyświetlane z licznikiem czasu na profilu',
        ],
      },
      {
        title: 'Rebalans systemu poziomów',
        tag: 'BALANS',
        items: [
          'Mnożnik XP na poziom zmieniony z 1.5× na 1.07×: progresja jest teraz znacznie płynniejsza',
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
    sections: [
      {
        title: 'Nowości',
        tag: 'NOWE',
        items: [
          'Przeprojektowanie HUD gry, ekranów wyników rundy i ekranu podsumowania',
          'Nowy układ lobby Versus: 3 kolumny z awatarem, ramką i tytułem każdego gracza',
          'Awatar, ramka i tytuł gracza widoczne w lobby Versus, HUD i wynikach rundy',
          'Udostępnialne linki do lobby Versus: gracze bez konta mogą dołączyć jako goście',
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
          'Nazwa gracza wyświetlała się jako "Gracz" przy dołączaniu przez link zaproszenia: przeprojektowano system pseudonimów gości',
          'Wyświetlanie HP w Versus, live leaderboard, wyniki ostatniej rundy i desynchronizacja panoramy',
          '6 błędów naraz: zdjęcia profilowe, wynik Na Żywo, modyfikatory na mobile, panning/zoom/wyświetlanie mapy',
          'Mobilny UX: miniatura mapy, zwijanie podpowiedzi, desynchronizacja panoramy, pinezki wyników rund',
          'Mobilne UI: pasek skali mapy, ustawienie stresu przy zgadywaniu',
          'Zduplikowany identyfikator bannerBlurBg w interfejsie PublicProfile powodował błąd kompilacji',
          'Problem z typem Buffer w bibliotece sharp (route awatara i bannera)',
          'URL obrazka Open Graph był względny: naprawiono na bezwzględny, aby podgląd w Discord wyświetlał się poprawnie',
          'Strona zaproszenia przeniesiona z grupy (public) do (app), aby naprawić konflikt routingu',
        ],
      },
      {
        title: 'Ulepszenia',
        tag: 'ZMIANA',
        items: [
          'Własna domena gorkaguesser.pl zastępuje adres Railway: gra jest teraz dostępna pod normalnym linkiem',
          'gorkaguesser.pl/discord przekierowuje na serwer Discord',
          'Ulepszona mapa wyników Versus: czytelniejsze pinezki i podsumowanie odległości',
          'Optymalizacja zużycia zasobów serwera: dostosowanie do budżetu Railway $5/miesiąc',
          'HUD z trybu Versus zastosowany również w trybie Solo i grze dla gości',
        ],
      },
    ],
  },
  {
    version: '1.1.0',
    date: '21 kwietnia 2026',
    sections: [
      {
        title: 'Nowości',
        tag: 'NOWE',
        items: [
          'Tryby ograniczeń panoramy w Versus: Bez zoomu (+20% 💎), Nie ruszaj się (+25% 💎), Hardcore (+50% 💎)',
          'Nowy system nagród: monety zależą od modyfikatorów, gemy od trudności trybu i presji czasu',
          'Ekran podsumowania solo pokazuje teraz zarobione gemy z prawdziwą ikonką',
          'Ikonki nagród na ekranach końcowych (monety, gemy, XP) wyświetlają się z właściwymi obrazkami i kolorami',
          'Top 3 w rankingu widoczne na telefonie: z tłem profilu, odznaką tytułu oraz tagami admin/mod',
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
          'Pokoje widoczne na liście Versus po próbie dołączenia pokazywały błąd "pokój nie istnieje": naprawiono przez czyszczenie przestarzałych rekordów przy restarcie serwera',
        ],
      },
      {
        title: 'Ulepszenia',
        tag: 'ZMIANA',
        items: [
          'Przycisk zamknięcia chatu w Versus przeniesiony do wiersza z polem tekstowym: dostępny nawet gdy klawiatura zajmuje pół ekranu',
          'Ustawienia gry solo zapamiętują ostatnio wybrany tryb i modyfikatory między sesjami',
          'Tryby panoramy w Versus (bez zoomu / bez ruchu / hardcore) są teraz synchronizowane między pokojami',
        ],
      },
    ],
  },
  {
    version: '0.1.0',
    date: '16 kwietnia 2026',
    status: 'Otwarta beta',
    sections: [
      {
        title: 'Nowości',
        tag: 'NOWE',
        items: [
          'Oficjalne otwarcie GórkaGuesser w fazie Otwartej Bety',
          'Tryb Solo: 5 rund z systemem XP i monet',
          'Tryb Versus: multiplayer do 10 graczy w jednym pokoju',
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
          'Aplikacja jest w fazie OTWARTEJ BETY: mogą pojawić się błędy',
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
          'Sklep zawiera tylko podstawowe kosmetyki: trwa rozszerzanie oferty',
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

/** The big ones are open, everything before them folds. */
const FRESH = CHANGELOG_ENTRIES.slice(0, 2)
const OLDER = CHANGELOG_ENTRIES.slice(2)
const TAPE = ['#ff3d9a', '#22c9e0']

const idOf = (version: string) => `v${version.replaceAll('.', '-')}`

const MARKS = [...FRESH.map((r) => ({ id: idOf(r.version), name: `${r.name}, ${r.version}` })), { id: 'wczesniej', name: 'Wcześniejsze' }]

function Changes({ sections }: Pick<Release, 'sections'>) {
  return (
    <div className="gchs">
      {sections.map((s) => (
        <div key={s.title}>
          <h3><span className={`ct ${TAGS[s.tag].cls}`}>{TAGS[s.tag].name}</span>{s.title}</h3>
          <ul>{s.items.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      ))}
    </div>
  )
}

export default function ChangelogPage() {
  return (
    <ReadPage
      page="news"
      contents={{ name: 'Wersje', marks: MARKS, numbered: false }}
      more={<><h2 className="wp12-far">Masz pomysł?</h2><p>Najwięcej zmian zaczęło się od czyjejś wiadomości.</p><div className="gcta"><BtnLink href="/contact?kategoria=pomysl" tone="l">Napisz</BtnLink></div></>}
    >
      {FRESH.map((r, k) => (
        <Paper key={r.version} id={idOf(r.version)}>
          <div className="gver"><span className="rtape" style={{ background: TAPE[k] }}>{r.version}</span><small>{r.date}{r.status && ` · ${r.status}`}</small></div>
          <h2>{r.name}</h2>
          {r.intro && <p>{r.intro}</p>}
          <Changes sections={r.sections} />
        </Paper>
      ))}

      <AdSlot placement="landing" hasContent />

      <TapeTitle id="wczesniej">Wcześniej</TapeTitle>
      <div className="gfaq">
        {OLDER.map((r) => (
          <div key={r.version} className="gwr">
            <details id={idOf(r.version)} className="gde gold">
              <summary><span><b>{r.version}</b><small>{r.date}{r.status && ` · ${r.status}`} · {r.sections[0].title}</small></span></summary>
              <Changes sections={r.sections} />
            </details>
          </div>
        ))}
      </div>

      <Paper cls="wp12-phone">
        <h2>Masz pomysł?</h2>
        <p>Najwięcej zmian zaczęło się od czyjejś wiadomości.</p>
        <div className="gcta"><BtnLink href="/contact?kategoria=pomysl" tone="l">Napisz</BtnLink></div>
      </Paper>
    </ReadPage>
  )
}
