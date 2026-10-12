import { statSync } from 'node:fs'
import path from 'node:path'
import type { Metadata } from 'next'
import Link from 'next/link'
import Footer from '@/components/Footer'
import { GGButton } from '@/components/gg'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import {
  BRAND_ACCENTS,
  BRAND_FONTS,
  BRAND_GROUPS,
  BRAND_KIT_DIR,
  BRAND_KIT_ZIP,
  BRAND_LICENSE_ALLOWED,
  BRAND_LICENSE_FORBIDDEN,
  BRAND_NEUTRALS,
  type BrandColor,
} from '@/lib/brandKit'
import CopyHex from './CopyHex'

/* eslint-disable @next/next/no-img-element -- brand files are shown exactly as
   they download; the optimiser would re-encode the very thing being offered. */

export const metadata: Metadata = {
  title: 'Branding i press kit',
  description:
    'Logo, ikona, paleta kolorów, fonty i grafiki GórkaGuessera do pobrania w jednym zipie, razem z zasadami użycia i licencją.',
  alternates: { canonical: '/branding' },
}

const CARD =
  'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

/** Size of the committed zip, read once at build. Hidden if the file is missing. */
function zipSize(): string | null {
  try {
    const bytes = statSync(path.join(process.cwd(), 'public', BRAND_KIT_ZIP)).size
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  } catch {
    return null
  }
}

function SectionTitle({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="flex h-[38px] w-[38px] flex-none -rotate-[4deg] items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] font-num text-[19px] text-white shadow-[3px_3px_0_var(--gg-shadow)]">
        {n}
      </span>
      <h2 className="m-0 font-display text-[22px] uppercase tracking-[1px] text-[var(--gg-ink)]">{children}</h2>
    </div>
  )
}

function Swatch({ color, i }: { color: BrandColor; i: number }) {
  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] shadow-[4px_5px_0_var(--gg-shadow)]',
        i % 2 ? 'rotate-[0.6deg]' : '-rotate-[0.6deg]',
      )}
    >
      <div className="flex h-[96px] items-end p-2.5" style={{ background: color.hex }}>
        <CopyHex hex={color.hex} on={color.on} />
      </div>
      <div className="flex flex-col gap-0.5 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-2.5 py-2">
        <span className="font-ui text-[14px] font-bold text-[var(--gg-ink)]">{color.name}</span>
        <span className="font-ui text-[12px] leading-snug text-[var(--gg-muted)]">{color.role}</span>
        <span className="font-mono text-[10px] text-[var(--gg-meta)]">{color.token}</span>
      </div>
    </div>
  )
}

