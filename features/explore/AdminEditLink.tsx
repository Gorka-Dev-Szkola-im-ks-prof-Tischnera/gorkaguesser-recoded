'use client'

import Link from 'next/link'
import { useSession } from 'next-auth/react'

/**
 * "Edytuj mapę", for admins and moderators (proxy.ts lets moderators into
 * /admin/lern-map). The page around it is server-rendered and the same for
 * everyone, so the session is read here, in the browser, and a logged-out
 * visitor simply never sees it.
 */
export default function AdminEditLink() {
  const { data: session } = useSession()
  if (!session?.user?.isAdmin && !session?.user?.isModerator) return null
  return (
    <Link
      href="/admin/lern-map"
      // `dark`: it sits on the page backdrop, which is dark in both themes.
      className="dark inline-flex min-h-11 items-center border-2 border-dashed border-[var(--gg-sketch)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
    >
      Edytuj mapę
    </Link>
  )
}
