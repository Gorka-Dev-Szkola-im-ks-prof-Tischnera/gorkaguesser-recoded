'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { ggArt, ggIcon, type GGArtKey } from '@/lib/ggAssets'
import { GGButton, GGCheckbox } from '@/components/gg'
import { cn } from '@/lib/utils'

/* ══════════════════════════════════════════════════════════════════════════
   "CO NOWEGO?" STACK

   The release notes for the current version, as a stack of cards in a fixed
   order (biggest news first), once a day for a signed-in player. The player
   steps through them with "Dalej" and "Zamknij", or closes the whole stack at
   once. Having seen it is stored in localStorage under today's LOCAL date, so
   "first time today" follows the player's clock, not UTC.

   Arrows, the dots (from sm up) and the Left and Right keys move between cards.
   "Nie pokazuj do następnej aktualizacji" stores a hash of the cards' content,
   so the stack comes back only when a card changes. A new release rewrites
   ANNOUNCEMENTS below, which changes the hash and shows the notes to everyone
   again, including players who muted the previous set.

   The file keeps its old name: `app/(app)/home/page.tsx` mounts it as
   `<PatchNotesModal />`.
   ══════════════════════════════════════════════════════════════════════════ */

const SEEN_KEY = 'gg_daily_seen'
/** Hash of the announcements the player muted the stack for. */
const MUTED_KEY = 'gg_daily_muted_for'

/** Today's date in the player's time zone, `YYYY-MM-DD`. */
function localDayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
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

/** The release these notes belong to, shown in the stack's title bar. */
const RELEASE = '3.0'

