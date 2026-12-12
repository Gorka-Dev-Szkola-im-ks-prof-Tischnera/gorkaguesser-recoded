import SiteHeader from '@/components/site/SiteHeader'
import Footer from '@/components/Footer'

/**
 * Chrome for the readable public pages: the site header on top, the footer at
 * the bottom, and `#tresc` (the skip-link target) on the content between them.
 *
 * Nothing here reads the session. The header and footer are the same for a
 * guest and a signed-in player, so every page under this layout can be
 * rendered without touching auth.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="tresc" tabIndex={-1} className="relative flex flex-1 flex-col outline-none">
        {children}
      </main>
      <Footer />
    </>
  )
}
