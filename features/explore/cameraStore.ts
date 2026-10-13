/**
 * Where the camera inside the open 360 is looking, shared with the plan.
 *
 * The plan draws a view cone the way Google Maps draws one under the pegman,
 * and the cone has to turn with every frame of a drag. Passing the yaw down as
 * a prop would re-render the whole page sixty times a second, plan and sphere
 * included; a tiny external store lets the cone, and only the cone, subscribe
 * with `useSyncExternalStore`.
 */

export interface CameraState {
  /** Which panorama this is about, so a cone never turns with a stale sphere. */
  panoramaId: number
  /** photo-sphere-viewer yaw, radians in [0, 2π). */
  yaw: number
  pitch: number
  /** Horizontal field of view, radians. */
  hFov: number
}

export interface CameraStore {
  get: () => CameraState | null
  set: (state: CameraState | null) => void
  subscribe: (listener: () => void) => () => void
}

export function createCameraStore(): CameraStore {
  let state: CameraState | null = null
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set: (next) => {
      state = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

/** For `useSyncExternalStore` during prerender, where there is no camera. */
export const noCamera = (): CameraState | null => null
