'use client'

import { useChestStore } from '@/features/chests/chestStore'
import { ChestScene } from './ChestScene'
import { DrinkScene } from './DrinkScene'
import { GiftScene } from './GiftScene'
import { LevelScene } from './LevelScene'
import { closeScene, useLootStore } from './lootStore'
import { WearScene } from './WearScene'

/** The loot screen that is up now, over whatever page. One at a time, and a chest first: the server is in the middle of it. */
export function LootLayer() {
  const chest = useChestStore((s) => s.pending)
  const scene = useLootStore((s) => s.scenes[0])
  if (chest) return <ChestScene key={`chest ${chest.openingId}`} chest={chest} />
  if (!scene) return null
  const close = () => closeScene(scene.n)
  switch (scene.kind) {
    case 'drink':
      return <DrinkScene key={scene.n} ask={scene.ask} onClose={close} />
    case 'wear':
      return <WearScene key={scene.n} ask={scene.ask} onClose={close} />
    case 'gift':
      return <GiftScene key={scene.n} ask={scene.ask} onClose={close} />
    case 'level':
      return <LevelScene key={scene.n} unlocked={scene.unlocked} level={scene.level} onClose={close} />
  }
}
