import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import CookiePreferences from '@/components/CookiePreferences'
import { DATA_CATEGORIES, LEGAL_CHANGES, LEGAL_UPDATED, PROCESSORS } from '@/lib/legalRegistry'
import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalTerm,
  LegalWarning,
  type LegalSection,
} from '../../_shared/LegalShell'
import { AdsNote, DataCategoryList, LegalBasesList, ProcessorList } from '../../_shared/LegalRegistryViews'
import { ExternalLink } from '../../_shared/GuideParts'

/*
 * /privacy: what the server keeps, why, on what basis, for how long, who can
 * see it, and who else handles it. The data categories and processors come
 * from lib/legalRegistry.ts; `npm run legal:check` verifies the facts in it
 * that the code can prove (retention of the anti-bot hashes, the chat history
 * length, each processor's integration).
 */

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

export const metadata = sitePageMetadata({
  title: 'Polityka prywatności',
  description:
    'Jakie dane zbiera GórkaGuesser, po co, na jakiej podstawie prawnej, jak długo je trzyma, kto je widzi i kto jeszcze je przetwarza.',
  path: '/privacy',
})

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="m-0 mt-1 font-display text-[16px] uppercase tracking-[1px] text-[var(--gg-ink)]">{children}</h3>
}

const SECTIONS: LegalSection[] = [
  {
    id: 'w-skrocie',
    title: 'W skrócie',
    content: (
      <LegalList>
        <LegalItem>
          Zbieramy tylko to, czego potrzebuje gra: konto, wyniki, ekwipunek, znajomych i to, co do nas napiszesz.
          Poniżej jest {DATA_CATEGORIES.length} kategorii, każda z celem, podstawą, czasem przechowywania i listą
          osób, które ją widzą.
        </LegalItem>
        <LegalItem>Nie sprzedajemy danych i nie przekazujemy ich nikomu w celach marketingowych.</LegalItem>
        <LegalItem>
          Pomaga nam {PROCESSORS.length} firm i usług (hosting, poczta, zdjęcia, weryfikacja, reklamy, logowanie
          szkolnym kontem). Każda dostaje tylko to, czego potrzebuje do swojej części.
        </LegalItem>
        <LegalItem>
          Reklamy Google są niespersonalizowane i nigdy nie pojawiają się w trakcie gry. Reklamowe pliki cookie Google
          zapisuje dopiero po Twojej zgodzie. Szczegóły są w{' '}
          <a href="#reklamy" className={LINK}>
            części o reklamach
          </a>
          . Nic w grze nie kupisz za prawdziwe pieniądze.
        </LegalItem>
        <LegalItem>
          Kopię swoich danych albo usunięcie konta zamówisz przez formularz kontaktowy. Przycisku w aplikacji jeszcze
          nie ma; piszemy o tym w{' '}
          <a href="#twoje-prawa" className={LINK}>
            części o Twoich prawach
          </a>
          .
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'administrator',
    title: 'Kto odpowiada za dane',
    content: (
      <LegalP>
        {/* OWNER: a student team is not an identifiable data controller under the GDPR, and the AdSense account
            holder must be 18 or older. Before AdSense goes live, name the responsible adult (ideally the AdSense
            account holder) or the school, if it agrees, here and in the regulamin, with a contact address. */}
        Administratorem danych jest zespół, który prowadzi GórkaGuessera, uczniowski projekt dla Szkoły Górki. We
        wszystkich sprawach dotyczących danych pisz przez{' '}
        <Link href="/contact?kategoria=konto" className={LINK}>
          formularz kontaktowy
        </Link>{' '}
        (kategoria „Konto”). Działa także bez logowania.
      </LegalP>
    ),
  },
  {
    id: 'jakie-dane',
    title: 'Jakie dane, po co i jak długo',
    content: (
      <>
        <LegalP>
          Każda karta mówi, co dokładnie trzymamy, po co, na jakiej podstawie, jak długo i kto to widzi. „Wszyscy”
          znaczy: każdy, kto otworzy Twój profil albo ranking, także bez konta.
        </LegalP>
        <DataCategoryList />
      </>
    ),
  },
  {
    id: 'podstawa-prawna',
    title: 'Podstawy prawne',
    content: (
      <>
        <LegalBasesList />
        <LegalP>
          Nie podejmujemy decyzji wyłącznie automatycznie. Wykrywanie botów i multikont tylko podsuwa sprawy
          moderatorom; o blokadzie decyduje zawsze człowiek.
        </LegalP>
      </>
    ),
  },
  {
    id: 'kto-jeszcze',
    title: 'Kto jeszcze przetwarza dane',
    content: (
      <>
        <LegalP>
          Te firmy i usługi pomagają prowadzić grę. Część działa tylko w określonych sytuacjach, opisanych przy każdej.
        </LegalP>
        <ProcessorList />
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Pliki cookie',
    content: (
      <>
        <LegalP>
          Pełną listę plików cookie i wpisów w pamięci przeglądarki, z czasem przechowywania, znajdziesz w{' '}
          <Link href="/cookies" className={LINK}>
            polityce cookies
          </Link>
          . Zgodę na pliki reklamowe zmienisz tutaj albo tam; oba panele mają te same dwa przyciski co baner.
        </LegalP>
        <CookiePreferences />
      </>
    ),
  },
  {
    id: 'reklamy',
    title: 'Reklamy Google (AdSense)',
    content: (
      <>
        <LegalP>
          Reklamy w GórkaGuesserze wyświetla Google AdSense, usługa Google Ireland Limited. Gdzie mogą się pojawić,
          a gdzie nie pojawią się nigdy:
        </LegalP>
        <AdsNote />
        <SubHeading>Pliki cookie dostawców reklam</SubHeading>
        <LegalP>
          Google wymaga, żeby każda strona z reklamami AdSense podała te ogólne zasady. Co z nich dotyczy
          GórkaGuessera, piszemy zaraz pod nimi.
        </LegalP>
        <LegalList>
          <LegalItem>
            Zewnętrzni dostawcy, w tym Google, używają plików cookie do wyświetlania reklam na podstawie
            wcześniejszych wizyt użytkownika w tej witrynie i w innych witrynach.
          </LegalItem>
          <LegalItem>
            Dzięki reklamowym plikom cookie Google i jego partnerzy mogą wyświetlać reklamy na podstawie wizyt w tej
            witrynie i w innych witrynach w internecie.
          </LegalItem>
          <LegalItem>
            Jak Google wykorzystuje dane ze stron, które korzystają z jego usług, opisuje strona{' '}
            <ExternalLink href="https://policies.google.com/technologies/partner-sites">
              „Jak Google wykorzystuje informacje ze stron i aplikacji, które używają naszych usług”
            </ExternalLink>
            .
          </LegalItem>
        </LegalList>
        <SubHeading>Co z tego dzieje się u nas</SubHeading>
        <LegalList>
          <LegalItem>
            <LegalTerm>Tylko reklamy niespersonalizowane.</LegalTerm> Każde zapytanie o reklamę prosi Google o
            reklamę niespersonalizowaną, a zgoda na personalizację reklam jest u nas zawsze wyłączona, także po
            „Akceptuj”. Taka reklama nie jest dobierana na podstawie Twoich wcześniejszych wizyt, tylko na podstawie
            treści strony i przybliżonej lokalizacji.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Pliki cookie dopiero po zgodzie.</LegalTerm> Zanim odpowiesz na baner i po „Tylko niezbędne”
            Google nie zapisuje ani nie odczytuje reklamowych plików cookie. Po „Akceptuj” może je zapisać, żeby
            ograniczać powtórzenia tej samej reklamy, liczyć wyświetlenia i wykrywać oszustwa. Ich listę podaje{' '}
            <Link href="/cookies#lista" className={LINK}>
              polityka cookies
            </Link>
            .
          </LegalItem>
          <LegalItem>
            <LegalTerm>Reklama może się pokazać także bez zgody.</LegalTerm> Skrypt Google ładuje się, gdy w serwisie
            jest włączone choć jedno miejsce reklamowe, również przed Twoim wyborem i po „Tylko niezbędne”. Reklama
            pokazuje się wtedy bez reklamowych plików cookie. Przy każdym wyświetleniu Google dostaje adres IP,
            informacje o przeglądarce i adres strony, na której jest reklama. Gdy żadne miejsce nie jest włączone,
            skrypt Google w ogóle się nie ładuje.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Podstawa prawna.</LegalTerm> Reklamowe pliki cookie: Twoja zgoda (art. 6 ust. 1 lit. a RODO),
            którą wycofasz w każdej chwili w{' '}
            <a href="#cookies" className={LINK}>
              panelu powyżej
            </a>
            . Samo wyświetlenie reklamy bez plików cookie: nasz prawnie uzasadniony interes, czyli pokrycie kosztów
            serwera (art. 6 ust. 1 lit. f RODO).
          </LegalItem>
        </LegalList>
        <SubHeading>Jak wyłączyć reklamy dopasowane do Ciebie</SubHeading>
        <LegalList>
          <LegalItem>
            Spersonalizowane reklamy Google wyłączysz w{' '}
            <ExternalLink href="https://adssettings.google.com">Ustawieniach reklam Google</ExternalLink>. Dotyczy to
            reklam Google na wszystkich stronach, nie tylko u nas.
          </LegalItem>
          <LegalItem>
            Reklamy innych dostawców, którzy używają plików cookie do personalizacji, wyłączysz na{' '}
            <ExternalLink href="https://www.aboutads.info">www.aboutads.info</ExternalLink> albo na{' '}
            <ExternalLink href="https://www.youronlinechoices.eu">www.youronlinechoices.eu</ExternalLink>.
          </LegalItem>
          <LegalItem>
            U nas wystarczy „Tylko niezbędne” w panelu powyżej albo w{' '}
            <Link href="/cookies#zgoda" className={LINK}>
              polityce cookies
            </Link>
            : reklamowe pliki cookie przestają być zapisywane i odczytywane od tej chwili.
          </LegalItem>
        </LegalList>
        <SubHeading>Osoby poniżej 16 lat</SubHeading>
        <LegalP>
          Większość graczy to uczniowie, a za osobę poniżej 16 lat zgodę na reklamowe pliki cookie musi dać albo
          zatwierdzić rodzic lub opiekun (art. 8 RODO). Dlatego pokazujemy wyłącznie reklamy niespersonalizowane, a
          jeśli masz mniej niż 16 lat i nie masz zgody rodzica, wybierz „Tylko niezbędne”: gra działa tak samo.
          Więcej w części{' '}
          <a href="#mlodsi-gracze" className={LINK}>
            o młodszych graczach
          </a>
          .
        </LegalP>
        <SubHeading>Dlaczego są reklamy?</SubHeading>
        <LegalP>
          Serwer, baza danych, przechowywanie zdjęć i wysyłka e-maili kosztują co miesiąc. GórkaGuesser nie ma płatnych
          kont ani niczego na sprzedaż, więc kilka reklam poza rozgrywką pomaga pokryć te koszty. Gdy żadne miejsce
          reklamowe nie jest włączone, reklam po prostu nie ma, a skrypt Google w ogóle się nie ładuje.
        </LegalP>
      </>
    ),
  },
  {
    id: 'twoje-prawa',
    title: 'Twoje prawa i jak z nich skorzystać',
    content: (
      <>
        <LegalP>Zgodnie z RODO możesz:</LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>dostać kopię swoich danych</LegalTerm> (art. 15) i <LegalTerm>przenieść je</LegalTerm> w
            formacie do odczytu maszynowego (art. 20),
          </LegalItem>
          <LegalItem>
            <LegalTerm>poprawić</LegalTerm> nieprawdziwe dane (art. 16),
          </LegalItem>
          <LegalItem>
            <LegalTerm>usunąć</LegalTerm> konto i dane z nim powiązane (art. 17),
          </LegalItem>
          <LegalItem>
            <LegalTerm>ograniczyć</LegalTerm> przetwarzanie (art. 18) albo{' '}
            <LegalTerm>sprzeciwić się</LegalTerm> przetwarzaniu opartemu na uzasadnionym interesie (art. 21),
          </LegalItem>
          <LegalItem>
            <LegalTerm>wycofać zgodę</LegalTerm> na pliki reklamowe w każdej chwili (art. 7 ust. 3), w panelu powyżej,
          </LegalItem>
          <LegalItem>
            <LegalTerm>złożyć skargę</LegalTerm> do Prezesa Urzędu Ochrony Danych Osobowych (art. 77),{' '}
            <a href="https://uodo.gov.pl" target="_blank" rel="noopener noreferrer" className={LINK}>
              uodo.gov.pl
            </a>
            .
          </LegalItem>
        </LegalList>
        <SubHeading>Jak to zrobić</SubHeading>
        <LegalP>
          Napisz przez{' '}
          <Link href="/contact?kategoria=konto" className={LINK}>
            formularz kontaktowy
          </Link>
          , najlepiej z konta, którego dotyczy prośba (jeśli nie możesz się zalogować, podaj nazwę użytkownika).
          Odpowiemy najpóźniej w ciągu miesiąca, tak jak wymaga RODO.
        </LegalP>
        <LegalP>
          <LegalTerm>Uczciwie:</LegalTerm> w aplikacji nie ma jeszcze przycisku „pobierz moje dane” ani „usuń konto”.
          Kopię danych przygotujemy i konto usuniemy ręcznie, na Twoją prośbę. Jeśli coś musimy zatrzymać (na przykład
          historię blokady za oszukiwanie), napiszemy, co i dlaczego.
        </LegalP>
        <SubHeading>Co zmienisz samodzielnie, od razu</SubHeading>
        <LegalList>
          <LegalItem>Nazwę wyświetlaną, bio, nicki z Instagrama i Discorda, awatar i baner: w swoim profilu.</LegalItem>
          <LegalItem>Adres e-mail: w swoim profilu, w części o bezpieczeństwie konta, z kodem wysłanym na nowy adres.</LegalItem>
          <LegalItem>
            „Pokazuj, że jestem online”, „Kto może mnie zapraszać” i „Power-upy w grach online”: w Ustawieniach
            (zębatka w górnym pasku gry).
          </LegalItem>
          <LegalItem>Powiadomienia: „Wyczyść wszystkie” w panelu powiadomień.</LegalItem>
          <LegalItem>Znajomych i blokady: na stronie Znajomi i w profilu gracza.</LegalItem>
          <LegalItem>Wszystko, co zapisane w przeglądarce: kasując dane strony (szczegóły na /cookies).</LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'mlodsi-gracze',
    title: 'Młodsi gracze',
    content: (
      <LegalP>
        Gra jest dla uczniów, więc wielu graczy jest niepełnoletnich. Konto i gra opierają się na regulaminie, nie na
        zgodzie, ale <LegalTerm>zgodę na pliki reklamowe</LegalTerm> osoba poniżej 16 lat może dać tylko za zgodą
        rodzica lub opiekuna. Bez niej wybierz „Tylko niezbędne”: gra działa tak samo.
      </LegalP>
    ),
  },
  {
    id: 'bezpieczenstwo',
    title: 'Bezpieczeństwo danych',
    content: (
      <LegalList>
        <LegalItem>Całe połączenie z grą jest szyfrowane (HTTPS).</LegalItem>
        <LegalItem>
          Hasła starych kont trzymamy wyłącznie jako skrót bcrypt. Konta szkolne nie mają u nas hasła: logujesz się w
          GorkaAPI.
        </LegalItem>
        <LegalItem>Plik sesji jest podpisany i zaszyfrowany, a jednorazowe bilety logowania trzymamy tylko jako skrót.</LegalItem>
        <LegalItem>Adres IP i identyfikator przeglądarki zapisujemy wyłącznie jako skrót HMAC.</LegalItem>
        <LegalItem>Kody potwierdzające i linki do zmiany hasła wygasają same po krótkim czasie.</LegalItem>
        <LegalItem>Do bazy danych mają dostęp tylko administratorzy techniczni.</LegalItem>
      </LegalList>
    ),
  },
]

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Polityka prywatności"
      updated={LEGAL_UPDATED}
      intro="Co zbieramy, po co, jak długo i kto to widzi. Bez prawniczej mgły."
      changes={LEGAL_CHANGES.privacy}
      sections={SECTIONS}
      warning={<LegalWarning>Prośby o dane i usunięcie konta wysyłasz przez /contact, kategoria „Konto”.</LegalWarning>}
      footerLinks={[
        { href: '/regulamin', label: 'Regulamin' },
        { href: '/cookies', label: 'Polityka cookies' },
        { href: '/dostepnosc', label: 'Deklaracja dostępności' },
      ]}
    />
  )
}
