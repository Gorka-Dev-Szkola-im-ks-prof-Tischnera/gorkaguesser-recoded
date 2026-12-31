import Link from 'next/link'
import CookiePreferences from '@/components/CookiePreferences'
import { LegalPage } from '@/components/site/LegalPage'
import { sitePageMetadata } from '@/components/site/metadata'
import { SETTINGS } from '@/components/site/pages'
import { Away, type Part } from '@/components/site/parts'
import { AdsNote, BasesList, DataList, ProcessorList } from '@/components/site/registry'
import { DATA_CATEGORIES, LEGAL_CHANGES, PROCESSORS } from '@/lib/legalRegistry'
import { plural } from '@/lib/mapCoverage'

/*
 * What the server keeps, why, on what basis, for how long, who can see it and who else handles it. The kinds of data and the companies come from
 * lib/legalRegistry.ts, and `npm run legal:check` compares what the code can prove (how long the anti-bot hashes live, how much of the chat is
 * kept, which companies are really wired in).
 */

export const metadata = sitePageMetadata({
  title: 'Polityka prywatności',
  description: 'Jakie dane zbiera GórkaGuesser, po co, na jakiej podstawie prawnej, jak długo je trzyma, kto je widzi i kto jeszcze je przetwarza.',
  path: '/privacy',
})

