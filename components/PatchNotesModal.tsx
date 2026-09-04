'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { ggArt, ggIcon, type GGArtKey } from '@/lib/ggAssets'
import { GGButton, GGCheckbox } from '@/components/gg'
import { cn } from '@/lib/utils'

/* ══════════════════════════════════════════════════════════════════════════
   CODZIENNY STOS OGŁOSZEŃ

   Trzy karty, w losowej kolejności, raz na dobę dla zalogowanego gracza.
   Gracz przechodzi je „Dalej" → „Zamknij", albo zamyka cały stos od razu.
   Fakt obejrzenia zapisujemy w localStorage pod dzisiejszą LOKALNĄ datą, więc
   „pierwszy raz dzisiaj" liczy się według zegara gracza, nie według UTC.

   Strzałki, klikalne kropki i klawisze ←/→ pozwalają skakać między kartami.
   Przełącznik „Nie pokazuj do następnej aktualizacji" zapisuje skrót treści
   ogłoszeń; stos wraca dopiero, gdy któraś karta się zmieni.

   Plik zostaje pod starą nazwą — `app/(app)/home/page.tsx` montuje go jako
   `<PatchNotesModal />` i nie wolno go tu ruszać.
   ══════════════════════════════════════════════════════════════════════════ */

const SEEN_KEY = 'gg_daily_seen'
/** Skrót treści ogłoszeń, dla których gracz wyciszył stos. */
const MUTED_KEY = 'gg_daily_muted_for'

/** Dzisiejsza data w strefie gracza, `YYYY-MM-DD`. */
function localDayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Fisher–Yates. Kolejność kart losujemy dopiero po zamontowaniu. */
function shuffle<T>(input: readonly T[]): T[] {
  const out = input.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

interface Announcement {
  id: string
  /** Taśma w rogu grafiki. */
  tape: string
  accent: string
  accentInk: string
  title: string
  body: string
  note: { label: string; text: string; loud?: boolean }
  art: GGArtKey
  splotch: Extract<GGArtKey, `splotch${string}`>
  icon: string
  cta: { label: string; href: string; external?: boolean }
}

const ANNOUNCEMENTS: readonly Announcement[] = [
  {
    id: 'redesign',
    tape: 'Świeża farba',
    accent: 'var(--gg-purple)',
    accentInk: '#ffffff',
    title: 'Nowy wygląd Górki',
    body:
      'Przemalowaliśmy całą Górkę: Y2K, graffiti i wlepki. Ostre kanty, kremowe obwódki, naklejki w każdym rogu. Rozejrzyj się — każdy ekran dostał nowy sznyt.',
    note: {
      label: 'Gdzie patrzeć',
      text: 'Ekran gry, sklep, karnet, profil i ranking — wszystko od nowa.',
    },
    art: 'blobCelebrate',
    splotch: 'splotchLavender',
    icon: ggIcon('fun', 'paintbrush'),
    cta: { label: 'Lista zmian', href: '/changelog' },
  },
  {
    id: 'discord',
    tape: 'Społeczność',
    accent: 'var(--gg-cyan)',
    accentInk: '#141118',
    title: 'Wpadnij na Discorda',
    body:
      'Mamy serwer społeczności Górki. Turnieje, zapowiedzi, głosowania nad nowymi lokacjami i ekipa, która podpowie, gdzie ta klatka schodowa właściwie jest.',
    note: {
      label: 'Na serwerze',
      text: 'Turnieje, zapowiedzi i pomoc przy najtrudniejszych panoramach.',
    },
    art: 'blobCool',
    splotch: 'splotchBlue',
    icon: ggIcon('ui', 'bubble-dots'),
    cta: { label: 'Dołącz na Discorda', href: 'https://discord.gg/EeStgVSB4R', external: true },
  },
  {
    id: 'shop',
    tape: 'Sklep',
    accent: 'var(--gg-yellow)',
    accentInk: '#141118',
    title: 'Dzisiejsza rotacja',
    body:
      'W sklepie wylądowały nowe przedmioty: ramki, motywy tła i boostery. Rotacja kręci się codziennie, więc to, co widzisz dziś, jutro może już nie wrócić.',
    note: {
      loud: true,
      label: 'Okazja dnia',
      text: 'Najlepszą ofertę złap, zanim rotacja przeskoczy o północy.',
    },
    art: 'blobMoney',
    splotch: 'splotchGold',
    icon: ggIcon('object', 'shopping-cart'),
    cta: { label: 'Do sklepu', href: '/shop' },
  },
]

/** djb2 — krótki, stabilny skrót treści; zmiana dowolnej karty go unieważnia. */
function contentHash(input: string): string {
  let h = 5381
  for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

const ANNOUNCEMENTS_VERSION = contentHash(JSON.stringify(ANNOUNCEMENTS))

/** Biała die-cut obwódka + twardy cień — tak samo jak w projekcie. */
const DIE_CUT =
  'drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(6px 8px 0 rgb(0 0 0 / 0.35))'

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gg-pink)]'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

