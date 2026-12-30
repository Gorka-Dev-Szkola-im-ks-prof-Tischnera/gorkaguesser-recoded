'use client'

import { useState } from 'react'
import { BadgeShelf } from '@/components/badges'
import { usePlayer } from '@/components/redesign/app/player'
import { Btn, Section } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { useAppState } from '@/features/app-state/AppStateProvider'
import type { ShowcaseView } from '@/lib/profileSocialTypes'
import { Bio } from './Bio'
import { BioEditor } from './BioEditor'
import { BotRating } from './BotRating'
import { Contacts } from './Contacts'
import { Friends } from './Friends'
import { MeTabs, type MeTab } from './MeTabs'
import { PersonHead, since, type Person } from './PersonHead'
import { PictureSheet } from './PictureSheet'
import { Pockets } from './Pockets'
import { ProfileFrame, type OwnCover } from './ProfileFrame'
import { Shelf } from './Shelf'
import { ShelfEditor } from './ShelfEditor'
import { Stats } from './Stats'
import { Stickers } from './Stickers'
import { Usable } from './Usable'
import type { MyProfileState } from './useMyProfile'
import { useWishes } from './useWishes'
import { Failed, Waiting } from './Waiting'
import { Wishes } from './Wishes'
import { WishPicker } from './WishPicker'

const NO_BIO = 'Brak opisu. Kliknij „Edytuj”, żeby coś napisać.'
const SHELF_NOTE = 'Trzy rzeczy, którymi się chwalisz'

/** Your own profile. Before the answer comes, who you are is known from the island. */
export function ProfileTab({ my, cover, tab, onTab }: { my: MyProfileState; cover: OwnCover | null; tab: MeTab; onTab: (id: MeTab) => void }) {
  const { phone } = useLayout()
  const player = usePlayer()
  const { level } = useAppState()
  const [open, setOpen] = useState<'bio' | 'pictures' | 'shelf' | 'wishes' | null>(null)
  const wishes = useWishes()
  const { me } = my
  const close = () => setOpen(null)
  if (!player) return null

  const who: Person = me
    ? { ...me, schoolClass: me.social.schoolClass }
    : { ...player, level, schoolClass: player.clan?.name ?? null }
  const picture = me ? (me.bannerUrl ? { url: me.bannerUrl, whole: me.bannerBlurBg, y: me.bannerY } : null) : cover

  const setShelf = (showcase: ShowcaseView[]) => my.setMe((m) => m && { ...m, social: { ...m.social, showcase } })
  const shelf = (onPaper: boolean) => me && (
    me.social.showcase.length > 0
      ? <Shelf entries={me.social.showcase} me={player} onPaper={onPaper} />
      : <button type="button" className="wp6-shelfno" onClick={() => setOpen('shelf')}>Pusta gablota. Postaw tu do trzech odznak albo rzeczy z plecaka.</button>
  )
  const about = me && (
    <>
      <Bio text={me.bio} look={me.bioStyle} facts={me.bioFacts} empty={NO_BIO} />
      <Contacts instagram={me.instagram} discord={me.discord} />
    </>
  )

  return (
    <ProfileFrame
      theme={who.cosmetics.themeName}
      cover={picture}
      back="/home"
      head={<PersonHead who={who} line={`@${who.username} · w grze od ${since(player.createdAt)}`} onBrush={me ? () => setOpen('pictures') : undefined} />}
      aside={me && (
        <aside className="aside wp6-aside" aria-label="O mnie">
          <span aria-hidden className="stks wp6-asidet"><span className="tp" style={{ fontSize: 14, padding: '6px 14px 3px' }}>O mnie</span></span>
          <div className="card2">
            {about}
            <Btn tone="c" small wrap={{ alignSelf: 'flex-start' }} className="wp6-ink" onClick={() => setOpen('bio')}>Edytuj opis</Btn>
            <h2 style={{ marginTop: 4 }}>Gablota</h2>
            {shelf(true)}
            <p className="wp6-shelfn"><span>{SHELF_NOTE}</span><button type="button" className="lnk" onClick={() => setOpen('shelf')}>Zmień</button></p>
          </div>
        </aside>
      )}
      overlay={me && (
        <>
          {open === 'bio' && <BioEditor me={me} onSave={my.change} onClose={close} />}
          {open === 'pictures' && <PictureSheet me={me} onChange={my.change} onSaved={my.pictures} onClose={close} />}
          {open === 'shelf' && <ShelfEditor me={me} onSaved={setShelf} onClose={close} />}
          {open === 'wishes' && <WishPicker wishes={wishes} onClose={close} />}
        </>
      )}
    >
      <MeTabs tab={tab} onPick={onTab} />
      {!me && (my.error ? <Failed text={my.error} onRetry={() => void my.load()} /> : <Waiting name="Wczytuję profil" />)}
      {me && (
        <>
          {phone && (
            <section aria-label="O mnie">
              <div className="sec" style={{ alignItems: 'center' }}><span className="stks"><h2 className="tp">O mnie</h2></span><Btn tone="c" small onClick={() => setOpen('bio')}>Edytuj</Btn></div>
              {about}
            </section>
          )}
          <Stats who={me} mine />
          <section aria-label="Ekwipunek">
            <Pockets me={me} onWear={my.wear} />
            <Usable inventory={me.inventory} onDone={() => void my.load()} />
            <Stickers inventory={me.inventory} />
          </section>
          {phone && (
            <section aria-label="Gablota">
              <Section name="Gablota"><Btn tone="c" small onClick={() => setOpen('shelf')}>Zmień</Btn></Section>
              {shelf(false)}
            </section>
          )}
          <section aria-label="Odznaki">
            <Section name="Odznaki" note={me.social.badges.length ? `Masz ${me.social.badges.length}` : undefined} />
            <BadgeShelf badges={me.social.badges} progress={me.social.badgeProgress} />
          </section>
          <BotRating who={me} />
          <Friends />
          <Wishes wishes={wishes} onPick={() => setOpen('wishes')} />
        </>
      )}
    </ProfileFrame>
  )
}
