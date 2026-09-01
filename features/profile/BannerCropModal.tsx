'use client'

import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import ReactCrop, { type Crop, centerCrop, makeAspectCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { GGButton, GGMeta, GGModal } from '@/components/gg'
import type { Profile } from './types'

export function BannerCropModal({
  file,
  previewSrc,
  initialBlurBg,
  onClose,
  setProfile,
}: {
  file: File
  previewSrc: string
  initialBlurBg: boolean
  onClose: () => void
  setProfile: Dispatch<SetStateAction<Profile | null>>
}) {
  const [bannerCrop, setBannerCrop] = useState<Crop>()
  const bannerCropImgRef = useRef<HTMLImageElement>(null)
  const [bannerCropBlurBg, setBannerCropBlurBg] = useState(initialBlurBg)

  function onBannerCropImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: width, naturalHeight: height } = e.currentTarget
    const c = centerCrop(makeAspectCrop({ unit: '%', width: 100 }, 4, width, height), width, height)
    setBannerCrop(c)
  }

  async function handleBannerCropConfirm() {
    if (!bannerCrop || !bannerCropImgRef.current || !file) return
    const img = bannerCropImgRef.current
    const cropX = Math.round((bannerCrop.x / 100) * img.naturalWidth)
    const cropY = Math.round((bannerCrop.y / 100) * img.naturalHeight)
    const cropW = Math.round((bannerCrop.width / 100) * img.naturalWidth)
    const cropH = Math.round((bannerCrop.height / 100) * img.naturalHeight)

    const uploadBanner = async (fd: FormData) => {
      fd.append('blurBg', String(bannerCropBlurBg))
      const res = await fetch('/api/profile/banner', { method: 'POST', body: fd })
      const j = await res.json()
      if (res.ok) {
        toast.success('Baner zaktualizowany')
        setProfile((p) => p ? { ...p, bannerUrl: j.bannerUrl, bannerBlurBg: j.bannerBlurBg } : p)
      } else {
        toast.error(j.error)
      }
    }

    if (file.type === 'image/gif') {
      // Server-side crop preserves animation
      const fd = new FormData()
      fd.append('banner', file)
      fd.append('cropX', String(cropX))
      fd.append('cropY', String(cropY))
      fd.append('cropW', String(cropW))
      fd.append('cropH', String(cropH))
      onClose()
      await uploadBanner(fd)
    } else {
      // Canvas-bake for static images (1400×350 = 4:1)
      const canvas = document.createElement('canvas')
      canvas.width = 1400
      canvas.height = 350
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, 1400, 350)
      canvas.toBlob(async (blob) => {
        if (!blob) return
        const fd = new FormData()
        fd.append('banner', new File([blob], 'banner.png', { type: 'image/png' }))
        onClose()
        await uploadBanner(fd)
      }, 'image/png')
    }
  }

  return (
    <GGModal
      title="Przytnij baner"
      onClose={onClose}
      width={720}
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
          <GGButton onClick={handleBannerCropConfirm} size="sm" className="text-sm">Ustaw baner</GGButton>
        </>
      }
    >
      <div className="flex flex-col gap-3 p-5">
        {file?.type === 'image/gif' && (
          <GGMeta>GIF ZOSTANIE PRZYCIĘTY Z ZACHOWANIEM ANIMACJI</GGMeta>
        )}
        <ReactCrop crop={bannerCrop} onChange={(_, pct) => setBannerCrop(pct)} aspect={4}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={bannerCropImgRef} src={previewSrc} alt="Podgląd przycinania baneru" className="max-h-72 w-full border-2 border-[var(--gg-edge)] object-contain" onLoad={onBannerCropImageLoad} />
        </ReactCrop>
        <label className="flex cursor-pointer select-none items-center gap-2.5">
          <input
            type="checkbox"
            checked={bannerCropBlurBg}
            onChange={(e) => setBannerCropBlurBg(e.target.checked)}
            className="h-4 w-4 accent-[var(--gg-pink)]"
          />
          <span className="font-ui text-sm font-bold text-[var(--gg-ink)]">Rozmyte tło</span>
          <GGMeta className="inline">— POKAŻ CAŁE ZDJĘCIE Z ROZMYTYM WYPEŁNIENIEM PO BOKACH</GGMeta>
        </label>
      </div>
    </GGModal>
  )
}
