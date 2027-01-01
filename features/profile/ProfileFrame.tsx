'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode, type UIEvent } from 'react'
import { AppDock, AppIsland } from '@/components/redesign/app/AppIsland'
import { useKeys } from '@/components/redesign/app/useKeys'
import { CoverPhoto, PHOTO_RATIO_PHONE, ProfileCover, ThemeBackground } from '@/components/redesign/ProfileCover'
import type { DockTab } from '@/components/redesign/Dock'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'
import { getProfileCover, START_COVER, themeClasses } from '@/lib/redesign/profileCovers'

/** Where a phone's page starts, behind the bar on top: nothing may show above the bar when it slides up. */
const UNDER = 44
/** How far from the top the picture hangs. */
const PHOTO_TOP = { phone: 84, desk: 110 }

/** The player's own picture in place of the 3D cover. */
export interface OwnCover {
  url: string
  /** all of it on a blurred copy, instead of filling the box */
  whole: boolean
  /** 0 to 100 from the top: which part of a filled picture is in view */
  y: number
}

/**
 * The frame of a profile. The theme colours everything: the wall, the paper, the cover. The cover, who it is and the paper are one long
 * page that slides under the bar on top, wherever the mouse is. The 3D cover goes from edge to edge, a picture of one's own hangs on the wall.
 */
export function ProfileFrame({
  theme,
  cover,
  head,
  aside,
  active,
  back,
  overlay,
  children,
}: {
  /** ShopItem.name of the equipped theme */
  theme: string | null
  cover?: OwnCover | null
  /** who it is: avatar, name, badges */
  head: ReactNode
  /** computer only: the description and the shelf, on their own sheet */
  aside?: ReactNode
  active?: DockTab
  /** where Escape goes when nothing is open */
  back: string
  overlay?: ReactNode
  children: ReactNode
}) {
  const router = useRouter()
  const { phone, safe, width } = useLayout()
  const [scrolled, setScrolled] = useState(false)
  useKeys({
    Escape: () => {
      // first what is open on the page (a pocket, the menu behind the dots): the button that opened it closes it
      const opener = document.querySelector<HTMLElement>('.wp6-me [data-escape]')
      if (!opener) return router.push(back)
      opener.click()
      opener.focus()
    },
  })

  const themed = getProfileCover(theme) !== START_COVER
  const photo = cover && <CoverPhoto src={cover.url} whole={cover.whole} y={cover.y} phone={phone} />
  // Where the paper begins, from the top of the screen. On a phone it covers the last 14 px of the picture, which has 12 px beside it and a 5 px edge.
  const paper = phone
    ? cover ? PHOTO_TOP.phone + (width - 34) / PHOTO_RATIO_PHONE + 10 - 14 : 236
    : 314
  const onScroll = (e: UIEvent<HTMLElement>) => setScrolled(e.currentTarget.scrollTop > (phone ? paper - 56 : 40))

  return (
    <Screen
      cls={`p-me wp6-me ${themeClasses(theme)}`}
      tint="me"
      wall={themed ? false : undefined}
      behind={<ThemeBackground key={theme} theme={theme} />}
      overlay={overlay}
    >
      {phone ? (
        <>
          <main id="tresc" tabIndex={-1} className="scroller wp6-page" style={{ top: UNDER, bottom: -safe.bottom }} onScroll={onScroll}>
            {photo ? <div style={{ padding: `${PHOTO_TOP.phone - UNDER}px 12px 0`, height: paper - PHOTO_TOP.phone }}>{photo}</div> : (
              <>
                <ProfileCover key={theme} theme={theme} height={212} style={{ top: 50 - UNDER }} />
                <div style={{ height: paper - UNDER }} />
              </>
            )}
            <div className="pane">
              <i className="pe" /><i className="pd" />
              <div className="pin" style={{ marginBottom: safe.bottom }}>
                <div className="idb">{head}</div>
                {children}
              </div>
            </div>
          </main>
          {scrolled && <div aria-hidden className="curtain" style={{ top: -safe.top, height: safe.top + 72 }} />}
          <AppIsland />
          <AppDock active={active} />
        </>
      ) : (
        <>
          <AppIsland />
          <AppDock active={active} />
          <main id="tresc" tabIndex={-1} className={`scroller wp6-page ${cover || scrolled ? 'under' : ''}`} onScroll={onScroll}>
            {!photo && <ProfileCover key={theme} theme={theme} height={266} style={{ height: 336 }} />}
            <div className={`wp6-col ${photo ? 'own' : ''}`} style={photo ? { paddingTop: PHOTO_TOP.desk } : undefined}>
              {photo}
              <section className="idh" aria-label="Gracz">{head}</section>
              <div className="pane ppane">
                <i className="pe" /><i className="pd" />
                <div className="pin">
                  <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
                  {aside}
                </div>
              </div>
            </div>
          </main>
        </>
      )}
    </Screen>
  )
}
