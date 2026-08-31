'use client'

import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import ReactCrop, { type Crop, centerCrop, makeAspectCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { GGButton, GGMeta, GGModal } from '@/components/gg'
import type { Profile } from './types'

export function AvatarCropModal({
  file,
  previewSrc,
  onClose,
  setProfile,
}: {
  file: File
  previewSrc: string
  onClose: () => void
  setProfile: Dispatch<SetStateAction<Profile | null>>
}) {
  const router = useRouter()
  const [crop, setCrop] = useState<Crop>()
  const cropImgRef = useRef<HTMLImageElement>(null)

  async function uploadAvatarRaw(fd: FormData) {
    const res = await fetch('/api/profile/avatar', { method: 'POST', body: fd })
    const j = await res.json()
    if (res.ok) {
      toast.success('Avatar zaktualizowany')
      setProfile((p) => p ? { ...p, avatarUrl: j.avatarUrl } : p)
      router.refresh()
    } else {
      toast.error(j.error)
    }
  }

  function onCropImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: width, naturalHeight: height } = e.currentTarget
    const c = centerCrop(makeAspectCrop({ unit: '%', width: 80 }, 1, width, height), width, height)
    setCrop(c)
  }

  async function handleCropConfirm() {
    if (!crop || !cropImgRef.current || !file) return
    const img = cropImgRef.current
    const cropX = Math.round((crop.x / 100) * img.naturalWidth)
    const cropY = Math.round((crop.y / 100) * img.naturalHeight)
    const cropW = Math.round((crop.width / 100) * img.naturalWidth)
    const cropH = Math.round((crop.height / 100) * img.naturalHeight)

    if (file.type === 'image/gif') {
      // Server-side crop preserves animation — send original GIF + crop coords
      const fd = new FormData()
      fd.append('avatar', file)
      fd.append('cropX', String(cropX))
      fd.append('cropY', String(cropY))
      fd.append('cropW', String(cropW))
      fd.append('cropH', String(cropH))
      onClose()
      await uploadAvatarRaw(fd)
    } else {
      // Canvas-bake for static images
      const canvas = document.createElement('canvas')
      const size = 256
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, size, size)
      canvas.toBlob(async (blob) => {
        if (!blob) return
        const fd = new FormData()
        fd.append('avatar', new File([blob], 'avatar.png', { type: 'image/png' }))
        onClose()
        await uploadAvatarRaw(fd)
      }, 'image/png')
    }
  }

  return (
    <GGModal
      title="Przytnij zdjęcie"
      onClose={onClose}
      width={430}
      dismissible={false}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <GGButton onClick={handleCropConfirm} size="sm" className="text-sm">Ustaw zdjęcie</GGButton>
        </>
      }
    >
      <div className="flex flex-col gap-3 p-5">
        {file?.type === 'image/gif' && (
          <GGMeta>GIF ZOSTANIE PRZYCIĘTY Z ZACHOWANIEM ANIMACJI</GGMeta>
        )}
        <ReactCrop crop={crop} onChange={(_, pct) => setCrop(pct)} aspect={1} circularCrop>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={cropImgRef} src={previewSrc} alt="Podgląd przycinania" className="max-h-72 border-2 border-[var(--gg-edge)]" onLoad={onCropImageLoad} />
        </ReactCrop>
      </div>
    </GGModal>
  )
}