export default function BrandingPage() {
  const size = zipSize()

  return (
    <>
      <section className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-8 sm:px-[clamp(1rem,4vw,2.5rem)]">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          <img src={ggIcon('ui', 'arrow-left')} alt="" aria-hidden draggable={false} width={14} height={14} className="w-[14px] select-none" />
          Ekran główny
        </Link>

        {/* Hero: the one button most visitors came for */}
        <div className={cn(CARD, 'relative mb-10 grid items-center gap-6 overflow-hidden bg-[var(--gg-deep)] p-6 sm:grid-cols-[minmax(0,1fr)_260px] sm:p-8')}>
          <div className="flex flex-col items-start gap-4">
            <span className="-rotate-[1.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-[11px] py-[5px] font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
              Press kit · dla mediów i twórców
            </span>
            <h1
              className="m-0 font-display text-[clamp(2rem,5vw,3.2rem)] uppercase leading-[1.02] tracking-[1px] text-white"
              style={{ textShadow: '4px 4px 0 var(--gg-purple)' }}
            >
              Branding GórkaGuessera
            </h1>
            <p className="m-0 max-w-[52ch] font-ui text-[15px] leading-[1.6] text-[#c2b2d8]">
              Piszesz o grze, robisz film, stream albo gazetkę szkolną? Tu jest wszystko w jednym miejscu: logo,
              ikona, paleta, font nagłówków, bannery i maskotka. Przed użyciem rzuć okiem na{' '}
              <a href="#licencja" className="font-bold text-[var(--gg-yellow)] underline decoration-dashed underline-offset-2">
                licencję
              </a>
              .
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <GGButton href={BRAND_KIT_ZIP} download size="lg">
                Pobierz zip{size ? ` · ${size}` : ''}
              </GGButton>
              <a
                href={`${BRAND_KIT_DIR}/LICENSE.txt`}
                download
                className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#c2b2d8] underline decoration-dashed underline-offset-4 hover:text-[var(--gg-pink)]"
              >
                LICENSE.txt
              </a>
            </div>
          </div>
          <img
            src={ggArt('logo')}
            alt="Logo GórkaGuesser"
            draggable={false}
            className="mx-auto w-[220px] rotate-2 select-none sm:w-[260px]"
            style={{ filter: 'drop-shadow(4px 5px 0 rgb(0 0 0 / 0.5))' }}
          />
        </div>

        <div className="flex flex-col gap-12">
          {/* 1. Files */}
          <section id="pliki" className="scroll-mt-24">
            <SectionTitle n={1}>Pliki</SectionTitle>
            <div className="flex flex-col gap-8">
              {BRAND_GROUPS.map((group) => (
                <div key={group.id}>
                  <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className="m-0 font-display text-[16px] uppercase tracking-[1px] text-[var(--gg-ink)]">{group.title}</h3>
                    <span className="font-ui text-[13px] text-[var(--gg-muted)]">{group.note}</span>
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
                    {group.files.map((file, i) => (
                      <a
                        key={file.zip}
                        href={file.href}
                        download={file.zip.split('/').pop()}
                        className={cn(
                          CARD,
                          'group flex flex-col overflow-hidden no-underline transition-transform hover:-translate-y-0.5',
                          i % 2 ? 'rotate-[0.4deg]' : '-rotate-[0.4deg]',
                        )}
                      >
                        <div
                          className="flex aspect-[4/3] items-center justify-center p-3"
                          style={{
                            background: group.dark
                              ? '#0f0a17'
                              : 'repeating-conic-gradient(#efe9dc 0 25%, #fdfbf6 0 50%) 0 0 / 18px 18px',
                          }}
                        >
                          <img
                            src={file.href}
                            alt={file.label}
                            loading="lazy"
                            draggable={false}
                            className="max-h-full max-w-full select-none object-contain"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t-[3px] border-[var(--gg-edge)] px-3 py-2">
                          <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{file.label}</span>
                          <span className="font-mono text-[10px] font-bold uppercase text-[var(--gg-meta)] group-hover:text-[var(--gg-pink)]">
                            {file.zip.split('.').pop()}
                          </span>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Palette */}
          <section id="paleta" className="scroll-mt-24">
            <SectionTitle n={2}>Paleta kolorów</SectionTitle>
            <p className="mb-4 mt-0 max-w-[70ch] font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]">
              Sześć akcentów wygląda tak samo w jasnym i ciemnym motywie. Zmienia się tylko tło i tusz. Kliknij kod,
              żeby go skopiować.
            </p>
            <h3 className="mb-3 mt-0 font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">Akcenty</h3>
            <div className="mb-6 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
              {BRAND_ACCENTS.map((c, i) => (
                <Swatch key={c.hex} color={c} i={i} />
              ))}
            </div>
            <h3 className="mb-3 mt-0 font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">Tła i tusz</h3>
            <div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
              {BRAND_NEUTRALS.map((c, i) => (
                <Swatch key={c.hex} color={c} i={i} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                ['palette.png', 'Arkusz PNG'],
                ['palette.svg', 'Arkusz SVG'],
                ['palette.css', 'CSS'],
                ['palette.json', 'JSON'],
                ['palette.gpl', 'GIMP / Krita'],
              ].map(([file, label]) => (
                <GGButton key={file} href={`${BRAND_KIT_DIR}/${file}`} download variant="quiet" size="sm">
                  {label}
                </GGButton>
              ))}
            </div>
          </section>

          {/* 3. Type */}
          <section id="fonty" className="scroll-mt-24">
            <SectionTitle n={3}>Typografia</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              {BRAND_FONTS.map((font, i) => (
                <div key={font.name} className={cn(CARD, 'flex flex-col gap-2 p-4', i % 2 ? 'rotate-[0.3deg]' : '-rotate-[0.3deg]')}>
                  <span
                    className={cn(
                      'text-[28px] leading-none text-[var(--gg-ink)]',
                      font.name === 'Zupiter' && 'font-display uppercase',
                      font.name === 'Palamecia Titling' && 'font-num',
                      font.name === 'Pakenham' && 'font-ui',
                      font.name.startsWith('Space') && 'font-sans',
                    )}
                  >
                    {font.name === 'Palamecia Titling' ? '1 250 PKT' : 'Zgadnij gdzie'}
                  </span>
                  <span className="font-ui text-[14px] font-bold text-[var(--gg-ink)]">{font.name}</span>
                  <span className="font-ui text-[13px] text-[var(--gg-muted)]">{font.role}</span>
                  <span className="font-mono text-[11px] text-[var(--gg-meta)]">
                    {font.license} ·{' '}
                    {font.bundled ? (
                      'w paczce'
                    ) : (
                      <a href={font.source} target="_blank" rel="noopener noreferrer" className={LINK}>
                        nie w paczce, pobierz u autora
                      </a>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Usage */}
          <section id="zasady" className="scroll-mt-24">
            <SectionTitle n={4}>Jak używać logo</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  tone: 'var(--gg-lime)',
                  head: 'Margines',
                  body: 'Zostaw wokół logo pusty obszar co najmniej wysokości korony. Nic nie powinno na nie nachodzić.',
                },
                {
                  tone: 'var(--gg-cyan)',
                  head: 'Tło',
                  body: 'Logo jest białe z różowym obrysem. Najlepiej czyta się na Ink, Night Wall albo ciemnym zdjęciu.',
                },
                {
                  tone: 'var(--gg-yellow)',
                  head: 'Rozmiar',
                  body: 'Nie mniej niż 96 px szerokości na ekranie i 25 mm w druku. Mniejsze miejsca: użyj ikony.',
                },
              ].map((r, i) => (
                <div key={r.head} className={cn(CARD, 'flex flex-col gap-2 p-4', i % 2 ? 'rotate-[0.4deg]' : '-rotate-[0.4deg]')}>
                  <span className="w-fit border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#141118]" style={{ background: r.tone }}>
                    {r.head}
                  </span>
                  <p className="m-0 font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]">{r.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Licence */}
          <section id="licencja" className="scroll-mt-24">
            <SectionTitle n={5}>Licencja</SectionTitle>
            <div className={cn(CARD, 'flex flex-col gap-5 p-5')}>
              <p className="m-0 font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]">
                Logotypy, znaki, ikony, maskotka i grafiki są własnością twórców GórkaGuessera. Możesz z nich korzystać
                na poniższych warunkach. Pobierając pliki, akceptujesz je. Ten sam tekst jest w paczce jako{' '}
                <a href={`${BRAND_KIT_DIR}/LICENSE.txt`} className={LINK}>
                  LICENSE.txt
                </a>
                .
              </p>
              <div className="grid gap-5 md:grid-cols-2">
                {[
                  { head: 'Możesz', tone: 'var(--gg-lime)', items: BRAND_LICENSE_ALLOWED },
                  { head: 'Nie możesz', tone: 'var(--gg-pink)', items: BRAND_LICENSE_FORBIDDEN },
                ].map((col) => (
                  <div key={col.head} className="flex flex-col gap-2.5">
                    <span className="w-fit -rotate-[1deg] border-2 border-[var(--gg-edge)] px-2.5 py-1 font-display text-[14px] uppercase tracking-[1px] text-[#141118]" style={{ background: col.tone }}>
                      {col.head}
                    </span>
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {col.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]">
                          <span aria-hidden className="mt-[7px] h-[8px] w-[8px] flex-none border-2 border-[var(--gg-edge)]" style={{ background: col.tone }} />
                          <span className="min-w-0">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="m-0 font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]">
                Fonty Palamecia Titling i Pakenham są komercyjne (Typodermic Fonts), dlatego nie ma ich w zipie. Kody
                kolorów możesz stosować swobodnie. Możemy zmienić te warunki, aktualna wersja zawsze jest na tej stronie.
              </p>
            </div>
          </section>

          {/* Contact */}
          <div className="flex rotate-[0.4deg] flex-wrap items-center gap-3.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 py-3.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
            <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} width={34} height={34} className="w-[34px] flex-none select-none" />
            <span className="flex-1 font-ui text-[14px] font-bold text-[#141118]">
              Chcesz zrobić merch, współpracę albo coś, czego tu nie ma? Napisz najpierw do nas.
            </span>
            <GGButton href="/contact" variant="quiet" size="sm">
              Kontakt
            </GGButton>
          </div>
        </div>
      </section>
      <Footer />
    </>
  )
}
