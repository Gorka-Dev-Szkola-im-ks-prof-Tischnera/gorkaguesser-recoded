import type { Metadata } from 'next'
import ConnectionsTool from './ConnectionsTool'

/**
 * /admin/lern-map/polaczenia: the walk graph editor ("Połączenia"). A
 * sibling of the area editor rather than a mode inside it, so it can be
 * linked to directly and the 500-line area editor stays as it was. Gated by
 * ADMIN_PATHS in proxy.ts like the rest of /admin; the API it calls accepts
 * admins and moderators.
 */
export const metadata: Metadata = {
  title: 'Połączenia panoram',
  robots: { index: false, follow: false },
}

export default function PanoramaLinksPage() {
  return <ConnectionsTool />
}
