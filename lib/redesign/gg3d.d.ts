/** Live 3D items. WebGL2, no libraries. Every function returns null when WebGL2 is missing: show the still picture then. */

export interface GG3DCommon {
  /** prefers-reduced-motion or the in-app "mniej ruchu": no flying, no shaking, the result at once */
  calm?: boolean
  sound?: boolean
  /** plays the recordings: `sfx.scene` from lib/redesign/sfx. The scene only says which sound and when; `loop: false` ends one that lasts */
  sfx?: (name: string, options?: { rate?: number; gain?: number; at?: number; loop?: boolean }) => void
  /** what the browser may do with a finger on the canvas; 'none' while the canvas fills the screen */
  touch?: 'none' | 'pan-y'
  /** how far up the screen the middle of the item sits, in units of the model */
  up?: number
  /** the area of the scene that must fit: [width, height], 0 for "whatever comes out" */
  frame?: [number, number]
  on?: (event: string, value?: unknown) => void
}

export interface GG3DReward {
  /** a key of `models` or an address of a model */
  model: string
  up?: number
  size?: number
  turn?: number
  /** colour of the burst behind the prize */
  rgb?: string
  /** its sound when it comes out: drop1 common, drop2 rare, drop3 legendary */
  snd?: string
  /** printed labels: front and side of a carton */
  tex?: [string, string]
}

export interface ChestOptions extends GG3DCommon {
  /** chest, coin and gem are needed; the rest are the prizes */
  models: Record<string, string>
  rewards: GG3DReward[]
  /** ChestTier.hitsToOpen */
  hits?: number
  /** false for a gift: nothing to knock off */
  lock?: boolean
  /** false when there is no chest at all, only prizes coming out of the light (a new level) */
  box?: boolean
  /** false for an empty box with one thing in it */
  fill?: boolean
  /** the sound of the light: burst, or level when there is no chest */
  open?: string
  /** seconds before the first prize */
  wait?: number
  /** seconds each prize stays before the next one, 0 to wait for a tap */
  auto?: number
  /** where the prizes stop, as a part of the height of the canvas */
  prizeY?: number
  /** where prize number i flies to: canvas pixels */
  slot?: (index: number) => [number, number] | null
}

export interface ChestHandle {
  act(): void
  skip(): void
  reset(): void
  use(options: Partial<ChestOptions>): void
  /** canvas pixels of the padlock or of the chest, for a sticker that says BAM */
  where(what: 'lock' | 'box'): [number, number] | null
  sound(on: boolean): void
  /** true keeps the canvas alive for another scene */
  destroy(keep?: boolean): void
}

export interface JuiceOptions extends GG3DCommon {
  models: { juice: string; front: string; side: string; hero?: string }
  heroUp?: number
  /** colour of the burst, 0 to 1 each */
  rgb?: [number, number, number]
  /** what is seen going up the straw */
  liquid?: string
  floor?: string
  front?: number
  seconds?: number
  /** the sound of the boost that starts */
  done?: string
}

export interface JuiceHandle extends Pick<ChestHandle, 'reset' | 'sound' | 'destroy'> {
  use(options: Partial<JuiceOptions>): void
  /** drink while true */
  hold(on: boolean): void
  /** all of it in one go, for keyboards and anyone who cannot hold */
  drink(): void
}

export interface WearOptions extends GG3DCommon {
  models: { model: string }
  /** middle of the avatar under the canvas, in canvas pixels, and where it moves while the frame flies */
  at: [number, number]
  to?: [number, number]
  /** pixels per unit of the model: avatar diameter / 2 / 0.625 */
  px: number
  /** where the frame waits: x, y, size */
  offer?: [number, number, number]
  rgb?: [number, number, number]
  /** the sound of the frame that is on */
  done?: string
}

export type WearHandle = Pick<ChestHandle, 'act' | 'reset' | 'sound' | 'destroy'>

export interface ViewOptions extends GG3DCommon {
  models: { model: string; front?: string; side?: string }
  yaw?: number
  pitch?: number
  spin?: number
  at?: [number, number, number]
  scale?: number
}

export const GG3D: {
  chest(canvas: HTMLCanvasElement, options: ChestOptions): ChestHandle | null
  juice(canvas: HTMLCanvasElement, options: JuiceOptions): JuiceHandle | null
  wear(canvas: HTMLCanvasElement, options: WearOptions): WearHandle | null
  view(canvas: HTMLCanvasElement, options: ViewOptions): Pick<ChestHandle, 'sound' | 'destroy'> | null
  version: number
}
export default GG3D
