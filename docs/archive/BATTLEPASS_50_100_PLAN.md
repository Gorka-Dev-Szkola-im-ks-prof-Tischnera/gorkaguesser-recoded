# Karnet 50-100: plan drugiej połowy toru

Sezon "2026/2027", tor w `prisma/seedSummerRewards.ts` (`TRACK_LENGTH = 100`),
strona w `app/(app)/level-rewards/page.tsx` (`MAX_TIER = 100`).

Poziom 50 jest już zajęty (Ramka Słoneczna, legendary, plakietka "½ PÓŁMETEK")
i zostaje bez zmian. Ten dokument dotyczy poziomów 51-100.

---

## 1. Co już jest na torze 51-100

Druga połowa jest kompletna i działa: 27 poziomów daje przedmiot, 23 dają walutę.

| Kategoria | Poziomy | Ile |
|---|---|---|
| Ramki | 55, 62, 68, 74, 81, 87, 94, 100 | 8 |
| Motywy | 58, 66, 72, 79, 91, 97 | 6 |
| Tytuły | 60, 70, 85, 99 | 4 |
| Odblokowania | 52 (animowany avatar), 76 (animowany baner) | 2 |
| Skrzynki | 57 (srebrna), 83, 96 (złote) | 3 |
| Fonty | 64 (Cinzel), 89 (Bebas Neue) | 2 |
| Boosty | 71 (XP x2), 93 (Coins x1.5) | 2 |
| Monety | 18 poziomów, razem 49 500 | 18 |
| Gemy | 65, 75, 80, 90, 95, razem 505 | 5 |

Wszystko, co tor obiecuje, istnieje w kodzie: klucze `tide`, `storm`, `bloom`,
`magma`, `runic`, `quantum`, `phoenix`, `mythic` są w `FRAMES`, wszystkie sześć
motywów ma swoją klasę `gg-bg-*`, a każda pozycja z `SHOP_GRANTS` ma swój
`ShopItem`. Nie ma tu nic do naprawiania. Jest co pogłębić.

## 2. Diagnoza: trzy słabe punkty

1. **Największe slajdy dają walutę.** Poziomy 75 (trzy czwarte drogi), 80 i 90
   to w UI kamienie milowe (`tier % 10 === 0` rysuje kartę "inked"), a wręczają
   odpowiednio 95, 100 i 110 gemów. Gracz, który przeszedł 80 poziomów, dostaje
   za to liczbę.
2. **Druga połowa nie wnosi nowej klasy nagród.** Ramka, motyw, tytuł, font,
   skrzynka, boost, odblokowanie: dokładnie to samo menu, co poziomy 1-50, tylko
   w wyższej rzadkości. Przekroczenie 50 nie zmienia gry.
3. **Waluta jest przypadkowa.** `fillerFor` liczy 2296 monet i zaokrągla do
   2300. Nagroda, która wygląda jak wynik działania, nie czyta się jak nagroda.

Kadencja jest natomiast dobra i zostaje: nigdzie nie ma dłuższej przerwy niż
dwa poziomy bez przedmiotu.

## 3. Pomysł przewodni

**Druga połowa to jedyne miejsce, gdzie nagroda widać w trakcie gry, a nie na
profilu.** GórkaGuesser jest zgadywaniem miejsca na planie budynku, a pinezka,
którą stawiasz, to najczęściej oglądany element w całej aplikacji. Dziś jest
jedna dla wszystkich: `ggArt('pinYou')` plus jeden `PulseRing`.

Dlatego marquee poziomy 65, 75 i 80 dostają **pinezki**: nową klasę kosmetyków,
której nie ma ani w sklepie, ani w pierwszej połowie toru. Widzi ją właściciel
w każdej rundzie i przeciwnicy na `RoundResultsMap` w trybie versus. To jest ta
rzecz, po którą warto iść od 50 do 80.

Reszta otwartych poziomów idzie na to, co repo już ma: dziewięć nieużytych
fontów, nieużyte "Odblokowanie banera", skrzynki, boosty i tytuły (te ostatnie
są darmowe, bo `titleEffect` ma już cztery gotowe warianty).

## 4. Nowy tor 51-100

"bez zmian" oznacza wiersz, którego nie ruszamy. Poziomy oznaczone **NOWE**
zmieniają zawartość.

