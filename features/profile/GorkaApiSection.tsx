'use client'

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGButton, GGIcon, GGSurface } from '@/components/gg'
import { GorkaApiButton } from '@/features/auth/gorkaapi/GorkaApiButton'
import { LinkGorkaApiBanner } from '@/features/auth/LinkGorkaApiBanner'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import type { GorkaApiPopupResult } from '@/features/auth/gorkaapi/openGorkaApiPopup'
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
 * This is the other half of the `email_taken` dead end on the login screen
 * ("ten szkolny mail ma już konto"): the flow never links two accounts by
 * matching e-mail on its own, so the only way to merge them is for the
 * signed-in player to say so here. The "Połącz z GorkaAPI" banner on top
 * (features/auth/LinkGorkaApiBanner.tsx) is the same action, louder, for an
 * account that is not linked yet.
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
  // Opens itself when the full-page flow came back here with a failure. The
  // profile renders this section only once its data has loaded, on the client,
  // so reading the address during the first render is safe.
  const [open, setOpen] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('gorkaapi'),
  )
  const [unlinking, setUnlinking] = useState(false)

  // The profile page fetches everything once on mount, so the freshly linked
  // identity has to be pulled in on its own rather than waiting for a reload.
  const refreshLink = useCallback(async () => {
    const res = await fetch('/api/profile/gorkaapi')
    if (!res.ok) return
    const view = (await res.json()) as { enabled: boolean; link: GorkaApiLinkView | null }
    setProfile((p) => (p ? { ...p, gorkaApi: view } : p))
  }, [setProfile])

  const onGorkaApiResult = useCallback(
    (result: GorkaApiPopupResult) => {
      if (result.status !== 'ok') {
        toast.error(gorkaApiErrorMessage(result.code))
        return
      }
      toast.success('Konto GorkaAPI połączone!')
      void refreshLink()
    },
    [refreshLink],
  )

  // The full-page fallback (a blocked popup) drops the failure in the query
  // string. `useSearchParams` would need a Suspense boundary this page does not
  // have, and the entry is dropped from history so a reload does not repeat the
  // toast.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('gorkaapi')
    if (!code) return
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
      {/* The loud version of the row below, for an account that is not linked
          yet. It hides itself once linked or for a week after "Nie teraz";
          the row stays either way. */}
      {!link && (
        <LinkGorkaApiBanner
          linked={false}
          enabled={profile.gorkaApi.enabled}
          returnTo="/profile"
          onLinked={() => void refreshLink()}
        />
      )}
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
            <span className="font-mono text-[11px] font-normal text-[var(--gg-lime)]">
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
              <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                Połączone konto szkolne
              </span>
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
                className="min-h-11 self-start text-sm"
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
              <div className="self-start">
                <GorkaApiButton
                  intent="link"
                  returnTo="/profile"
                  onResult={onGorkaApiResult}
                  label="Połącz z GorkaAPI"
                />
              </div>
            </div>
          )}
        </GGSurface>
      )}
    </>
  )
}
