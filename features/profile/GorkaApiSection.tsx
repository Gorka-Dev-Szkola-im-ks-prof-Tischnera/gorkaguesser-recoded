'use client'

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGButton, GGIcon, GGMeta, GGSurface } from '@/components/gg'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import type { GorkaApiLinkView } from '@/lib/gorkaapi/types'
import type { Profile } from './types'

/* The same dashed header the account rows next door use. Repeated rather than
   shared because the two files are the only places it appears. */
const DISCLOSURE =
  'flex w-full cursor-pointer items-center gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-3.5 text-left transition-colors duration-150 hover:border-[var(--gg-pink)]'

const NO_PASSWORD_HINT = 'Najpierw ustaw hasło, żeby nie stracić dostępu do konta.'

/**
 * Attaching a school GorkaAPI identity to an account that already exists.
 *
 * This is the other half of the "masz już konto z tym adresem e-mail" dead end
 * on the login screen: the flow never links two accounts by matching e-mail on
 * its own, so the only way to merge them is for the signed-in player to say so
 * here.
 */
export function GorkaApiSection({
  profile,
  setProfile,
  cardStyle,
}: {
  profile: Profile
  setProfile: Dispatch<SetStateAction<Profile | null>>
  cardStyle: React.CSSProperties | undefined
}) {
  const [open, setOpen] = useState(false)
  const [unlinking, setUnlinking] = useState(false)

  const gorkaApi = useGorkaApiPopup({
    intent: 'link',
    returnTo: '/profile',
    onResult: (result) => {
      if (result.status !== 'ok') {
        toast.error(gorkaApiErrorMessage(result.code))
        return
      }
      toast.success('Konto GorkaAPI połączone!')
      void refreshLink()
    },
  })

  // The profile page fetches everything once on mount, so the freshly linked
  // identity has to be pulled in on its own rather than waiting for a reload.
  async function refreshLink() {
    const res = await fetch('/api/profile/gorkaapi')
    if (!res.ok) return
    const view = (await res.json()) as { enabled: boolean; link: GorkaApiLinkView | null }
    setProfile((p) => (p ? { ...p, gorkaApi: view } : p))
  }

  // The full-page fallback (a blocked popup) drops the failure in the query
  // string. `useSearchParams` would need a Suspense boundary this page does not
  // have, and the entry is dropped from history so a reload does not repeat the
  // toast.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('gorkaapi')
    if (!code) return
    setOpen(true)
    toast.error(gorkaApiErrorMessage(code))
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  async function handleUnlink() {
    if (!confirm('Odłączyć konto GorkaAPI? Od tej pory zalogujesz się tylko nazwą i hasłem.')) return
    setUnlinking(true)
    try {
      const res = await fetch('/api/profile/gorkaapi', { method: 'DELETE' })
      if (res.ok) {
        toast.success('Konto GorkaAPI odłączone')
        setProfile((p) => (p ? { ...p, gorkaApi: { ...p.gorkaApi, link: null } } : p))
        return
      }
      const body = (await res.json().catch(() => ({}))) as { code?: string; error?: string }
      // 409 is the one answer the player can act on, and the invitation to set
      // a password is worth more than the route's own wording. Everything else
      // already comes back with Polish copy, same as the rows next door.
      if (body.code === 'no_password') {
        toast.error(NO_PASSWORD_HINT)
        return
      }
      toast.error(body.error ?? gorkaApiErrorMessage(body.code))
    } finally {
      setUnlinking(false)
    }
  }

  if (!profile.gorkaApi.enabled) return null

  const link = profile.gorkaApi.link

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={DISCLOSURE}
        style={cardStyle}
      >
        <GGIcon group="object" name="backpack" size={24} />
        <span className="flex-1 font-ui text-sm font-bold text-[var(--gg-ink)]">
          Migruj do GorkaAPI{' '}
          {link && (
            <span className="font-mono text-[10px] font-normal text-[var(--gg-lime)]">
              (połączone)
            </span>
          )}
        </span>
        <span className="font-mono text-[13px] text-[var(--gg-meta)]">{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <GGSurface style={cardStyle} className="p-4">
          {link ? (
            <div className="flex flex-col gap-3">
              <GGMeta>POŁĄCZONE KONTO SZKOLNE</GGMeta>
              <p className="m-0 font-ui text-sm text-[var(--gg-ink)]">
                @{link.username}
                {link.class && ` · klasa ${link.class}`} · połączono{' '}
                {new Date(link.linkedAt).toLocaleDateString('pl-PL')}
              </p>
              {!profile.hasPassword && (
                <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">{NO_PASSWORD_HINT}</p>
              )}
              <GGButton
                type="button"
                variant="quiet"
                size="sm"
                onClick={handleUnlink}
                disabled={unlinking || !profile.hasPassword}
                className="self-start text-sm"
              >
                {unlinking && <Loader2 className="h-4 w-4 animate-spin" />}
                Odłącz
              </GGButton>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="m-0 font-ui text-[13px] leading-[1.5] text-[var(--gg-muted)]">
                Połącz to konto ze swoim kontem szkolnym, a następnym razem zalogujesz się jednym
                kliknięciem, bez wpisywania hasła.
              </p>
              <p className="m-0 font-ui text-[13px] leading-[1.5] text-[var(--gg-muted)]">
                Twoje postępy, monety i przedmioty zostają tam, gdzie są. Zawsze możesz odłączyć
                konto z powrotem.
              </p>
              {gorkaApi.pending ? (
                <div className="flex flex-wrap items-center gap-3">
                  <GGButton type="button" variant="quiet" size="sm" disabled className="text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Czekam na GorkaAPI…
                  </GGButton>
                  <GGButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={gorkaApi.cancel}
                    className="font-mono tracking-[1px]"
                  >
                    Anuluj
                  </GGButton>
                </div>
              ) : (
                /* Straight on the handler: the popup is opened synchronously,
                   and an await before it would get the window blocked. */
                <GGButton
                  type="button"
                  size="sm"
                  onClick={gorkaApi.start}
                  className="self-start text-sm"
                >
                  Połącz z GorkaAPI
                </GGButton>
              )}
            </div>
          )}
        </GGSurface>
      )}
    </>
  )
}
