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
          Zbieramy tylko to, czego potrzebuje gra: konto, wyniki, ekwipunek, znajomych i to, co sam do nas napiszesz.
          Poniżej jest {DATA_CATEGORIES.length} kategorii, każda z celem, podstawą, czasem przechowywania i listą
          osób, które ją widzą.
        </LegalItem>
        <LegalItem>Nie sprzedajemy danych i nie przekazujemy ich nikomu w celach marketingowych.</LegalItem>
        <LegalItem>
          Pomaga nam {PROCESSORS.length} firm i usług (hosting, poczta, zdjęcia, weryfikacja, reklamy, logowanie
          szkolnym kontem). Każda dostaje tylko to, czego potrzebuje do swojej części.
        </LegalItem>
        <LegalItem>
          Reklamy są niespersonalizowane i nigdy nie pojawiają się w trakcie gry. Nic w grze nie kupisz za prawdziwe
          pieniądze.
        </LegalItem>
        <LegalItem>
          Kopię swoich danych albo usunięcie konta zamówisz przez formularz kontaktowy. Przycisku w aplikacji jeszcze
          nie ma; piszemy o tym w sekcji 7.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'administrator',
    title: 'Kto odpowiada za dane',
    content: (
      <LegalP>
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
    title: 'Pliki cookie i reklamy',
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
        <AdsNote />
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
        <SubHeading>Co zmienisz sam, od razu</SubHeading>
        <LegalList>
          <LegalItem>Nazwę wyświetlaną, bio, nicki z Instagrama i Discorda, avatar i baner: w swoim profilu.</LegalItem>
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
