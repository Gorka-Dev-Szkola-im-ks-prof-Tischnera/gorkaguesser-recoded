import Link from 'next/link'
import { GGGrain, GGSticker } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'

/**
 * The shared auth wall: a drifting grain backdrop with a star and a CD stuck
 * to it, the logo pinned a couple of degrees off square, and the © tape at the
 * bottom of the stack. Every auth card drops into the middle of it.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#140b20]">
      <GGGrain
        className="fixed inset-0"
        colors={['#7B2FF2', '#B18FE0', '#FF3D9A']}
        back="#140B20"
        speed={1}
        softness={0.85}
        intensity={0.5}
        grain={0.6}
      />

      <GGSticker
        art="star"
        rotate={-12}
        float={3.6}
        className="fixed left-[6%] top-[12%] hidden w-[74px] xl:block"
      />
      <GGSticker
        art="cd"
        rotate={6}
        float={4.4}
        delay={0.5}
        className="fixed bottom-[16%] right-[7%] hidden w-[92px] xl:block"
      />

      <div id="tresc" tabIndex={-1} className="relative flex min-h-screen items-center justify-center px-4 py-11">
        <div className="my-auto flex w-[min(470px,94vw)] flex-col items-center gap-5">
          <Link href="/" className="no-underline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('logo')}
              alt="Górka Guesser"
              draggable={false}
              className="w-[min(320px,72vw)] -rotate-2 select-none"
              style={{ filter: 'drop-shadow(0 12px 20px rgb(0 0 0 / 0.45))' }}
            />
          </Link>

          {children}

          <span
            className="gg-tape bg-[var(--gg-yellow)] text-[#141118] shadow-[3px_3px_0_rgb(0_0_0_/_0.4)]"
            style={{ transform: 'rotate(1deg)' }}
          >
            © 2026 Górka Guesser
          </span>
        </div>
      </div>
    </div>
  )
}
