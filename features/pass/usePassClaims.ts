'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useRef, useState } from 'react'
import { sayReward } from '@/components/redesign/app/reward'
import { say } from '@/components/redesign/app/say'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { sfx } from '@/lib/redesign/sfx'
import { offerFor } from './offer'
import { flyFrom } from './payIn'
import { post } from './post'
import type { PassReward } from './types'
import { nameOf } from './words'

const OK = 200
const GONE = 409

/** Coins or gems of a row, for the purse. */
const cash = (r: PassReward) => ({ coins: r.type === 'coins' ? r.value : 0, gems: r.type === 'gems' ? r.value : 0 })

/**
 * Taking rewards from the track. A row turns green when it is pressed and turns back when the server says no; afterwards the page asks the
 * server for everything once more. A row that is on its way is never asked for twice.
 */
export function usePassClaims() {
  const router = useRouter()
  const { bump } = useAppState()
  const [taken, setTaken] = useState<ReadonlySet<number>>(new Set())
  const [fresh, setFresh] = useState<number | null>(null)
  const [moment, setMoment] = useState(0)
  const started = useRef(new Set<number>())
  const all = useRef(false)

  const mark = (id: number, on: boolean) => {
    if (on) started.current.add(id)
    else started.current.delete(id)
    setTaken((was) => {
      const now = new Set(was)
      if (on) now.add(id)
      else now.delete(id)
      return now
    })
  }

  /** The status of the answer. 409 means the row had been taken before: in another tab, or by the level-up screen. */
  const take = async (r: PassReward) => {
    mark(r.id, true)
    const answer = await post('/api/level-rewards', { rewardId: r.id })
    if (answer.ok) return OK
    if (answer.status !== GONE) mark(r.id, false)
    say(answer.error, { bad: true })
    return answer.status
  }
  // Only after an answer: a refresh without a connection ends on the browser's own error page.
  const renew = (status: number) => status > 0 && router.refresh()

  const claim = async (r: PassReward, from: Element) => {
    if (started.current.has(r.id)) return
    setFresh(r.id)
    sfx.play('claim')
    const status = await take(r)
    if (status === OK) {
      if (r.item) {
        const offer = offerFor(r.item, () => router.refresh())
        say(`Odebrano: ${nameOf(r)}`, { sound: null, undo: offer?.run, undoText: offer?.word })
      } else {
        flyFrom(from, cash(r))
        bump(cash(r))
        sayReward('Odebrano', cash(r))
      }
    }
    renew(status)
  }

  /** Everything that waits, one after another. The first that fails stops the row. */
  const claimAll = async (rows: PassReward[], from: Element) => {
    if (all.current) return
    all.current = true
    setFresh(null)
    const sum = { coins: 0, gems: 0 }
    let n = 0
    let status = OK
    for (const r of rows) {
      if (started.current.has(r.id)) continue
      status = await take(r)
      if (status === GONE) continue
      if (status !== OK) break
      n++
      sum.coins += cash(r).coins
      sum.gems += cash(r).gems
    }
    all.current = false
    if (n) {
      setMoment(n)
      sfx.coins(8, 0.07)
      sfx.play('level')
      flyFrom(from, sum)
      bump(sum)
    }
    renew(status)
  }

  const endMoment = useCallback(() => setMoment(0), [])
  return { taken, fresh, claim, claimAll, moment, endMoment }
}