| Poz. | Nagroda | Typ | Rzadkość | Status |
|---|---|---|---|---|
| 51 | Odblokowanie banera | unlock | common | **NOWE** (było 1670 monet) |
| 52 | Animowany avatar | unlock | rare | bez zmian |
| 53 | 3 500 monet | coins | - | **NOWE** wartość (było 1780) |
| 54 | Tytuł "Zwiadowca" | title `glow` | rare | **NOWE** (było 1830 monet) |
| 55 | Ramka Przypływu | frame `tide` | rare | bez zmian |
| 56 | 3 800 monet | coins | - | **NOWE** wartość (było 1930) |
| 57 | Srebrna skrzynka | chest | rare | bez zmian |
| 58 | Wulkaniczna Otchłań | theme | rare | bez zmian |
| 59 | Coins Boost x1.5 | boost | common | **NOWE** (było 2090 monet) |
| 60 | Tytuł "Nawigator" | title `shiny` | rare | bez zmian |
| 61 | 4 200 monet | coins | - | **NOWE** wartość (było 2190) |
| 62 | Ramka Burzy | frame `storm` | epic | bez zmian |
| 63 | 120 gemów | gems | - | **NOWE** wartość (było 2300 monet) |
| 64 | Font Cinzel | font | - | bez zmian |
| 65 | **Pinezka Kompasowa** | guess_pin | rare | **NOWE** (było 85 gemów) |
| 66 | Cyfrowy Deszcz | theme | epic | bez zmian |
| 67 | 4 800 monet | coins | - | **NOWE** wartość (było 2500) |
| 68 | Ramka Kwitnąca | frame `bloom` | epic | bez zmian |
| 69 | Font Exo 2 | font | - | **NOWE** (było 2610 monet) |
| 70 | Tytuł "Łowca Poziomów" | title `particles` | epic | bez zmian |
| 71 | XP Boost x2 | boost | uncommon | bez zmian |
| 72 | Burzowy Front | theme | epic | bez zmian |
| 73 | Srebrna skrzynka | chest | rare | **NOWE** (było 2820 monet) |
| 74 | Ramka Magmowa | frame `magma` | epic | bez zmian |
| 75 | **Pinezka Sonarowa** | guess_pin | epic | **NOWE** (było 95 gemów) |
| 76 | Animowany baner | unlock | epic | bez zmian |
| 77 | Tytuł "Kronikarz" | title `shiny` | epic | **NOWE** (było 3020 monet) |
| 78 | 5 600 monet | coins | - | **NOWE** wartość (było 3080) |
| 79 | Runiczna Komnata | theme | legendary | bez zmian |
| 80 | **Pinezka Meteorytowa** | guess_pin | legendary | **NOWE** (było 100 gemów) |
| 81 | Ramka Runiczna | frame `runic` | legendary | bez zmian |
| 82 | 6 000 monet | coins | - | **NOWE** wartość (było 3280) |
| 83 | Złota skrzynka | chest | legendary | bez zmian |
| 84 | Font Share Tech Mono | font | - | **NOWE** (było 3390 monet) |
| 85 | Tytuł "Arcymistrz" | title `rainbow` | legendary | bez zmian |
| 86 | 150 gemów | gems | - | **NOWE** wartość (było 3490 monet) |
| 87 | Ramka Kwantowa | frame `quantum` | legendary | bez zmian |
| 88 | XP Boost x2 | boost | uncommon | **NOWE** (było 3600 monet) |
| 89 | Font Bebas Neue | font | - | bez zmian |
| 90 | **Ramka Zaćmienia** | frame `eclipse` | legendary | **NOWE** (było 110 gemów) |
| 91 | Złoty Świt | theme | legendary | bez zmian |
| 92 | Tytuł "Wyrocznia" | title `particles` | legendary | **NOWE** (było 3800 monet) |
| 93 | Coins Boost x1.5 | boost | common | bez zmian |
| 94 | Ramka Feniksa | frame `phoenix` | legendary | bez zmian |
| 95 | 200 gemów | gems | - | **NOWE** wartość (było 115) |
| 96 | Złota skrzynka | chest | legendary | bez zmian |
| 97 | Mityczny Panteon | theme | legendary | bez zmian |
| 98 | 8 000 monet | coins | - | **NOWE** wartość (było 4120) |
| 99 | Tytuł "Legenda Sezonu" | title `rainbow` | legendary | bez zmian |
| 100 | Ramka Mityczna | frame `mythic` | legendary | bez zmian |

