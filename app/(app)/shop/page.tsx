import { sitePageMetadata } from '@/components/site/metadata'
import { ShopScreen } from '@/features/shop/ShopScreen'
import type { ShopData } from '@/features/shop/types'
import { CHAT_STICKERS_LIVE } from '@/lib/chatStickers'
import { coinOffer } from '@/lib/gorkaCoin'
import { monthInfo } from '@/lib/monthly'
import { prisma } from '@/lib/prisma'
import { loadShell } from '@/lib/shell'
import { buildShopListing } from '@/lib/shopListing'

/** Guests can look at everything here (PUBLIC_EXACT in proxy.ts), and it is in the sitemap. */
export const metadata = sitePageMetadata({
  title: 'Sklep',
  description:
    `Sklep GórkaGuesser: ramki awatara, tagi, style nicku, czcionki, motywy profilu, pinezki${CHAT_STICKERS_LIVE ? ', naklejki' : ''} i zestawy za monety i gemy zdobyte w grze. Przymierz przed zakupem. Oferta zmienia się codziennie.`,
  path: '/shop',
})

/** The shelves, or null when they could not be read: the page then says so and offers to try again. */
async function readListing(userId: number | null): Promise<ShopData | null> {
  try {
    const listing = await buildShopListing(userId)
    // the same JSON as GET /api/shop sends: dates as text
    return listing ? (JSON.parse(JSON.stringify(listing)) as ShopData) : null
  } catch (err) {
    console.error('[shop] listing', err)
    return null
  }
}

const readWishes = (userId: number) =>
  prisma.wishlistItem.findMany({ where: { userId }, select: { itemId: true } }).then(
    (rows) => rows.map((row) => row.itemId),
    () => [],
  )

/** The real coin. Without it the shop is only shorter, so a failure is logged and nothing more. */
async function readCoin(userId: number | null) {
  try {
    const coin = await coinOffer(userId)
    // Where else one can get it is only asked when the shop has none.
    return { coin, prize: coin.state === 'out' && (await monthInfo()).prize }
  } catch (err) {
    console.error('[shop] coin', err instanceof Error ? err.message : err)
    return { coin: null, prize: false }
  }
}

export default async function ShopPage() {
  const { player, seed } = await loadShell()
  const id = player?.id ?? null
  const [listing, wishes, coin] = await Promise.all([readListing(id), id ? readWishes(id) : [], readCoin(id)])
  return <ShopScreen listing={listing} wishes={wishes} {...coin} now={seed.serverNow} />
}
