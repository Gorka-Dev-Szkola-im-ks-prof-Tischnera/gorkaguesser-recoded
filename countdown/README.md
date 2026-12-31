# Strona „Odliczanie do nowego sezonu”

Mała strona w czystym HTML, którą Railway może serwować zamiast całej gry, tak
jak `maintenance/`. Zamiast „nieczynne” pokazuje odliczanie do sezonu
**Plan lekcji** (1 stycznia 2027, 00:00), drop nowych monet z zamazanym
zdjęciem (15 grudnia 2026, 18:00), stronę o monetach z dropu (`/monety`) i
podstrony o grze: poradnik, tryby, nowości, pytania, o projekcie, kontakt i
zasady. Serwuje ją Caddy, który zużywa kilka MB
RAM, więc koszt na Railway jest praktycznie zerowy.

## Adresy

| Adres | Co dostaje gość |
|---|---|
| `/`, `/o-grze`, `/jak-grac`, `/tryby`, `/nowosci`, `/monety`, `/faq`, `/o-nas`, `/kontakt`, `/regulamin`, `/prywatnosc`, `/cookies` | strona (200) |
| `/o-grze.html`, `/o-grze/`, `/index.html`, `/index` | 308 na czysty adres |
| `/terms` | 301 na `/regulamin` (na stałe, gra robi to samo) |
| `/privacy`, `/contact`, `/changelog`, `/discord` | 302 na `/prywatnosc`, `/kontakt`, `/nowosci` i serwer Discord |
| `/branding`, `/branding/...`, `/dostepnosc` | 302 na `/o-nas#marka` i `/faq#granie` |
| `/earn`, `/earn/...` | 302 na `/monety`: tam prowadzi kod QR z monet, a gra wraca 1 stycznia |
| pozostałe adresy gry, np. `/play`, `/shop`, `/profile/ktos`, `/versus/ABC123`, `/login` | 302 na `/`, bo gra wraca 1 stycznia |
| `/api/...`, `/_next/...` | gołe 404 |
| brakujący plik w `/assets/` albo `/fonts/` | gołe 404 |
| każdy inny adres, także `/404` i `/404.html` | `404.html` z prawdziwym kodem 404 |
| `/ads.txt`, `/robots.txt` | zwykły tekst |
| `/sitemap.xml` | mapa strony (XML) |

`/api/health` musi dawać 404, żeby odliczanie po starcie sezonu wiedziało, że
gra jeszcze nie działa. Tak samo brakujące `assets/drop-reveal.webp`: po 404
odliczanie wie, że zdjęcia dropu jeszcze nie ma. Listę adresów gry (wyrażenie
`@game` w `Caddyfile`) wzięliśmy z `PAGE_SEGMENTS` w `proxy.ts`, bez stron,
które są też tutaj, i bez tych, które mają własne przekierowanie wyżej. Doszło
też `/play`, na wszelki wypadek, choć gra nie ma takiej strony.

Wszystkie przekierowania na adresy gry poza `/terms` są tymczasowe (302), bo
gra wraca pod te adresy 1 stycznia. Stałe 301 kazałoby Google zapomnieć np.
`/privacy`, a po powrocie gry ten adres znowu ma działać.

