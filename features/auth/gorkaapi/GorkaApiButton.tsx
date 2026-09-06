'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { GGButton, GGModal } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import type { GorkaApiIntent } from '@/lib/gorkaapi/types'
import { useGorkaApiPopup } from './useGorkaApiPopup'
import type { GorkaApiPopupResult } from './openGorkaApiPopup'

/**
 * The one school-login button, wearing GorkaAPI's own colours.
 *
 * Deliberately not a `GGButton` variant. GGButton documents "the design's five
 * button voices", and all five are Górka Guesser's voice; this button speaks
 * for somebody else's brand, and a player has to recognise it as the same
 * button they see on gorkaapi.pl. The look is `gg-gorkaapi` in globals.css,
 * lifted from that site's `.btn--ink`: ink fill, white-then-ink sticker rings,
 * a hard magenta offset that the button travels into as it is pressed.
 *
 * Those rings read on both themes, which is why the ink variant was the one
 * worth copying — Górka Guesser's card is cream in light mode and aubergine in
 * dark, and a lime or paper button would have vanished into one of them.
 */

/* The shape and the hover/press choreography live in `gg-gorkaapi` in
   globals.css, next to the design's other button utilities. Only the bullet
   glyph needs the accent in JS. */
const BRAND_MAGENTA = '#ff2ec4'

export interface GorkaApiButtonProps {
  intent: GorkaApiIntent
  /** Where the full-page fallback lands after a successful flow. */
  returnTo: string
  onResult: (result: GorkaApiPopupResult) => void
  /** Resting label, e.g. "Zaloguj przez GorkaAPI". */
  label: string
  /** Modal heading. */
  confirmTitle: string
  /** One line above the bullet list, saying what the click is about to do. */
  confirmLead: string
  /** The modal's affirmative button. */
  confirmCta: string
  disabled?: boolean
  className?: string
  /** Full width on the auth screens, hugging its text in the profile. */
  block?: boolean
}

/**
 * What GorkaAPI is asked for, in the player's words rather than in scopes.
 * `openid profile email class` is the request; this is what it means.
 */
const SHARED = [
  'Twoje imię i nazwisko ze szkolnego konta',
  'Twój szkolny adres e-mail',
  'Twoją klasę',
]

export function GorkaApiButton({
  intent,
  returnTo,
  onResult,
  label,
  confirmTitle,
  confirmLead,
  confirmCta,
  disabled,
  className,
  block,
}: GorkaApiButtonProps) {
  const [confirming, setConfirming] = useState(false)

  const gorkaApi = useGorkaApiPopup({ intent, returnTo, onResult })

  /* The modal's own button is the user gesture that opens the popup, so
     `window.open` still runs inside a real click and the browser does not
     block it. Nothing may be awaited between this line and that one. */
  function confirmAndStart() {
    gorkaApi.start()
    setConfirming(false)
  }

  if (gorkaApi.pending) {
    return (
      <div className={cn('flex flex-col items-center gap-2', block && 'w-full')}>
        <BrandButton disabled block={block} className={className}>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Czekam na GorkaAPI…
        </BrandButton>
        <GGButton
          type="button"
          variant="ghost"
          size="sm"
          onClick={gorkaApi.cancel}
          className="font-mono tracking-[1px]"
        >
          Anuluj
        </GGButton>
      </div>
    )
  }

  return (
    <>
      <BrandButton
        onClick={() => setConfirming(true)}
        disabled={disabled}
        block={block}
        className={className}
      >
        <GorkaApiMark />
        {label}
      </BrandButton>

      {confirming && (
        <GGModal
          title={confirmTitle}
          onClose={() => setConfirming(false)}
          width={420}
          footer={
            <div className="flex w-full flex-col gap-2">
              <BrandButton onClick={confirmAndStart} block>
                <GorkaApiMark />
                {confirmCta}
              </BrandButton>
              <GGButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirming(false)}
                className="self-center font-mono tracking-[1px]"
              >
                ← Nie teraz
              </GGButton>
            </div>
          }
        >
          <div className="flex flex-col gap-4 p-5">
            <p className="m-0 font-ui text-[14px] leading-[1.5] text-[var(--gg-ink)]">
              {confirmLead}
            </p>
            <div className="flex flex-col gap-2">
              <p className="m-0 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                GorkaAPI przekaże nam
              </p>
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {SHARED.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 font-ui text-[13px] text-[var(--gg-ink)]"
                  >
                    <span aria-hidden style={{ color: BRAND_MAGENTA }}>
                      ✱
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <p className="m-0 font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">
              Hasła do szkolnego konta nigdy nie widzimy — wpisujesz je na gorkaapi.pl, w osobnym
              okienku.
            </p>
          </div>
        </GGModal>
      )}
    </>
  )
}

/** The GorkaAPI logo, sized for a button row. */
function GorkaApiMark() {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={ggArt('gorkaApiMark')}
      alt=""
      aria-hidden
      draggable={false}
      width={22}
      height={22}
      className="h-[22px] w-[22px] flex-none"
    />
  )
}

/**
 * GorkaAPI's button shape. Split out because the resting button and the
 * modal's confirm button have to be visibly the same object: the second one is
 * the first one, moved, and a player mid-decision should see that.
 */
function BrandButton({
  onClick,
  disabled,
  block,
  className,
  children,
}: {
  onClick?: () => void
  disabled?: boolean
  block?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'gg-gorkaapi relative inline-flex cursor-pointer select-none items-center',
        'justify-center gap-3 px-5 py-3 font-ui text-[14px] font-bold tracking-[0.3px]',
        'disabled:cursor-not-allowed disabled:opacity-60',
        // The shadow reaches 7px below the button and takes no layout space, so
        // whatever sits underneath needs to be pushed clear of it. The 6px to
        // the right lands in the parent's padding; a right margin here would
        // push a `w-full` button out of its own container instead.
        'mb-2',
        block && 'w-full',
        className,
      )}
    >
      {children}
    </button>
  )
}
