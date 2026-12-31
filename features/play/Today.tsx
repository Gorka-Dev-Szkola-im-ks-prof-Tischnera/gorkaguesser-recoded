'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { money } from '@/components/redesign/Island'
import { fitWord } from '@/components/redesign/WordArt'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { openChest, useChestStore } from '@/features/chests/chestStore'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import type { PlayData } from './loadPlay'
import { letGo } from './usePlay'

const days = (n: number) => (n === 1 ? '1 dzień' : `${n} dni`)

/** The chest of the day, opened right here. What the page knows is read again once the show is over. */
function useDailyChest(waiting: boolean) {
  const router = useRouter()
  const phase = useChestStore((s) => s.phase)
  const mine = useChestStore((s) => s.pending?.source === 'daily')
  const [opened, setOpened] = useState(false)
  if (mine && !opened) setOpened(true)
  const was = useRef(phase)
  useEffect(() => {
    if (was.current !== 'idle' && phase === 'idle') router.refresh()
    was.current = phase
  }, [phase, router])
  return waiting && !opened
}

/** What resets today: the streak, the quests, the chest and, on a computer, the pass. Every scrap of paper leads to its thing. */
export function Today({ data, phone }: { data: PlayData; phone: boolean }) {
  const { streak } = useAppState()
  const chest = useDailyChest(data.chest)
  const { done, total, ready } = data.quests
  const all = done >= total

  const tellStreak = () => say(
    streak === 0
      ? 'Nie masz teraz serii. Jedna gra dziś i zaczynasz od nowa.'
      : `Seria: ${days(streak)}. Rekord: ${days(Math.max(streak, data.streakBest))}. ${data.playedToday ? 'Dziś już zaliczone.' : 'Zagraj dziś, żeby jej nie stracić.'}`,
    { sound: null, id: 'streak' },
  )
  const h = { height: phone ? 58 : 52 }
  const tilt = (rotate: number, delay: number): CSSProperties => ({ rotate: `${rotate}deg`, animationDelay: phone ? `${delay}s` : undefined })

  const seria = (
    <div className="scrw" style={tilt(-2, 0.2)}>
      <button type="button" className="scr" data-sfx="streak" aria-label={`Seria: ${days(streak)}`} onClick={(e) => { letGo(e); tellStreak() }} style={h}>
        <span aria-hidden className="ic ic-fire" style={phone ? { width: 24, height: 30 } : { width: 22, height: 28 }} /><span><small>Seria</small><b>{days(streak)}</b></span>
      </button>
    </div>
  )
  const quests = (
    <div className={`scrw ${ready ? 'hotw hotd' : ''}`} style={tilt(1.5, 0.28)}>
      <Link className={`scr ${ready ? 'hot' : all ? 'done' : ''}`} href="/level-rewards?tab=zadania" aria-label={ready ? `Zadania: nagrody do odebrania: ${ready}` : `Zadania na dziś: ${done} z ${total}`} style={h}>
        <span aria-hidden className="ic ic-check" style={phone ? { width: 26, height: 26 } : { width: 24, height: 24 }} /><span><small>Zadania</small><b>{ready ? 'Odbierz' : `${done} z ${total}`}</b></span>
      </Link>
    </div>
  )
  const skrzynka = (
    <div className={`scrw ${chest ? 'hotw hotd' : ''}`} style={tilt(phone ? -1 : -1.5, 0.36)}>
      <button
        type="button"
        className={`scr ${chest ? 'hot' : 'done'}`}
        aria-label={chest ? 'Skrzynka dnia: odbierz' : 'Skrzynka dnia odebrana, następna jutro'}
        onClick={(e) => {
          letGo(e)
          if (chest) void openChest('daily')
          else say(`Dzisiejsza już otwarta. Następna czeka od ${data.newDay}.`, { id: 'chest' })
        }}
        style={h}
      >
        <span aria-hidden className="ic ic-chest" style={phone ? { width: 28, height: 26 } : { width: 26, height: 24 }} /><span><small>Skrzynka</small><b>{chest ? 'Odbierz' : 'Jutro'}</b></span>
      </button>
    </div>
  )
  if (phone) return <div role="group" aria-label="Dziś" className="pltoday">{seria}{quests}{skrzynka}</div>
  return (
    <>
      <div role="group" aria-label="Dziś" className="pltoday" style={{ left: 20 }}>{seria}{quests}</div>
      <div role="group" aria-label="Nagrody" className="pltoday" style={{ right: 20 }}>
        {skrzynka}
        <div className="scrw" style={{ rotate: '2deg' }}>
          <Link className="scr" href="/level-rewards" aria-label={`Karnet: poziom ${data.pass.level} z ${SEASON_TRACK_LENGTH}`} style={h}>
            <span aria-hidden className="ic ic-star" style={{ width: 26, height: 26 }} /><span><small>Karnet</small><b>{data.pass.level} / {SEASON_TRACK_LENGTH}</b></span>
          </Link>
        </div>
      </div>
    </>
  )
}

/** The way into Klasy: the class with its place in the school, or a nudge to pick one. */
export function ClassStrip({ data, phone }: { data: PlayData; phone: boolean }) {
  const clan = usePlayer()?.clan
  const place = data.clan?.place
  // the round badge is made for "2B"; a longer name is written out next to it
  const mark = !clan ? '?' : clan.name.length > 4 ? clan.name.slice(0, 2) : clan.name
  return (
    <Link
      className={`klchip plclass ${phone ? '' : 'col'} ${clan ? '' : 'join'}`}
      href="/klasy"
      aria-label={clan ? `Twoja klasa ${clan.name}${place ? `, miejsce ${place} w szkole` : ''}. Otwórz Klasy` : 'Nie masz jeszcze klasy. Dołącz do swojej'}
    >
      <span aria-hidden className="kbadge" style={clan ? ({ '--ec': data.clan?.color ?? '#ff3d9a' } as CSSProperties) : undefined}><b style={{ fontSize: Math.min(13, Math.floor(44 / mark.length)) }}>{mark}</b></span>
      <span aria-hidden><small>{clan ? `Klasa ${clan.name}` : 'Bez klasy'}</small><b>{clan ? (place ? `#${place} w szkole` : 'Twoja klasa') : 'Dołącz'}</b></span>
    </Link>
  )
}

/** The player's own numbers on a computer's right side; they lead to the profile, which has the rest. */
export function StatsRail({ data }: { data: PlayData }) {
  const rows: [number, string][] = [[data.games, 'Gier'], [data.wins, 'Wygrane'], [data.score, 'Wynik'], [data.versusStreak, 'Seria VS']]
  return (
    <Link className="rail r plrail" href="/profile" aria-label={`Twoje statystyki: ${data.games} gier, ${data.wins} wygranych, łączny wynik ${money(data.score)}, seria w versus ${data.versusStreak}. Otwórz profil`}>
      <svg aria-hidden className="stk" width="120" height="380" viewBox="0 0 120 380"><polygon points="9,10 112,3 119,184 115,377 6,373 1,190" fill="#141118" /></svg>
      <span aria-hidden style={{ position: 'absolute', inset: '14px 0', display: 'flex', flexDirection: 'column' }}>
        {rows.map(([n, name]) => <span key={name} className="rstat"><b style={{ fontSize: fitWord(money(n), 23, 100) }}>{money(n)}</b><small>{name}</small></span>)}
      </span>
    </Link>
  )
}
