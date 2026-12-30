'use client'

import { useEffect, useState } from 'react'

/** app/api/admin/cosmetics takes no more, and only these. */
const MAX_MB = 5
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']

/** A picture of a thing: the one it has, or the file that will take its place. */
export function PicturePick({ name, file, now, onPick, onRefuse }: { name: string; file: File | null; now: string | null; onPick: (file: File) => void; onRefuse: (why: string) => void }) {
  const [shown, setShown] = useState<{ file: File; url: string } | null>(null)
  const url = shown?.url
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  const take = (picked: File | undefined) => {
    if (!picked) return
    if (!TYPES.includes(picked.type)) return onRefuse('To nie jest PNG, JPG, WEBP, GIF ani SVG.')
    if (picked.size > MAX_MB * 1024 * 1024) return onRefuse(`Ten plik ma ponad ${MAX_MB} MB.`)
    setShown({ file: picked, url: URL.createObjectURL(picked) })
    onPick(picked)
  }
  const src = file && shown?.file === file ? shown.url : now
  return (
    <div className="wp13-field">
      <span>{name}</span>
      <label className={`drop ${file ? 'got' : ''}`}>
        <span className={`thumb wp13-thing ${src ? '' : 'none'}`} style={src ? { backgroundImage: `url("${src}")` } : undefined} />
        <span>{file ? file.name : now ? 'Zmień' : 'Wybierz plik'}<small>PNG, JPG, WEBP, GIF albo SVG, do {MAX_MB} MB</small></span>
        <input className="sr-only" type="file" accept={TYPES.join(',')} aria-label={name} onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
      </label>
    </div>
  )
}
