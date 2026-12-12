import Image from 'next/image'
import Link from 'next/link'
import { GGSticker } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { AuthLegalLinks } from './_components/AuthKit'
import './auth.css'

/**
 * The account screens' wall: the school at night, graded purple with the
 * design's grid paper over it, a couple of stickers, the logo, and the card
 * each page drops into the middle. Built phone first: one column, the card
 * as wide as the screen allows, padded clear of the notch and the home bar.
 *
 * The photo goes through next/image so a phone downloads a phone-sized copy
 * of it rather than the full banner. It is decoration (`alt=""`).
 *
 * Nothing here is `position: fixed` except the two background layers, and
 * neither has a transformed ancestor (see the containing-block note in
 * components/AppDocks.tsx).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="gg-auth-wall flex flex-col">
      <div className="gg-auth-photo" aria-hidden>
        <Image
          src={ggArt('bannerHome')}
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          className="object-cover object-[58%_50%]"
        />
      </div>
      <div className="gg-auth-tint" aria-hidden />

      <GGSticker
        art="star"
        rotate={-12}
        float={3.6}
        className="absolute right-[4%] top-[72px] w-11 sm:right-[10%] sm:top-24 sm:w-16"
      />
      <GGSticker
        art="butterfly"
        rotate={8}
        float={4.4}
        delay={0.6}
        className="absolute left-[3%] top-[118px] hidden w-14 sm:block lg:left-[12%] lg:w-20"
      />
      <GGSticker
        art="cd"
        rotate={6}
        float={4.8}
        delay={0.3}
        className="absolute bottom-[14%] right-[6%] hidden w-[88px] xl:block"
      />

      {/* Pinned over the corner of the logo row rather than above it, so a
          phone does not spend a whole row of height on one small link. */}
      <header className="absolute left-[max(12px,env(safe-area-inset-left))] top-[max(8px,env(safe-area-inset-top))] z-20">
        <Link href="/" className="gg-auth-back" title="Wróć na stronę startową">
          <span className="gg-auth-tape bg-[var(--gg-halo)] text-[#141118]">
            <span aria-hidden>← </span>Start
          </span>
        </Link>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-[480px] flex-1 flex-col items-center">
        <Link href="/" className="no-underline" aria-label="Górka Guesser, strona startowa">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('logo')}
            alt="Górka Guesser"
            draggable={false}
            className="gg-auth-logo -rotate-2 select-none"
          />
        </Link>

        <main
          id="tresc"
          tabIndex={-1}
          className="mt-4 flex w-full flex-1 flex-col items-center gap-6 outline-none"
        >
          {children}
        </main>

        <footer className="mt-8 flex flex-col items-center gap-2">
          <AuthLegalLinks />
          <span className="gg-auth-tape bg-[var(--gg-yellow)] text-[#141118]" style={{ rotate: '1deg' }}>
            © 2026 Górka Guesser
          </span>
        </footer>
      </div>
    </div>
  )
}
