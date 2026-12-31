import Link from 'next/link'
import { BtnLink } from '@/components/redesign/ui'
import { sitePageMetadata } from '@/components/site/metadata'
import { Away, Paper } from '@/components/site/parts'
import { ReadPage } from '@/components/site/ReadPage'
import { BRAND_ACCENTS, BRAND_COLORS, BRAND_FILES, BRAND_FONTS, BRAND_LOGO, BRAND_NEUTRALS, LICENCE_NO, LICENCE_YES } from './brand'
import { brandKit } from './kit'
import { CopyCss, Swatch } from './Palette'

/* eslint-disable @next/next/no-img-element -- brand files are shown exactly as they download */

export const metadata = sitePageMetadata({
  title: 'Branding i press kit',
  description: 'Logo, ikona, kolory i fonty GórkaGuessera do pobrania, razem z zasadami użycia i licencją.',
  path: '/branding',
})

const MARKS = [
  { id: 'pliki', name: 'Pliki' },
  { id: 'paleta', name: 'Kolory' },
  { id: 'fonty', name: 'Fonty' },
  { id: 'zasady', name: 'Jak używać logo' },
  { id: 'licencja', name: 'Licencja' },
]

const RULES = [
  { name: 'Margines', text: 'Zostaw wokół logo pusto na co najmniej wysokość korony. Nic nie może na nie nachodzić.' },
  { name: 'Tło', text: 'Logo jest białe z różowym obrysem. Najlepiej czyta się na Ink, na fiolecie ściany i na ciemnym zdjęciu.' },
  { name: 'Rozmiar', text: 'Najmniej 96 px szerokości na ekranie i 25 mm w druku. Na mniejsze miejsca weź znak.' },
]

export default function BrandingPage() {
  const kit = brandKit()
  return (
    <ReadPage
      page="brand"
      contents={{ name: 'Na tej stronie', marks: MARKS }}
      more={<p>Merch, współpraca albo coś, czego tu nie ma? <Link href="/contact?kategoria=inne">Napisz najpierw do nas</Link>.</p>}
    >
      <Paper cls="wp12-press">
        <div>
          <h2>Piszesz o grze albo robisz o niej film?</h2>
          <p>Artykuł, stream, prezentacja, gazetka szkolna: tu jest wszystko w jednym miejscu. Zanim użyjesz, rzuć okiem na <a href="#licencja">licencję</a>.</p>
          <div className="gcta">
            <span className="btnw"><a className="btn" href={BRAND_LOGO.href} download={BRAND_LOGO.save}>Pobierz logo</a></span>
            {kit && <span className="btnw"><a className="btn c" href={kit.zip} download>Wszystko w zipie, {kit.size}</a></span>}
          </div>
        </div>
        <span className="wp12-on"><img src={BRAND_LOGO.href} alt="Logo GórkaGuesser: biały napis z różowym obrysem i korona" width={547} height={560} /></span>
      </Paper>

      <Paper id="pliki">
        <h2>Pliki</h2>
        <p>Każdy pobierzesz osobno. Tło jest przezroczyste wszędzie poza obrazkiem do linków.</p>
        <ul className="wp12-files">
          {BRAND_FILES.map((f) => (
            <li key={f.href}>
              <a href={f.href} download={f.save}>
                <span className={f.dark ? 'wp12-on' : 'wp12-on light'}><img src={f.href} alt="" loading="lazy" /></span>
                <span className="wp12-swn"><span className="t">{f.label}</span><small>{f.note}</small></span>
              </a>
            </li>
          ))}
        </ul>
      </Paper>

      <Paper id="paleta">
        <h2>Kolory</h2>
        <p>Kliknij kolor, a skopiujesz jego kod. Tekst na różowym, żółtym, limonkowym, turkusowym i pomarańczowym jest zawsze w kolorze Ink.</p>
        <h3>Akcenty</h3>
        <div className="wp12-sws">{BRAND_ACCENTS.map((c) => <Swatch key={c.hex} color={c} />)}</div>
        <h3>Tła i tusz</h3>
        <div className="wp12-sws">{BRAND_NEUTRALS.map((c) => <Swatch key={c.hex} color={c} />)}</div>
        <div className="gcta">
          <CopyCss colors={BRAND_COLORS} />
          {kit?.palette.map((f) => <a key={f.href} className="lnk" href={f.href} download>{f.name}</a>)}
        </div>
      </Paper>

      <Paper id="fonty">
        <h2>Fonty</h2>
        <p>Wszystkie wolno używać i przekazywać dalej na warunkach ich licencji.</p>
        <ul className="wp12-fonts">
          {BRAND_FONTS.map((f) => (
            <li key={f.name}>
              <span aria-hidden className="wp12-face" style={{ fontFamily: f.family }}>{f.sample}</span>
              <span className="t">{f.name}</span>
              <p>{f.role}</p>
              <p>
                {f.licence}.{' '}
                {f.file ? <a href={f.file} download>Pobierz<span className="sr-only"> {f.name}</span></a> : f.source && <Away href={f.source}>Do pobrania w Google Fonts</Away>}
                {f.terms && <>, <a href={f.terms}>tekst licencji<span className="sr-only"> {f.name}</span></a></>}
              </p>
            </li>
          ))}
        </ul>
      </Paper>

      <Paper id="zasady">
        <h2>Jak używać logo</h2>
        <dl className="wp12-rules">{RULES.map((r) => <div key={r.name}><dt>{r.name}</dt><dd>{r.text}</dd></div>)}</dl>
      </Paper>

      <Paper id="licencja">
        <h2>Licencja</h2>
        <p>Logo, znak, ikona i grafiki są własnością twórców GórkaGuessera. Możesz z nich korzystać na tych warunkach, a pobierając pliki, akceptujesz je.{kit && <> Ten sam tekst jest w paczce jako <a href={kit.licence}>LICENSE.txt</a>.</>}</p>
        <div className="gyn">
          <div><b>Możesz</b><ul>{LICENCE_YES.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div className="n"><b>Nie możesz</b><ul>{LICENCE_NO.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
        <p>Kody kolorów możesz stosować swobodnie. Warunki mogą się zmienić, aktualne są zawsze na tej stronie.</p>
        <div className="gcta"><BtnLink tone="y" href="/contact?kategoria=inne">Zapytaj o zgodę</BtnLink></div>
      </Paper>
    </ReadPage>
  )
}
