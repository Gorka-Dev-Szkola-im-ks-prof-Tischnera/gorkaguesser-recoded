import Link from 'next/link'
import ThemeToggle from '@/components/ThemeToggle'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import SiteNav from './SiteNav'
import './site.css'

/* eslint-disable @next/next/no-img-element -- design art from /public at a
   fixed size; the optimiser would add a request per sticker for nothing. */

/**
 * The header of every public page: the landing, the legal pages, the
 * changelog, the press kit.
 *
 * It is the SAME for a guest and a signed-in player, on purpose. It never
 * reads the session, so pages that carry it stay cacheable, and it never
 * offers a link a guest cannot follow. The one action is GRAJ, which goes to
 * the main menu at /home; that screen knows who you are and shows the guest
 * or the player version of itself.
 *
 * Phone: logo, theme switch, GRAJ in the sticky bar, and the page links as a
 * sticker strip underneath that scrolls away with the page. From `md` up the
 * links move into the bar.
 *
 * No transform, filter or will-change on the bar itself: it is an ancestor of
 * nothing fixed today, but it is sticky, and a transformed sticky ancestor is
 * how fixed UI ends up glued to the wrong box (see components/AppDocks.tsx).
 */
export default function SiteHeader() {
  return (
    <>
      <header className="gg-site-bar">
        <div className="gg-site-bar-inner mx-auto flex max-w-[1180px] items-center gap-2 sm:gap-3">
          <Link href="/" className="gg-site-logo" aria-label="GórkaGuesser, strona główna">
            <img src={ggArt('logoEmail')} alt="" width={460} height={471} draggable={false} />
          </Link>

          <SiteNav variant="bar" className="ml-3 hidden md:block" />

          <span className="flex-1" />

          <ThemeToggle size="lg" />

          <Link href="/home" className="gg-site-play">
            <img src={ggIcon('ui', 'play')} alt="" aria-hidden width={22} height={22} draggable={false} />
            <span>Graj</span>
          </Link>
        </div>
      </header>

      <SiteNav variant="strip" className="md:hidden" />
    </>
  )
}