const PARTS: Part[] = [
  {
    id: 'w-skrocie',
    name: 'W skrócie',
    content: (
      <ul>
        <li>Zbieramy tylko to, czego potrzebuje gra: konto, wyniki, ekwipunek, znajomych i to, co do nas napiszesz. Poniżej {plural(DATA_CATEGORIES.length, 'jest', 'są', 'jest')} {DATA_CATEGORIES.length} {plural(DATA_CATEGORIES.length, 'kategoria', 'kategorie', 'kategorii')}, każda z celem, podstawą, czasem przechowywania i listą osób, które ją widzą.</li>
        <li>Nie sprzedajemy danych i nie przekazujemy ich nikomu w celach marketingowych.</li>
        <li>Pomaga nam {PROCESSORS.length} firm i usług (hosting, poczta, zdjęcia, weryfikacja, reklamy, logowanie szkolnym kontem). Każda dostaje tylko to, czego potrzebuje do swojej części.</li>
        <li>Reklamy Google są niespersonalizowane i nigdy nie pojawiają się w trakcie gry. Reklamowe pliki cookie Google zapisuje dopiero po Twojej zgodzie. Szczegóły są w <a href="#reklamy">części o reklamach</a>. Nic w grze nie kupisz za prawdziwe pieniądze.</li>
        <li>Kopię swoich danych albo usunięcie konta zamówisz przez formularz kontaktowy. Przycisku w aplikacji jeszcze nie ma; piszemy o tym w <a href="#twoje-prawa">części o Twoich prawach</a>.</li>
      </ul>
    ),
  },
  {
    id: 'administrator',
    name: 'Kto odpowiada za dane',
    content: (
      <p>
        {/* OWNER: a student team is not an identifiable data controller under the GDPR, and the AdSense account
            holder must be 18 or older. Before AdSense goes live, name the responsible adult (ideally the AdSense
            account holder) or the school, if it agrees, here and in the regulamin, with a contact address. */}
        Administratorem danych jest zespół, który prowadzi GórkaGuessera, uczniowski projekt dla Szkoły Górki. We wszystkich sprawach dotyczących
        danych pisz przez <Link href="/contact?kategoria=konto">formularz kontaktowy</Link> (kategoria „Konto”). Działa także bez logowania.
      </p>
    ),
  },
  {
    id: 'jakie-dane',
    name: 'Jakie dane, po co i jak długo',
    content: (
      <>
        <p>Każda karta mówi, co dokładnie trzymamy, po co, na jakiej podstawie, jak długo i kto to widzi. „Wszyscy” znaczy: każdy, kto otworzy Twój profil albo ranking, także bez konta.</p>
        <DataList />
      </>
    ),
  },
  {
    id: 'podstawa-prawna',
    name: 'Podstawy prawne',
    content: (
      <>
        <BasesList />
        <p>Nie podejmujemy decyzji wyłącznie automatycznie. Wykrywanie botów i multikont tylko podsuwa sprawy moderatorom; o blokadzie decyduje zawsze człowiek.</p>
      </>
    ),
  },
  {
    id: 'kto-jeszcze',
    name: 'Kto jeszcze przetwarza dane',
    content: (
      <>
        <p>Te firmy i usługi pomagają prowadzić grę. Część działa tylko w określonych sytuacjach, opisanych przy każdej.</p>
        <ProcessorList />
      </>
    ),
  },
  {
    id: 'cookies',
    name: 'Pliki cookie',
    content: (
      <>
        <p>Pełną listę plików cookie i wpisów w pamięci przeglądarki, z czasem przechowywania, znajdziesz w <Link href="/cookies">polityce cookies</Link>. Zgodę na pliki reklamowe zmienisz tutaj albo tam; oba panele mają te same dwa przyciski co baner.</p>
        <CookiePreferences />
      </>
    ),
  },
  {
    id: 'reklamy',
    name: 'Reklamy Google (AdSense)',
    content: (
      <>
        <p>Reklamy w GórkaGuesserze wyświetla Google AdSense, usługa Google Ireland Limited. Gdzie mogą się pojawić, a gdzie nie pojawią się nigdy:</p>
        <AdsNote />
        <h3>Pliki cookie dostawców reklam</h3>
        <p>Google wymaga, żeby każda strona z reklamami AdSense podała te ogólne zasady. Co z nich dotyczy GórkaGuessera, piszemy zaraz pod nimi.</p>
        <ul>
          <li>Zewnętrzni dostawcy, w tym Google, używają plików cookie do wyświetlania reklam na podstawie wcześniejszych wizyt użytkownika w tej witrynie i w innych witrynach.</li>
          <li>Dzięki reklamowym plikom cookie Google i jego partnerzy mogą wyświetlać reklamy na podstawie wizyt w tej witrynie i w innych witrynach w internecie.</li>
          <li>Jak Google wykorzystuje dane ze stron, które korzystają z jego usług, opisuje strona <Away href="https://policies.google.com/technologies/partner-sites">„Jak Google wykorzystuje informacje ze stron i aplikacji, które używają naszych usług”</Away>.</li>
        </ul>
        <h3>Co z tego dzieje się u nas</h3>
        <ul>
          <li><b>Tylko reklamy niespersonalizowane.</b> Każde zapytanie o reklamę prosi Google o reklamę niespersonalizowaną, a zgoda na personalizację reklam jest u nas zawsze wyłączona, także po „Akceptuj”. Taka reklama nie jest dobierana na podstawie Twoich wcześniejszych wizyt, tylko na podstawie treści strony i przybliżonej lokalizacji.</li>
          <li><b>Pliki cookie dopiero po zgodzie.</b> Zanim odpowiesz na baner i po „Tylko niezbędne” Google nie zapisuje ani nie odczytuje reklamowych plików cookie. Po „Akceptuj” może je zapisać, żeby ograniczać powtórzenia tej samej reklamy, liczyć wyświetlenia i wykrywać oszustwa. Ich listę podaje <Link href="/cookies#lista">polityka cookies</Link>.</li>
          <li><b>Reklama może się pokazać także bez zgody.</b> Skrypt Google ładuje się, gdy w serwisie jest włączone choć jedno miejsce reklamowe, również przed Twoim wyborem i po „Tylko niezbędne”. Reklama pokazuje się wtedy bez reklamowych plików cookie. Przy każdym wyświetleniu Google dostaje adres IP, informacje o przeglądarce i adres strony, na której jest reklama. Gdy żadne miejsce nie jest włączone, skrypt Google w ogóle się nie ładuje.</li>
          <li><b>Podstawa prawna.</b> Reklamowe pliki cookie: Twoja zgoda (art. 6 ust. 1 lit. a RODO), którą wycofasz w każdej chwili w <a href="#cookies">panelu powyżej</a>. Samo wyświetlenie reklamy bez plików cookie: nasz prawnie uzasadniony interes, czyli pokrycie kosztów serwera (art. 6 ust. 1 lit. f RODO).</li>
        </ul>
        <h3>Jak wyłączyć reklamy dopasowane do Ciebie</h3>
        <ul>
          <li>Spersonalizowane reklamy Google wyłączysz w <Away href="https://adssettings.google.com">Ustawieniach reklam Google</Away>. Dotyczy to reklam Google na wszystkich stronach, nie tylko u nas.</li>
          <li>Reklamy innych dostawców, którzy używają plików cookie do personalizacji, wyłączysz na <Away href="https://www.aboutads.info">www.aboutads.info</Away> albo na <Away href="https://www.youronlinechoices.eu">www.youronlinechoices.eu</Away>.</li>
          <li>U nas wystarczy „Tylko niezbędne” w panelu powyżej albo w <Link href="/cookies#zgoda">polityce cookies</Link>: reklamowe pliki cookie przestają być zapisywane i odczytywane od tej chwili.</li>
        </ul>
        <h3>Osoby poniżej 16 lat</h3>
        <p>Większość graczy to uczniowie, a za osobę poniżej 16 lat zgodę na reklamowe pliki cookie musi dać albo zatwierdzić rodzic lub opiekun (art. 8 RODO). Dlatego pokazujemy wyłącznie reklamy niespersonalizowane, a jeśli masz mniej niż 16 lat i nie masz zgody rodzica, wybierz „Tylko niezbędne”: gra działa tak samo. Więcej w części <a href="#mlodsi-gracze">o młodszych graczach</a>.</p>
        <h3>Dlaczego są reklamy?</h3>
        <p>Serwer, baza danych, przechowywanie zdjęć i wysyłka e-maili kosztują co miesiąc. GórkaGuesser nie ma płatnych kont ani niczego na sprzedaż, więc kilka reklam poza rozgrywką pomaga pokryć te koszty. Gdy żadne miejsce reklamowe nie jest włączone, reklam po prostu nie ma, a skrypt Google w ogóle się nie ładuje.</p>
      </>
    ),
  },
  {
    id: 'twoje-prawa',
    name: 'Twoje prawa i jak z nich skorzystać',
    content: (
      <>
        <p>Zgodnie z RODO możesz:</p>
        <ul>
          <li><b>dostać kopię swoich danych</b> (art. 15) i <b>przenieść je</b> w formacie do odczytu maszynowego (art. 20),</li>
          <li><b>poprawić</b> nieprawdziwe dane (art. 16),</li>
          <li><b>usunąć</b> konto i dane z nim powiązane (art. 17),</li>
          <li><b>ograniczyć</b> przetwarzanie (art. 18) albo <b>sprzeciwić się</b> przetwarzaniu opartemu na uzasadnionym interesie (art. 21),</li>
          <li><b>wycofać zgodę</b> na pliki reklamowe w każdej chwili (art. 7 ust. 3), w panelu powyżej,</li>
          <li><b>złożyć skargę</b> do Prezesa Urzędu Ochrony Danych Osobowych (art. 77), <Away href="https://uodo.gov.pl">uodo.gov.pl</Away>.</li>
        </ul>
        <h3>Jak to zrobić</h3>
        <p>Napisz przez <Link href="/contact?kategoria=konto">formularz kontaktowy</Link>, najlepiej z konta, którego dotyczy prośba (jeśli nie możesz się zalogować, podaj nazwę użytkownika). Odpowiemy najpóźniej w ciągu miesiąca, tak jak wymaga RODO.</p>
        <p><b>Uczciwie:</b> w aplikacji nie ma jeszcze przycisku „pobierz moje dane” ani „usuń konto”. Kopię danych przygotujemy i konto usuniemy ręcznie, na Twoją prośbę. Jeśli coś musimy zatrzymać (na przykład historię blokady za oszukiwanie), napiszemy, co i dlaczego.</p>
        <h3>Co zmienisz samodzielnie, od razu</h3>
        <ul>
          <li>Nazwę wyświetlaną, opis, nicki z Instagrama i Discorda, awatar i baner: w swoim profilu.</li>
          <li>Adres e-mail: w <Link href={SETTINGS}>Ustawieniach</Link>, w części o koncie, z kodem wysłanym na nowy adres.</li>
          <li>„Pokazuj, że jestem online”, „Kto może mnie zapraszać” i „Power-upy w grach online”: też w Ustawieniach.</li>
          <li>Kontakt i porę w zamówieniu GorkaCoina: w sklepie, dopóki moneta nie jest wydana. Tam też z niej zrezygnujesz.</li>
          <li>Powiadomienia: „Wyczyść wszystkie” w panelu powiadomień.</li>
          <li>Znajomych i blokady: na stronie Znajomi i w profilu gracza.</li>
          <li>Wszystko, co zapisane w przeglądarce: kasując dane strony (szczegóły są w <Link href="/cookies#przegladarka">polityce cookies</Link>).</li>
        </ul>
      </>
    ),
  },
  {
    id: 'mlodsi-gracze',
    name: 'Młodsi gracze',
    content: <p>Gra jest dla uczniów, więc wielu graczy jest niepełnoletnich. Konto i gra opierają się na regulaminie, nie na zgodzie, ale <b>zgodę na pliki reklamowe</b> osoba poniżej 16 lat może dać tylko za zgodą rodzica lub opiekuna. Bez niej wybierz „Tylko niezbędne”: gra działa tak samo.</p>,
  },
  {
    id: 'bezpieczenstwo',
    name: 'Bezpieczeństwo danych',
    content: (
      <ul>
        <li>Całe połączenie z grą jest szyfrowane (HTTPS).</li>
        <li>Hasła starych kont trzymamy wyłącznie jako skrót bcrypt. Konta szkolne nie mają u nas hasła: logujesz się w GorkaAPI.</li>
        <li>Plik sesji jest podpisany i zaszyfrowany, a jednorazowe bilety logowania trzymamy tylko jako skrót.</li>
        <li>Adres IP i identyfikator przeglądarki zapisujemy wyłącznie jako skrót HMAC.</li>
        <li>Kody potwierdzające i linki do zmiany hasła wygasają same po krótkim czasie.</li>
        <li>Do bazy danych mają dostęp tylko administratorzy techniczni.</li>
      </ul>
    ),
  },
]

export default function PrivacyPage() {
  return <LegalPage page="privacy" changes={LEGAL_CHANGES.privacy} parts={PARTS} />
}
