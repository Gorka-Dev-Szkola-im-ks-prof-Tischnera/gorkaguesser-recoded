import { auth, signOut } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import VerifyRequiredClient from './VerifyRequiredClient'
import { sitePageMetadata } from '@/components/site/metadata'

/* A screen about one account: never a search result, but a full card in case
   the link gets pasted somewhere. */
export const metadata = sitePageMetadata({
  title: 'Potwierdź e-mail',
  description: 'Potwierdź adres e-mail, żeby dalej grać w GórkaGuessera.',
  path: '/verify-required',
  noindex: true,
})

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

export default async function VerifyRequiredPage() {
  const session = await auth()

  if (!session?.user?.email) redirect('/login')

  return (
    <div id="tresc" tabIndex={-1} className="flex min-h-screen items-center justify-center px-4 py-12 outline-none">
      <div className="w-[min(480px,94vw)] -rotate-[0.5deg] rounded-[4px] border-[3px] border-[var(--gg-yellow)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_var(--gg-shadow)]">

        {/* Header */}
        <div className="flex items-center gap-3 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-[18px] py-3.5">
          <img
            src={ggIcon('ui', 'bubble-alert')}
            alt=""
            aria-hidden
            draggable={false}
            width={30}
            height={30}
            className="w-[30px] flex-none select-none"
          />
          <h1 className="m-0 font-display text-[18px] uppercase tracking-[1px] text-[#141118]">
            Weryfikacja wymagana
          </h1>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-4 px-5 py-[22px] text-center">
          <img
            src={ggArt('blobNervous')}
            alt=""
            aria-hidden
            draggable={false}
            className="w-[110px] select-none self-center"
            style={{ filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))' }}
          />

          <p className="m-0 -rotate-2 self-center font-hand text-[24px] text-[var(--gg-pink)]">
            trzy dni minęły!
          </p>

          <p className="m-0 font-ui text-[14px] leading-[1.55] text-[var(--gg-muted)]">
            Twój 3-dniowy okres próbny minął. Zweryfikuj adres e-mail, aby kontynuować grę i zachować konto w
            rankingach.
          </p>

          <VerifyRequiredClient email={session.user.email} />

          {/* Logout */}
          <div className="border-t-2 border-dashed border-[var(--gg-rule)] pt-4">
            <form
              action={async () => {
                'use server'
                await signOut({ redirectTo: '/login' })
              }}
            >
              <button
                type="submit"
                className="w-full cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Wyloguj się
              </button>
            </form>
          </div>

          <p className="m-0 font-mono text-[11px] uppercase tracking-[1px] text-[var(--gg-meta)]">
            Potrzebujesz pomocy?{' '}
            <a
              href="/contact"
              className="font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]"
            >
              Skontaktuj się z nami
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
