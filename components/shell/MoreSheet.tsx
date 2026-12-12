'use client'

import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { cn } from '@/lib/utils'
import { ggIcon } from '@/lib/ggAssets'
import ShellSheet from './ShellSheet'
import { MORE_GROUPS, canSee, type Viewer } from './navItems'
import { closeShellSheet, openShellSheet, useOpenShellSheet } from './shellStore'

/* eslint-disable @next/next/no-img-element -- fixed-size icon art from /public */

/** Alternating tilts, so a grid of stickers does not read as a spreadsheet. */
const TILTS = ['-rotate-1', 'rotate-[0.8deg]', '-rotate-[0.5deg]', 'rotate-1', '-rotate-[1.2deg]', 'rotate-[0.4deg]']

/**
 * "Więcej": every route that does not have a dock slot, as a sheet of
 * stickers. Admin, moderation, klasy, referrals, earn, submit-location,
 * the Discord link page and the legal pages all live here, filtered by who
 * is looking (see `canSee` in navItems.ts).
 */
export default function MoreSheet({ viewer }: { viewer: Viewer }) {
  const open = useOpenShellSheet() === 'more'

  return (
    <ShellSheet open={open} onClose={closeShellSheet} title="Więcej" accent="var(--gg-pink)">
      <div className="flex flex-wrap gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-4 pb-4 pt-3">
        <button
          type="button"
          onClick={() => openShellSheet('settings')}
          className="gg-press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] px-3.5 font-ui text-[14px] font-bold uppercase tracking-[0.5px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] -rotate-1"
        >
          <img src={ggIcon('ui', 'gear')} alt="" aria-hidden draggable={false} className="w-6" />
          Ustawienia
        </button>
        {viewer.isAuthenticated ? (
          <button
            type="button"
            onClick={() => {
              closeShellSheet()
              void signOut({ callbackUrl: '/login' })
            }}
            className="gg-press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[4px] border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-3.5 font-ui text-[14px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] rotate-1"
          >
            Wyloguj
          </button>
        ) : (
          <Link
            href="/login"
            onClick={closeShellSheet}
            className="gg-press inline-flex min-h-11 items-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 font-ui text-[14px] font-bold uppercase tracking-[0.5px] text-white no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] rotate-1"
          >
            <img src={ggIcon('object', 'key')} alt="" aria-hidden draggable={false} className="w-6" />
            Zaloguj szkolnym kontem
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-4 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:pb-5">
        {MORE_GROUPS.map((group) => {
          const links = group.links.filter((l) => canSee(l.audience, viewer))
          if (links.length === 0) return null
          return (
            <section key={group.title}>
              <h3 className="gg-meta m-0 mb-2 text-[11px]">{group.title}</h3>
              <ul className="m-0 grid list-none grid-cols-3 gap-2.5 p-0 sm:grid-cols-4">
                {links.map((link, i) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={closeShellSheet}
                      className={cn(
                        'gg-more-tile gg-press flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-[4px] border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1.5 py-2 text-center no-underline shadow-[2px_3px_0_var(--gg-shadow)]',
                        TILTS[i % TILTS.length],
                      )}
                    >
                      <img
                        src={link.icon}
                        alt=""
                        aria-hidden
                        draggable={false}
                        className={cn('w-8', link.lineArt && 'gg-inkart')}
                      />
                      <span className="font-ui text-[12px] font-bold leading-tight text-[var(--gg-ink)]">{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </ShellSheet>
  )
}
