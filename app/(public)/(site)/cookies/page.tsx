import Link from 'next/link'
import CookiePreferences from '@/components/CookiePreferences'
import { LegalPage } from '@/components/site/LegalPage'
import { sitePageMetadata } from '@/components/site/metadata'
import { Away, type Part } from '@/components/site/parts'
import { AdsNote, StorageList } from '@/components/site/registry'
import { LEGAL_CHANGES, STORAGE_ENTRIES } from '@/lib/legalRegistry'

/*
 * Everything the game writes in the browser. The list comes from lib/legalRegistry.ts, which `npm run legal:check` holds to the code, so a new key
 * cannot ship without showing up here.
 */

export const metadata = sitePageMetadata({
  title: 'Polityka cookies',
  description: 'Pełna lista plików cookie i danych zapisywanych przez GórkaGuesser w Twojej przeglądarce: po co są, jak długo zostają i jak zmienić zgodę.',
  path: '/cookies',
})

const OURS = STORAGE_ENTRIES.filter((e) => e.party === 'first').length

const PARTS: Part[] = [
  {
    id: 'w-skrocie',
    name: 'W skrócie',
    content: (
      <ul>
        <li>Pliki cookie i pamięć przeglądarki (<b>localStorage</b>, <b>sessionStorage</b>) traktujemy tak samo i opisujemy razem. Lista poniżej jest pełna: czego na niej nie ma, tego nie zapisujemy.</li>
        <li>Nasze własne wpisy ({OURS}) służą logowaniu, bezpieczeństwu, trwającej grze i Twoim ustawieniom. Nie śledzą Cię po innych stronach i nie wymagają zgody.</li>
        <li>Jedyne pliki, które wymagają zgody, to pliki reklamowe Google AdSense. Zapisują się dopiero po kliknięciu „Akceptuj”, a reklamy są niespersonalizowane przy obu wyborach.</li>
        <li>Nie używamy żadnej analityki: ani Google Analytics, ani niczego podobnego.</li>
      </ul>
    ),
  },
  {
    id: 'zgoda',
    name: 'Twoja zgoda i jak ją zmienić',
    content: (
      <>
        <p>Przy pierwszej wizycie baner pyta o zgodę i daje dwie odpowiedzi. Panel poniżej ma dokładnie te same dwie, więc możesz zmienić zdanie w każdej chwili, bez podawania powodu. Możliwe są trzy sytuacje:</p>
        <ul>
          <li><b>Zanim wybierzesz</b> (baner jest na ekranie albo go pomijasz): wszystkie sygnały zgody dla Google są ustawione na „odmowa”. Google nie zapisuje ani nie odczytuje swoich plików. Reklama może się pokazać, ale bez plików cookie.</li>
          <li><b>„Tylko niezbędne”</b>: zapisujemy wyłącznie to, bez czego gra nie działa, i Twoje ustawienia. Google nie zapisuje ani nie odczytuje swoich plików. Reklamy mogą się nadal pokazywać w tych samych miejscach, ale bez plików cookie.</li>
          <li><b>„Akceptuj”</b>: do tego Google AdSense może zapisać pliki do ograniczania powtórzeń reklam, liczenia wyświetleń i wykrywania oszustw. Personalizacja reklam zostaje wyłączona.</li>
        </ul>
        <p>Trzeciego przycisku, z reklamami spersonalizowanymi, nie ma: GórkaGuesser przy każdym wyborze prosi Google wyłącznie o reklamy niespersonalizowane, które nie biorą pod uwagę Twojej historii w internecie.</p>
        <CookiePreferences />
        <p>Twoją decyzję zapisujemy w pamięci przeglądarki jako <b>gdpr_consent</b> (jest na liście niżej), żeby baner nie pytał przy każdej wizycie. To wpis niezbędny, nie reklamowy. Wybór obowiązuje na tym urządzeniu i w tej przeglądarce.</p>
        <p>Gdy zmienisz „Akceptuj” na „Tylko niezbędne”, Google od tej chwili przestaje zapisywać i odczytywać swoje pliki. Te, które zdążył zapisać wcześniej, zostają w przeglądarce do końca swojego terminu, chyba że je skasujesz (jak, piszemy w <a href="#przegladarka">części o przeglądarce</a>).</p>
        <p>Jeśli masz mniej niż 16 lat, zgodę na pliki reklamowe może dać tylko rodzic lub opiekun: bez niej wybierz „Tylko niezbędne”.</p>
      </>
    ),
  },
  {
    id: 'lista',
    name: 'Co dokładnie zapisujemy',
    content: (
      <>
        <p>Każdy wpis z nazwą, rodzajem (plik cookie, localStorage albo sessionStorage), informacją, czy jest nasz, czy zewnętrzny, celem, funkcją, która go ustawia, i czasem przechowywania. „Niedostępny dla skryptów” znaczy, że plik czyta tylko nasz serwer.</p>
        <StorageList />
      </>
    ),
  },
  { id: 'reklamy', name: 'Gdzie są reklamy', content: <AdsNote /> },
  {
    id: 'zewnetrzne',
    name: 'Ramki i skrypty innych firm',
    content: (
      <>
        <p><b>Google AdSense</b> ładuje się tylko wtedy, gdy w serwisie jest włączone choć jedno miejsce reklamowe, i wtedy bez względu na Twój wybór: zgoda decyduje o plikach cookie, nie o tym, czy reklama się pokaże. Nazwy i czasy jego plików ustala Google i mogą się zmienić; aktualny opis jest w <Away href="https://policies.google.com/technologies/cookies">opisie plików cookie Google</Away>, a reklamami Google możesz zarządzać w <Away href="https://adssettings.google.com">ustawieniach reklam Google</Away>.</p>
        <p><b>Cloudflare Turnstile</b> (sprawdzenie „nie jestem botem”) pojawia się tylko w formularzu kontaktowym wysyłanym bez konta (i przy zakładaniu konta z hasłem, gdy taki zapis jest włączony). Działa w osobnej ramce z domeny Cloudflare; my nie zapisujemy dla niego żadnego pliku, a to, co zapisuje sama ramka, opisuje <Away href="https://www.cloudflare.com/turnstile-privacy-policy/">polityka prywatności Turnstile</Away>.</p>
        <p>Czcionki, dźwięki, grafiki gry i pozostałe skrypty strony ładujemy z własnego serwera. Zdjęcia profilowe i przesłane panoramy przychodzą z serwerów Cloudflare R2; kto jeszcze dostaje jakie dane, opisujemy w <Link href="/privacy#kto-jeszcze">polityce prywatności</Link>.</p>
      </>
    ),
  },
  {
    id: 'przegladarka',
    name: 'Blokowanie i kasowanie w przeglądarce',
    content: (
      <>
        <p>Niezależnie od panelu każdą z tych rzeczy możesz zablokować albo skasować w samej przeglądarce:</p>
        <ul>
          <li><b>Chrome:</b> Ustawienia, Prywatność i bezpieczeństwo, Pliki cookie i inne dane witryn.</li>
          <li><b>Firefox:</b> Ustawienia, Prywatność i bezpieczeństwo, Ciasteczka i dane stron.</li>
          <li><b>Safari:</b> Ustawienia, Prywatność, Zarządzaj danymi witryn.</li>
          <li><b>Edge:</b> Ustawienia, Pliki cookie i uprawnienia witryn.</li>
        </ul>
        <p>Zablokowanie plików niezbędnych wyłączy logowanie. Skasowanie danych strony przywróci domyślne ustawienia dostępności, dźwięku i gry, usunie nick gościa, i znowu zobaczysz baner. Konto, postęp i statystyki są na serwerze i nic się z nimi nie stanie.</p>
      </>
    ),
  },
  {
    id: 'podstawa',
    name: 'Podstawa prawna',
    content: (
      <>
        <p>Zapisywanie informacji w Twojej przeglądarce reguluje art. 399 ustawy Prawo komunikacji elektronicznej. Wpisy niezbędne, bezpieczeństwa i funkcjonalne służą usłudze, o którą prosisz (logowanie, gra, Twoje ustawienia), więc nie wymagają zgody. Pliki reklamowe wymagają zgody (art. 6 ust. 1 lit. a RODO), którą możesz wycofać w <a href="#zgoda">panelu powyżej</a>.</p>
        <p>Więcej o tym, jakie dane trzymamy na serwerze, piszemy w <Link href="/privacy">polityce prywatności</Link>. Pytania wyślesz przez <Link href="/contact?kategoria=inne">formularz kontaktowy</Link>.</p>
      </>
    ),
  },
]

export default function CookiesPage() {
  return <LegalPage page="cookies" changes={LEGAL_CHANGES.cookies} parts={PARTS} />
}
