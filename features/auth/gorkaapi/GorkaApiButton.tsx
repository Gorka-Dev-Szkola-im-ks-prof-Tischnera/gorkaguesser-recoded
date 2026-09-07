'use client'

import { Loader2 } from 'lucide-react'
import { GGButton } from '@/components/gg'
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
 *
 * The button used to open a modal first, asking the player to confirm before
 * the flow started. That question has moved to GorkaAPI, which is the only
 * place it means anything: an app asking permission on its own behalf proves
 * nothing, and a page that does not ask is not breaking any rule. GorkaAPI now
 * shows the player which app is asking and which account it would use, and
 * nothing is handed over until they press the button on that page. So one click
 * here starts the flow, and the decision is made where the account lives.
 */

export interface GorkaApiButtonProps {
  intent: GorkaApiIntent
  /** Where the full-page fallback lands after a successful flow. */
  returnTo: string
  onResult: (result: GorkaApiPopupResult) => void
  /** Resting label, e.g. "Zaloguj przez GorkaAPI". */
  label: string
  disabled?: boolean
  className?: string
  /** Full width on the auth screens, hugging its text in the profile. */
  block?: boolean
}

export function GorkaApiButton({
  intent,
  returnTo,
  onResult,
  label,
  disabled,
  className,
  block,
}: GorkaApiButtonProps) {
  const gorkaApi = useGorkaApiPopup({ intent, returnTo, onResult })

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

  /* `start` is handed straight to onClick rather than wrapped: `window.open`
     has to run while the user gesture is still on the stack, and anything
     awaited in between turns this into a blocked popup. */
  return (
    <BrandButton onClick={gorkaApi.start} disabled={disabled} block={block} className={className}>
      <GorkaApiMark />
      {label}
    </BrandButton>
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
 * GorkaAPI's button shape, in its resting and its waiting state. The shape and
 * the hover/press choreography live in `gg-gorkaapi` in globals.css, next to
 * the design's other button utilities.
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
