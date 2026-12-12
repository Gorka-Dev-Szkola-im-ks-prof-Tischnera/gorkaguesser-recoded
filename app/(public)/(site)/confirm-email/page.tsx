'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ggArt, ggIcon, type GGArtKey, type GGIconGroup } from '@/lib/ggAssets'
import { LoadingState } from '../../_shared/LoadingState'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

function StateCard({
  tone,
  icon,
  title,
  blob,
  hand,
  children,
}: {
  tone: 'lime' | 'pink'
  icon: [GGIconGroup, string]
  title: string
  blob: GGArtKey
  hand: string
  children: React.ReactNode
}) {
  const bar = tone === 'lime' ? 'var(--gg-lime)' : 'var(--gg-pink)'
  return (
    <div
      className="w-[min(440px,94vw)] -rotate-[0.5deg] rounded-[4px] border-[3px] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_var(--gg-shadow)]"
      style={{ borderColor: bar }}
    >
      <div
        className="flex items-center gap-3 border-b-[3px] border-[var(--gg-edge)] px-[18px] py-3.5"
        style={{ background: bar }}
      >
        <img
          src={ggIcon(icon[0], icon[1])}
          alt=""
          aria-hidden
          draggable={false}
          width={28}
          height={28}
          className="w-7 flex-none select-none"
        />
        <h1
          className="m-0 font-display text-[17px] uppercase tracking-[1px]"
          style={{
            color: tone === 'lime' ? '#141118' : '#ffffff',
            textShadow: tone === 'pink' ? '2px 2px 0 var(--gg-pink-deep)' : undefined,
          }}
        >
          {title}
        </h1>
      </div>

      <div className="flex flex-col items-center gap-4 px-5 py-[22px] text-center">
        <img
          src={ggArt(blob)}
          alt=""
          aria-hidden
          draggable={false}
          className="w-[118px] select-none"
          style={{ filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))' }}
        />
        <p className="m-0 -rotate-2 font-hand text-[24px]" style={{ color: bar }}>
          {hand}
        </p>
        {children}
      </div>
    </div>
  )
}

const BACK_LINK =
  'border-[3px] border-dashed border-[var(--gg-sketch)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'

function ConfirmEmailContent() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error')

  if (error) {
    return (
      <StateCard
        tone="pink"
        icon={['ui', 'bubble-alert']}
        title="Link wygasł"
        blob="blobSad"
        hand="ups, za późno"
      >
        <p className="m-0 font-ui text-[14px] leading-[1.55] text-[var(--gg-muted)]">
          Link potwierdzający jest nieważny lub wygasł. Spróbuj ponownie zmienić adres e-mail.
        </p>
        <Link href="/profile" className={BACK_LINK}>
          Wróć do profilu
        </Link>
      </StateCard>
    )
  }

  return (
    <StateCard
      tone="lime"
      icon={['fun', 'checkmark']}
      title="E-mail potwierdzony!"
      blob="blobCelebrate"
      hand="załatwione!"
    >
      <p className="m-0 font-ui text-[14px] leading-[1.55] text-[var(--gg-muted)]">
        Twój adres e-mail został pomyślnie zmieniony.
      </p>
      <Link href="/profile" className={BACK_LINK}>
        Wróć do profilu
      </Link>
    </StateCard>
  )
}

export default function ConfirmEmailPage() {
  return (
    <div className="flex min-h-[60svh] items-center justify-center px-4 py-12">
      <Suspense fallback={<LoadingState text="sprawdzam link…" info="POTWIERDZANIE ADRESU" cards={0} />}>
        <ConfirmEmailContent />
      </Suspense>
    </div>
  )
}
