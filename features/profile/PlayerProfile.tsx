'use client'

import { notFound } from 'next/navigation'
import { useState } from 'react'
import AdSlot from '@/components/ads/AdSlot'
import { BadgeShelf } from '@/components/badges'
import { usePlayer } from '@/components/redesign/app/player'
import { Section } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { GiftFlowModal } from '@/features/loot'
import { nick } from '@/features/people/Person'
import { count, NOW } from '@/features/people/words'
import type { ProfileRelation, ProfileSocial, ProfileWish, PublicProfileAnswer } from '@/lib/profileSocialTypes'
import { Bio } from './Bio'
import { BotRating } from './BotRating'
import { Collection } from './Collection'
import { Contacts } from './Contacts'
import { lastSeenLabel } from './friendApi'
import { Crew } from './Friends'
import { PersonHead, since, type Person } from './PersonHead'
import { PlayerActions } from './PlayerActions'
import { ProfileFrame, type OwnCover } from './ProfileFrame'
import { ReportSheet } from './ReportSheet'
import { Shelf } from './Shelf'
import { StaffSheet } from './StaffSheet'
import { Stats } from './Stats'
import { GiftSheet, TheirWishes } from './TheirWishes'
import { usePresenceOf, useTheirProfile } from './useTheirProfile'
import { Failed, Waiting } from './Waiting'
import { WornThings } from './WornThings'

/** What the server puts into the first HTML: whose profile this is, in the colours of its theme. */
export interface ProfileSeed extends Person {
  createdAt: string
  cover: OwnCover | null
}

const OFFLINE: ProfileSocial['presence'] = { status: 'offline', room: null }
const NO_BIO = 'Ten gracz nic o sobie nie napisał.'
const DOT = { game: 'busy', lobby: 'wait', online: 'on' } as const

/** The tape next to the name: what they do right now, or when they were here last. Null for a guest and for whoever does not show it. */
function tapeOf({ status }: ProfileSocial['presence'], lastSeenAt: string | null): { text: string; look: string } | null {
  if (status !== 'offline') return { text: NOW[status], look: `pres ${DOT[status]}` }
  const last = lastSeenLabel(lastSeenAt)
  return last ? { text: last === 'dawno' ? 'Dawno offline' : `Ostatnio: ${last}`, look: 'pres off' } : null
}

