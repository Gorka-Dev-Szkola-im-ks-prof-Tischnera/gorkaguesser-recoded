import Link from 'next/link'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGHeading, GGMeta, GGSurface } from '@/components/gg'
import { Art, ConceptHeading } from './_ui'

/*
 * Index of the redesign concepts. Each card names the page it replaces and
 * the one idea it tests, so a review can go screen by screen.
 */

const PAGES = [
  {
    href: '/previewtest/home',
    icon: ggIcon('nature', 'sun'),
    title: 'Dziś',
    replaces: 'zastępuje /home',
    idea: 'Pierwszy ekran to plan dnia: skrzynka, 3 zadania, puzzle i seria w jednym miejscu, plus jeden przycisk „co dalej”.',
  },
  {
    href: '/previewtest/graj',
    icon: ggIcon('nature', 'map-pin'),
    title: 'Graj',
    replaces: 'nowy hub, wchłania ranking',
    idea: 'Wszystkie 6 trybów jako równe kafle. Każdy mówi, ile XP daje i które dzisiejsze zadania rusza.',
  },
  {
    href: '/previewtest/wynik',
    icon: ggIcon('fun', 'trophy'),
    title: 'Po grze',
    replaces: 'zastępuje GameSummary',
    idea: 'Koniec gry pokazuje, co ruszyło: zadania, karnet, seria, ranking. Zielony kawałek paska to zdobycz z tej gry.',
  },
  {
    href: '/previewtest/karnet',
    icon: ggIcon('nature', 'star'),
    title: 'Karnet',
    replaces: 'odchudza /level-rewards',
    idea: 'Tylko ścieżka nagród i tabela „skąd brać XP”, w której każdy wiersz prowadzi do trybu.',
  },
]

export default function ConceptIndexPage() {
  return (
    <main className="mx-auto flex max-w-[1180px] flex-col gap-10 px-4 pb-24 pt-9 sm:px-[clamp(1rem,4vw,2.5rem)]">
      <div className="flex flex-wrap items-center gap-6">
        <Art src={ggArt('blobCool')} className="w-28 -rotate-6" />
        <div className="max-w-[640px]">
          <GGHeading level={1} className="m-0">Jedna pętla</GGHeading>
          <span className="mt-2 block font-ui text-[17px] leading-relaxed text-[var(--gg-muted)]">
            Wejdź, zobacz plan dnia, zagraj w dowolny tryb, zobacz co ruszyło, dostań następny krok.
            Każdy tryb ładuje te same trzy rzeczy: XP do Karnetu, zadania i serię.
          </span>
        </div>
      </div>

      <section>
        <ConceptHeading index="01" title="Ekrany" hint="kliknij, żeby otworzyć" />
        <div className="grid gap-5 sm:grid-cols-2">
          {PAGES.map((p, i) => (
            <GGSurface key={p.href} as={Link} href={p.href} interactive tilt={i % 2 ? 'r' : 'l'} className="flex gap-4 p-5 no-underline">
              <Art src={p.icon} className="w-14 flex-none self-start" />
              <span className="min-w-0">
                <span className="block font-display text-2xl uppercase tracking-[1px] text-[var(--gg-ink)]">{p.title}</span>
                <GGMeta className="mt-0.5">{p.replaces}</GGMeta>
                <span className="mt-2 block font-ui text-[15px] leading-snug text-[var(--gg-muted)]">{p.idea}</span>
              </span>
            </GGSurface>
          ))}
        </div>
      </section>

      <section>
        <ConceptHeading index="02" title="Pętla" />
        <div className="flex flex-wrap items-center gap-3 font-ui text-sm font-bold uppercase tracking-[1px]">
          {['Dziś', 'Graj', 'Po grze', 'Co dalej', 'Sklep', 'Pokaż się innym'].map((s, i, a) => (
            <span key={s} className="flex items-center gap-3">
              <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2 text-[var(--gg-ink)] shadow-[3px_3px_0_var(--gg-shadow)]">{s}</span>
              {i < a.length - 1 && <span className="text-[var(--gg-pink)]">→</span>}
            </span>
          ))}
          <span className="text-[var(--gg-pink)]">↺</span>
        </div>
      </section>
    </main>
  )
}
