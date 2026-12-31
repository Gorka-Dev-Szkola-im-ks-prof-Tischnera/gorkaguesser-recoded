import Image from 'next/image'
import Link from 'next/link'
import AdSlot from '@/components/ads/AdSlot'
import { BtnLink } from '@/components/redesign/ui'
import { WordArt } from '@/components/redesign/WordArt'
import { LookAround } from '@/components/site/LookAround'
import { sitePageMetadata } from '@/components/site/metadata'
import { DISCORD } from '@/components/site/pages'
import { Away, Fold, Paper, TapeTitle } from '@/components/site/parts'
import { ReadPage } from '@/components/site/ReadPage'
import { MAP_PIXELS_PER_METER, MAP_SIZE_PX, MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import { ggPanoStrip } from '@/lib/ggAssets'
import { PLAYABLE_FLOOR_COUNT, plural } from '@/lib/mapCoverage'
import { LICENCE_NO, LICENCE_YES } from '../branding/brand'

export const metadata = sitePageMetadata({
  title: 'O grze',
  description:
    'Kto robi GórkaGuessera i po co: uczniowski projekt o Szkole Górki, skąd się biorą zdjęcia 360°, jak gra działa od środka, jak pomóc i na jakich zasadach używać logo.',
  path: '/o-nas',
})

const PATREON = 'https://www.patreon.com/ReimaginedPixel'
const FLOORS = plural(PLAYABLE_FLOOR_COUNT, 'piętro', 'piętra', 'pięter')

/** Pinned photos: a piece of a real panorama each, none of them from a round. `at` is where it is cut, in percent. */
const PINNED = [
  { strip: 5, at: 68, text: 'gdzie to?' },
  { strip: 1, at: 62, text: 'które piętro?' },
  { strip: 6, at: 62, text: 'znasz te szafki?' },
  { strip: 3, at: 52, text: 'pinezka tutaj?' },
]

const HELP = [
  { href: DISCORD, away: true, icon: 'i-chat', name: 'Wpadnij na Discorda', text: 'Tu zbieramy pomysły i tu najszybciej nas złapiesz.' },
  { href: '/contact?kategoria=blad', icon: 'i-alert', name: 'Zgłoś błąd', text: 'Za potwierdzony jest odznaka Łowca bugów.' },
  { href: '/submit-location', icon: 'ic-pin', name: 'Dorzuć swoje miejsce', text: 'Zrób panoramę kąta szkoły, którego brakuje.' },
  { href: PATREON, away: true, icon: 'j-heart', name: 'Wesprzyj serwer', text: 'Na Patreonie, z dobrej woli. W grze nic za to nie dostajesz i bez tego nic nie tracisz.' },
  { href: DISCORD, away: true, icon: 'j-rocket', name: 'Dołącz do Górka Dev', text: 'Programujesz, rysujesz albo robisz zdjęcia? Odezwij się na Discordzie.' },
]

export default function AboutPage() {
  return (
    <ReadPage page="about" asideName="Zagraj" aside={
      <div className="gsh gside">
        <h2>{ROUNDS_PER_GAME} rund, od razu</h2>
        <p>Bez konta, bez zegara, bez instalowania.</p>
        <div className="gcta"><BtnLink href="/guest-game">Zagraj</BtnLink></div>
        <p className="wp12-far">Ktoś wysłał Ci kod pokoju? Wpiszesz go na ekranie Graj, w trybie Versus.</p>
      </div>
    }>
      <section className="ghero" aria-label="Spróbuj: gdzie to jest?">
        <div className="gwr"><div className="ghw"><LookAround src={ggPanoStrip(5)} name="Zdjęcie 360 ze szkoły. Przeciągnij albo użyj strzałek, żeby się rozejrzeć" start={250} /></div></div>
        <span className="ghk" aria-hidden><span className="ic a-hand" />Rozejrzyj się</span>
        <div className="ghq">
          <WordArt text="GDZIE TO JEST?" cut max={44} width={590} enter="" className="wp12-ask" />
          <div className="lans"><span className="btnw"><Link className="lan" href="/guest-game">Zgadnij</Link></span><span className="lhint">Bez konta, od razu</span></div>
        </div>
      </section>

      <Paper id="po-co">
        <h2>GeoGuessr, tylko zamiast całego świata jedna szkoła</h2>
        <p>Dostajesz zdjęcie 360° zrobione gdzieś w Szkole Górki. Rozglądasz się, wybierasz piętro i wbijasz pinezkę w plan. Im bliżej miejsca, w którym stał aparat, tym więcej punktów.</p>
        <p>Kto chodzi tu od lat, sprawdzi, czy naprawdę zna każdy korytarz. Kto jest nowy, nauczy się budynku, zanim zgubi się w drodze na lekcję. Po to jest też <Link href="/lern-map">Eksploruj</Link>, czyli spacer po szkole bez punktów i zegara.</p>
        <div className="gcta"><BtnLink href="/guest-game">Zagraj bez konta</BtnLink><Link className="lnk" href="/jak-grac#punkty">Jak liczymy punkty</Link></div>
      </Paper>

      <TapeTitle>Jedna runda</TapeTitle>
      <ol className="gst">
        <li><div className="gsp" aria-hidden><i className="wp12-shot" style={{ backgroundImage: `url(${ggPanoStrip(6)})` }} /><span className="ic a-hand" style={{ right: -10, bottom: -12 }} /></div><div><b>Rozejrzyj się</b><p>Obracasz zdjęcie palcem albo myszką. Szukasz numeru sali, gabloty, widoku z okna.</p></div></li>
        <li><div className="gsp" aria-hidden><i className="plan-2" /><span className="ic ic-pin" style={{ left: '44%', top: '20%' }} /></div><div><b>Wbij pinezkę</b><p>Najpierw piętro, potem miejsce na planie. Złe piętro to zero punktów.</p></div></li>
        <li><div className="gsp" aria-hidden><i className="gsn"><em>437</em></i></div><div><b>Zgarnij punkty</b><p>Do {MAX_ROUND_SCORE} za rundę, {ROUNDS_PER_GAME} rund w grze. Z kontem wpadają też monety i poziomy.</p></div></li>
      </ol>

      <TapeTitle id="zdjecia">Prawdziwe zdjęcia</TapeTitle>
      <div className="gpo">
        {PINNED.map((p) => (
          <figure key={p.strip}>
            <span className="wp12-pin"><Image src={ggPanoStrip(p.strip)} alt="Kawałek panoramy szkoły" fill sizes="480px" style={{ objectPosition: `${p.at}% 50%` }} /></span>
            <figcaption>{p.text}</figcaption>
          </figure>
        ))}
      </div>
      <Paper>
        <h2>Żadnej grafiki z internetu</h2>
        <p>Każda runda to panorama zrobiona w szkole, w miejscu, obok którego przechodzisz codziennie. Część robimy sami, część przysyłają gracze: wystarczy telefon i darmowa aplikacja, która skleja zdjęcie dookoła.</p>
        <p>Zanim zdjęcie trafi do gry, moderator sprawdza, czy zaznaczone miejsce i piętro się zgadzają.</p>
        <div className="gcats">
          <Fold name="Jak dodać swoje zdjęcie">
            <p>Na przykład w darmowej aplikacji Polycam, w trybie 360°: stajesz na środku i powoli obracasz się dookoła. Obraz w proporcjach 2:1 zapisujesz jako JPG, PNG albo WEBP, wgrywasz przez <Link href="/submit-location">Dodaj miejsce</Link>, zaznaczasz miejsce i piętro na planie i nadajesz mu nazwę. Potrzebne jest do tego konto. W grze pojawia się dopiero po akceptacji.</p>
          </Fold>
          <Fold name="Skąd gra zna dobrą odpowiedź">
            <p>Do każdej panoramy zapisujemy punkt na planie i piętro, na którym stał aparat. Z tym punktem porównujemy Twoją pinezkę. Kilka zdjęć ma więcej niż jedno dobre piętro.</p>
          </Fold>
          <Fold name="Jak zdjęcia łączą się w spacer">
            <p>Dla Eksploruj ustawiamy, w którą stronę patrzy każde zdjęcie, i łączymy sąsiednie. Przejście nie może iść przez ścianę, a strzałki na podłodze pokazują drzwi.</p>
          </Fold>
        </div>
      </Paper>

      <AdSlot placement="landing" hasContent />

      <Paper id="kto">
        <h2>Kto to robi</h2>
        <p>Grę prowadzi Górka Dev, zespół uczniów Szkoły Górki. Pierwszą wersję napisał ReimaginedPixel, który dziś opiekuje się projektem. W 2026 roku gra powstała od nowa, a odkąd działa, co kilka tygodni dochodzi coś nowego. Całą historię masz w <Link href="/changelog">Nowościach</Link>.</p>
        <p>Projekt należy do szkoły, a nie do jednej osoby. Kto ją kończy, przekazuje dostęp do serwera, bazy danych i reszty następnej osobie z zespołu, żeby gra nie zniknęła razem z rocznikiem.</p>
        {/* OWNER: add the GitHub repository link here once the repository is public. */}
        <p>Kod gry jest na otwartej licencji MIT, a logo i grafiki mają <a href="#marka">własne zasady</a>.</p>
      </Paper>

      <TapeTitle id="od-srodka">Od środka</TapeTitle>
      <div className="gfa">
        <div><span className="gnum">{PLAYABLE_FLOOR_COUNT}</span><small>{FLOORS} szkoły na planie, odrysowanym z planów budynku</small></div>
        <div><span className="gnum">{MAP_PIXELS_PER_METER}</span><small>pikseli planu to jeden metr</small></div>
        <div><span className="gnum">{MAX_ROUND_SCORE}</span><small>punktów za idealny strzał</small></div>
        <div><span className="gnum">0 zł</span><small>tyle kosztuje wszystko w grze</small></div>
      </div>
      <Paper>
        <h2>Odpowiedzi nie podejrzysz</h2>
        <p>Punkty liczy serwer. Prawdziwe miejsce zdjęcia trafia do Twojej przeglądarki dopiero po strzale, a adres zdjęcia to klucz, który niczego nie zdradza i po kilku godzinach wygasa. Telefony dostają mniejsze kopie, żeby nie zjadać internetu.</p>
        <p>Wszystkie piętra leżą w jednej siatce {MAP_SIZE_PX} na {MAP_SIZE_PX} pikseli. Gra działa na Next.js i PostgreSQL, mecze na żywo idą przez Socket.io, a całość stoi na Railway. Serwer kosztuje co miesiąc i to na niego idą reklamy.</p>
      </Paper>

      <TapeTitle id="pomoc">Jak możesz pomóc</TapeTitle>
      <div className="slist wp12-flush">
        {HELP.map((x) => {
          const inside = <><span aria-hidden className={`ic ${x.icon}`} /><div className="gg-grow"><b>{x.name}</b><p>{x.text}</p></div></>
          return <div key={x.name} className="rww">{x.away ? <Away className="set" href={x.href}>{inside}</Away> : <Link className="set" href={x.href}>{inside}</Link>}</div>
        })}
      </div>

      <Paper id="marka">
        <h2>Logo i grafiki</h2>
        <p>Należą do twórców GórkaGuessera. Pliki, kolory i pełna licencja są na stronie <Link href="/branding">Logo i kolory</Link>, a o wszystko inne, współpracę albo zgodę na merch, zapytaj przez <Link href="/contact?kategoria=inne">kontakt</Link>.</p>
        <div className="gyn">
          <div><b>Możesz</b><ul>{LICENCE_YES.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div className="n"><b>Nie możesz</b><ul>{LICENCE_NO.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
      </Paper>

      <TapeTitle>Trzy szybkie pytania</TapeTitle>
      <div className="gfaq">
        <div className="gwr"><Fold name="Czy muszę mieć konto?"><p>Nie. Solo zagrasz od razu jako gość. Konto zapisuje wyniki, monety, poziom i miejsce w rankingu, a bez niego nie wejdziesz do meczu Versus.</p></Fold></div>
        <div className="gwr"><Fold name="Na czym to działa?"><p>Na telefonie, tablecie i komputerze, w zwykłej przeglądarce. Nic nie pobierasz i nic nie instalujesz.</p></Fold></div>
        <div className="gwr"><Fold name="Czy trzeba coś płacić?"><p>Nie. Monety i gemy zdobywasz graniem, a w sklepie nie ma niczego, co pomaga zgadywać.</p></Fold></div>
        <Link className="lnk lt" href="/faq">Wszystkie pytania</Link>
      </div>
    </ReadPage>
  )
}
