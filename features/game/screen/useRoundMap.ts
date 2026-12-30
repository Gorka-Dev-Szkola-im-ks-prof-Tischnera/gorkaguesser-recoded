'use client'

import { useState } from 'react'
import type { Floor } from '@/lib/constants'
import type { ViewCommand } from '@/components/map/FloorPlanCanvas'
import type { PlacedPin } from '@/features/game/mapViewMemory'
import type { PanoramaViewerHandle } from '@/features/game/PanoramaViewer'
import type { GameHotkeyHandlers } from '@/features/game/useGameHotkeys'

/**
 * What a round screen keeps about its map sheet: the floor on screen, the pin
 * the player has dropped (so Space can submit it from anywhere) and the last
 * zoom command. Everything resets when `roundKey` changes; key the
 * FloorPlanMap by the same value so the plan itself starts clean too.
 */
export interface RoundMap {
  floor: Floor
  setFloor: (f: Floor) => void
  pin: PlacedPin | null
  setPin: (p: PlacedPin | null) => void
  viewCommand: ViewCommand | null
  view: (type: 'zoomIn' | 'zoomOut' | 'reset') => void
}

interface MapState {
  key: string
  floor: Floor
  pin: PlacedPin | null
  cmd: ViewCommand | null
}

export function useRoundMap(roundKey: string): RoundMap {
  const [state, setState] = useState<MapState>({ key: roundKey, floor: 1, pin: null, cmd: null })
  // A new round starts on the ground floor with no pin. Adjusting state while
  // rendering (React's documented pattern), not in an effect.
  if (state.key !== roundKey) setState({ key: roundKey, floor: 1, pin: null, cmd: null })

  return {
    floor: state.floor,
    setFloor: (floor) => setState((s) => ({ ...s, floor })),
    pin: state.pin,
    setPin: (pin) => setState((s) => (s.pin === pin ? s : { ...s, pin })),
    viewCommand: state.cmd,
    view: (type) => setState((s) => ({ ...s, cmd: { type, seq: (s.cmd?.seq ?? 0) + 1, glide: true } })),
  }
}

export interface RoundHotkeyOptions {
  /** Whether there is a map to open this phase. */
  mapAvailable: boolean
  mapOpen: boolean
  setMapOpen: (open: boolean) => void
  map: RoundMap
  /** A guess may be sent right now. */
  canGuess: boolean
  onGuess: (pin: PlacedPin) => void
  /** The panorama on screen, read when a key lands (never during render). */
  pano: () => PanoramaViewerHandle | null
  helpOpen: boolean
  setHelpOpen: (open: boolean) => void
  /** The result's "next round", while there is a result. Never in versus, where the server moves on by itself. */
  onNext?: () => void
  /**
   * Q and E: use the power-up in that slot (versus, features/versus/PowerUpTray).
   * Return false to leave the key alone. Absent where there are none.
   */
  onPowerUp?: (slot: 0 | 1) => boolean | void
}

/**
 * The game keys every round screen shares, for features/game/useGameHotkeys.ts.
 * A handler returning false leaves the key alone, which is how the arrows
 * and (with the map closed) + and - reach the panorama.
 */
export function roundHotkeys(o: RoundHotkeyOptions): GameHotkeyHandlers {
  const viewOrPass = (type: 'zoomIn' | 'zoomOut') => () => {
    if (!o.mapOpen) return false
    o.map.view(type)
  }
  return {
    toggleMap: () => {
      if (!o.mapAvailable) return false
      o.setMapOpen(!o.mapOpen)
    },
    floor: (m) => {
      if (!o.mapAvailable || !m.floor) return false
      o.map.setFloor(m.floor as Floor)
      if (!o.mapOpen) o.setMapOpen(true)
    },
    zoomIn: viewOrPass('zoomIn'),
    zoomOut: viewOrPass('zoomOut'),
    zoomReset: () => {
      const pano = o.pano()
      if (o.mapOpen) o.map.view('reset')
      else if (pano) pano.resetView()
      else return false
    },
    rotate: () => false,
    resetView: () => {
      const pano = o.pano()
      if (!pano) return false
      pano.resetView()
    },
    guess: () => {
      // On a result Space goes on, like the button that says so.
      if (o.onNext) return o.onNext()
      if (!o.canGuess) return false
      if (o.map.pin) {
        o.onGuess(o.map.pin)
        return
      }
      // Nothing to send yet: open the map so there will be.
      if (!o.mapOpen && o.mapAvailable) {
        o.setMapOpen(true)
        return
      }
      return false
    },
    next: o.onNext && (() => o.onNext?.()),
    // Q and E: the versus power-up slots. Inert where there is no tray.
    powerUp1: () => (o.onPowerUp ? o.onPowerUp(0) : false),
    powerUp2: () => (o.onPowerUp ? o.onPowerUp(1) : false),
    close: () => {
      if (o.helpOpen) o.setHelpOpen(false)
      else if (o.mapOpen) o.setMapOpen(false)
      else return false
    },
    help: () => o.setHelpOpen(!o.helpOpen),
  }
}
