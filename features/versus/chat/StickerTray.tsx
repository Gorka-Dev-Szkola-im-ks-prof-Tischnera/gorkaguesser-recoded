import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CHAT_STICKERS, chatStickerSrc } from '@/lib/chatStickers'

/** The stickers of this account; null while they load, false when that failed. */
function useOwned(): ReadonlySet<string> | null | false {
  const [owned, setOwned] = useState<ReadonlySet<string> | null | false>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/profile/stickers', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { owned?: unknown }) => { if (alive) setOwned(new Set(Array.isArray(d.owned) ? d.owned.filter((x): x is string => typeof x === 'string') : [])) })
      .catch(() => { if (alive) setOwned(false) })
    return () => {
      alive = false
    }
  }, [])
  return owned
}

/** The stickers to send. The ones you own come first; the rest are shown grey, because a tray without them would hide that they exist. */
export function StickerTray({ onPick }: { onPick: (id: string) => void }) {
  const owned = useOwned()
  const mine = (id: string) => !!owned && owned.has(id)
  const note = owned === null ? 'Ładuję naklejki…' : owned === false ? 'Nie udało się wczytać naklejek' : owned.size ? `Twoje naklejki: ${owned.size}` : 'Nie masz jeszcze naklejek. Wpadają ze sklepu i z karnetu.'
  return (
    <div className="wp7-tray" role="group" aria-label="Naklejki">
      <div className="wp7-trayh"><small role="status">{note}</small><Link href="/shop" className="lnk">Więcej w sklepie</Link></div>
      {owned && <div className="wp7-trayg">
        {[...CHAT_STICKERS].sort((a, b) => Number(mine(b.id)) - Number(mine(a.id))).map((s) => (
          <button key={s.id} type="button" className={mine(s.id) ? '' : 'lk'} aria-disabled={!mine(s.id) || undefined} aria-label={mine(s.id) ? `Wyślij naklejkę: ${s.label}` : `${s.label}: do kupienia w sklepie`} data-sfx={mine(s.id) ? 'none' : undefined} onClick={() => mine(s.id) && onPick(s.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a small sticker from /public or a data: SVG */}
            <img src={chatStickerSrc(s.id) ?? ''} alt="" width={56} height={56} draggable={false} />
          </button>
        ))}
      </div>}
    </div>
  )
}
