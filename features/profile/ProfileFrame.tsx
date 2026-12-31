'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode, type UIEvent } from 'react'
import { AppDock, AppIsland } from '@/components/redesign/app/AppIsland'
import { useKeys } from '@/components/redesign/app/useKeys'
import { ProfileCover, ThemeBackground } from '@/components/redesign/ProfileCover'
import type { DockTab } from '@/components/redesign/Dock'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'
import { getProfileCover, START_COVER, themeClasses } from '@/lib/redesign/profileCovers'

/** The player's own picture in place of the 3D cover. */
export interface OwnCover {
  url: string
  /** all of it on a blurred copy, instead of filling the box */
  whole: boolean
  /** 0 to 100 from the top: which part of a filled picture is in view */
  y: number
}

/**
 * The frame of a profile. The theme colours everything: the wall, the paper, the cover. On a phone the paper scrolls over the cover,
 * on a computer the cover folds away once you read on and comes back at the top.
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
  const { phone, safe } = useLayout()
  const [scrolled, setScrolled] = useState(false)
  const [fold, setFold] = useState(false)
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
  const picture = (
    <ProfileCover
      key={theme}
      theme={theme}
      image={cover?.url}
      whole={cover?.whole}
      y={cover?.y}
      height={phone ? 212 : 266}
      style={phone ? { top: 50 } : { height: 336 }}
    />
  )
  const onFold = (e: UIEvent<HTMLElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
    if (!fold && scrollTop > 24 && scrollHeight - clientHeight > 200) setFold(true)
    else if (fold && scrollTop < 3) setFold(false)
  }

  return (
    <Screen
      cls={`p-me wp6-me ${themeClasses(theme)} ${fold && !phone ? 'fold' : ''}`}
      tint="me"
      wall={themed ? false : undefined}
      behind={<ThemeBackground key={theme} theme={theme} />}
      overlay={overlay}
    >
      {phone ? (
        <>
          {picture}
          <main id="tresc" tabIndex={-1} className="scroller" style={{ top: -safe.top, bottom: -safe.bottom }} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 180)}>
            <div style={{ height: safe.top + 236 }} />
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
          {picture}
          <AppIsland />
          <AppDock active={active} />
          <div style={{ position: 'absolute', left: 'max(168px, calc(50% - 506px))', right: 'max(34px, calc(50% - 640px))', top: 98, bottom: 20 }}>
            <section className="idh" aria-label="Gracz">{head}</section>
            <div className="pane ppane">
              <i className="pe" /><i className="pd" />
              <div className="pin" style={{ position: 'absolute', inset: '44px 0 0 0', display: 'flex', gap: 4 }}>
                <main id="tresc" tabIndex={-1} className="dscroll" style={{ flex: 1, minWidth: 0, padding: '0 0 26px' }} onScroll={onFold}>{children}</main>
                {aside}
              </div>
            </div>
          </div>
        </>
      )}
    </Screen>
  )
}
