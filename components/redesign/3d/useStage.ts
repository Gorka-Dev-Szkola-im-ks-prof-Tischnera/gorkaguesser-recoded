'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { GG3D as Engine, GG3DCommon } from '@/lib/redesign/gg3d'
import { sfx, useSfx } from '@/lib/redesign/sfx'
import { prefersReducedMotion } from '@/lib/reducedMotion'

type Api = typeof Engine
type Handle = { destroy(keep?: boolean): void; sound(on: boolean): void }
export type StageEvents = (event: string, value?: unknown) => void

/** loading: the models are on their way. live: the scene draws. still: no WebGL2, the context was lost, or a file did not come. */
export type StageState = 'loading' | 'live' | 'still'

/** How long the models may take on a slow network before the still picture takes over for good. */
const PATIENCE = 10_000

/**
 * Puts one live scene on a canvas. The engine is loaded only in the browser, and only when a scene is on the screen.
 * While `state` is not `live` show the still picture and keep the same buttons. The parent hears `error` or `lost` in `onEvent` whatever
 * the reason was, and may call `giveUp()` when somebody has pressed a button and the models are still not there.
 * `make` gets what every scene needs (calm, sound, touch, events): spread it into the scene's own options.
 * The context goes back to the browser when the canvas leaves the page: there are only a few of them.
 */
export function useStage<H extends Handle>(make: (api: Api, canvas: HTMLCanvasElement, common: GG3DCommon) => H | null, key: string, onEvent?: StageEvents) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const handle = useRef<H | null>(null)
  const quit = useRef<(() => void) | null>(null)
  const [state, setState] = useState<StageState>('loading')
  const { on } = useSfx()
  const now = useRef({ make, onEvent, on })

  useEffect(() => {
    now.current = { make, onEvent, on }
  })

  useEffect(() => {
    handle.current?.sound(on)
  }, [on])

  useEffect(() => {
    const el = canvas.current
    let over = false
    let used = false
    const end = () => {
      over = true
      window.clearTimeout(slow)
      handle.current?.destroy(true)
      handle.current = null
    }
    const tell: StageEvents = (event, value) => {
      if (over) return
      if (event === 'lost' || event === 'error') {
        end()
        setState('still')
      }
      if (event === 'ready') {
        window.clearTimeout(slow)
        setState('live')
      }
      now.current.onEvent?.(event, value)
    }
    const slow = window.setTimeout(() => tell('error'), PATIENCE)
    quit.current = () => tell('error')
    import('@/lib/redesign/gg3d')
      .then(({ GG3D }) => {
        if (over || !el) return
        used = true
        handle.current = now.current.make(GG3D, el, { calm: prefersReducedMotion(), sound: now.current.on, sfx: sfx.scene, touch: 'none', on: tell })
      })
      .catch((e: unknown) => tell('error', e))
    return () => {
      end()
      // the same canvas gets another scene when the layout changes, so the context goes only with the canvas
      window.setTimeout(() => {
        if (used && el && !el.isConnected) el.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
      }, 0)
    }
  }, [key])

  const giveUp = useCallback(() => quit.current?.(), [])
  return { canvas, handle, state, giveUp }
}

/** The middle of an element in the canvas's own pixels, for prizes that fly into a slot. */
export function onCanvas(el: Element | null | undefined, canvas: Element | null | undefined): [number, number] | null {
  if (!el || !canvas) return null
  const a = el.getBoundingClientRect()
  const b = canvas.getBoundingClientRect()
  const z = b.width / (canvas.clientWidth || 1) || 1
  return [(a.left + a.width / 2 - b.left) / z, (a.top + a.height / 2 - b.top) / z]
}
