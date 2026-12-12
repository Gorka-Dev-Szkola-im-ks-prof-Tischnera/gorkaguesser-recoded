# Przekierowanie poczty z kontakt@gorkaguesser.pl

Mała usługa w Node.js, która przesyła maile wysłane na
`kontakt@gorkaguesser.pl` na Twoją prywatną skrzynkę. Działa tak:

1. Resend odbiera pocztę dla domeny `gorkaguesser.pl` (funkcja **Receiving**,
   rekord MX w DNS wskazuje na Resend).
2. Po każdym odebranym mailu Resend wywołuje webhook `email.received` tej
   usługi.
3. Usługa sprawdza podpis webhooka, pobiera z Resend całą wiadomość razem z
   załącznikami i wysyła ją jednym nowym mailem na adres z `FORWARD_TO`.

Na Twoją skrzynkę przychodzi mail z tematem `[kontakt] <oryginalny temat>`, z
krótkim nagłówkiem (Od, Do, Data, Temat) i oryginalną treścią. Kliknięcie
**Odpowiedz** odpisuje nadawcy, a nie na `kontakt@`.

To osobny serwis na Railway, jak `maintenance/` i `countdown/`, ale działa
cały czas. Nie zależy od tego, co akurat stoi pod domeną (gra, odliczanie czy
strona „nieczynne”), więc poczta dochodzi zawsze.

```
mail-forwarder/
  server.mjs      serwer HTTP (node:http): /health i /resend/inbound
  forward.mjs     cała logika przekierowania, bez sieci (łatwa do testów)
  test/           testy (node --test), w tym test z udawanym API Resend
  Dockerfile      obraz node:22-alpine, bez roota
  railway.json    konfiguracja Railway dla tej usługi
  package.json    jedna zależność: resend 6.44.0
```

## Co jest zabezpieczone

- **Podpis.** Webhook bez poprawnego podpisu Resend (`RESEND_WEBHOOK_SECRET`)
  dostaje 401 i nic się nie dzieje. Ciało żądania ponad 1 MB dostaje 413.
- **Brak otwartego przekaźnika.** Mail zawsze idzie tylko na `FORWARD_TO`.
  Żaden adres z przychodzącej wiadomości (Do, DW, UDW, Odpowiedz-do) nie
  zostaje dopisany jako odbiorca.
- **Tylko wybrane adresy.** Resend odbiera pocztę na każdy adres w domenie, ale
  dalej idzie tylko to, co przyszło na adresy z `FORWARD_ADDRESSES` (domyślnie
  `kontakt@gorkaguesser.pl`).
- **Bez pętli.** Pomijane są maile wysłane z adresu `FORWARD_TO`, z dowolnego
  adresu w domenie `gorkaguesser.pl` oraz maile z nagłówkiem
  `X-GG-Forwarded`, który ta usługa dokleja do każdego przekierowania.
- **Bez duplikatów.** Każde wysłanie ma klucz `gg-fwd-<id maila>`, więc gdy
  Resend ponowi webhook, mail i tak wyjdzie tylko raz.
- **Bez wstrzykiwania nagłówków.** Temat, adres odpowiedzi i nazwy plików są
  czyszczone ze znaków nowej linii; wszystko, co trafia do HTML, jest
  escapowane.
- **Logi bez treści.** Jedna linia na zdarzenie, bez treści i tematu maila, a
  adres nadawcy jest zamaskowany (`j***@example.org`).

Załączniki: razem do 25 MB. Większe pliki są pomijane, a w mailu pojawia się
linia z ich nazwami. Wszystkie i tak zostają w panelu Resend. Obrazki wklejone
w treść (inline) zostają na swoich miejscach.

## Zmienne

| Zmienna | Wymagana | Opis |
|---|---|---|
| `RESEND_API_KEY` | tak | Klucz API Resend z dostępem **Full access**. Klucz „Sending access” nie odczyta odebranych maili. |
| `RESEND_WEBHOOK_SECRET` | tak | Sekret podpisu webhooka z Resend (`whsec_...`). |
| `FORWARD_TO` | tak | Twój prywatny adres, np. `twoj-adres@example.com`. Jeden adres, spoza `gorkaguesser.pl`. Ustawiasz go tylko w Railway, nigdzie w repo. |
| `FORWARD_FROM` | nie | Nadawca przekierowania. Domyślnie `GórkaGuesser kontakt <kontakt@gorkaguesser.pl>`. Musi być w domenie zweryfikowanej w Resend. |
| `FORWARD_ADDRESSES` | nie | Adresy, które przekierowujemy, po przecinku. Domyślnie `kontakt@gorkaguesser.pl`. |
| `PORT` | nie | Port serwera. Domyślnie `8080`. |
| `RESEND_BASE_URL` | nie | Tylko do testów: adres udawanego API Resend. Na produkcji zostaw puste. |

