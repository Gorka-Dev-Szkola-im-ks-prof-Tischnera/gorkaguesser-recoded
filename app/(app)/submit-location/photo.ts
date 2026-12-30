/*
 * What app/api/locations/submit takes. It checks everything again; here it is said before anybody waits for a big file to go up.
 */

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PHOTO_MB = 20
/** Places one player can send in a day. */
export const PLACES_A_DAY = 5

const MB = 1024 * 1024
/** width / height: a sphere on a flat picture is twice as wide as it is high, and an app may cut it by a hair */
const RATIO = [1.9, 2.1]

function sizeOf(url: string): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = () => resolve(null)
    img.src = url
  })
}

/** Why this file will not do, or `null` when it will. */
export async function faultIn(file: File, url: string): Promise<string | null> {
  if (!PHOTO_TYPES.includes(file.type)) return 'To nie jest JPG, PNG ani WEBP. Zapisz zdjęcie w jednym z tych formatów.'
  if (file.size > PHOTO_MB * MB) return `Ten plik ma ${Math.ceil(file.size / MB)} MB, a zmieści się ${PHOTO_MB} MB.`
  const size = await sizeOf(url)
  if (!size) return 'Nie da się otworzyć tego pliku. Wyeksportuj zdjęcie jeszcze raz.'
  const ratio = size.w / size.h
  if (ratio < RATIO[0] || ratio > RATIO[1]) return `To zdjęcie ma ${size.w} na ${size.h} pikseli, a zdjęcie 360° jest dwa razy szersze niż wyższe.`
  return null
}

/** Sends the form. XMLHttpRequest, because fetch() cannot say how much has gone up, and 20 MB from a phone takes its time. */
export function sendPlace(form: FormData, onPart: (percent: number) => void): Promise<{ status: number; error: string | null }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/locations/submit')
    xhr.responseType = 'json'
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onPart(Math.floor((e.loaded / e.total) * 100)) }
    xhr.onloadend = () => resolve({ status: xhr.status, error: (xhr.response as { error?: string } | null)?.error ?? null })
    xhr.send(form)
  })
}
