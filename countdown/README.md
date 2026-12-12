# Strona „Odliczanie do nowego sezonu”

Mała strona w czystym HTML, którą Railway może serwować zamiast całej gry, tak
jak `maintenance/`. Zamiast „nieczynne” pokazuje odliczanie do sezonu
**Plan lekcji** (1 stycznia 2027, 00:00), drop nowych monet z zamazanym
zdjęciem (15 grudnia 2026, 18:00) i kilka zwykłych podstron. Serwuje ją Caddy,
który zużywa kilka MB RAM, więc koszt na Railway jest praktycznie zerowy.

Każdy stary adres gry (np. `/play`, `/profile/ktos`, `/shop`) pokazuje stronę
startową, więc stare linki nie kończą się błędem. Wyjątek: `/api/...` zwraca
404, żeby odliczanie wiedziało, że gra jeszcze nie działa.

```
countdown/
  index.html        start: odliczanie do sezonu, co nowego, drop, wsparcie
  o-grze.html       /o-grze: o grze, tryby, pytania
  regulamin.html    /regulamin: zasady tej strony
  prywatnosc.html   /prywatnosc: prywatność i cookies
  kontakt.html      /kontakt: Discord
  assets/
    site.css        wspólny wygląd wszystkich stron
    countdown.js    odliczanie (tu są daty)
    drop-blur.webp  zamazany podgląd dropu
    gorek.png, logo.png, favicon.png, og.jpg
  fonts/            Zupiter i Gwibble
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
- stopki wszystkich stron i teksty w `o-grze.html`, `regulamin.html`,
  `prywatnosc.html`.

Strony, CSS i skrypt nie siedzą w cache przeglądarki, więc zmiana działa od
razu po deployu. Grafiki i fonty siedzą w cache dzień.

Zegar urządzenia jest poprawiany zegarem serwera (nagłówek `Date`), więc
odliczanie zgadza się, nawet jeśli komuś telefon się spieszy.

## Zdjęcie dropu

Na karcie dropu jest `assets/drop-blur.webp`: zdjęcie zamazane tak mocno, że
nic na nim nie widać, pod fioletowo-białym gradientem i wielkim „???”. Teraz to
zastępstwo zrobione z grafiki monet z gry (`public/gg/assets/coin-spill.png`).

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
  „Drop już jest!” i przycisk Discorda.
- Nie ma: „Drop już jest!” i przycisk Discorda bez zdjęcia. Przez kolejne
  2 godziny strona co minutę sprawdza jeszcze raz, więc spóźniony deploy też
  odsłoni zdjęcie bez odświeżania.

## Co jeszcze do potwierdzenia

W `o-grze.html` (pytanie „Czy moje konto przetrwa?”) i w `prywatnosc.html`
(„Konto w grze”) są komentarze `<!-- OWNER: confirm accounts were kept -->`.
Te zdania celowo nic nie obiecują. Kiedy będzie wiadomo, co z kontami, wpisz tam
konkretną odpowiedź i usuń komentarz.
