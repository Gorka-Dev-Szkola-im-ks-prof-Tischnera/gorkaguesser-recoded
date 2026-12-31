'use client'

import Link from 'next/link'
import { PlayerName } from '@/components/player/PlayerName'
import { Btn, BtnLink, Section } from '@/components/redesign/ui'
import { Face } from '@/features/people/Face'
import { accept, decline } from '@/features/people/friends/deeds'
import { useFriends } from '@/features/people/friends/useFriends'
import { nick, profileOf } from '@/features/people/Person'
import { count } from '@/features/people/words'
import type { PlayerCard } from '@/lib/playerCosmetics'
import { PRESENCE_LABELS, type VisibleStatus } from '@/lib/socket/realtimeContract'

/** The rest is on /znajomi. */
const SHOWN = 8

/** A row of people as stickers, each a link to their profile, with what they do in words when that is known. */
export function Crew({ people }: { people: { who: PlayerCard; status?: VisibleStatus }[] }) {
  return (
    <ul className="wp6-crew">
      {people.map(({ who, status }) => (
        <li key={who.id}>
          <Link href={profileOf(who)}>
            <Face who={who} size={54} status={status} />
            <PlayerName name={nick(who)} nameEffect={who.cosmetics.nameEffect} fontName={who.cosmetics.fontName} />
            <small>{status ? PRESENCE_LABELS[status] : `LVL ${who.level}`}</small>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Your own profile: requests to answer, then the friends who are around. */
export function Friends() {
  const { ready, failed, load, crew, incoming } = useFriends()
  return (
    <section aria-label="Znajomi">
      <Section name="Znajomi" note={crew.length ? count(crew.length, 'osoba', 'osoby', 'osób') : undefined} />
      {incoming.length > 0 && (
        <div className="flist">
          {incoming.map((who) => (
            <div key={who.id} className="rww">
              <div className="rw">
                <Face who={who} />
                <div className="gg-grow"><b className="cut1" style={{ display: 'block' }}>{nick(who)}</b><small>Zaprasza Cię</small></div>
                <div className="acts">
                  <Btn tone="l" small data-sfx="none" aria-label={`Przyjmij zaproszenie od ${nick(who)}`} onClick={() => void accept(who).then((ok) => (ok ? load() : undefined))}>Przyjmij</Btn>
                  <Btn tone="c" small className="wp6-ink" data-sfx="none" aria-label={`Odrzuć zaproszenie od ${nick(who)}`} onClick={() => decline(who, load)}>Odrzuć</Btn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {crew.length > 0 && <Crew people={crew.slice(0, SHOWN).map((m) => ({ who: m.friend, status: m.status }))} />}
      {ready && crew.length === 0 && incoming.length === 0 && <p className="wp6-none wp6-in">Zero znajomych. Dodaj kogoś z klasy, a zobaczysz, kiedy gra.</p>}
      {failed && <p className="wp6-none wp6-in">Nie udało się wczytać znajomych. <button type="button" className="lnk" onClick={() => void load()}>Spróbuj ponownie</button></p>}
      {ready && (
        <p className="wp6-foot">
          {crew.length > 0
            ? <BtnLink tone="c" small href="/znajomi">{crew.length > SHOWN ? `Wszyscy: ${crew.length}` : 'Cała ekipa'}</BtnLink>
            : <BtnLink tone="l" small href="/znajomi?tab=sugestie">Znajdź znajomych</BtnLink>}
        </p>
      )}
    </section>
  )
}
