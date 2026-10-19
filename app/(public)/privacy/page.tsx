import type { Metadata } from 'next'
import CookiePreferences from '@/components/CookiePreferences'
import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalTerm,
  LegalWarning,
  type LegalSection,
} from '../_shared/LegalShell'

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

export const metadata: Metadata = {
  title: 'Polityka prywatności',
  description:
    'Jakie dane zbiera GórkaGuesser, po co, na jakiej podstawie prawnej i jak długo je przechowujemy.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  const sections: LegalSection[] = [
    {
      id: 'jakie-dane',
      title: 'Jakie dane zbieramy',
      content: (
        <LegalList>
          <LegalItem>
            <LegalTerm>Konto:</LegalTerm> nazwa użytkownika, adres e-mail, zaszyfrowane hasło, opcjonalne bio,
            linki do Instagrama i Discorda, avatar (zdjęcie profilowe), baner profilu.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Postęp i statystyki gry:</LegalTerm> łączny wynik, zdobyte monety, gemy, poziom
            doświadczenia, liczba rozegranych gier, liczba wygranych, trofea i tier rankingowy.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Czas i aktywność:</LegalTerm> łączny czas spędzony w grze, data ostatniej aktywności,
            data rejestracji konta, seria dzienna logowania.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Sesje gry:</LegalTerm> tryb gry, modyfikatory rundy, łączny wynik sesji, zarobione monety
            i XP, liczba rund, czas zakończenia sesji.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Rundy gry:</LegalTerm> dane każdej rundy — odgadywana panorama, pozycja gracza na mapie,
            wynik, odległość od prawidłowej odpowiedzi, czas odpowiedzi, informacja czy podano prawidłowe
            piętro.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Tryb versus:</LegalTerm> liczba wygranych w trybie wieloosobowym, serie zwycięstw,
            najlepsze serie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Zadania (questy):</LegalTerm> postęp w zadaniach dziennych, tygodniowych i stałych; data
            ukończenia; data odebrania nagrody.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Ekwipunek i sklep:</LegalTerm> zakupione przedmioty kosmetyczne (ramki, motywy, tytuły,
            czcionki), daty zakupu, lista życzeń, ekwipunek.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Nagrody za poziomowanie:</LegalTerm> odebrane nagrody za osiągnięcie kolejnych poziomów.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Reklamy:</LegalTerm> historia nagród za oglądanie reklam wideo — typ nagrody, tier, czas
            przyznania.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Sesje gości:</LegalTerm> anonimowe sesje niezalogowanych graczy — brak danych osobowych,
            przechowywane są jedynie identyfikatory panoram i liczba rund.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Funkcje społeczne:</LegalTerm> zaproszenia do znajomych i status znajomości.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Zgłoszenia i moderacja:</LegalTerm> zgłoszenia naruszeń przez innych użytkowników (powód,
            szczegóły, status), ostrzeżenia administracyjne, powód bana (jeśli dotyczy).
          </LegalItem>
          <LegalItem>
            <LegalTerm>Klasy:</LegalTerm> wybrana klasa, data dołączenia, data akceptacji zakazu botowania, punkty
            zdobyte dla klasy w danym sezonie i odebrane nagrody karnetu klasy.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Ochrona przed oszustwami:</LegalTerm> czas odpowiedzi w rundach zmierzony przez serwer oraz
            skróty (HMAC) adresu IP i identyfikatora przeglądarki z pliku cookie gg_did. Samych adresów i
            identyfikatorów nie zapisujemy. Służą do wykrywania botów i kont wielokrotnych (altów).
          </LegalItem>
          <LegalItem>
            <LegalTerm>Wiadomości pomocy technicznej:</LegalTerm> temat i treść wiadomości w systemie zgłoszeń;
            w przypadku gości: imię i adres e-mail podane dobrowolnie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Powiadomienia:</LegalTerm> treść i status odczytu powiadomień systemowych w aplikacji.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Przesłane treści:</LegalTerm> panoramiczne zdjęcia dodane przez użytkownika, poddawane
            moderacji przez administratorów.
          </LegalItem>
        </LegalList>
      ),
    },
    {
      id: 'jak-uzywamy',
      title: 'Jak używamy danych',
      content: (
        <LegalList>
          <LegalItem>Do obsługi konta i uwierzytelniania sesji.</LegalItem>
          <LegalItem>Do wyświetlania tabeli wyników, statystyk gry i publicznych profili graczy.</LegalItem>
          <LegalItem>Do naliczania nagród (monety, gemy, XP) po ukończeniu gry i zadań.</LegalItem>
          <LegalItem>Do obsługi systemu poziomu, questów i sklepu z kosmetykami.</LegalItem>
          <LegalItem>Do zapewnienia funkcji społecznych (znajomi, powiadomienia).</LegalItem>
          <LegalItem>Do moderowania treści i reagowania na zgłoszenia naruszeń regulaminu.</LegalItem>
          <LegalItem>
            Do wykrywania botów i kont wielokrotnych. Wykrycie samo niczego nie blokuje: każdą sprawę ocenia
            moderator, a dopiero jego decyzja może skończyć się blokadą konta.
          </LegalItem>
          <LegalItem>Do obsługi próśb w systemie pomocy technicznej.</LegalItem>
          <LegalItem>Do wysyłania e-maili transakcyjnych (reset hasła, zmiana adresu e-mail).</LegalItem>
          <LegalItem>
            Do wewnętrznych analiz jakości gry w panelu administratora — dane zbiorcze, bez udostępniania
            stronom trzecim.
          </LegalItem>
        </LegalList>
      ),
    },
    {
      id: 'udostepnianie',
      title: 'Udostępnianie danych',
      content: (
        <LegalP>
          Dane nie są sprzedawane ani udostępniane podmiotom trzecim w celach marketingowych. Nazwa
          użytkownika, poziom oraz statystyki gry są widoczne publicznie w tabeli wyników i na publicznym
          profilu gracza. Dane osobowe (adres e-mail, hasło) nigdy nie są ujawniane publicznie.
        </LegalP>
      ),
    },
    {
      id: 'cookies',
      title: 'Pliki cookie i reklamy',
      content: (
        <>
          <LegalP>Serwis używa sesyjnych plików cookie niezbędnych do działania logowania.</LegalP>
          <LegalP>
            Korzystamy z usługi <LegalTerm>Google AdSense</LegalTerm>, która może umieszczać pliki cookie (w tym
            plik cookie DART) w celu wyświetlania spersonalizowanych reklam na podstawie wizyt użytkownika w tej
            i innych witrynach internetowych. Możesz zrezygnować ze spersonalizowanych reklam, odrzucając zgody
            w banerze cookie widocznym przy pierwszej wizycie lub korzystając z sekcji zarządzania poniżej.
          </LegalP>
          <LegalP>
            Pełną listę plików cookie i danych zapisywanych w Twojej przeglądarce znajdziesz na stronie{' '}
            <a href="/cookies" className={LINK}>
              polityki cookies
            </a>
            .
          </LegalP>
          <LegalP>
            Więcej informacji o tym, jak Google przetwarza dane, znajdziesz w{' '}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={LINK}>
              polityce prywatności Google
            </a>
            . Możesz też zarządzać reklamami w{' '}
            <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className={LINK}>
              ustawieniach reklam Google
            </a>
            .
          </LegalP>

          <CookiePreferences />
        </>
      ),
    },
    {
      id: 'podstawa-prawna',
      title: 'Podstawa prawna przetwarzania (RODO)',
      content: (
        <LegalList>
          <LegalItem>
            <LegalTerm>Wykonanie umowy (art. 6 ust. 1 lit. b RODO)</LegalTerm> — przetwarzanie niezbędne do
            obsługi konta i funkcji gry.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Obowiązek prawny (art. 6 ust. 1 lit. c RODO)</LegalTerm> — przechowywanie logów na
            potrzeby ewentualnych sporów i moderacji.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Uzasadniony interes (art. 6 ust. 1 lit. f RODO)</LegalTerm> — zapobieganie nadużyciom,
            moderacja treści i bezpieczeństwo serwisu.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Zgoda (art. 6 ust. 1 lit. a RODO)</LegalTerm> — spersonalizowane reklamy Google AdSense
            (zgoda może zostać wycofana w każdej chwili w sekcji 4 powyżej).
          </LegalItem>
        </LegalList>
      ),
    },
    {
      id: 'przechowywanie',
      title: 'Przechowywanie danych',
      content: (
        <LegalList>
          <LegalItem>Dane konta aktywnego przechowujemy przez cały czas jego istnienia.</LegalItem>
          <LegalItem>
            Dane sesji gier i poszczególnych rund przechowujemy bezterminowo w celach statystycznych i obsługi
            tabeli wyników.
          </LegalItem>
          <LegalItem>Wątki pomocy technicznej przechowujemy przez 12 miesięcy od ich zamknięcia.</LegalItem>
          <LegalItem>
            Skróty adresu IP i identyfikatora przeglądarki usuwamy po 90 dniach od ostatniego użycia.
          </LegalItem>
          <LegalItem>Anonimowe sesje gości (niezalogowanych) usuwamy po 30 dniach.</LegalItem>
          <LegalItem>
            Po usunięciu konta dane osobowe są kasowane w ciągu 30 dni; zagregowane dane anonimowe mogą być
            przechowywane bezterminowo.
          </LegalItem>
        </LegalList>
      ),
    },
    {
      id: 'twoje-prawa',
      title: 'Twoje prawa',
      content: (
        <>
          <LegalP>Zgodnie z RODO przysługują Ci następujące prawa:</LegalP>
          <LegalList>
            <LegalItem>
              <LegalTerm>Prawo dostępu (art. 15)</LegalTerm> — możesz zażądać kopii przechowywanych danych.
            </LegalItem>
            <LegalItem>
              <LegalTerm>Prawo do sprostowania (art. 16)</LegalTerm> — możesz poprawić nieprawidłowe dane przez
              ustawienia profilu lub kontakt z administratorem.
            </LegalItem>
            <LegalItem>
              <LegalTerm>Prawo do usunięcia (art. 17)</LegalTerm> — możesz zażądać usunięcia swojego konta i
              powiązanych danych.
            </LegalItem>
            <LegalItem>
              <LegalTerm>Prawo do ograniczenia przetwarzania (art. 18)</LegalTerm> — możesz zażądać wstrzymania
              przetwarzania w określonym zakresie.
            </LegalItem>
            <LegalItem>
              <LegalTerm>Prawo do przenoszenia danych (art. 20)</LegalTerm> — możesz zażądać eksportu swoich
              danych w ustrukturyzowanym formacie.
            </LegalItem>
            <LegalItem>
              <LegalTerm>Prawo sprzeciwu (art. 21)</LegalTerm> — możesz wnieść sprzeciw wobec przetwarzania
              opartego na uzasadnionym interesie.
            </LegalItem>
            <LegalItem>
              <LegalTerm>Prawo do skargi</LegalTerm> — masz prawo złożyć skargę do{' '}
              <LegalTerm>Prezesa Urzędu Ochrony Danych Osobowych (PUODO)</LegalTerm>, jeśli uważasz, że
              przetwarzanie narusza RODO.
            </LegalItem>
          </LegalList>
          <LegalP>
            Aby skorzystać z powyższych praw, skontaktuj się przez formularz kontaktowy dostępny w aplikacji lub
            wyślij wiadomość do administratora szkoły / osoby zarządzającej serwisem.
          </LegalP>
        </>
      ),
    },
    {
      id: 'bezpieczenstwo',
      title: 'Bezpieczeństwo danych',
      content: (
        <LegalList>
          <LegalItem>Hasła przechowywane są wyłącznie w postaci zaszyfrowanej (bcrypt).</LegalItem>
          <LegalItem>Dane przesyłane są szyfrowanym połączeniem HTTPS.</LegalItem>
          <LegalItem>Dostęp do bazy danych mają wyłącznie uprawnieni administratorzy systemu.</LegalItem>
          <LegalItem>Tokeny resetowania hasła wygasają automatycznie po krótkim czasie.</LegalItem>
        </LegalList>
      ),
    },
  ]

  return (
    <LegalShell
      title="Polityka prywatności"
      updated="kwiecień 2026"
      intro="Co zbieramy, po co i jak długo. Bez prawniczej mgły."
      sections={sections}
      warning={
        <LegalWarning>
          Zgodę na reklamy spersonalizowane możesz cofnąć w każdej chwili w sekcji 4 powyżej.
        </LegalWarning>
      }
      footerLinks={[
        { href: '/terms', label: 'Warunki korzystania' },
        { href: '/regulamin', label: 'Regulamin' },
        { href: '/cookies', label: 'Polityka cookies' },
        { href: '/dostepnosc', label: 'Deklaracja dostępności' },
      ]}
    />
  )
}