```
countdown/
  index.html        start: odliczanie do sezonu, co nowego, drop, wsparcie
  o-grze.html       /o-grze: krótko o grze, linki do reszty
  jak-grac.html     /jak-grac: poradnik (runda, punkty, ustawienia, skróty)
  tryby.html        /tryby: solo, puzzle dnia, eksploruj, osiem trybów online
  nowosci.html      /nowosci: co nowego w 3.0 i historia wersji
  monety.html       /monety: monety z dropu, kto je rozdaje, jak odebrać nagrody
  faq.html          /faq: najczęstsze pytania
  o-nas.html        /o-nas: kto robi grę, skąd zdjęcia, jak pomóc, logo
  kontakt.html      /kontakt: Discord i e-mail, co napisać
  regulamin.html    /regulamin: zasady tej strony
  prywatnosc.html   /prywatnosc: dane, logi, reklamy Google, prawa RODO
  cookies.html      /cookies: cookies dziś (żadnych) i po włączeniu reklam
  404.html          strona dla nieznanego adresu
  ads.txt           to samo co public/ads.txt w grze
  robots.txt        wszystko dozwolone, także dla Mediapartners-Google
  sitemap.xml       wszystkie strony poza 404
  favicon.ico       ikonka dla przeglądarek, które pytają o /favicon.ico
  assets/
    site.css        wspólny wygląd wszystkich stron
    countdown.js    odliczanie (tu są daty)
    drop-blur.webp  zamazany podgląd dropu
    drop-reveal.webp  ostre zdjęcie dropu (dwie monety), 1280×800
    drop-spin.webp  obracająca się moneta (animowany WebP), 800×500
    coin-*.webp     rendery monet do galerii na /monety
    coin-promo.mp4, coin-promo.jpg  wideo z dropu (720p) i jego okładka
    og-monety.jpg   obrazek podglądu linku do /monety (1200×630)
    logo.png, favicon.png, og.jpg
  fonts/            Zupiter i GG Bazgrol (OFL)
  tools/
    blur-drop.mjs   robi zamazany podgląd (i ostre zdjęcie) dropu
  Caddyfile         konfiguracja serwera
  Dockerfile        obraz z Caddy
  railway.json      konfiguracja Railway dla tej strony
```

Strona nie ustawia cookies, nic nie zapisuje w przeglądarce, nie ma analityki
i nie ładuje niczego z zewnątrz. Caddy wysyła nagłówek Content-Security-Policy,
który na to nie pozwala, więc nie dopisuj skryptów ani stylów wprost w HTML
(`<script>…</script>`, `style="…"`): wszystko idzie do `assets/`.

Nagłówek, menu i stopka są wpisane w każdy plik HTML osobno (nie ma tu
generatora ani szablonów). Jeśli zmieniasz menu albo stopkę, popraw wszystkie
trzynaście plików `*.html`.

### Nowa podstrona

1. Skopiuj podobny plik, np. `o-nas.html`, jako `nazwa.html`.
2. Zmień `<title>`, `description`, `canonical`, `og:url`, `og:title` i
   `og:description`. Każda strona ma mieć własny tytuł i opis.
3. Przestaw `aria-current="page"` na właściwy link w menu albo w stopce.
4. Dodaj adres do `sitemap.xml` i, jeśli trzeba, do menu i stopki we
   wszystkich plikach.
5. Jeśli nazwa jest też adresem gry z wyrażenia `@game` w `Caddyfile`, usuń ją
   stamtąd, bo inaczej adres przekieruje na start.

Caddy sam znajdzie plik pod czystym adresem (`/nazwa`), nic więcej nie trzeba.

## Jak włączyć na Railway (domena zostaje ta sama)

1. Railway, projekt, serwis z grą, zakładka **Settings**.
2. **Source, Root Directory:** `/countdown`
3. **Config-as-code, Railway Config File:** `/countdown/railway.json`
   Railway nie szuka pliku konfiguracji w Root Directory sam z siebie, a główny
   `railway.json` buduje Next.js. Bez tego kroku deploy się wywali.
4. Zapisz i zrób **Deploy**. Domena się nie zmienia, nic nie trzeba ruszać w DNS.

Jeśli teraz działa `maintenance/`, zmieniasz tylko te dwie ścieżki z
`/maintenance` na `/countdown`.

## Jak wrócić z grą

### Zanim przełączysz Railway

Google zdąży zaindeksować adresy tej strony, a AdSense sprawdzi je przy
wniosku, więc gra musi na nich odpowiadać po powrocie. To jest już zrobione w
kodzie gry:

1. **Te same podstrony w grze.** `/jak-grac`, `/tryby`, `/faq` i `/o-nas` to
   prawdziwe strony gry w `app/(public)/(site)/` (wspólne części w
   `app/(public)/_shared/GuideParts.tsx`). Treść jest przepisana na działającą
   grę, bez przerwy i odliczania, a liczby czytają z kodu gry. Są w
   `app/sitemap.ts`, w stopce i na stronie startowej, a `proxy.ts` wpuszcza na
   nie gości (`PUBLIC_EXACT` i `PAGE_SEGMENTS`).
