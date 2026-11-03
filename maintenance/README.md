# Strona „GórkaGuesser na razie nieczynna”

Prosta strona w czystym HTML, którą Railway serwuje zamiast całej gry, kiedy
GórkaGuesser jest wyłączona. Serwuje ją Caddy, który zużywa kilka MB RAM, więc
koszt na Railway jest praktycznie zerowy. Każdy stary adres (np. `/play`,
`/profile/ktos`) pokazuje tę samą stronę, więc stare linki nie kończą się błędem.

```
maintenance/
  index.html     strona
  assets/        logo, maskotka, favicon, obrazek do podglądu linku
  fonts/         Zupiter i Gwibble
  Caddyfile      konfiguracja serwera
  Dockerfile     obraz z Caddy
  railway.json   konfiguracja Railway dla tej strony
```

## Zanim wrzucisz

W `index.html` znajdź `TWOJ_PATREON` i wklej tam swój link do Patreona.

## Jak włączyć na Railway (domena zostaje ta sama)

1. Railway, projekt, serwis z grą, zakładka **Settings**.
2. **Source, Root Directory:** `/maintenance`
3. **Config-as-code, Railway Config File:** `/maintenance/railway.json`
   Railway nie szuka pliku konfiguracji w Root Directory sam z siebie, a główny
   `railway.json` buduje Next.js. Bez tego kroku deploy się wywali.
4. Zapisz i zrób **Deploy**. Domena się nie zmienia, nic nie trzeba ruszać w DNS.

Postgres to osobny serwis. Jeśli go zostawisz, konta i postępy graczy poczekają
na nowy sezon, ale baza dalej trochę kosztuje. Jeśli go usuniesz, dane przepadną,
więc najpierw zrób backup (`pg_dump`).

## Jak wrócić z grą

1. **Root Directory:** wyczyść pole.
2. **Railway Config File:** ustaw z powrotem `/railway.json` albo wyczyść pole.
3. **Deploy.**

## Podgląd u siebie

```
cd maintenance
python3 -m http.server 8080
```

Potem otwórz http://localhost:8080. Przekierowanie starych adresów działa tylko
w Caddy, więc żeby sprawdzić całość, odpal obraz:

```
docker build -t gorka-nieczynna maintenance
docker run --rm -p 8080:8080 gorka-nieczynna
```