Po zmianie: 9 ramek, 6 motywów, 7 tytułów, 3 pinezki, 3 odblokowania,
4 skrzynki, 4 fonty, 4 boosty, 10 poziomów waluty. Żadne dwa poziomy obok
siebie nie dają tej samej kategorii, poza parą 51/52, gdzie to celowe: tuż za
półmetkiem profil otwiera się dwa razy z rzędu (baner, potem animowany avatar),
a 76 domyka wątek animowanym banerem.

## 5. Nowe nagrody w szczegółach

### 5.1 Pinezki (nowa klasa, poziomy 65, 75, 80)

Ta sama zasada, co dla ramek w `AGENTS.md`: każdy efekt ma własny temat, żadna
pinezka nie jest przemalowaną kopią innej, animacja wyłącznie w CSS.

| Klucz | Nazwa | Rzadkość | Temat |
|---|---|---|---|
| `compass` | Pinezka Kompasowa | rare | Pinezka stoi na różycy wiatrów. Igła wychyla się przy postawieniu i dochodzi do spoczynku, wskazując główkę pinezki. Brak pulsu, zamiast niego wolny obrót różycy. |
| `sonar` | Pinezka Sonarowa | epic | Zamiast jednego pierścienia trzy rozbiegające się z opóźnieniem, plus obracająca się smuga wycinka koła, jak na ekranie radaru. Siatka celownika pod główką. |
| `meteor` | Pinezka Meteorytowa | legendary | Pinezka wchodzi smugą z góry, na uderzeniu zostaje pierścień pyłu i krótki krater, a potem z podstawy unoszą się iskry. |

Wymagania techniczne, po wzorze `components/avatarFrames.tsx`:

- geometria w jednym `viewBox`, mierzona od główki pinezki, żeby te same liczby
  działały na planie i na `RoundResultsMap`,
- rozmiar dekoracji nie może przekraczać obrysu domyślnej pinezki o więcej niż
  połowę: to element rozgrywki, nie może zasłaniać planu ani cudzych pinezek w
  versus,
- czytelność na jasnym planie i na ciemnej panoramie, więc kontur zawsze, nie
  tylko wypełnienie,
- sparse variant dla małych rozmiarów, tak jak `DETAIL_PX` w ramkach.

### 5.2 Ramka Zaćmienia (`eclipse`, poziom 90)

Ramki mają już słońce (`solar`, zwężające się promienie), ogień, mróz i pryzmat.
Zaćmienie jest od nich inne tym, że **większość pierścienia jest czarna**, a
światło siedzi na jednym łuku.

```ts
eclipse: {
  ring: 'conic-gradient(from 0deg, #0b0a14, #0b0a14 38%, #fef3c7 47%, #fde047 52%, #0b0a14 62%, #0b0a14)',
  glow: '0 0 22px 7px rgba(251,191,36,0.42)',
  tint: ['#fef3c7', '#b45309'],
  spin: 18,
  weight: 0.054,
  decor: 'corona',
}
```

Nowy `DecorKind: 'corona'`, renderer `Corona`:

- cienki, pełny pierścień światła na `R + 8` z `gg-fx-breathe`,
- trzy protuberancje: języki wygięte **stycznie** do pierścienia, nie stojące
  prosto jak promienie w `Rays`, zebrane po jednej stronie, tak żeby ramka miała
  stronę jasną i ciemną,
- kilka "perełek Baily'ego": krótkie łuki o różnej długości na krawędzi,
  migające nie w fazie (`gg-fx-flicker`, już istnieje).

Do `app/globals.css` wchodzi najwyżej jedna nowa klatka kluczowa (pełzanie
światła po łuku); reszta korzysta z istniejących `gg-fx-*`.

### 5.3 Tytuły (poziomy 54, 77, 92)

Zero nowego kodu: `TitleBadge` renderuje `glow`, `shiny`, `rainbow` i
`particles`, a `upsertCosmetic` tworzy tytuł jako kupowalny `ShopItem`.

| Poz. | Nazwa | Efekt | Rzadkość | Cena w sklepie |
|---|---|---|---|---|
| 54 | Zwiadowca | `glow` | rare | 9 500 monet |
| 77 | Kronikarz | `shiny` | epic | 320 gemów |
| 92 | Wyrocznia | `particles` | legendary | 600 gemów |