2. **Przekierowania.** `next.config.ts` (`redirects()`) przenosi tymczasowo
   (307, `permanent: false`) `/prywatnosc` na `/privacy`, `/kontakt` na
   `/contact`, `/nowosci` na `/changelog` i `/o-grze` na `/`. Tymczasowo celowo:
   `Caddyfile` tej strony przekierowuje w drugą stronę (`/privacy` na
   `/prywatnosc` i tak dalej), więc stałe przekierowanie zapamiętane przez
   przeglądarkę zrobiłoby pętlę, gdy odliczanie wróci. Przekierowania z
   `next.config.ts` działają przed `proxy.ts`, więc te adresy nie kończą się
   404. `/branding` i `/dostepnosc` gra ma u siebie.
3. **Polityka prywatności gry.** `/privacy#reklamy` ma sekcję „Reklamy Google
   (AdSense)”: zewnętrzni dostawcy i pliki cookie Google na podstawie
   wcześniejszych wizyt, link do
   `https://policies.google.com/technologies/partner-sites`, rezygnacja z
   personalizacji (`adssettings.google.com`, `aboutads.info`,
   `youronlinechoices.eu`), tylko reklamy niespersonalizowane i osoby poniżej
   16 lat. `/cookies#zgoda` opisuje trzy sytuacje: zanim ktoś wybierze, po
   „Tylko niezbędne” i po „Akceptuj”. Tekst trzyma się tego, co gra naprawdę
   robi: skrypt Google ładuje się, gdy jest włączone choć jedno miejsce
   reklamowe, także przed wyborem, a zgoda decyduje tylko o plikach cookie.
4. **Potwierdzenie konta AdSense.** `public/ads.txt` i metatag
   `google-adsense-account` w `app/layout.tsx` są w grze, z tą samą wartością
   co tutaj.

Zostaje dla Ciebie:

- **Administrator danych.** W `app/(public)/(site)/privacy/page.tsx`, w sekcji
  „Kto odpowiada za dane”, jest komentarz `OWNER`. Tak jak tutaj, przed
  włączeniem reklam wpisz tam (i w regulaminie gry) osobę dorosłą, która
  odpowiada za grę (najlepiej właściciela konta AdSense), albo szkołę, jeśli
  się zgodzi, razem z adresem do kontaktu.
- **Kiedy ładować skrypt Google.** Dziś gra ładuje skrypt AdSense od razu, a
  pliki reklamowe zapisuje dopiero po „Akceptuj” (Google Consent Mode w
  `app/layout.tsx`). Jeśli wolisz, żeby skrypt czekał na wybór w banerze,
  zmień to w `app/layout.tsx` i popraw opis w `/privacy#reklamy` i
  `/cookies#zgoda`.
- **Baner zgody a wymagania Google w EOG.** Google wymaga, żeby strona z
  AdSense, która pokazuje reklamy osobom z Europejskiego Obszaru
  Gospodarczego i Wielkiej Brytanii, pytała o zgodę przez platformę zgody
  (CMP) certyfikowaną przez Google i zgodną z IAB TCF. Baner gry
  (`components/CookieConsent.tsx`) to własny baner z Google Consent Mode, a nie
  taka platforma, więc Google może tym osobom ograniczyć reklamy. Sprawdź to w
  panelu AdSense (Prywatność i wiadomości). Jeśli włączysz tam komunikat zgody
  Google, ten, który opisuje `cookies.html` (pliki `FCCDCF` i `FCNEC`),
  dopisz te pliki do `lib/legalRegistry.ts`, popraw `/cookies#zgoda` i
  `/privacy#reklamy` i zdecyduj, co zostaje z banera gry.
- **Sprawdzenie na serwerze testowym.** Po wdrożeniu na Railway (z
  `SITE_NOINDEX=1`) otwórz `/prywatnosc`, `/kontakt`, `/nowosci` i `/o-grze`
  i sprawdź, że kończą się na stronach gry, a `/jak-grac`, `/tryby`, `/faq` i
  `/o-nas` otwierają się bez logowania.
- **Link do GitHuba.** W `app/(public)/(site)/o-nas/page.tsx` jest ten sam
  komentarz `OWNER` co w `o-nas.html`: dopisz link, gdy repozytorium będzie
  publiczne.

### Przełączenie

Gra może też stać na serwerze już przed startem. Ze zmienną
`LAUNCH_AT=2027-01-01T00:00:00+01:00` jej serwer sam pokazuje ten folder do
podanej godziny, a potem grę, bez wdrożenia i restartu (`lib/curtain.ts`).
Przekierowania i nagłówki są tam przepisane z `Caddyfile`, więc zmieniaj je w
obu miejscach. Po starcie zmienną można usunąć.

