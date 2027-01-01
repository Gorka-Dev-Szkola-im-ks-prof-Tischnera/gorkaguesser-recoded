import { ALLOWED_IMAGE_TYPES, MAX_AVATAR_SIZE_BYTES } from '@/lib/constants'

export type PictureKind = 'avatar' | 'banner'

/** What a file input offers. A phone turns its own format into a JPG because of this list. */
export const PICTURE_TYPES = ALLOWED_IMAGE_TYPES.join(',')

const AVATAR = 256
/** The longer side of a cover: sharp on a big screen, small enough to send. */
const COVER = 2000

/** Part of a picture, in percent of it. */
export interface Part { x: number; y: number; width: number; height: number }

/** A picture that is cut and waits for "Zapisz". */
export interface CutPicture {
  file: File
  /** The browser cannot cut a GIF without stopping it, so the server does it from these numbers. */
  numbers?: Record<'cropX' | 'cropY' | 'cropW' | 'cropH', number>
  /** object URL of what it will look like */
  preview: string
}

export const isGif = (file: File) => file.type === 'image/gif'

/** Why this file cannot be used, or null. Only a GIF is sent as it is, so only a GIF can be too big. */
export function refuse(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'Wybierz plik JPG, PNG, WebP albo GIF'
  if (isGif(file) && file.size > MAX_AVATAR_SIZE_BYTES) return `GIF może mieć najwyżej ${MAX_AVATAR_SIZE_BYTES / 1024 / 1024} MB`
  return null
}

/** Cuts `part` out of the picture that `img` shows. Null when the browser cannot. */
export async function cut(kind: PictureKind, file: File, img: HTMLImageElement, part: Part): Promise<CutPicture | null> {
  const left = Math.round((part.x / 100) * img.naturalWidth)
  const top = Math.round((part.y / 100) * img.naturalHeight)
  const width = Math.max(1, Math.min(img.naturalWidth - left, Math.round((part.width / 100) * img.naturalWidth)))
  const height = Math.max(1, Math.min(img.naturalHeight - top, Math.round((part.height / 100) * img.naturalHeight)))
  const scale = Math.min(1, COVER / Math.max(width, height))

  const canvas = document.createElement('canvas')
  canvas.width = kind === 'avatar' ? AVATAR : Math.max(1, Math.round(width * scale))
  canvas.height = kind === 'avatar' ? AVATAR : Math.max(1, Math.round(height * scale))
  const pen = canvas.getContext('2d')
  if (!pen) return null
  if (kind === 'banner') {
    // a JPG has no see-through parts: they take the colour of the wall
    pen.fillStyle = '#24094a'
    pen.fillRect(0, 0, canvas.width, canvas.height)
  }
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(img, left, top, width, height, 0, 0, canvas.width, canvas.height)

  const type = kind === 'avatar' ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.88))
  if (!blob) return null
  const preview = URL.createObjectURL(blob)
  if (isGif(file)) return { file, numbers: { cropX: left, cropY: top, cropW: width, cropH: height }, preview }
  return { file: new File([blob], kind === 'avatar' ? 'avatar.png' : 'cover.jpg', { type }), preview }
}

/** The body for POST /api/profile/avatar and POST /api/profile/banner. */
export function formOf(kind: PictureKind, picture: CutPicture, more: Record<string, string> = {}): FormData {
  const form = new FormData()
  form.append(kind, picture.file)
  for (const [name, value] of Object.entries({ ...picture.numbers, ...more })) form.append(name, String(value))
  return form
}

const CONSENT = 'uploadConsent'

/** Whether this browser's player has agreed to the rules for pictures. */
export function agreedToRules(): boolean {
  try {
    return localStorage.getItem(CONSENT) === '1'
  } catch {
    return false
  }
}
export function agreeToRules() {
  try {
    localStorage.setItem(CONSENT, '1')
  } catch {
    // a browser without storage asks again next time
  }
}
