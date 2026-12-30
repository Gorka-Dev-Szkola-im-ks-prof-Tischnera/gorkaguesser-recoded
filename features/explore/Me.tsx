'use client'

import { useSyncExternalStore, type CSSProperties } from 'react'
import { bearingForYaw, type ExplorePanoramaDTO } from '@/lib/mapAreas'
import { noCamera, type CameraStore } from './cameraStore'

/**
 * Where you stand, and the slice of the plan you look at. The slice shows only for a 360 that knows its directions: one pointing the wrong way
 * is worse than none. It turns with the camera through the store, so a drag in the 360 renders this and nothing else.
 */
export function Me({ camera, at, style }: { camera: CameraStore; at: ExplorePanoramaDTO; style: CSSProperties }) {
  const cam = useSyncExternalStore(camera.subscribe, camera.get, noCamera)
  const bearing = cam?.panoramaId === at.id && at.northYaw !== null ? bearingForYaw(at.northYaw, cam.yaw) : null
  return <span className="xme" role="img" aria-label="Tu jesteś" style={style}>{bearing !== null && <i style={{ transform: `rotate(${bearing.toFixed(3)}rad)` }} />}</span>
}