## 6. Etapy wdrożenia

Etapy są rozłączne. Można zatrzymać się po każdym i tor zostaje spójny.

### Etap 1: tylko seed, zero nowego kodu

Dziewięć poziomów zmienia się z waluty na przedmiot (51, 54, 59, 69, 73, 77, 84,
88, 92), dziesięć dostaje nowe, okrągłe wartości waluty (53, 56, 61, 63, 67, 78,
82, 86, 95, 98).

Pliki: `prisma/seedSummerRewards.ts`.

- do `TITLES` dochodzą trzy wiersze (54, 77, 92),
- do `SHOP_GRANTS` dochodzi sześć wierszy (51 `Odblokowanie banera`,
  59 `Coins Boost x1.5`, 69 `Exo 2`, 73 `Srebrna skrzynka`,
  84 `Share Tech Mono`, 88 `XP Boost x2`),
- `fillerFor` przestaje kształtować drugą połowę: jego gemy jadą na
  wielokrotnościach piątki, a jedyną wolną piątką powyżej 50 zostaje 95, więc
  krzywa wypłaciłaby całą drugą połowę w monetach i dałaby poziomowi 95 te same
  115 gemów co wtedy, gdy ciężar dzieliło pięć takich poziomów. Zamiast
  doklejać wyjątek do funkcji, dochodzi jawna tablica `CURRENCY` z dziesięcioma
  wierszami dla 51-100, czytana przed `fillerFor`. Tabela zamiast wzoru jest tu
  właściwa: te dziesięć liczb to decyzja projektowa, nie krzywa.

### Etap 2: Ramka Zaćmienia (poziom 90)

- `components/avatarFrames.tsx`: wpis `eclipse` w `FRAMES`, `'corona'` w
  `DecorKind`, funkcja `Corona`, wpis w mapie `DECOR`,
- `app/globals.css`: co najwyżej jedna nowa klatka `gg-fx-*`,
- `prisma/seedSummerRewards.ts`: wiersz 90 w tablicy `FRAMES`, cena 550 gemów.

### Etap 3: pinezki (poziomy 65, 75, 80)

Największy etap. Backend jest tani, bo `app/api/shop/equip/route.ts` zakłada
przedmioty generycznie przez `CATEGORY_TO_FIELD`.

| Plik | Zmiana |
|---|---|
| `prisma/schema.prisma` | `ShopItem.pinEffect String?`, `User.equippedPinId Int?` |
| `prisma/migrations/2026…_guess_pin_cosmetics/migration.sql` | ręczny SQL, `ADD COLUMN IF NOT EXISTS` dla obu kolumn. Nigdy `prisma migrate dev` |
| `components/guessPins.tsx` | nowy: `PINS`, `PIN_KEYS`, `getPin`, `GuessPinDecor`, dokładnie po wzorze `avatarFrames.tsx` |
| `app/globals.css` | klatki kluczowe dla trzech pinezek |
| `lib/equipCategory.ts` | `guess_pin: 'equippedPinId'` w `CATEGORY_TO_FIELD` plus typy |
| `app/api/shop/equip/route.ts` | `equippedPinId` w końcowym `select` |
| `app/api/profile/route.ts`, `app/api/users/[username]/route.ts`, `app/(app)/layout.tsx`, `lib/socket/cosmetics.ts` | przeniesienie założonej pinezki do klienta, tą samą drogą, którą idzie `equippedFrameId` |
| `features/game/FloorPlanMap.tsx` | `GuessPin` i `PulseRing` czytają założoną pinezkę; brak pinezki to dzisiejszy wygląd |
| `features/versus/RoundResultsMap.tsx` | to samo na ekranie wyniku rundy |
| `components/ItemArt.tsx`, `features/shop/ShopItemCard.tsx`, `features/shop/ItemPreviewModal.tsx` | podgląd kategorii `guess_pin` i dopisanie jej do listy dopuszczonej do zakładania (dziś karta sklepu pozwala zakładać tylko `avatar_frame`, `profile_theme`, `title`, więc font też tam brakuje) |
| `prisma/seedSummerRewards.ts` | tablica `PINS` (65, 75, 80) i gałąź `guess_pin` w `upsertCosmetic` |

