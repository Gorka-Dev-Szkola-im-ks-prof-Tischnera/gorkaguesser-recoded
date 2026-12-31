'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { usePlayer, useSeason } from '@/components/redesign/app/player'
import { BtnLink, Section } from '@/components/redesign/ui'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { AdLadders } from './AdLadders'
import { CodeBox } from './CodeBox'
import { InviteRewards } from './InviteRewards'
import { openOrSay } from './offer'

/** /earn: every way to coins and gems that costs nothing, and what they buy. */
export function EarnScreen() {
  const season = useSeason()
  const chest = usePlayer()?.dailyReady ?? false
  return (
    <AppPage name="Zarabiaj" title="ZARABIAJ" icon="ic-coin" tape="Monety i gemy bez płacenia" look="shop" max={[58, 92]}>
      <div className="wp5-earn">
        <div>
          <AdLadders />
          <CodeBox />
          <section aria-label="Zaproś ziomka">
            <Section name="Zaproś ziomka" note="Nagroda dla was obojga" />
            <div className="rww wp5-card">
              <div className="invite wp5-friends">
                <InviteRewards rule />
                <BtnLink tone="cy" small href="/znajomi?tab=zapros">Twój link i kod QR</BtnLink>
              </div>
            </div>
          </section>
        </div>
        <div>
          <section aria-label="Jak zdobywać walutę">
            <Section name="Jak zdobywać walutę?" />
            <div className="slist">
              <Way icon="ic-pin" name="Graj" href="/home">Każda gra daje monety, gemy i XP. Im bliżej trafiasz, tym więcej, a utrudnienia płacą ekstra.</Way>
              <Way icon="ic-check" name="Zadania" href="/level-rewards?tab=zadania">Nowe co dzień i co tydzień, każde z nagrodą.</Way>
              {chest
                ? <Way icon="ic-chest" name="Skrzynka dnia" onClick={() => void openOrSay('daily')}>Czeka na Ciebie. Raz dziennie za darmo, a seria dni podbija łup.</Way>
                : <Way icon="ic-chest" name="Skrzynka dnia" href="/level-rewards?tab=zadania">Dzisiejsza już otwarta. Jutro następna, a seria dni podbija łup.</Way>}
              <Way icon="ic-star" name="Karnet sezonu" href="/level-rewards">{season ? `${season.label}: ` : ''}{SEASON_TRACK_LENGTH} poziomów nagród. Każdy XP z gry to też punkt karnetu.</Way>
            </div>
          </section>
          <section aria-label="Na co wydać walutę">
            <Section name="Na co wydać?" />
            <div className="slist">
              <Way icon="ic-cart" name="Sklep" href="/shop">Ramki, tytuły, nicki, czcionki, motywy i pinezki.</Way>
              <Way icon="ic-chest" name="Skrzynki i boosty" href="/shop">Losowy łup albo podwójne XP na 20 minut.</Way>
              <Way icon="i-gift" name="Prezenty" href="/shop">Kup znajomemu ramkę, tytuł albo inną rzecz ze sklepu.</Way>
              <Way icon="j-gcoin" name="GorkaCoin" href="/shop?moneta=1">Prawdziwa moneta. Tu liczy się tylko to, co zarobisz graniem, bez reklam.</Way>
            </div>
          </section>
        </div>
      </div>
    </AppPage>
  )
}

/** One way to earn or to spend: a link to where it happens, or a button that does it here. */
function Way({ icon, name, children, href, onClick }: { icon: string; name: string; children: ReactNode; href?: string; onClick?: () => void }) {
  const inside = <><span aria-hidden className={`ic ${icon}`} /><span className="gg-grow"><b>{name}</b><small className="wp5-way">{children}</small></span></>
  return <div className="rww">{href ? <Link className="set" href={href}>{inside}</Link> : <button type="button" className="set wp5-ready" onClick={onClick}>{inside}</button>}</div>
}
