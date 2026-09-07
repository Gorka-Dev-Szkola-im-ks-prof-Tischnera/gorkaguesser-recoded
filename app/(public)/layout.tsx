/**
 * The public wall. Everything here — legal pages, the ban and verification
 * screens, the changelog — is stuck straight onto the grid paper the body
 * already paints, so this only has to give the group a full-height column to
 * centre its die-cut cards in.
 */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="tresc" tabIndex={-1} className="relative flex flex-1 flex-col">
      {children}
    </div>
  )
}