1. **Root Directory:** wyczyść pole.
2. **Railway Config File:** ustaw z powrotem `/railway.json` albo wyczyść pole.
3. **Deploy.**

Po godzinie startu sezonu otwarta strona odliczania co 30 sekund pyta
`/api/health`. Kiedy odpowie gra (`200` i `{"status":"ok"}`), strona sama się
przeładuje i gracze lądują w grze bez klikania. Jeśli przełączysz Railway przed
północą, osoby z otwartą kartą zobaczą grę o północy albo po odświeżeniu.

## Podgląd u siebie

Czyste adresy (`/o-grze`) i przekierowania działają tylko w Caddy, więc
najlepiej odpalić obraz:

```
docker build -t gorka-odliczanie countdown
docker run --rm -p 8080:8080 gorka-odliczanie
```

Potem otwórz http://localhost:8080. Bez Dockera wystarczy sam Caddy
(https://caddyserver.com/download): skopiuj `Caddyfile`, zmień w nim
`root * /srv` na ścieżkę do folderu `countdown` i uruchom
`caddy run --config Caddyfile --adapter caddyfile`.

Żeby zobaczyć stan „po zerze”, tymczasowo przestaw datę w `CONFIG` (niżej) na
minutę od teraz.

## Jak zmienić daty

Obie daty są w jednym miejscu: obiekt `CONFIG` na samej górze
`assets/countdown.js`.

```js
season: '2026-12-31T23:00:00Z', // 1 stycznia 2027, 00:00 czasu polskiego
drop: '2026-12-15T17:00:00Z',   // 15 grudnia 2026, 18:00 czasu polskiego
```

Czas jest w UTC (litera `Z` na końcu). Zimą Polska ma UTC+1, więc odejmij
godzinę; latem (od końca marca do końca października) UTC+2, więc odejmij dwie.

Sekcje w `index.html` tylko wskazują, do której daty liczą
(`data-countdown="season"` albo `data-countdown="drop"`). Datę zapisaną słowami
widać jednak też w tekstach, więc przy zmianie popraw je ręcznie (szukaj
`1 stycznia 2027` i `15 grudnia`):

- `index.html`: elementy `<time>` (tekst i atrybut `datetime`), zdania dla
  czytników ekranu (`data-sentence`), `description` i `og:description`;
- stopki wszystkich stron (zdanie „Wracamy 1 stycznia 2027.”);
- teksty o powrocie gry na prawie każdej podstronie, najwięcej w `o-grze.html`,
  `nowosci.html`, `faq.html`, `regulamin.html` i `prywatnosc.html`.

Data „12 grudnia 2026” w `regulamin.html`, `prywatnosc.html` i `cookies.html` to
data ostatniej zmiany tych dokumentów. Zmieniaj ją tylko wtedy, kiedy zmieniasz
ich treść. Daty `lastmod` w `sitemap.xml` popraw przy każdej zmianie strony.

Strony, CSS i skrypt nie siedzą w cache przeglądarki, więc zmiana działa od
razu po deployu. Grafiki i fonty siedzą w cache dzień.

Zegar urządzenia jest poprawiany zegarem serwera (nagłówek `Date`), więc
odliczanie zgadza się, nawet jeśli komuś telefon się spieszy.

## Zdjęcie dropu

Na karcie dropu jest `assets/drop-blur.webp`: zdjęcie zamazane tak mocno, że
nic na nim nie widać, pod fioletowo-białym gradientem i wielkim „???”. Teraz to
zastępstwo zrobione z grafiki monet z gry (`public/gg/assets/coin-spill.png`).

CSS odbarwia samo zamazane zdjęcie (`grayscale` na `.drop-blur`), żeby złote
monety pod spodem nie barwiły gradientu na brzoskwiniowo. Filtr siedzi tylko na
obrazku, nie na żadnym rodzicu, bo `filter` na rodzicu psuje elementy
`position: fixed`. Gradient (`.drop-veil`) powoli się przesuwa, a przy
włączonym „ogranicz ruch” stoi w miejscu.

**Nigdy nie wrzucaj tu oryginału.** Zamazany plik zrób skryptem, z katalogu
głównego repo (potrzebuje `sharp` z `node_modules`, czyli po `npm install`):

```
node countdown/tools/blur-drop.mjs ~/Pobrane/monety.jpg
```

Skrypt zmniejsza zdjęcie do 24 px szerokości, powiększa z powrotem do 640×400 i
rozmywa. Szczegóły giną już przy zmniejszeniu, więc z tego pliku nie da się
odtworzyć oryginału. Sam oryginał trzymaj poza folderem `countdown/`. Folder
`tools/` nie trafia do obrazu Dockera.

## Jak odsłonić drop

Drop 15 grudnia 2026 jest już przygotowany: `drop-reveal.webp`,
`drop-spin.webp`, strona `monety.html` i link „Monety” w stopce są w repo.
Zostaje tylko krok 2, czyli deploy tuż przed 18:00 (najlepiej 17:45-17:55).
Wcześniejszy deploy zdradzi monety: link „Monety” w stopce i strona `/monety`
działają od chwili deployu, nie od 18:00.

Na następny drop:

1. Zrób ostre zdjęcie w formacie WebP:
   ```
   node countdown/tools/blur-drop.mjs ~/Pobrane/monety.jpg --reveal
   ```
   Powstaje `countdown/assets/drop-reveal.webp` (1280×800).
2. Zrób deploy **niedługo przed godziną dropu**, tak żeby plik był na serwerze,
   kiedy licznik dojdzie do zera.

Uwaga: od chwili deployu każdy może otworzyć `/assets/drop-reveal.webp` sam,
wpisując adres. Dlatego dodaj go jak najbliżej godziny dropu, a nie kilka dni
wcześniej. Do commita też go nie wrzucaj wcześniej, bo repo może być publiczne.

Co się dzieje o godzinie dropu: strona sprawdza (zapytaniem HEAD), czy
`drop-reveal.webp` istnieje.

- Jest: zdjęcie wyjeżdża z rozmycia, gradient i „???” znikają, pod spodem
  „Drop już jest!”, kto rozdaje monety i przyciski „Zobacz monety” i
  Discord. Kto nie ma w systemie „ogranicz ruch”, zamiast zdjęcia widzi
  obracającą się monetę (`revealMotion` w `CONFIG`, `drop-spin.webp`). Wybiera
  przeglądarka przez `<picture>`, więc to nie jest animacja z JS.
- Nie ma: „Drop już jest!” i te same przyciski bez zdjęcia. Przez kolejne
  2 godziny strona co minutę sprawdza jeszcze raz, więc spóźniony deploy też
  odsłoni zdjęcie bez odświeżania.

## Strona o monetach (`/monety`)

`monety.html` mówi, jak wyglądają monety, kto je rozdaje i jak odebrać za nie
nagrody. Kto rozdaje monety, jest napisane w dwóch miejscach: na tej stronie
(sekcja „Jak zdobyć monetę”) i w karcie dropu w `index.html` (ramka „Jak
zdobyć?”). Zmieniasz nazwiska albo zasady, popraw oba.

Kod QR na monetach prowadzi na `https://gorkaguesser.pl/earn`. Dopóki działa
ta strona, `Caddyfile` przekierowuje `/earn` na `/monety` (302), więc ktoś,
kto dostał monetę przed 1 stycznia, trafia na wyjaśnienie, a nie na odliczanie.
Kiedy wróci gra, `/earn` to jej strona „Zdobywaj” z polem „Masz kod?”, a
`next.config.ts` przekierowuje `/monety` na `/earn` (307). Oba przekierowania
są tymczasowe, więc nie zrobią pętli, kiedy odliczanie wróci.

Obracająca się moneta (`drop-spin.webp`) to render plików do druku 3D
(`newcoin_black.stl`, `newcoin_cream.stl`, `newcoin_purple.stl`), a nie zdjęcie.
Rendery w galerii (`coin-*.webp`) i wideo pochodzą z paczki GorkaCoin. Samych
plików STL i pełnych filmów nie ma w repo.

## AdSense

### Co już jest

- Na każdej stronie, także na `404.html`, jest
  `<meta name="google-adsense-account" content="ca-pub-1822577494437935">`.
  Tym Google sprawdza, że strona należy do konta AdSense.
- `ads.txt` ma tę samą linijkę co `public/ads.txt` w grze:
  `google.com, pub-1822577494437935, DIRECT, f08c47fec0942fa0`.
- `robots.txt` wpuszcza wszystkie roboty, także robota reklam
  (`Mediapartners-Google`), i wskazuje `sitemap.xml`.
- Każda strona ma własny tytuł, opis, adres kanoniczny i tagi `og:`.
- Treść, której Google szuka przy ocenie: poradnik, tryby, nowości, pytania,
  strona o projekcie, kontakt, regulamin, polityka prywatności z sekcją o
  reklamach Google i osobna polityka cookies.

Skrypt reklam (`adsbygoogle.js`) **nie** jest wczytywany. Strona nie ustawia
cookies, a Content-Security-Policy i tak by go zablokował. Reklamy włączamy
dopiero po akceptacji, i to w kolejności opisanej niżej.

### Jak złożyć wniosek

1. Wdróż tę wersję i sprawdź, że działają `https://gorkaguesser.pl/ads.txt`
   i `https://gorkaguesser.pl/robots.txt`.
2. W AdSense otwórz **Witryny**, dodaj nową witrynę i wpisz `gorkaguesser.pl`.
3. Jako sposób potwierdzenia wybierz metatag. Tag już jest na stronach, więc
   od razu możesz potwierdzić. Fragment `ads.txt` też jest na miejscu, gdyby
   ta metoda okazała się wygodniejsza.
4. Poproś o sprawdzenie witryny i czekaj. Zwykle trwa to kilka dni, czasem 2
   do 4 tygodni. Przez ten czas strona musi działać pod tym adresem. Powrót
   gry 1 stycznia w niczym nie przeszkadza, bo domena zostaje ta sama. Status
   `ads.txt` w AdSense może przez kilka dni pokazywać „Nie znaleziono”, zanim
   robot go odwiedzi.

Ryzyko: to strona przejściowa, z odliczaniem na starcie, a sama gra jest
wyłączona. Google może uznać ją za „treść o niskiej wartości” i odrzucić
wniosek. Jeśli tak się stanie, złóż go jeszcze raz po 1 stycznia, kiedy pod
tym samym adresem znowu będzie gra. Akceptacja dotyczy domeny, więc po powrocie
gry nie trzeba składać nowego wniosku. Gra ma własne `public/ads.txt` z tą samą
linijką.

### Jak włączyć reklamy po akceptacji

Kolejność ma znaczenie: najpierw okienko zgody, potem reklamy. W UE, w
Wielkiej Brytanii i w Szwajcarii Google wymaga zgody zebranej przez
certyfikowaną platformę zgód (CMP). Bez niej Google ograniczy albo wyłączy
reklamy dla gości z tych krajów.

1. **Okienko zgody.** W AdSense: **Prywatność i wiadomości**, wiadomość o
   zgodzie dla przepisów europejskich (RODO). To certyfikowana platforma Google i
   najprostsza droga. Ustaw język polski, linki do `/prywatnosc` i `/cookies`
   i zostaw graczom sposób na zmianę decyzji później (link do ustawień
   prywatności), bo `/prywatnosc` obiecuje, że zgodę można wycofać w każdej
   chwili. Opublikuj wiadomość dla `gorkaguesser.pl`. Wyświetla ją ten sam
   kod AdSense, więc nie dochodzi osobny skrypt.
2. **Wiek graczy.** Większość graczy to uczniowie, a w Polsce zgodę na usługi
   internetowe samodzielnie daje się od 16 lat. `/prywatnosc` zapowiada więc,
   tak jak w grze (`requestNonPersonalizedAds = 1` w
   `components/ads/AdBanner.tsx`), wyłącznie reklamy niespersonalizowane.
   Ustaw to tym samym ustawieniem w pliku w `assets/` albo w ustawieniach
   personalizacji w AdSense. Sprawdź też, co mówią zasady AdSense o treściach
   dla dzieci i młodzieży.
3. **Content-Security-Policy w `Caddyfile`.** Dzisiejsza linijka zablokuje
   reklamy. Trzeba dopuścić domeny Google w `script-src`, `connect-src` i
   `frame-src` (tego dziś nie ma, więc działa `default-src 'self'`), obrazki
   z `https:` w `img-src` i style wstawiane przez reklamy w `style-src`.
   Punkt wyjścia:

   ```
   default-src 'self';
   script-src 'self' https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.gstatic.com https://*.doubleclick.net https://*.adtrafficquality.google;
   style-src 'self' 'unsafe-inline';
   img-src 'self' https: data:;
   font-src 'self';
   connect-src 'self' https://*.googlesyndication.com https://*.google.com https://*.doubleclick.net https://*.adtrafficquality.google;
   frame-src https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com;
   object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
   ```

   Google zmienia listę domen, a reklamy sięgają czasem też po domeny krajowe
   (np. `google.pl`). Po wdrożeniu otwórz `https://gorkaguesser.pl` z konsolą
   przeglądarki i dopisz każdą domenę z komunikatów „Refused to load”. Na
   `localhost` Google reklam nie pokazuje, więc lokalnie tego nie sprawdzisz. Fragment z `push({})` dla ręcznych bloków reklam
   wrzuć do pliku w `assets/`, nie wprost do HTML, to `'unsafe-inline'` w
   `script-src` nie będzie potrzebne.
4. **Skrypt reklam.** Dopiero teraz dodaj w `<head>` każdej strony, na której
   mają być reklamy:

   ```html
   <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1822577494437935" crossorigin="anonymous"></script>
   ```

   Reklamy automatyczne same znajdą miejsce. Bez nich trzeba wstawić bloki
   reklam ręcznie.
5. **Teksty na stronach.** Zmień zdania, które dziś mówią, że reklam nie ma:
   ramkę „W skrócie” i sekcję „Reklamy Google (AdSense)” w `prywatnosc.html`,
   ramkę „Zero cookies” i sekcje „Ta strona dziś” oraz „Co się zmieni, jeśli
   włączymy reklamy Google” w `cookies.html`, punkt o reklamach w
   `regulamin.html` i odpowiedź „Czy są reklamy?” w `faq.html`. W trzech
   dokumentach popraw datę ostatniej zmiany i daj znać na Discordzie, bo tak
   obiecuje regulamin.
6. **Sprawdź.** W nowym oknie prywatnym otwórz stronę, a w narzędziach
   przeglądarki zakładkę z cookies. Przed kliknięciem w okienku zgody nie
   powinno tam być reklamowych plików Google (`__gads`, `__gpi`, `__eoi`,
   `IDE`). Po odmowie też nie: Google pokazuje wtedy najwyżej reklamy
   ograniczone, bez reklamowych cookies. Po każdej decyzji pojawią się za to
   `FCCDCF` i `FCNEC`, w których okienko zgody pamięta wybór. Tak ma być i
   tak opisuje to `/cookies`.

## Co jeszcze do potwierdzenia

- Konta: potwierdzone, że czekają w bazie gry. `faq.html` („Czy moje konto
  przetrwa?”) i `prywatnosc.html` („Konto w grze”) mówią to wprost. Gdyby
  przed 1 stycznia coś się zmieniło, popraw te dwa miejsca.
- `kontakt@gorkaguesser.pl` (w `kontakt.html`, w jej opisie `description` i w
  `prywatnosc.html`): pocztę na ten adres przesyła usługa `mail-forwarder/`
  (osobny serwis na Railway, opis w jej README). Zanim wyślesz wniosek do
  AdSense, wdróż ją i wyślij mail testowy. Jeśli z jakiegoś powodu nie
  zadziała, zmień albo usuń adres we wszystkich trzech miejscach.
- `prywatnosc.html` („Kto odpowiada za dane”) i `regulamin.html` (punkt 1):
  komentarz o administratorze danych. „Uczniowski zespół” to za mało dla
  RODO, a konto AdSense może mieć tylko osoba pełnoletnia. Przed wnioskiem
  wpisz tam osobę dorosłą, która odpowiada za stronę (najlepiej właściciela
  konta AdSense), albo szkołę, jeśli się zgodzi, razem z adresem do kontaktu.
- `prywatnosc.html` (sekcja „Reklamy Google (AdSense)”): komentarz o
  reklamach spersonalizowanych. Strona zapowiada, tak jak gra, tylko reklamy
  niespersonalizowane. Jeśli zdecydujesz inaczej, popraw ten akapit.
- `o-nas.html`: komentarz
  `<!-- OWNER: add the GitHub repository link here once the repository is public -->`.
  Repozytorium nie jest jeszcze publiczne, więc strona nie linkuje do kodu.