Bez `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` albo `FORWARD_TO` usługa nie
wystartuje i w logach napisze, czego brakuje
(`mail-forwarder: refusing to start: ... is missing`).

## Uruchomienie krok po kroku

### 1. Resend: włącz odbieranie poczty

1. Wejdź na [resend.com](https://resend.com), **Domains**, kliknij
   `gorkaguesser.pl`.
2. Włącz **Receiving** (odbieranie). Resend pokaże rekord **MX** dla domeny
   głównej: nazwę, wartość i priorytet.
3. U dostawcy DNS domeny `gorkaguesser.pl` dodaj dokładnie ten rekord MX.

Uwaga:

- Jeśli domena ma już rekordy MX innej skrzynki, poczta przestanie tam
  trafiać i zacznie iść do Resend. Tutaj to w porządku, bo tamtej skrzynki
  nikt nie czyta. Stare rekordy MX dla `gorkaguesser.pl` usuń, żeby nie
  konkurowały z Resend.
- **Nie ruszaj rekordów do wysyłki**: SPF (TXT), DKIM (`resend._domainkey`)
  i rekordu MX na subdomenie `send`. One obsługują maile wysyłane przez grę
  i przez tę usługę; bez nich nic nie wyjdzie.

Jak sprawdzić, że działa:

- w panelu Resend rekord MX ma status **Verified**, albo
- w dowolnym sprawdzaczu MX online (wpisz `gorkaguesser.pl`) albo w terminalu
  `nslookup -type=mx gorkaguesser.pl` widać wartość podaną przez Resend.

Zmiany w DNS czasem potrzebują od kilku minut do kilku godzin.

### 2. Railway: nowy serwis

1. W projekcie GórkaGuesser kliknij **New**, **GitHub Repo** i wybierz repo
   gry.
2. W nowym serwisie, zakładka **Settings**:
   - **Source, Root Directory:** `/mail-forwarder`
   - **Config-as-code, Railway Config File:** `/mail-forwarder/railway.json`
     (bez tego Railway weźmie główny `railway.json` i zacznie budować grę).
3. Zakładka **Variables**, dodaj:
   - `RESEND_API_KEY`: klucz z Resend (**API Keys**, **Create API Key**,
     uprawnienie **Full access**),
   - `FORWARD_TO`: Twój adres, na który mają przychodzić maile,
   - `PORT`: `8080`,
   - opcjonalnie `FORWARD_FROM` i `FORWARD_ADDRESSES`.
   `RESEND_WEBHOOK_SECRET` dodasz w kroku 3.
4. **Settings, Networking, Generate Domain.** Jeśli Railway zapyta o port,
   wpisz `8080`. Dostaniesz adres w stylu `cos-tam.up.railway.app`.

Pierwszy deploy może się wywalić z komunikatem, że brakuje
`RESEND_WEBHOOK_SECRET`. To normalne, naprawi to krok 3.

Railway przebudowuje ten serwis tylko po zmianach w `mail-forwarder/`
(`watchPatterns` w `railway.json`), więc deploye gry go nie restartują.

### 3. Resend: webhook

1. W Resend: **Webhooks**, **Add Webhook**.
2. **Endpoint URL:** `https://<domena-z-railway>/resend/inbound`
3. Zdarzenie: zaznacz tylko **email.received**. Zapisz.
4. Otwórz webhook, skopiuj **Signing Secret** (zaczyna się od `whsec_`).
5. W Railway dodaj zmienną `RESEND_WEBHOOK_SECRET` z tym sekretem i zrób
   **Deploy**.
6. Sprawdź `https://<domena-z-railway>/health`: ma zwrócić `{"status":"ok"}`.

### 4. Test

1. Wyślij maila na `kontakt@gorkaguesser.pl` z **innego** adresu niż
   `FORWARD_TO` (maile z Twojego własnego adresu są celowo pomijane, to
   ochrona przed pętlą) i spoza `gorkaguesser.pl`.
2. Po chwili na skrzynce `FORWARD_TO` powinien być mail z tematem
   `[kontakt] ...` i nagłówkiem Od / Do / Data / Temat nad treścią. Za
   pierwszym razem zajrzyj też do spamu.
3. Kliknij **Odpowiedz**: w polu „Do” ma być adres nadawcy, nie `kontakt@`.
4. W logach Railway powinna być linia z `"outcome":"forwarded"`, a w Resend,
   przy webhooku, próba ze statusem 200.

### 5. Na co dzień

**Koszt.** To jeden mały proces Node (kilkadziesiąt MB RAM, CPU prawie zero,
bez bazy danych), więc na Railway kosztuje grosze w skali miesiąca. Każde
przekierowanie to jeden mail wysłany przez Resend i liczy się do limitu
Twojego planu Resend.

**Logi.** Railway, serwis `mail-forwarder`, **Deployments**, **View Logs**.
Każde zdarzenie to jedna linia JSON. Pole `outcome` mówi, co się stało:

| `outcome` | Znaczenie |
|---|---|
| `forwarded` | Wysłane na `FORWARD_TO`. |
| `skipped` | Celowo pominięte; powód w `reason` (`not-for-us`, `sender-is-forward-to`, `sender-on-own-domain`, `already-forwarded`). |
| `ignored` | Inne zdarzenie niż `email.received`. |
| `duplicate` | Ten mail już wcześniej wyszedł (ponowiony webhook). |
| `retry` | Chwilowy błąd (np. Resend niedostępny, zły klucz API, klucz z innego zespołu Resend, który nie widzi tego maila). Usługa odpowiada 500 i Resend spróbuje ponownie. |
| `failed` | Błąd, którego ponawianie nic nie da (np. Resend odrzucił wiadomość jako niepoprawną). Mail zostaje w panelu Resend. |
| `rejected` | Webhook bez poprawnego podpisu albo za duży. |

**Gdy usługa nie działa.** Resend i tak odbiera pocztę i pokazuje ją w
panelu (**Emails**, zakładka odebranych). Webhooki są ponawiane jeszcze przez
pewien czas, coraz rzadziej, więc po powrocie usługi zaległe maile dojdą same,
bez duplikatów. Gdy próby się skończą, mail nadal jest w panelu Resend, a
zdarzenie webhooka można wysłać jeszcze raz z panelu (Replay).

**Jak wyłączyć.**

- Chwilowo: w Resend, **Webhooks**, wyłącz webhook. Poczta dalej będzie
  odbierana i widoczna w panelu Resend, tylko nie trafi na Twoją skrzynkę.
- Na stałe: usuń serwis w Railway i webhook w Resend. Jeśli poczta ma w ogóle
  nie trafiać do Resend, wyłącz też **Receiving** dla domeny i usuń rekord MX.

**Spam.** Przekierowania wychodzą z domeny `gorkaguesser.pl`, tej samej,
z której gra wysyła maile (np. reset hasła). Jeśli na `kontakt@` przyjdzie
spam, nie klikaj w Gmailu **Zgłoś spam** na przekierowaniu, bo to psuje
reputację domeny i maile gry częściej lądują w spamie u graczy. Zamiast tego
usuń go, a w Gmailu dodaj filtr: od `kontakt@gorkaguesser.pl`, akcja
**Nigdy nie wysyłaj do spamu**.

**Odpowiadanie jako kontakt@ (opcjonalnie).** Kiedy odpowiadasz z prywatnej
skrzynki, nadawca widzi Twój prywatny adres. Jeśli chcesz odpisywać jako
`kontakt@gorkaguesser.pl`, w Gmailu dodaj **Ustawienia, Konta, Wyślij jako**
z serwerem SMTP Resend: `smtp.resend.com`, port `465` (SSL), użytkownik
`resend`, hasło: osobny klucz API z uprawnieniem **Sending access**. Kod
potwierdzający, który Gmail wyśle na `kontakt@`, przyjdzie przez tę usługę.

## Lokalnie

```bash
cd mail-forwarder
npm install
npm test
```

Testy nie łączą się z prawdziwym Resend: logikę sprawdzają na udawanym
kliencie, a serwer na udawanym API Resend uruchomionym lokalnie
(`RESEND_BASE_URL`). W testach i przykładach używaj adresów typu
`twoj-adres@example.com`, nigdy prawdziwego.
