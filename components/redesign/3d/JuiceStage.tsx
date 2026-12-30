'use client'

import { useImperativeHandle, type Ref } from 'react'
import type { JuiceHandle } from '@/lib/redesign/gg3d'
import { JUICE, MODELS, type JuiceKind } from '@/lib/redesign/gg3dModels'
import { useStage, type StageEvents } from './useStage'

const STILL: Record<JuiceKind, [string, string]> = { xp: ['a-pxp', 'a-xp'], coins: ['a-pco', 'ic-coin'], free: ['a-pfr', 'a-xp'] }

export type JuiceStageHandle = JuiceHandle & {
  /** stop waiting for the models and stay with the still picture */
  giveUp(): void
}

/**
 * A carton that is really drunk: hold it (or the button that calls `hold(true)`) and the juice goes up the straw.
 * Events: ready, level (0 to 1), empty, power (the boost starts now), done. Also lost and error: from then on there is a still picture.
 */
export function JuiceStage({ kind, phone, low = false, drunk = false, onEvent, ref }: {
  kind: JuiceKind
  phone: boolean
  /** a phone with little height: smaller, and up into the room the title leaves */
  low?: boolean
  /** the still picture: what the juice gave instead of the carton */
  drunk?: boolean
  onEvent?: StageEvents
  ref?: Ref<JuiceStageHandle | null>
}) {
  const J = JUICE[kind]
  const { canvas, handle, state, giveUp } = useStage<JuiceHandle>(
    (api, el, common) =>
      api.juice(el, {
        ...common,
        done: kind === 'coins' ? 'coins' : 'xp',
        floor: '#8f74d6',
        front: 0.6,
        rgb: J.rgb,
        liquid: J.liquid,
        up: low ? 0.2 : phone ? 0.28 : 0.16,
        frame: low ? [2.5, 5.7] : phone ? [2.5, 5.2] : [0, 3.35],
        heroUp: J.heroUp,
        models: { juice: MODELS[`juice-${kind}`], front: J.labels[0], side: J.labels[1], hero: J.hero },
      }),
    `${kind}|${phone}|${low}`,
    onEvent,
  )
  useImperativeHandle<JuiceStageHandle | null, JuiceStageHandle | null>(ref, () => ({
    hold: (on) => handle.current?.hold(on),
    drink: () => handle.current?.drink(),
    reset: () => handle.current?.reset(),
    use: (o) => handle.current?.use(o),
    sound: (on) => handle.current?.sound(on),
    destroy: () => handle.current?.destroy(),
    giveUp,
  }), [handle, giveUp])

  return (
    <>
      {state !== 'live' && (
        <span key={String(drunk)} aria-hidden className={`g3still ${state === 'loading' ? 'wp3-late' : drunk ? 'ha' : ''}`}>
          <span className={`ic ${STILL[kind][drunk ? 1 : 0]}`} />
        </span>
      )}
      <canvas ref={canvas} aria-hidden className="g3" style={{ visibility: state === 'still' ? 'hidden' : undefined }} />
    </>
  )
}
