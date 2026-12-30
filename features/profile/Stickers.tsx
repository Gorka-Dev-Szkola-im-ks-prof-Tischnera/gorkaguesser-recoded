import { ThingArt } from '@/components/ItemArt'
import { CHAT_STICKERS_LIVE, STICKER_CATEGORY } from '@/lib/chatStickers'
import type { OwnItem } from '@/lib/profileSocialTypes'
import { seasonNote } from './pockets'

/** The stickers somebody owns. They are not worn: they are sent in the chat. */
export function Stickers({ inventory }: { inventory: OwnItem[] }) {
  const rows = inventory.filter((row) => row.item.category === STICKER_CATEGORY)
  if (rows.length === 0) return null
  return (
    <div className="wp6-stk">
      <small className="usk">Naklejki: {rows.length}</small>
      <p className="wp6-none">{CHAT_STICKERS_LIVE ? 'Wysyłasz je na czacie, a tu masz całą kolekcję.' : 'Wysyłanie ich na czacie ruszy wkrótce, a tu masz całą kolekcję.'}</p>
      <ul>
        {rows.map(({ itemId, item }) => {
          const note = seasonNote(item, true)
          return <li key={itemId}><ThingArt item={item} /><span>{item.name}</span>{note && <small>{note}</small>}</li>
        })}
      </ul>
    </div>
  )
}
