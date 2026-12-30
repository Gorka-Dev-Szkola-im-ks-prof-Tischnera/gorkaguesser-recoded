'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AppPage } from '@/components/redesign/app/AppPage'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { ClassLook } from './ClassLook'
import { useClass, useClasses } from './useClasses'

const addressOf = (c: { slug: string }) => `/klasy/${encodeURIComponent(c.slug)}`

/** /klasy/<slug>: one class on a page of its own, for a link from a profile or from a friend. */
export function ClassScreen({ slug, name }: { slug: string; /** null when there is no such class */ name: string | null }) {
  const router = useRouter()
  const { data, failed, load } = useClasses()
  const { detail, missing, failed: noDetail, reload } = useClass(name ? slug : null)
  const clans = data?.clans ?? []
  const at = clans.findIndex((c) => c.slug === slug)
  const [before, after] = at < 0 || clans.length < 2 ? [] : [clans.at(at - 1), clans[(at + 1) % clans.length]]
  useKeys({ ArrowLeft: before && (() => router.replace(addressOf(before))), ArrowRight: after && (() => router.replace(addressOf(after))) })

  const gone = missing || !name
  return (
    <AppPage name={gone ? 'Klasa' : `Klasa ${name}`} title={gone ? 'KLASA' : name.length > 4 ? name.toUpperCase() : `KLASA ${name.toUpperCase()}`} icon="ic-fist" look="friends" max={[66, 96]} tape="Cała klasa gra na jedno konto" back="/klasy">
      <div className="wp9-classpage">
        <Link href="/klasy" className="lnk lt">‹ Wszystkie klasy</Link>
        {gone ? (
          <div className="empty"><b>Nie ma takiej klasy</b><p>Mogła dostać inną nazwę albo przejść do archiwum.</p><BtnLink tone="y" href="/klasy">Zobacz wszystkie</BtnLink></div>
        ) : data && (at >= 0 || detail) ? (
          <div className="rww"><div className="wp9-class">
            <ClassLook
              row={clans[at] ?? null} detail={detail} failed={noDetail} classes={data}
              onJoined={async () => {
                await Promise.all([load(), reload()])
                router.push('/klasy')
              }}
              nav={before && after && <div className="kpvn"><Link href={addressOf(before)} replace aria-label={`Poprzednia klasa: ${before.name}`} data-sfx="tab">‹</Link><Link href={addressOf(after)} replace aria-label={`Następna klasa: ${after.name}`} data-sfx="tab">›</Link></div>}
            />
          </div></div>
        ) : failed ? (
          <div className="empty" role="alert"><b>Klasa się nie wczytała</b><p>Sprawdź internet i spróbuj jeszcze raz.</p><Btn tone="y" onClick={() => void Promise.all([load(), reload()])}>Spróbuj ponownie</Btn></div>
        ) : (
          <div className="empty" role="status"><span aria-hidden className="gspin" /><p>Zaglądam do klasy…</p></div>
        )}
      </div>
    </AppPage>
  )
}
