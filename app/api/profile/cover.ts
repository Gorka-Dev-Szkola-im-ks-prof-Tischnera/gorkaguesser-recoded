/**
 * The addresses of the covers a player uploaded. They carry the player's id, so PATCH /api/profile can put an older one back ("Cofnij")
 * and still refuse every other address: nothing on a profile loads from somewhere we do not know.
 */
const prefix = (userId: number) => `banners/banner-${userId}-`

export const coverKey = (userId: number, ext: string) => `${prefix(userId)}${Date.now()}.${ext}`

export function isOwnCover(url: string, userId: number): boolean {
  const uploads = `${(process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '')}/${prefix(userId)}`
  // Any plain ending: the first uploads kept the one of the player's own file (.jpeg, .jfif).
  return url.startsWith(uploads) && /^\d+\.[a-z0-9]{1,10}$/.test(url.slice(uploads.length))
}
