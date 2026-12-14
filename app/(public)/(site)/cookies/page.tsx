import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import CookiePreferences from '@/components/CookiePreferences'
import { LEGAL_CHANGES, LEGAL_UPDATED, STORAGE_ENTRIES } from '@/lib/legalRegistry'
import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalTerm,
  LegalWarning,
  type LegalSection,
} from '../../_shared/LegalShell'
import { AdsNote, StorageByCategory } from '../../_shared/LegalRegistryViews'

/*
 * /cookies: everything the game writes in the browser. The tables come from
 * lib/legalRegistry.ts, which `npm run legal:check` holds to the code, so a
 * new key cannot ship without showing up here.
 */

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

export const metadata = sitePageMetadata({
  title: 'Polityka cookies',
  description:
    'Pełna lista plików cookie i danych zapisywanych przez GórkaGuesser w Twojej przeglądarce: po co są, jak długo zostają i jak zmienić zgodę.',
  path: '/cookies',
})

const OURS = STORAGE_ENTRIES.filter((e) => e.party === 'first').length

const SECTIONS: LegalSection[] = [
  {
    id: 'w-skrocie',
    title: 'W skrócie',
    content: (
      <LegalList>
        <LegalItem>
          Pliki cookie i pamięć przeglądarki (<LegalTerm>localStorage</LegalTerm>, <LegalTerm>sessionStorage</LegalTerm>)
          traktujemy tak samo i opisujemy razem. Lista poniżej jest pełna: czego na niej nie ma, tego nie zapisujemy.
        </LegalItem>
        <LegalItem>
          Nasze własne wpisy ({OURS}) służą logowaniu, bezpieczeństwu i Twoim ustawieniom. Nie śledzą Cię po innych
          stronach i nie wymagają zgody.
        </LegalItem>
        <LegalItem>
          Jedyne pliki, które wymagają zgody, to pliki reklamowe Google AdSense. Zapisują się dopiero po kliknięciu
          „Akceptuj”, a reklamy są niespersonalizowane przy obu wyborach.
        </LegalItem>
        <LegalItem>Nie używamy żadnej analityki: ani Google Analytics, ani niczego podobnego.</LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'zgoda',
    title: 'Twoja zgoda i jak ją zmienić',
    content: (
      <>
        <LegalP>
          Przy pierwszej wizycie baner pyta o zgodę i daje dwie odpowiedzi. Panel poniżej ma dokładnie te same dwie,
          więc możesz zmienić zdanie w każdej chwili, bez podawania powodu. Możliwe są trzy sytuacje:
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Zanim wybierzesz</LegalTerm> (baner jest na ekranie albo go pomijasz): wszystkie sygnały zgody
            dla Google są ustawione na „odmowa”. Google nie zapisuje ani nie odczytuje swoich plików. Reklama może
            się pokazać, ale bez plików cookie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>„Tylko niezbędne”</LegalTerm>: zapisujemy wyłącznie to, bez czego gra nie działa, i Twoje
            ustawienia. Google nie zapisuje ani nie odczytuje swoich plików. Reklamy mogą się nadal pokazywać w tych
            samych miejscach, ale bez plików cookie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>„Akceptuj”</LegalTerm>: do tego Google AdSense może zapisać pliki do ograniczania powtórzeń
            reklam, liczenia wyświetleń i wykrywania oszustw. Personalizacja reklam zostaje wyłączona.
          </LegalItem>
        </LegalList>
        <LegalP>
          Trzeciego przycisku, z reklamami spersonalizowanymi, nie ma: GórkaGuesser przy każdym wyborze prosi Google
          wyłącznie o reklamy niespersonalizowane, które nie biorą pod uwagę Twojej historii w internecie.
        </LegalP>
        <CookiePreferences />
        <LegalP>
          Twoją decyzję zapisujemy w pamięci przeglądarki jako <LegalTerm>gdpr_consent</LegalTerm> (jest na liście
          niżej), żeby baner nie pytał przy każdej wizycie. To wpis niezbędny, nie reklamowy. Wybór obowiązuje na tym
          urządzeniu i w tej przeglądarce.
        </LegalP>
        <LegalP>
          Gdy zmienisz „Akceptuj” na „Tylko niezbędne”, Google od tej chwili przestaje zapisywać i odczytywać swoje
          pliki. Te, które zdążył zapisać wcześniej, zostają w przeglądarce do końca swojego terminu, chyba że je
          skasujesz (jak, piszemy w{' '}
          <a href="#przegladarka" className={LINK}>
            części o przeglądarce
          </a>
          ).
        </LegalP>
        <LegalP>
          Jeśli masz mniej niż 16 lat, zgodę na pliki reklamowe może dać tylko rodzic lub opiekun: bez niej wybierz
          „Tylko niezbędne”.
        </LegalP>
      </>
    ),
  },
  {
    id: 'lista',
    title: 'Co dokładnie zapisujemy',
    content: (
      <>
        <LegalP>
          Każdy wpis z nazwą, rodzajem (plik cookie, localStorage albo sessionStorage), informacją, czy jest nasz, czy
          zewnętrzny, celem, funkcją, która go ustawia, i czasem przechowywania. „Niedostępny dla skryptów” znaczy, że
          plik czyta tylko nasz serwer.
        </LegalP>
        <StorageByCategory />
      </>
    ),
  },
  {
    id: 'reklamy',
    title: 'Gdzie są reklamy',
    content: <AdsNote />,
  },
  {
    id: 'zewnetrzne',
    title: 'Ramki i skrypty innych firm',
    content: (
      <>
        <LegalP>
          <LegalTerm>Google AdSense</LegalTerm> ładuje się tylko wtedy, gdy w serwisie jest włączone choć jedno miejsce
          reklamowe, i wtedy bez względu na Twój wybór: zgoda decyduje o plikach cookie, nie o tym, czy reklama się
          pokaże. Nazwy i czasy jego plików ustala Google i mogą się zmienić; aktualny opis jest w{' '}
          <a href="https://policies.google.com/technologies/cookies" target="_blank" rel="noopener noreferrer" className={LINK}>
            opisie plików cookie Google
          </a>
          , a reklamami Google możesz zarządzać w{' '}
          <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" className={LINK}>
            ustawieniach reklam Google
          </a>
          .
        </LegalP>
        <LegalP>
          <LegalTerm>Cloudflare Turnstile</LegalTerm> (sprawdzenie „nie jestem botem”) pojawia się tylko w formularzu
          kontaktowym wysyłanym bez konta. Działa w osobnej ramce z domeny Cloudflare; my nie zapisujemy dla niego
          żadnego pliku, a to, co zapisuje sama ramka, opisuje{' '}
          <a
            href="https://www.cloudflare.com/turnstile-privacy-policy/"
            target="_blank"
            rel="noopener noreferrer"
            className={LINK}
          >
            polityka prywatności Turnstile
          </a>
          .
        </LegalP>
        <LegalP>
          Czcionki, grafiki gry i pozostałe skrypty strony ładujemy z własnego serwera. Zdjęcia profilowe i przesłane
          panoramy przychodzą z serwerów Cloudflare R2; kto jeszcze dostaje jakie dane, opisujemy w{' '}
          <Link href="/privacy#kto-jeszcze" className={LINK}>
            polityce prywatności
          </Link>
          .
        </LegalP>
      </>
    ),
  },
  {
    id: 'przegladarka',
    title: 'Blokowanie i kasowanie w przeglądarce',
    content: (
      <>
        <LegalP>Niezależnie od panelu każdą z tych rzeczy możesz zablokować albo skasować w samej przeglądarce:</LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Chrome:</LegalTerm> Ustawienia, Prywatność i bezpieczeństwo, Pliki cookie i inne dane witryn.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Firefox:</LegalTerm> Ustawienia, Prywatność i bezpieczeństwo, Ciasteczka i dane stron.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Safari:</LegalTerm> Ustawienia, Prywatność, Zarządzaj danymi witryn.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Edge:</LegalTerm> Ustawienia, Pliki cookie i uprawnienia witryn.
          </LegalItem>
        </LegalList>
        <LegalP>
          Zablokowanie plików niezbędnych wyłączy logowanie. Skasowanie danych strony przywróci domyślny motyw,
          ustawienia dostępności i preferencje gry, i znowu zobaczysz baner. Konto, postęp i statystyki są na serwerze
          i nic się z nimi nie stanie.
        </LegalP>
      </>
    ),
  },
  {
    id: 'podstawa',
    title: 'Podstawa prawna',
    content: (
      <>
        <LegalP>
          Zapisywanie informacji w Twojej przeglądarce reguluje art. 399 ustawy Prawo komunikacji elektronicznej.
          Wpisy niezbędne, bezpieczeństwa i funkcjonalne służą usłudze, o którą prosisz (logowanie, gra, Twoje
          ustawienia), więc nie wymagają zgody. Pliki reklamowe wymagają zgody (art. 6 ust. 1 lit. a RODO), którą
          możesz wycofać w panelu powyżej.
        </LegalP>
        <LegalP>
          Więcej o tym, jakie dane trzymamy na serwerze, piszemy w{' '}
          <Link href="/privacy" className={LINK}>
            polityce prywatności
          </Link>
          . Pytania wyślesz przez{' '}
          <Link href="/contact?kategoria=inne" className={LINK}>
            formularz kontaktowy
          </Link>
          .
        </LegalP>
      </>
    ),
  },
]

export default function CookiesPage() {
  return (
    <LegalShell
      title="Polityka cookies"
      updated={LEGAL_UPDATED}
      intro="Wszystko, co zapisujemy w Twojej przeglądarce, po co i na jak długo."
      changes={LEGAL_CHANGES.cookies}
      sections={SECTIONS}
      warning={<LegalWarning>Zgodę na pliki reklamowe zmienisz w każdej chwili w sekcji 2 powyżej.</LegalWarning>}
      footerLinks={[
        { href: '/privacy', label: 'Polityka prywatności' },
        { href: '/regulamin', label: 'Regulamin' },
        { href: '/dostepnosc', label: 'Deklaracja dostępności' },
      ]}
    />
  )
}
