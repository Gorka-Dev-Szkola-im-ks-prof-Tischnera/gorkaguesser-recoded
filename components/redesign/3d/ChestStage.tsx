'use client'

import { useImperativeHandle, type Ref } from 'react'
import type { ChestHandle, GG3DReward } from '@/lib/redesign/gg3d'
import { MODELS, type ChestKind } from '@/lib/redesign/gg3dModels'
import { useStage, type StageEvents } from './useStage'

const STILL: Record<ChestKind, [string, string]> = {
  'chest-wood': ['a-chw', 'a-chw-o'],
  'chest-silver': ['a-chs', 'a-chs-o'],
  'chest-gold': ['a-chg', 'a-chg-o'],
  gift: ['a-gift', 'a-gift-o'],
  none: ['a-xp', ''],
}

/** Where the prizes stop on their way out, as a part of the height of the stage. A prize without a model is put in the same place. */
export const prizeY = (kind: ChestKind, phone: boolean) => (kind === 'none' ? 0.52 : phone ? 0.425 : 0.4)

export type ChestStageHandle = ChestHandle & {
  /** stop waiting for the models and stay with the still picture */
  giveUp(): void
}

/**
 * The chest you can turn, hit, unlock and empty. It fills its parent (position: relative or absolute).
 * What the player gets is decided on the server before it opens: `rewards` only says what to show.
 *
 * Events, in order: ready, hit (n), unlocked, loose, opening, burst (not with reduced motion), prize (i), landed (i), stow (i), done.
 * Also lost and error: from then on there is a still picture, and the page moves things along by itself.
 */
export function ChestStage({
  kind,
  hits = 3,
  rewards,
  phone,
  low = false,
  opened = false,
  knocks = 0,
  slot,
  onEvent,
  ref,
}: {
  /** 'none' has no chest: prizes come straight out of the light, for a new level */
  kind: ChestKind
  /** ChestTier.hitsToOpen; a gift has no padlock */
  hits?: number
  rewards: GG3DReward[]
  phone: boolean
  /** a phone with little height (an iPhone under Safari's bars): smaller, and up into the room the title leaves */
  low?: boolean
  /** the still picture: with the lid up. The light of a new level has none while a prize is out: they would stand in the same place */
  opened?: boolean
  /** the still picture: how many times it has been hit, so it jumps each time */
  knocks?: number
  slot?: (index: number) => [number, number] | null
  onEvent?: StageEvents
  ref?: Ref<ChestStageHandle | null>
}) {
  const box = kind !== 'none'
  const still = STILL[kind][opened ? 1 : 0]
  const { canvas, handle, state, giveUp } = useStage<ChestHandle>(
    (api, el, common) =>
      api.chest(el, {
        ...common,
        open: box ? 'burst' : 'level',
        box,
        lock: box && kind !== 'gift',
        hits,
        fill: kind !== 'gift',
        wait: box ? 1.05 : 1.9,
        auto: common.calm ? 0 : 2.6,
        up: low ? -0.1 : phone ? 0.56 : 0.34,
        // the width counts on a phone, the height only where the screen is shorter or wider than one
        frame: low ? [3.35, 7] : phone ? [3.35, 6.1] : [0, 4.45],
        prizeY: prizeY(kind, phone),
        models: { ...MODELS, chest: box ? MODELS[kind] : '' },
        rewards,
        slot,
      }),
    `${kind}|${hits}|${phone}|${low}`,
    onEvent,
  )
  useImperativeHandle<ChestStageHandle | null, ChestStageHandle | null>(ref, () => ({
    act: () => handle.current?.act(),
    skip: () => handle.current?.skip(),
    reset: () => handle.current?.reset(),
    use: (o) => handle.current?.use(o),
    where: (what) => handle.current?.where(what) ?? null,
    sound: (on) => handle.current?.sound(on),
    destroy: () => handle.current?.destroy(),
    giveUp,
  }), [handle, giveUp])

  return (
    <>
      {state !== 'live' && still && (
        <span aria-hidden className={`g3still ${state === 'loading' ? 'wp3-late' : knocks ? (knocks % 2 ? 'ha' : 'hb') : ''}`}>
          <span className={`ic ${still}`} />
        </span>
      )}
      <canvas ref={canvas} aria-hidden className="g3" style={{ visibility: state === 'still' ? 'hidden' : undefined }} />
    </>
  )
}