/** Somebody else's profile. Who it is comes from the server, the rest from GET /api/users/[username]. */
export function PlayerProfile({ username, seed }: { username: string; seed: ProfileSeed | null }) {
  const { phone } = useLayout()
  const player = usePlayer()
  const { who, setWho, load, error, missing } = useTheirProfile(username)
  const presence = usePresenceOf(who?.id ?? 0, who?.social.presence ?? OFFLINE, Boolean(player && who))
  const [open, setOpen] = useState<'gift' | 'report' | 'staff' | null>(null)
  const [wish, setWish] = useState<ProfileWish | null>(null)
  if (missing) notFound()

  const person: Person | null = who ? { ...who, schoolClass: who.social.schoolClass } : seed
  const cover = who ? (who.bannerUrl ? { url: who.bannerUrl, whole: who.bannerBlurBg, y: who.bannerY } : null) : seed?.cover
  const createdAt = who?.createdAt ?? seed?.createdAt
  const joined = createdAt && `@${username} · w grze od ${since(createdAt)}`
  const tape = who && tapeOf(presence, who.social.lastSeenAt)
  const name = person ? nick({ displayName: person.displayName ?? '', username }) : username
  const close = () => setOpen(null)
  const change = (part: Partial<PublicProfileAnswer>) => setWho((w) => w && { ...w, ...part })
  const setRelation = (relation: ProfileRelation) => setWho((w) => w && { ...w, social: { ...w.social, relation } })
  // The server refuses the same (canModerateTarget in lib/adminAuth.ts).
  const mayJudge = Boolean(player && who && !who.isAdmin && (player.isAdmin || (player.isModerator && !who.isModerator)))

  const about = who && (
    <>
      <Bio text={who.bio} look={who.bioStyle} facts={who.bioFacts} empty={NO_BIO} />
      {tape && <p className="wp6-since">{joined}</p>}
      <Contacts instagram={who.instagram} discord={who.discord} />
    </>
  )
  const shelf = who && who.social.showcase.length > 0 ? who.social.showcase : null

  return (
    <ProfileFrame
      theme={person?.cosmetics.themeName ?? null}
      cover={cover}
      back="/leaderboard"
      head={person ? <PersonHead who={person} line={tape ? tape.text : joined} lineClass={tape?.look} /> : <h1 className="sr-only">{username}</h1>}
      aside={who && (
        <aside className="aside wp6-aside" aria-label="O graczu">
          <span aria-hidden className="stks wp6-asidet"><span className="tp" style={{ fontSize: 14, padding: '6px 14px 3px' }}>O graczu</span></span>
          <div className="card2">
            {about}
            {shelf && <><h2 style={{ marginTop: 4 }}>Gablota</h2><Shelf entries={shelf} me={who} onPaper /></>}
          </div>
        </aside>
      )}
      overlay={who && (
        <>
          {open === 'gift' && <GiftSheet who={who} name={name} onClose={close} onGive={(w) => { close(); setWish(w) }} />}
          {open === 'report' && <ReportSheet id={who.id} name={name} onClose={close} />}
          {open === 'staff' && player && <StaffSheet who={who} byAdmin={player.isAdmin} onDone={() => void load()} onClose={close} />}
          {wish && (
            <GiftFlowModal
              item={wish}
              recipient={{ ...who, displayName: name, wishlisted: true, giftable: wish.giftable, blockReason: wish.blockReason, blockBadge: wish.blockBadge }}
              onClose={() => setWish(null)}
              onGifted={(gift) => change({ wishlist: who.wishlist.filter((w) => w.id !== gift.item.id) })}
            />
          )}
        </>
      )}
    >
      {!who && (error ? <Failed text={error} onRetry={() => void load()} /> : <Waiting name="Wczytuję profil" />)}
      {who && (
        <>
          <div className={phone ? 'stick' : undefined}>
            <PlayerActions who={who} presence={presence} onRelation={setRelation} onReload={load} onGift={() => setOpen('gift')} onReport={() => setOpen('report')} onStaff={mayJudge ? () => setOpen('staff') : undefined} />
          </div>
          {phone && <section aria-label="O graczu"><Section name="O graczu" />{about}</section>}
          <Stats who={who} />
          <AdSlot placement="publicProfile" hasContent />
          <WornThings who={who} />
          {phone && shelf && <section aria-label="Gablota"><Section name="Gablota" note="Trzy rzeczy, którymi się chwali" /><Shelf entries={shelf} me={who} /></section>}
          {who.social.badges.length > 0 && <section aria-label="Odznaki"><Section name="Odznaki" note={count(who.social.badges.length, 'odznaka', 'odznaki', 'odznak')} /><BadgeShelf badges={who.social.badges} /></section>}
          <BotRating who={who} />
          <Mutual people={who.social.mutual} />
          <Collection who={who} />
          <TheirWishes who={who} onGive={setWish} />
        </>
      )}
    </ProfileFrame>
  )
}

/** Friends you share. The server sends a handful of them and says how many there are. */
function Mutual({ people }: { people: ProfileSocial['mutual'] }) {
  if (!people || people.count === 0) return null
  const rest = people.count - people.players.length
  return (
    <section aria-label="Wspólni znajomi">
      <Section name="Wspólni znajomi" note={count(people.count, 'osoba', 'osoby', 'osób')} />
      <Crew people={people.players.map((who) => ({ who }))} />
      {rest > 0 && <p className="wp6-none wp6-in">i {rest} więcej</p>}
    </section>
  )
}
