'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { PlayerName } from '@/components/player'
import { rewardWords, sayReward } from '@/components/redesign/app/reward'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import { UserAvatar } from '@/components/UserAvatar'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { plural } from '@/lib/mapCoverage'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import { flyFrom } from './payIn'

/** What GET /api/referrals answers with. */
interface Invited {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  cosmetics: PlayerCosmetics | null
  joinedAt: string
  gamesPlayed: number
  totalPlaytimeMs: number
  /** played enough: both get their reward */
  qualified: boolean
  /** ours has been taken */
  partnerRewarded: boolean
}
interface Invites {
  totalReferred: number
  qualified: number
  pendingClaim: number
  totalEarned: number
  rewardPerReferral: { coins: number; gems: number }
  qualifyRequirements: { games: number; playtimeMs: number }
  referredUsers: Invited[]
}

/** Those who are done and paid fold away after so many. */
const SHOWN = 4
const HOUR = 3_600_000

const minutes = (ms: number) => Math.floor(ms / 60_000)
const joined = (iso: string) => new Date(iso).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', timeZone: 'Europe/Warsaw' })

/**
 * The people who signed up with the player's link: how many, how far each of them is, and the reward for those who have played enough.
 * It has no card of its own: put it on paper (`.invite`, `.card2`). It loads and claims by itself.
 */
export function InviteRewards({ rule = false }: { /** say first what both get and for what, where nothing else does */ rule?: boolean }) {
  const { bump } = useAppState()
  const [data, setData] = useState<Invites | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [all, setAll] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/referrals', { cache: 'no-store' })
      if (!r.ok) throw new Error(String(r.status))
      setData((await r.json()) as Invites)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => {
    const first = setTimeout(load, 0)
    return () => clearTimeout(first)
  }, [load])

  const claim = async () => {
    if (busy) return
    setBusy(true)
    try {
      const r = await fetch('/api/referrals/claim', { method: 'POST' })
      const j = (await r.json()) as { claimed?: number; coinsEarned?: number; gemsEarned?: number; error?: string }
      if (!r.ok) say(j.error ?? 'Nie udało się odebrać. Spróbuj ponownie.', { bad: true })
      else if (!j.claimed) say('Brak nagród do odebrania')
      else {
        const got = { coins: j.coinsEarned ?? 0, gems: j.gemsEarned ?? 0 }
        flyFrom(box.current?.querySelector('.wp5-invc'), got)
        bump(got)
        sayReward(`Za ${j.claimed} ${plural(j.claimed, 'zaproszoną osobę', 'zaproszone osoby', 'zaproszonych osób')}`, got)
      }
      await load()
    } catch {
      say('Błąd połączenia. Spróbuj ponownie.', { bad: true })
    } finally {
      setBusy(false)
    }
  }

  if (!data) {
    return (
      <div className="wp5-inv">
        {failed ? <p>Nie udało się wczytać zaproszonych. <button type="button" className="lnk" onClick={load}>Spróbuj ponownie</button></p> : <p role="status">Wczytuję zaproszonych…</p>}
      </div>
    )
  }

  const waiting = data.referredUsers.filter((u) => u.qualified && !u.partnerRewarded)
  const playing = data.referredUsers.filter((u) => !u.qualified)
  const paid = data.referredUsers.filter((u) => u.partnerRewarded)
  const { coins, gems } = data.rewardPerReferral
  const { games, playtimeMs } = data.qualifyRequirements
  const row = (u: Invited) => <InvitedRow key={u.id} user={u} need={data.qualifyRequirements} coins={coins} />

  return (
    <div ref={box} className="wp5-inv">
      {rule && <p>Gdy zaproszona osoba zagra {games} {plural(games, 'grę', 'gry', 'gier')} albo {playtimeMs === HOUR ? 'godzinę' : `${minutes(playtimeMs)} min`}, oboje dostajecie {rewardWords({ coins })} i {rewardWords({ gems })}.</p>}
      <div className="sznrow wp5-three">
        <div className="sznn"><b>{data.totalReferred}</b><small>{plural(data.totalReferred, 'zaproszony', 'zaproszonych', 'zaproszonych')}</small></div>
        <div className="sznn"><b>{data.qualified}</b><small>{plural(data.qualified, 'zaliczony', 'zaliczonych', 'zaliczonych')}</small></div>
        <div className="sznn"><b>{data.totalEarned}</b><small>monet zdobytych</small></div>
      </div>
      {waiting.length > 0 && (
        <div className="fbro">
          <h3>Do odebrania</h3>
          {waiting.map(row)}
          <div className="wp5-invc"><Btn tone="y" small data-sfx="none" aria-disabled={busy} onClick={claim}>Odbierz {rewardWords({ coins: coins * waiting.length, gems: gems * waiting.length })}</Btn></div>
        </div>
      )}
      {playing.length > 0 && <div className="fbro"><h3>W trakcie ({playing.length})</h3>{playing.map(row)}</div>}
      {paid.length > 0 && (
        <div className="fbro">
          <h3>Nagrodzone ({paid.length})</h3>
          {(all ? paid : paid.slice(0, SHOWN)).map(row)}
          {paid.length > SHOWN && <button type="button" className="lnk" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Pokaż mniej' : `Pokaż wszystkich (${paid.length})`}</button>}
        </div>
      )}
      {!data.totalReferred && <p>Jeszcze nikogo tu nie ma. Wyślij link, a lista zaproszonych pojawi się tutaj.</p>}
    </div>
  )
}

function InvitedRow({ user: u, need, coins }: { user: Invited; need: Invites['qualifyRequirements']; coins: number }) {
  const games = Math.min(1, u.gamesPlayed / need.games)
  const time = Math.min(1, u.totalPlaytimeMs / need.playtimeMs)
  const played = minutes(u.totalPlaytimeMs)
  const far = games >= time ? `${u.gamesPlayed} z ${need.games}` : `${played} min`
  return (
    <div className={u.qualified ? 'fdone' : ''}>
      <Link href={`/profile/${encodeURIComponent(u.username)}`} className="wp5-invl">
        <UserAvatar avatarUrl={u.avatarUrl} username={u.username} size={32} frameEffect={u.cosmetics?.frameEffect} />
        <span className="gg-grow">
          <PlayerName name={u.displayName} nameEffect={u.cosmetics?.nameEffect} fontName={u.cosmetics?.fontName} />
          <span className="klbar"><u style={{ width: `${u.qualified ? 100 : Math.round(Math.max(games, time) * 100)}%` }} /></span>
          <small>{u.qualified ? `${u.gamesPlayed} ${plural(u.gamesPlayed, 'gra', 'gry', 'gier')} · ${played} min` : `od ${joined(u.joinedAt)} · gry ${u.gamesPlayed}/${need.games} · czas ${played}/${minutes(need.playtimeMs)} min`}</small>
        </span>
        <em>{u.partnerRewarded ? 'Odebrane' : u.qualified ? `+${coins}` : far}</em>
      </Link>
    </div>
  )
}