/** Version 3.0.0 (wersja testowa), in the order the stack shows it. */
const ANNOUNCEMENTS: readonly Announcement[] = [
  {
    id: 'v3-look',
    tape: 'Górka 3.0',
    accent: 'var(--gg-purple)',
    accentInk: '#ffffff',
    title: 'Nowa Górka',
    body:
      'Przemalowaliśmy wszystko: Y2K, graffiti i wlepki. Pasek na górze, dok na dole, nowy ekran rundy i ostre jak żyleta plany pięter.',
    note: {
      label: 'Wersja testowa',
      text: 'To 3.0 do testów. Coś nie gra? Napisz do nas przez Kontakt.',
    },
    art: 'blobCelebrate',
    splotch: 'splotchLavender',
    icon: ggIcon('fun', 'paintbrush'),
    cta: { label: 'Lista zmian', href: '/changelog' },
  },
  {
    id: 'v3-season',
    tape: 'Nowy sezon',
    accent: 'var(--gg-yellow)',
    accentInk: '#141118',
    title: 'Sezon „Plan lekcji”',
    body:
      'Karnet na 100 poziomów i 88 nowych kosmetyków: ramki, motywy, tytuły, style nicku, pinezki i naklejki. Karnet rośnie z punktów karnetu, a te wpadają przy każdym XP.',
    note: {
      loud: true,
      label: 'Spokojnie',
      text: 'Poziom konta zostaje. Nowy sezon zeruje tylko punkty karnetu.',
    },
    art: 'ticket',
    splotch: 'splotchGold',
    icon: ggIcon('nature', 'star'),
    cta: { label: 'Zobacz karnet', href: '/level-rewards' },
  },
  {
    id: 'v3-shop',
    tape: 'Sklep',
    accent: 'var(--gg-lime)',
    accentInk: '#141118',
    title: 'Nowy sklep',
    body:
      'Codzienna rotacja, Stała oferta, przymierzalnia i zestawy 20% taniej. Zero ekskluzywów: wszystko z karnetu trafia też na półkę.',
    note: {
      label: 'Okazja dnia',
      text: 'Codziennie coś gratis. Odbierz, zanim dzień się skończy.',
    },
    art: 'blobMoney',
    splotch: 'splotchMint',
    icon: ggIcon('object', 'shopping-cart'),
    cta: { label: 'Do sklepu', href: '/shop' },
  },
  {
    id: 'v3-modes',
    tape: '5 nowych trybów',
    accent: 'var(--gg-pink)',
    accentInk: '#ffffff',
    title: 'Nowe tryby online',
    body:
      'Pojedynek 1 na 1 na HP, Blitz po 20 sekund, Klasa na klasę, Razem na Węglarza przeciw botowi i Nagła śmierć, w której złe piętro odpada.',
    note: {
      label: 'Szybki mecz',
      text: 'Dwie kolejki: Klasyk i Blitz. Wskakujesz jednym kliknięciem.',
    },
    art: 'vs',
    splotch: 'splotchMagenta',
    icon: ggIcon('fun', 'flag'),
    cta: { label: 'Graj online', href: '/versus' },
  },
  {
    id: 'v3-powerups',
    tape: 'Power-upy',
    accent: 'var(--gg-cyan)',
    accentInk: '#141118',
    title: 'Power-upy',
    body:
      'Wpadają w meczach online za mocne rundy: +15 s, Podpowiedź piętra, Zawężenie, Tarcza i Czysty obraz. Odpalasz klawiszem Q albo E, na telefonie stuknięciem.',
    note: {
      label: 'Nie twoja bajka?',
      text: 'Wyłącz je w Ustawieniach. Host może je też zgasić w swoim pokoju.',
    },
    art: 'boostOrb',
    splotch: 'splotchBlue',
    icon: ggIcon('nature', 'lightning'),
    cta: { label: 'Do gry online', href: '/versus' },
  },
  {
    id: 'v3-friends',
    tape: 'Znajomi',
    accent: 'var(--gg-orange)',
    accentInk: '#141118',
    title: 'Wyzwij znajomego',
    body:
      'Widzisz, kto jest online. Wyślij mu pojedynek albo zaproś ekipę do swojego pokoju. Na /znajomi czekają zaproszenia, sugestie i twój kod QR.',
    note: {
      label: 'Prywatność',
      text: 'Kto widzi, że grasz, i kto może cię zapraszać, ustawisz w Ustawieniach.',
    },
    art: 'clashBoom',
    splotch: 'splotchPink',
    icon: ggIcon('emoji', 'fist-bump'),
    cta: { label: 'Znajomi', href: '/znajomi' },
  },
  {
    id: 'v3-profiles',
    tape: 'Profile',
    accent: 'var(--gg-yellow)',
    accentInk: '#141118',
    title: 'Profile i odznaki',
    body:
      'Profil pokazuje serię dni, wyniki z każdego trybu, klasę i wspólnych znajomych. Do tego odznaki za serie, poziomy i wygrane, a w Gablocie trzy przedmioty na pokaz.',
    note: {
      label: 'Łowca bugów',
      text: 'Zgłoś błąd przez Kontakt. Potwierdzony daje rzadką odznakę.',
    },
    art: 'medalGold',
    splotch: 'splotchGold',
    icon: ggIcon('fun', 'trophy'),
    cta: { label: 'Mój profil', href: '/profile' },
  },
  {
    id: 'v3-walk',
    tape: 'Eksploruj',
    accent: 'var(--gg-lime)',
    accentInk: '#141118',
    title: 'Spacer po szkole',
    body:
      'Chodzisz po Górce po strzałkach na podłodze, każda z podpisem. Wpisz salę w „Jak dojść do…”, a plan poprowadzi cię krok po kroku.',
    note: {
      label: 'Na telefonie',
      text: 'Mały plan siedzi w rogu widoku 360. Stuknij go, żeby otworzyć duży.',
    },
    art: 'exploreSchool',
    splotch: 'splotchMint',
    icon: ggIcon('nature', 'compass'),
    cta: { label: 'Eksploruj', href: '/lern-map' },
  },
  {
    id: 'v3-a11y',
    tape: 'Dostępność',
    accent: 'var(--gg-purple)',
    accentInk: '#ffffff',
    title: 'Graj po swojemu',
    body:
      'W Ustawieniach są przełączniki: mniej ruchu, wysoki kontrast i czerwony efekt kończącego się czasu. Powiększenie i proste karty znajdziesz na stronie Dostępność.',
    note: {
      label: 'Klawiatura',
      text: 'W rundzie naciśnij ?, żeby zobaczyć wszystkie skróty.',
    },
    art: 'blobIdle',
    splotch: 'splotchLavender',
    icon: ggIcon('ui', 'heart'),
    cta: { label: 'Dostępność', href: '/dostepnosc' },
  },
  {
    id: 'discord',
    tape: 'Społeczność',
    accent: 'var(--gg-cyan)',
    accentInk: '#141118',
    title: 'Wpadnij na Discorda',
    body:
      'Turnieje, zapowiedzi, głosowania nad nowymi lokacjami i ekipa, która podpowie, gdzie ta klatka schodowa właściwie jest.',
    note: {
      label: 'Na serwerze',
      text: 'Tam najszybciej usłyszysz o testach i nowych sezonach.',
    },
    art: 'blobCool',
    splotch: 'splotchBlue',
    icon: ggIcon('ui', 'bubble-dots'),
    cta: { label: 'Dołącz na Discorda', href: 'https://discord.gg/EeStgVSB4R', external: true },
  },
]

