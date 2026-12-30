'use client'

import { PlayerName } from '@/components/player'
import { useGuestNick } from '@/components/redesign/app/guest'
import { usePlayer } from '@/components/redesign/app/player'
import { Section } from '@/components/redesign/ui'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'
import type { SeasonCard } from '@/lib/apiTypes'
import { NO_COSMETICS, type PlayerCosmetics } from '@/lib/playerCosmetics'
import { getProfileCover, START_COVER } from '@/lib/redesign/profileCovers'

/** Everything the season has, on one person: what a guest is shown instead of a look of their own. */
function lookOf(season: SeasonCard | null): PlayerCosmetics {
  const first = (category: string) => season?.items.find((x) => x.category === category)
  const title = first('title')
  return {
    ...NO_COSMETICS,
    frameEffect: first('avatar_frame')?.frameEffect ?? null,
    nameEffect: first('name_style')?.nameEffect ?? null,
    themeName: first('profile_theme')?.name ?? null,
    title: title ? { name: title.name, icon: title.icon, effect: title.titleEffect } : null,
  }
}

/** The player as others see them, a row of the ranking, a card in a lobby and a line of chat: a finished season is seen on all of them. */
export function SeasonEverywhere({ season }: { season: SeasonCard | null }) {
  const player = usePlayer()
  const { shown } = useGuestNick()
  const look = player?.cosmetics ?? lookOf(season)
  const name = player?.displayName ?? shown
  const { id } = getProfileCover(look.themeName)

  const theme = id !== START_COVER.id && <><i className={`thbg thb-${id}`} /><i className={`cvs cv-${id}`} /></>
  const nick = <span className="plate sm"><PlayerName name={name} nameEffect={look.nameEffect} fontName={look.fontName} className="nk" /></span>
  const tag = look.title && <TitleBadge name={look.title.name} icon={look.title.icon} effect={look.title.effect} size="sm" />
  const face = (size: number, small = true) => <span className={`fav ${small ? 'sm' : ''}`}><UserAvatar avatarUrl={player?.avatarUrl} username={player?.username ?? name} size={size} frameEffect={look.frameEffect} /></span>
  return (
    <section aria-label="Gdzie je widać">
      <Section name="Widać je wszędzie" note="Ranking · lobby · czat" />
      <div className="every">
        <div className="look" role="img" aria-label="Ranking: Twój wiersz z ramką, nickiem i tytułem">
          <span className="th th-dark" />
          <span className="pvrows">
            <span className="pvr"><i>13</i><span className="rav av-2" /><b>miki_pl</b><em>24 310</em></span>
            <span className="pvr me"><span className="th th-dark">{theme}</span><i>14</i>{face(34)}<span className="pvn">{nick}{tag}</span><em>23 870</em></span>
          </span>
        </div>
        <div className="look" role="img" aria-label="Lobby: Twoja karta gracza">
          <span className="th th-dark" />
          <span className="pvghost"><span className="rav av-1" /></span>
          <span className="pvlob"><span className="th th-dark">{theme}</span>{face(43, false)}{nick}{tag}<span className="pvrd">Gotowy</span></span>
          <span className="pvghost"><span className="rav av-3" /></span>
        </div>
        <div className="look" role="img" aria-label="Czat: Twoja wiadomość">
          <span className="th th-dark" />
          <span className="pvchat">
            <span className="msg"><span className="rav av-1" /><span className="bub"><small>zuzka.exe</small>skąd to masz?</span></span>
            <span className="msg mine">{face(29)}<span className="bub">{nick}<span className="pvsay">z zeszłego sezonu, już tego nie ma</span></span></span>
          </span>
        </div>
      </div>
    </section>
  )
}
