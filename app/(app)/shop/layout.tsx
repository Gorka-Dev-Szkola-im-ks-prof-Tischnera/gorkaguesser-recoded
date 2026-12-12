import { sitePageMetadata } from '@/components/site/metadata'
import { CHAT_STICKERS_LIVE } from '@/lib/chatStickers'
import { auth } from '@/lib/auth'
import { buildShopListing } from '@/lib/shopListing'
import { ShopSeedProvider } from '@/features/shop/ShopSeed'
import type { ShopData } from '@/features/shop/types'

/* The shop page is a client component, so its metadata lives here. Guests
   can browse it (PUBLIC_EXACT in proxy.ts) and it is in the sitemap. */
export const metadata = sitePageMetadata({
  title: 'Sklep',
  description:
    `Sklep GórkaGuesser: ramki awatara, tagi, style nicku, czcionki, motywy profilu, pinezki${CHAT_STICKERS_LIVE ? ', naklejki' : ''} i zestawy za monety i gemy zdobyte w grze. Przymierz przed zakupem. Oferta zmienia się codziennie.`,
  path: '/shop',
})

/**
 * A guest (and a crawler) gets the shelf in the first HTML: the listing is
 * built here, the same call GET /api/shop makes, and handed to the client
 * page as its first data. A signed-in player's listing depends on what they
 * own, so it is still fetched in the browser. A failure here only means the
 * page starts from its skeleton, as before.
 */
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  let seed: ShopData | null = null
  if (!session) {
    try {
      const listing = await buildShopListing(null)
      // The JSON round trip gives the client exactly what /api/shop sends
      // (dates as ISO strings).
      seed = listing ? (JSON.parse(JSON.stringify(listing)) as ShopData) : null
    } catch (err) {
      console.error('[shop layout] listing', err)
    }
  }
  return <ShopSeedProvider seed={seed}>{children}</ShopSeedProvider>
}
