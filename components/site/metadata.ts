import type { Metadata } from 'next'

/**
 * Metadata for one public page, in one call.
 *
 * Next merges metadata between segments SHALLOWLY: a page that sets
 * `openGraph: { title }` throws away the root layout's whole `openGraph`
 * object, image included, and its link preview goes out without a picture.
 * So every public page builds the full set here instead of patching one key:
 * title, description, canonical, OpenGraph and the Twitter card, all pointing
 * at the same path.
 *
 * Paths are site-relative ('/regulamin'); the root layout's `metadataBase`
 * turns them into absolute URLs.
 */

const SITE_NAME = 'GórkaGuesser'
/**
 * The picture a pasted link shows. Discord and the others keep it by its address, so a new picture needs a new file name
 * and a redirect from the old one in next.config.ts. See "Link previews" in docs/design/design-system.md.
 */
export const SHARE_IMAGE = '/opengraph/gg-og-2027.jpg'
const OG_IMAGE = {
  url: SHARE_IMAGE,
  width: 1200,
  height: 630,
  alt: 'GórkaGuesser: gra w zgadywanie miejsc w szkole',
}

export interface SitePageMeta {
  /** Bare title; the root layout appends " · GórkaGuesser". */
  title: string
  description: string
  /** Canonical path, e.g. '/regulamin'. */
  path: string
  /**
   * Use the title as-is, without the root template. For the landing page,
   * whose title already carries the brand.
   */
  absoluteTitle?: boolean
  /**
   * Flow screens (ban notice, e-mail confirmation) that a search result must
   * never point at. They still get a full card, so a pasted link unfurls.
   */
  noindex?: boolean
  /**
   * The segment ships its own `opengraph-image` file (a player card, a room
   * invite). Leave `images` out of both cards so Next can put that file in:
   * it only does so when the metadata object does not set `images` itself,
   * and the Twitter card then inherits the same picture from OpenGraph.
   */
  ownImage?: boolean
}

export function sitePageMetadata({ title, description, path, absoluteTitle, noindex, ownImage }: SitePageMeta): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${SITE_NAME}`
  const ogImages = ownImage ? {} : { images: [OG_IMAGE] }
  const twitterImages = ownImage ? {} : { images: [OG_IMAGE.url] }
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: SITE_NAME,
      ...ogImages,
      locale: 'pl_PL',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      ...twitterImages,
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  }
}
