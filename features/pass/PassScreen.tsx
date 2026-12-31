'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { Chips, Tape } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { openLevelUp, useChestStore } from '@/features/loot'
import { useLootStore } from '@/features/loot/lootStore'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { ClaimedMoment } from './ClaimedMoment'
import { LevelSheet } from './LevelSheet'
import { offerFor } from './offer'
import { PassProgress } from './PassProgress'
import { Quests } from './Quests'
import { Track } from './Track'
import type { PassData } from './types'
import { usePassClaims } from './usePassClaims'

export type PassView = 'rewards' | 'quests'

/** /level-rewards: the season's track of a hundred rewards and the quests. A phone shows one of them at a time, a computer both. */
export function PassScreen({ data, view: first = 'rewards' }: { data: PassData; view?: PassView }) {
  const router = useRouter()
  const { phone } = useLayout()
  const [view, setView] = useState(first)
  const [open, setOpen] = useState<number | null>(null)
  const { taken, fresh, claim, claimAll, moment, endMoment } = usePassClaims()
  useNewLevel(data)
  useAskAfterScenes()

  const rewards = data.rewards.map((r) => (taken.has(r.id) ? { ...r, claimed: true } : r))
  const waiting = rewards.filter((r) => !r.claimed && r.level <= data.pass.level).length
  const today = data.quests.filter((q) => q.kind === 'daily' && !q.claimed).length
  const opened = open === null ? null : rewards.find((r) => r.level === open) ?? null
  const inBackpack = opened?.claimed && opened.item && opened.have > 0 && !opened.worn ? opened.item : null

  const track = <Track phone={phone} rewards={rewards} pass={data.pass} fresh={fresh} onClaim={claim} onClaimAll={claimAll} onOpen={setOpen} />
  return (
    <AppPage
      name="Karnet"
      title="KARNET"
      icon="ic-star"
      tape={phone ? data.season.label : `${data.season.label} · ${SEASON_TRACK_LENGTH} poziomów`}
      look="pass"
      active="pass"
      max={[70, 98]}
      back={moment ? false : undefined}
      aside={
        <aside className="aside wp5-aside" aria-label="Zadania">
          <span aria-hidden className="wp5-asidet"><Tape style={{ fontSize: 14, padding: '6px 14px 3px' }}>Zadania</Tape></span>
          <Quests data={data} phone={false} />
        </aside>
      }
      overlay={
        <>
          {open !== null && <LevelSheet level={open} reward={opened} points={data.pass.seasonXp} offer={inBackpack && offerFor(inBackpack, () => router.refresh())} onClose={() => setOpen(null)} />}
          {moment > 0 && <ClaimedMoment count={moment} onEnd={endMoment} />}
        </>
      }
    >
      <PassProgress data={data} phone={phone} />
      {phone && <div className="stick"><Chips items={[{ id: 'rewards', name: 'Nagrody', count: waiting }, { id: 'quests', name: 'Zadania', count: today }]} value={view} onPick={setView} label="Widok" /></div>}
      {phone && view === 'quests' ? <Quests data={data} phone /> : track}
    </AppPage>
  )
}

/** Points come from quests too: when a new level turns up while the page is open, what it unlocked comes out of the light. */
function useNewLevel({ pass, rewards }: PassData) {
  const was = useRef(pass.level)
  useEffect(() => {
    const from = was.current
    was.current = pass.level
    if (pass.level <= from) return
    openLevelUp(
      rewards.filter((r) => r.level > from && r.level <= pass.level && !r.claimed).map((r) => ({ id: r.id, level: r.level, name: r.name, rewardType: r.type, rewardValue: r.value, item: r.item })),
      pass.level,
    )
  }, [pass.level, rewards])
}

/** A chest and a new level change what the page shows: it asks the server again when they have gone. */
function useAskAfterScenes() {
  const router = useRouter()
  const chest = useChestStore((s) => s.phase !== 'idle')
  const level = useLootStore((s) => s.scenes.some((x) => x.kind === 'level'))
  const covered = chest || level
  const was = useRef(covered)
  useEffect(() => {
    if (was.current && !covered) router.refresh()
    was.current = covered
  }, [covered, router])
}