/** djb2: a short, stable hash of the content; changing any card invalidates it. */
function contentHash(input: string): string {
  let h = 5381
  for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

const ANNOUNCEMENTS_VERSION = contentHash(JSON.stringify(ANNOUNCEMENTS))

/** White die-cut outline plus a hard shadow, as in the design. */
const DIE_CUT =
  'drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(6px 8px 0 rgb(0 0 0 / 0.35))'

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gg-pink)]'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

const ARROW_CLASS = cn(
  'flex h-11 w-11 flex-none cursor-pointer items-center justify-center',
  'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[2px_2px_0_var(--gg-shadow)]',
  'font-mono text-lg font-bold leading-none text-[var(--gg-ink)]',
  'transition-transform duration-100 hover:-translate-y-[2px] active:translate-y-[1px]',
  'disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0',
  FOCUS_RING,
)

export default function PatchNotesModal() {
  const { status } = useSession()
  const [open, setOpen] = useState(false)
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
      /* private window or blocked storage: fine, the stack shows again */
    }
  }, [mute])

  const close = useCallback(() => {
    markSeen()
    setOpen(false)
  }, [markSeen])

  /* Open for signed-in players only, on the first visit of the day, and only
     if the player has not muted exactly this set of announcements. The open
     waits a frame, so it is not a synchronous setState in the effect body. */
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
    const id = requestAnimationFrame(() => {
      setStep(0)
      setMute(false)
      setOpen(true)
    })
    return () => cancelAnimationFrame(id)
  }, [status])

  /* Scroll lock plus Escape. Escape always works, so the keyboard is never
     trapped in the dialog. */
  useEffect(() => {
    if (!open) return
    returnFocusRef.current = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const count = ANNOUNCEMENTS.length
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
  }, [open, close])

  /* Each card takes focus, so a screen reader reads it. */
  useEffect(() => {
    if (!open) return
    cardRef.current?.focus()
  }, [open, step])

  if (!open) return null

  const cards = ANNOUNCEMENTS
  const total = cards.length
  const card = cards[step]
  const last = step === total - 1
  const first = step === 0

  /* Tab trap: focus cycles inside the dialog. */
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
    'gg-surface-flat inline-flex min-h-11 items-center gap-2 px-4 py-2 no-underline',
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
          {/* ── Title bar ──────────────────────────────────────────────── */}
          <div className="gg-panel-head flex-none">
            <span
              id="gg-daily-heading"
              className="font-display text-lg uppercase tracking-[1px] text-white"
              style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}
            >
              Co nowego w {RELEASE}?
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
                  '-my-2 -mr-2 flex h-11 w-11 cursor-pointer items-center justify-center',
                  'border-0 bg-transparent font-mono text-lg font-bold leading-none',
                  'text-white transition-colors hover:text-[var(--gg-pink)]',
                  FOCUS_RING,
                )}
              >
                ×
              </button>
            </div>
          </div>

          {/* ── Card ───────────────────────────────────────────────────── */}
          <div
            ref={cardRef}
            key={card.id}
            tabIndex={-1}
            role="group"
            aria-label={`Ogłoszenie ${step + 1} z ${total}: ${card.title}`}
            className="flex flex-1 flex-col overflow-y-auto outline-none"
          >
            {/* Art */}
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

            {/* Copy */}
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
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] opacity-80">
                    {card.note.label}
                  </span>
                  <span className="font-ui text-[13px] font-bold leading-snug">
                    {card.note.text}
                  </span>
                </div>
              ) : (
                <div className="gg-sketch flex flex-col gap-1 px-3.5 py-2.5">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
                    {card.note.label}
                  </span>
                  <span className="font-ui text-[13px] leading-snug text-[var(--gg-ink)]">
                    {card.note.text}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* ── Footer: navigation, actions, mute ──────────────────────── */}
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
                {/* Ten dots do not fit beside the arrows on a 360 px phone; the
                    title bar already counts the cards there. */}
                <div className="hidden items-center gap-1 sm:flex">
                  {cards.map((c, i) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setStep(i)}
                      aria-label={`Ogłoszenie ${i + 1} z ${total}: ${c.title}`}
                      aria-current={i === step ? 'step' : undefined}
                      className={cn(
                        'flex h-11 w-6 cursor-pointer items-center justify-center border-0 bg-transparent p-0',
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
                  className={cn('min-h-11', FOCUS_RING)}
                >
                  {last ? 'Zamknij' : 'Dalej'}
                </GGButton>
              </div>
            </div>
            <GGCheckbox
              checked={mute}
              onChange={setMute}
              label="Nie pokazuj do następnej aktualizacji"
              className="min-h-11 items-center"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