const ARROW_CLASS = cn(
  'flex h-8 w-8 flex-none cursor-pointer items-center justify-center',
  'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[2px_2px_0_var(--gg-shadow)]',
  'font-mono text-lg font-bold leading-none text-[var(--gg-ink)]',
  'transition-transform duration-100 hover:-translate-y-[2px] active:translate-y-[1px]',
  'disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0',
  FOCUS_RING,
)

export default function PatchNotesModal() {
  const { status } = useSession()
  const [cards, setCards] = useState<Announcement[] | null>(null)
  const [step, setStep] = useState(0)
  const [mute, setMute] = useState(false)

  const dialogRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const markSeen = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, localDayKey())
      if (mute) localStorage.setItem(MUTED_KEY, ANNOUNCEMENTS_VERSION)
    } catch {
      /* prywatne okno / zablokowany storage — trudno, pokażemy jeszcze raz */
    }
  }, [mute])

  const close = useCallback(() => {
    markSeen()
    setCards(null)
  }, [markSeen])

  /* Otwieramy tylko zalogowanym, tylko przy pierwszej wizycie danego dnia
     i tylko jeśli gracz nie wyciszył dokładnie tego zestawu ogłoszeń. */
  useEffect(() => {
    if (status !== 'authenticated') return
    let seen: string | null = null
    let muted: string | null = null
    try {
      seen = localStorage.getItem(SEEN_KEY)
      muted = localStorage.getItem(MUTED_KEY)
    } catch {
      seen = null
      muted = null
    }
    if (muted === ANNOUNCEMENTS_VERSION) return
    if (seen === localDayKey()) return
    setStep(0)
    setMute(false)
    setCards(shuffle(ANNOUNCEMENTS))
  }, [status])

  const open = cards !== null

  /* Blokada tła + Escape. Escape działa zawsze, więc klawiatura nigdy nie
     zostaje uwięziona w dialogu. */
  useEffect(() => {
    if (!open) return
    returnFocusRef.current = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const count = cards?.length ?? 0
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      } else if (e.key === 'ArrowRight') {
        setStep((s) => Math.min(s + 1, count - 1))
      } else if (e.key === 'ArrowLeft') {
        setStep((s) => Math.max(s - 1, 0))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      returnFocusRef.current?.focus?.()
    }
  }, [open, close, cards])

  /* Każda kolejna karta przejmuje fokus, żeby czytnik ekranu ją przeczytał. */
  useEffect(() => {
    if (!open) return
    cardRef.current?.focus()
  }, [open, step])

  if (!open || !cards) return null

  const total = cards.length
  const card = cards[step]
  const last = step === total - 1
  const first = step === 0

  /* Pułapka na Tab — kółko zamknięte wewnątrz dialogu. */
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab') return
    const root = dialogRef.current
    if (!root) return
    const list = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null,
    )
    if (list.length === 0) return
    const first = list[0]
    const lastEl = list[list.length - 1]
    const index = list.indexOf(document.activeElement as HTMLElement)
    if (e.shiftKey && index <= 0) {
      e.preventDefault()
      lastEl.focus()
    } else if (!e.shiftKey && index === list.length - 1) {
      e.preventDefault()
      first.focus()
    }
  }

  const ctaClass = cn(
    'gg-surface-flat inline-flex items-center gap-2 px-4 py-2 no-underline',
    'font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)]',
    'transition-transform duration-150 hover:-translate-y-[3px] active:translate-y-[2px]',
    FOCUS_RING,
  )

  const cta = card.cta.external ? (
    <a
      href={card.cta.href}
      target="_blank"
      rel="noopener noreferrer"
      className={ctaClass}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card.icon} alt="" aria-hidden draggable={false} className="w-[18px]" />
      {card.cta.label}
    </a>
  ) : (
    <Link href={card.cta.href} onClick={markSeen} className={ctaClass}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card.icon} alt="" aria-hidden draggable={false} className="w-[18px]" />
      {card.cta.label}
    </Link>
  )

  return (
    <div
      className="fixed inset-0 z-[250] flex items-center justify-center bg-[rgb(11_7_19_/_0.78)] p-4"
      onClick={close}
      role="presentation"
    >
      <div
        style={{ animation: 'ggslideup 0.22s ease-out both' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gg-daily-heading"
          onKeyDown={onKeyDown}
          className={cn(
            'flex max-h-[88vh] w-[min(520px,94vw)] -rotate-[0.5deg] flex-col overflow-hidden',
            'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)]',
            'shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]',
          )}
        >
          {/* ── Belka tytułowa ─────────────────────────────────────────── */}
          <div className="gg-panel-head flex-none">
            <span
              id="gg-daily-heading"
              className="font-display text-lg uppercase tracking-[1px] text-white"
              style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}
            >
              Co nowego?
            </span>
            <div className="flex items-center gap-3">
              <span className="font-num text-[13px] tracking-[2px] text-white/85">
                <span className="sr-only">Ogłoszenie </span>
                {step + 1}/{total}
              </span>
              <button
                type="button"
                onClick={close}
                aria-label="Zamknij ogłoszenia"
                className={cn(
                  'cursor-pointer border-0 bg-transparent font-mono text-lg font-bold leading-none',
                  'text-white transition-colors hover:text-[var(--gg-pink)]',
                  FOCUS_RING,
                )}
              >
                ×
              </button>
            </div>
          </div>

          {/* ── Karta ──────────────────────────────────────────────────── */}
          <div
            ref={cardRef}
            key={card.id}
            tabIndex={-1}
            role="group"
            aria-label={`Ogłoszenie ${step + 1} z ${total}: ${card.title}`}
            className="flex flex-1 flex-col overflow-y-auto outline-none"
          >
            {/* Grafika */}
            <div className="gg-graph relative flex h-[190px] flex-none items-center justify-center overflow-hidden border-b-[3px] border-[var(--gg-edge)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggArt(card.splotch)}
                alt=""
                aria-hidden
                draggable={false}
                className="pointer-events-none absolute inset-x-[-20%] inset-y-[-30%] w-[140%] select-none opacity-45"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggArt(card.art)}
                alt=""
                aria-hidden
                draggable={false}
                className="relative w-[clamp(126px,32vw,168px)] select-none"
                style={{ filter: DIE_CUT, animation: 'ggfloat 3.8s ease-in-out infinite' }}
              />
              <span
                className="gg-tape absolute left-3 top-3 border-[var(--gg-edge)]"
                style={{ background: card.accent, color: card.accentInk }}
              >
                {card.tape}
              </span>
            </div>

            {/* Treść */}
            <div className="flex flex-col gap-3.5 px-6 py-5">
              <h2
                className="m-0 font-display text-[clamp(1.4rem,4.4vw,1.9rem)] uppercase leading-[1.05] tracking-[1px] text-[var(--gg-ink)]"
                style={{ textShadow: `4px 4px 0 ${card.accent}` }}
              >
                {card.title}
              </h2>
              <p className="m-0 font-ui text-sm leading-relaxed text-[var(--gg-muted)]">
                {card.body}
              </p>

              {card.note.loud ? (
                <div
                  className="flex flex-col gap-1 -rotate-[0.6deg] border-[3px] border-[var(--gg-edge)] px-3.5 py-2.5 shadow-[3px_4px_0_var(--gg-shadow)]"
                  style={{ background: card.accent, color: card.accentInk }}
                >
                  <span className="font-mono text-[9px] font-bold uppercase tracking-[2px] opacity-80">
                    {card.note.label}
                  </span>
                  <span className="font-ui text-[13px] font-bold leading-snug">
                    {card.note.text}
                  </span>
                </div>
              ) : (
                <div className="gg-sketch flex flex-col gap-1 px-3.5 py-2.5">
                  <span className="gg-meta">{card.note.label}</span>
                  <span className="font-ui text-[13px] leading-snug text-[var(--gg-ink)]">
                    {card.note.text}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* ── Stopka: nawigacja + akcje + wyciszenie ────────────────── */}
          <div className="gg-graph flex flex-none flex-col gap-3 border-t-[3px] border-[var(--gg-edge)] px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav className="flex items-center gap-2" aria-label="Nawigacja ogłoszeń">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(s - 1, 0))}
                  disabled={first}
                  aria-label="Poprzednie ogłoszenie"
                  className={ARROW_CLASS}
                >
                  ‹
                </button>
                <div className="flex items-center gap-1">
                  {cards.map((c, i) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setStep(i)}
                      aria-label={`Ogłoszenie ${i + 1} z ${total}: ${c.title}`}
                      aria-current={i === step ? 'step' : undefined}
                      className={cn(
                        'flex h-6 w-6 cursor-pointer items-center justify-center border-0 bg-transparent p-0',
                        FOCUS_RING,
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'block h-3 w-3 rotate-45 border-2 border-[var(--gg-edge)] transition-[background-color,transform] duration-100',
                          i > step && 'bg-[var(--gg-track)]',
                          i < step && 'bg-[var(--gg-rule)]',
                          i !== step && 'hover:scale-125',
                        )}
                        style={i === step ? { background: card.accent } : undefined}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(s + 1, total - 1))}
                  disabled={last}
                  aria-label="Następne ogłoszenie"
                  className={ARROW_CLASS}
                >
                  ›
                </button>
              </nav>
              <div className="flex flex-wrap items-center gap-3">
                {cta}
                <GGButton
                  size="sm"
                  onClick={() => (last ? close() : setStep((s) => s + 1))}
                  className={FOCUS_RING}
                >
                  {last ? 'Zamknij' : 'Dalej'}
                </GGButton>
              </div>
            </div>
            <GGCheckbox
              checked={mute}
              onChange={setMute}
              label="Nie pokazuj do następnej aktualizacji"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
