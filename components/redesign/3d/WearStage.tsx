'use client'

import { useImperativeHandle, type Ref } from 'react'
import type { WearHandle } from '@/lib/redesign/gg3d'
import { MODELS } from '@/lib/redesign/gg3dModels'
import { useStage, type StageEvents } from './useStage'

export type WearStageHandle = WearHandle & {
  /** stop waiting for the model */
  giveUp(): void
}

/**
 * A frame that flies up and lands round the avatar. The avatar is an ordinary image under this canvas:
 * give its middle and diameter in pixels, and move it to `to` while the frame is on its way. `offer` is where the frame waits, seen from
 * there: right and up in units of the model (the avatar is 1.25 of them wide), and how big.
 * Events: ready, flight, on (equip it now). On `on` show a second copy of the avatar above this canvas (`.wearav.hit`): the burst is drawn over the first one.
 * Only the gold frame has a model. Without WebGL (events `error`, `lost`) nothing is drawn here: the page shows the frame's own picture instead.
 */
export function WearStage({ at, to, diameter, offer, onEvent, ref }: { at: [number, number]; to?: [number, number]; diameter: number; offer: [number, number, number]; onEvent?: StageEvents; ref?: Ref<WearStageHandle | null> }) {
  const { canvas, handle, state, giveUp } = useStage<WearHandle>(
    (api, el, common) =>
      api.wear(el, {
        ...common,
        at,
        to,
        px: diameter / 2 / 0.625,
        offer,
        models: { model: MODELS['frame-gold'] },
      }),
    `${at}|${to}|${diameter}|${offer}`,
    onEvent,
  )
  useImperativeHandle<WearStageHandle | null, WearStageHandle | null>(ref, () => ({
    act: () => handle.current?.act(),
    reset: () => handle.current?.reset(),
    sound: (on) => handle.current?.sound(on),
    destroy: () => handle.current?.destroy(),
    giveUp,
  }), [handle, giveUp])

  return <canvas ref={canvas} aria-hidden className="g3" style={{ visibility: state === 'still' ? 'hidden' : undefined }} />
}
