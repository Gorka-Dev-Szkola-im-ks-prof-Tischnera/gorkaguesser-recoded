/**
 * The public wall. Everything here is stuck straight onto the grid paper the
 * body already paints, so this only gives the group a full-height column.
 *
 * Two kinds of page live under it:
 *
 *   (site)/          the pages a visitor reads: legal pages, the changelog,
 *                    the press kit, the e-mail confirmation. They share the
 *                    site header and footer through `(site)/layout.tsx`.
 *   everything else  full-screen flows that must not carry site navigation:
 *                    the guest game, the ban notice, the verification lock.
 *
 * The `#tresc` skip-link target is set one level down, by whichever of the two
 * owns the content, so on a site page it lands past the header instead of on
 * top of it.
 */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <div className="relative flex flex-1 flex-col">{children}</div>
}