## 7. Ekonomia

| | Dziś | Po zmianie |
|---|---|---|
| Monety z poziomów 51-100 | 49 500 | 35 900 |
| Gemy z poziomów 51-100 | 505 | 470 |
| Poziomy z walutą | 23 | 10 |
| Poziomy z przedmiotem | 27 | 40 |

Płynności ubywa 13 600 monet i 35 gemów, a wchodzi trzynaście przedmiotów,
których cena sklepowa to około 1 500 gemów i 13 000 monet. Bilans dla gracza
jest wyraźnie dodatni, tylko przesunięty z gotówki na rzeczy. Jeśli po sezonie
okaże się, że w drugiej połowie brakuje płynności, najprostsza korekta to
podniesienie dziesięciu wartości z tablicy `CURRENCY`; nie wymaga to ruszania
żadnego innego wiersza.

## 8. Ryzyka i zasady

- **Okno czasowe.** Seed dopasowuje wiersze po `requiredLevel` i nadpisuje je w
  miejscu, więc zmiana zawartości poziomu, który ktoś już odebrał, zostawia mu
  starą nagrodę i nigdy nie da nowej. Sezon startuje we wrześniu 2026, więc dziś
  prawdopodobnie nikt nie jest powyżej 50. **Przed wdrożeniem sprawdzić
  `SELECT MAX(level) FROM "User"`** i liczbę `ClaimedReward` wskazujących na
  `LevelReward.requiredLevel > 50`. Jeśli ktoś już jest wyżej, zmieniać tylko
  poziomy powyżej jego maksimum. Im dłużej czekamy, tym mniej zostaje miejsca.
- **Migracje.** Tylko ręczny SQL w nowym folderze sortującym się po ostatnim, z
  `IF NOT EXISTS`. `prisma migrate dev` i `db push` są zakazane, bo istnieje
  dryf między `schema.prisma` a bazą.
- **Import klienta Prismy** zawsze z `@/lib/generated/prisma/client`, przez
  singleton `@/lib/prisma`.
- **Ruch tylko w CSS.** Pinezki i `Corona` nie mogą animować się z `rAF`, bo
  `prefers-reduced-motion` i przełącznik "mniej ruchu" gaszą wyłącznie animacje
  CSS.
- **Wycofywanie.** Żaden wiersz nie jest usuwany ręcznie; `retireReward`
  dezaktywuje to, co ma historię odbioru.
- **Fair play w versus.** Pinezka jest widoczna dla przeciwnika, więc nie może
  zasłaniać planu ani cudzych pinezek. To ograniczenie projektowe, nie detal.

## 9. Definicja ukończenia

1. `npm run lint` i `npx tsc --noEmit` czysto.
2. `npx tsx prisma/seedSummerRewards.ts` uruchomiony **dwa razy** na testowej
   bazie: drugi przebieg raportuje `0 created`, `100 updated`, `0 retired`, a
   liczba wierszy `ClaimedReward` się nie zmienia.
3. `/level-rewards` pokazuje 100 kart, każda z prawdziwą grafiką nagrody, a nie
   emoji zastępczym; karty 90, 65, 75 i 80 renderują nowe kosmetyki.
4. Odebranie poziomu 51 ustawia `bannerUnlocked = true`, a poziomu 88 zwiększa
   `quantity` istniejącego boosta, nie tworzy drugiego wiersza.
5. Pinezka: postawienie zgadywania na planie i ekran wyniku rundy pokazują
   założony efekt w rozmiarze telefonu i desktopu, z włączonym i wyłączonym
   "mniej ruchu".
6. Każdy nowy kosmetyk odczytany obok pozostałych na jednym ekranie: jeśli dwa
   wyglądają tak samo, jeden nie jest skończony.

## 10. Wariant lżejszy

Jeśli pinezki są na teraz za duże, sam **Etap 1** naprawia dwa z trzech
problemów z rozdziału 2 (przypadkowa waluta, powtarzalne menu nagród) i dotyka
jednego pliku. Zostaje wtedy do rozstrzygnięcia tylko to, co dostają poziomy 65,
75, 80 i 90; najtańsza zaślepka to cztery poziomy waluty o okrągłych wartościach
(200, 250, 300 gemów i 10 000 monet), do wymiany, gdy pinezki będą gotowe.
