'use client'

import { useState } from 'react'
import { say } from '@/components/redesign/app/say'
import type { PlanPoint } from '@/components/map/FloorPlanCanvas'
import { bearingBetween, normalizeAngle, type ExplorePanoramaDTO, type PanoramaHotspotDTO } from '@/lib/mapAreas'
import type { CameraStore } from './cameraStore'

/** What an admin does inside a 360: labels on its walls, and which way of the plan it faces. The routes check the role themselves. */

export type LabelDraft = Pick<PanoramaHotspotDTO, 'yaw' | 'pitch' | 'name' | 'description' | 'roomType'>
type Mode = 'look' | 'place' | 'write' | 'direction'

/** A click this near the dot says nothing about a direction, in plan pixels. */
const TOO_NEAR_PX = 20

async function send(url: string, method: 'POST' | 'PUT' | 'DELETE', body: object): Promise<boolean> {
  try {
    return (await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).ok
  } catch {
    return false
  }
}

export function useSphereEditor({ panorama, camera, reload, turned }: { panorama: ExplorePanoramaDTO; camera: CameraStore; /** fetch the labels again */ reload: (id: number) => void; turned: (id: number, northYaw: number) => void }) {
  const [now, setNow] = useState<{ of: number; mode: Mode; draft: LabelDraft | null }>({ of: panorama.id, mode: 'look', draft: null })
  const [busy, setBusy] = useState(false)
  // whatever was going on belonged to the 360 it started in
  const { mode, draft } = now.of === panorama.id ? now : { mode: 'look' as const, draft: null }
  const go = (to: Mode, d: LabelDraft | null = null) => setNow({ of: panorama.id, mode: to, draft: d })
  const labels = `/api/admin/panoramas/${panorama.id}/hotspots`

  async function add(label: LabelDraft) {
    setBusy(true)
    const ok = await send(labels, 'POST', { ...label, name: label.name.trim() })
    setBusy(false)
    if (!ok) return void say('Nie udało się zapisać etykiety', { bad: true })
    reload(panorama.id)
    go('look')
    say('Etykieta zapisana')
  }

  async function remove(label: PanoramaHotspotDTO) {
    if (!(await send(labels, 'DELETE', { id: label.id }))) return void say('Nie udało się usunąć etykiety', { bad: true })
    reload(panorama.id)
    const { yaw, pitch, name, description, roomType } = label
    say('Etykieta usunięta', { undo: () => void add({ yaw, pitch, name, description, roomType }) })
  }

  async function face(northYaw: number, done?: string) {
    setBusy(true)
    const ok = await send(`/api/admin/panoramas/${panorama.id}`, 'PUT', { northYaw })
    setBusy(false)
    if (!ok) return void say('Nie udało się zapisać kierunku', { bad: true })
    turned(panorama.id, northYaw)
    if (done) {
      go('look')
      say(done)
    }
  }

  return {
    mode,
    draft,
    busy,
    go,
    write: (change: Partial<LabelDraft>) => draft && go('write', { ...draft, ...change }),
    /** a click on the photo while a label is being placed */
    placeAt: (yaw: number, pitch: number) => go('write', { yaw, pitch, name: '', description: '', roomType: 'classroom' }),
    add,
    remove,
    /** The camera looks at something, and here is the same thing on the plan: that fixes which way the photo faces. */
    pointAt: (at: PlanPoint) => {
      const cam = camera.get()
      if (cam?.panoramaId !== panorama.id || busy) return
      if (Math.hypot(at.x - panorama.x, at.y - panorama.y) < TOO_NEAR_PX) return void say('Kliknij dalej od kropki, w miejsce, na które patrzysz', { bad: true })
      void face(normalizeAngle(cam.yaw - bearingBetween(panorama, at)), 'Kierunek zapisany. Strzałki stoją już na podłodze.')
    },
    nudge: (degrees: number) => {
      if (panorama.northYaw !== null && !busy) void face(normalizeAngle(panorama.northYaw + (degrees * Math.PI) / 180))
    },
  }
}

export type SphereEditor = ReturnType<typeof useSphereEditor>
