const STICKERS = ['heart', 'candy', 'planet', 'ufo', 'floppy', 'skull']

/** The six pictures a new player can start with, as files: `av-01` to `av-06` of the old set, in the same order. */
export const DEFAULT_FACES = STICKERS.map((name) => `/gg/r/3d/av-${name}.webp`)

/** Everybody has a face: without a picture of their own it is one of six stickers, always the same one for the same nick. */
export function faceOf(avatarUrl: string | null | undefined, username: string | null | undefined): string {
  if (avatarUrl) return avatarUrl
  let h = 0
  for (const ch of username ?? '') h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0
  return DEFAULT_FACES[h % DEFAULT_FACES.length]
}
