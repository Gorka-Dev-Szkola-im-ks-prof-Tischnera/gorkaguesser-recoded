'use client'

import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { UserAvatar } from '@/components/UserAvatar'
import UploadConsentModal from '@/components/UploadConsentModal'
import { ggIcon, ggSvg } from '@/lib/ggAssets'
import { GGGrain, GGIcon, GGSticker } from '@/components/gg'
import type { ProfileThemeConfig } from '@/lib/profileThemes'
import { AvatarCropModal } from './AvatarCropModal'
import { BannerCropModal } from './BannerCropModal'
import type { Profile } from './types'

export function AvatarBannerHeader({
  profile,
  setProfile,
  theme,
  themed,
}: {
  profile: Profile
  setProfile: Dispatch<SetStateAction<Profile | null>>
  theme: ProfileThemeConfig
  themed: boolean
}) {
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const avatarGifInputRef = useRef<HTMLInputElement>(null)
  const bannerInputRef = useRef<HTMLInputElement>(null)
  const bannerGifInputRef = useRef<HTMLInputElement>(null)

  // Upload consent modal
  const [showConsent, setShowConsent] = useState(false)
  const pendingUploadRef = useRef<'avatar' | 'banner' | 'avatarGif' | 'bannerGif' | null>(null)

  // Avatar popup
  const [showAvatarPopup, setShowAvatarPopup] = useState(false)
  const avatarPopupRef = useRef<HTMLDivElement>(null)

  // Avatar crop modal
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [croppingFile, setCroppingFile] = useState<File | null>(null)

  // Banner crop modal
  const [bannerCropSrc, setBannerCropSrc] = useState<string | null>(null)
  const [bannerCroppingFile, setBannerCroppingFile] = useState<File | null>(null)

  function triggerUpload(type: 'avatar' | 'banner' | 'avatarGif' | 'bannerGif') {
    setShowAvatarPopup(false)
    if (typeof window !== 'undefined' && localStorage.getItem('uploadConsent') === '1') {
      if (type === 'avatar') avatarInputRef.current?.click()
      else if (type === 'banner') bannerInputRef.current?.click()
      else if (type === 'avatarGif') avatarGifInputRef.current?.click()
      else if (type === 'bannerGif') bannerGifInputRef.current?.click()
    } else {
      pendingUploadRef.current = type
      setShowConsent(true)
    }
  }

  function handleConsentAccepted() {
    setShowConsent(false)
    const type = pendingUploadRef.current
    pendingUploadRef.current = null
    if (type === 'avatar') avatarInputRef.current?.click()
    else if (type === 'banner') bannerInputRef.current?.click()
    else if (type === 'avatarGif') avatarGifInputRef.current?.click()
    else if (type === 'bannerGif') bannerGifInputRef.current?.click()
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    // All avatar types (including GIFs) go through the crop modal
    setCroppingFile(file)
    setCropSrc(URL.createObjectURL(file))
  }

  async function handleAvatarGifChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    // GIFs also go through the crop modal — server handles animated crop
    setCroppingFile(file)
    setCropSrc(URL.createObjectURL(file))
  }

  async function handleBannerChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    // All banners go through the crop modal
    setBannerCroppingFile(file)
    setBannerCropSrc(URL.createObjectURL(file))
  }

  return (
    <>
      <div className="relative mb-16">
        <div className="relative h-[190px] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] sm:h-[230px]">
          {profile.bannerUrl ? (
            <>
              {profile.bannerBlurBg && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={profile.bannerUrl} alt="" aria-hidden
                  className="absolute inset-0 h-full w-full scale-110 object-cover brightness-50 blur-2xl saturate-150" />
              )}
              <Image src={profile.bannerUrl} alt="" fill
                className={profile.bannerBlurBg ? 'object-contain' : 'object-cover'} unoptimized />
            </>
          ) : themed ? (
            <div className="absolute inset-0" style={{ background: theme.bannerGradient }} />
          ) : (
            <GGGrain className="absolute inset-0" />
          )}

          <span
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: 'linear-gradient(180deg, rgb(11 7 19 / 0.1) 0%, rgb(11 7 19 / 0.55) 100%)' }}
          />
          <GGSticker art="sparkleWhite" float={3.4} className="absolute right-[8%] top-[18%] w-8 opacity-80" />

          {profile.bannerUnlocked ? (
            <>
              <button
                type="button"
                onClick={() => triggerUpload('banner')}
                className="absolute bottom-3.5 right-3.5 z-[2] cursor-pointer -rotate-1 border-2 border-[#141118] bg-[var(--gg-yellow)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
              >
                Zmień baner
              </button>
              <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleBannerChange} />
              <input ref={bannerGifInputRef} type="file" accept="image/gif" className="hidden" onChange={handleBannerChange} />
            </>
          ) : (
            <Link
              href="/shop?category=unlock"
              className="absolute bottom-3.5 right-3.5 z-[2] inline-flex -rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[var(--gg-yellow)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] no-underline shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggSvg('lock')} alt="" aria-hidden draggable={false} className="w-3" />
              Odblokuj baner
            </Link>
          )}
        </div>

        {/* Avatar hanging off the banner */}
        <div className="absolute -bottom-11 left-6 sm:left-8" ref={avatarPopupRef}>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAvatarPopup((v) => !v)}
              aria-expanded={showAvatarPopup}
              aria-label="Zmień zdjęcie profilowe"
              className="group relative block cursor-pointer rounded-full border-2 bg-transparent p-0"
              style={{
                borderColor: theme.avatarRingColor,
                boxShadow: `0 0 0 4px ${theme.avatarOutlineRing}`,
                filter: 'drop-shadow(4px 5px 0 var(--gg-shadow))',
              }}
            >
              <UserAvatar
                avatarUrl={profile.avatarUrl}
                username={profile.username}
                size={96}
                frameEffect={profile.equippedFrame?.frameEffect}
              />
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ggIcon('fun', 'paintbrush')} alt="" aria-hidden draggable={false} className="w-7" />
              </span>
            </button>

            {profile.equippedFrame && (
              <GGSticker art="star" rotate={14} float={3.6} className="pointer-events-none absolute -right-6 -top-5 w-10" />
            )}

            <span className="pointer-events-none absolute -bottom-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] px-2.5 py-0.5 font-num text-xs shadow-[2px_2px_0_var(--gg-shadow)]"
              style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
            >
              LVL {profile.level}
            </span>
          </div>

          {/* Avatar popup */}
          {showAvatarPopup && (
            <div className="absolute left-0 top-full z-30 mt-5 min-w-[230px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
              <button
                type="button"
                onClick={() => triggerUpload('avatar')}
                className="flex w-full cursor-pointer items-center gap-2.5 border-0 border-b-2 border-dashed border-[var(--gg-rule)] bg-transparent px-4 py-3 text-left font-ui text-[13px] font-bold text-[var(--gg-ink)] transition-colors hover:text-[var(--gg-pink)]"
              >
                <GGIcon group="object" name="scissors" size={18} />
                Zmień zdjęcie profilowe
              </button>
              {profile.inventory.some((i) => i.item.category === 'unlock' && i.item.name.toLowerCase().includes('animowan')) ? (
                <button
                  type="button"
                  onClick={() => triggerUpload('avatarGif')}
                  className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-4 py-3 text-left font-ui text-[13px] font-bold text-[var(--gg-ink)] transition-colors hover:text-[var(--gg-pink)]"
                >
                  <GGIcon group="ui" name="lightning-bolt" size={18} />
                  Animowany avatar (GIF)
                </button>
              ) : (
                <Link
                  href="/shop"
                  className="flex items-center gap-2.5 px-4 py-3 font-ui text-[13px] font-bold text-[var(--gg-muted)] no-underline transition-colors hover:text-[var(--gg-pink)]"
                  onClick={() => setShowAvatarPopup(false)}
                >
                  <GGIcon group="object" name="shopping-cart" size={18} />
                  <span>Animowany avatar <span className="text-[var(--gg-pink)]">→ kup w sklepie</span></span>
                </Link>
              )}
            </div>
          )}

          <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          <input ref={avatarGifInputRef} type="file" accept="image/gif" className="hidden" onChange={handleAvatarGifChange} />
        </div>
      </div>

      {/* ── Avatar crop modal ─────────────────────────────────────────── */}
      {cropSrc && croppingFile && (
        <AvatarCropModal
          file={croppingFile}
          previewSrc={cropSrc}
          onClose={() => { setCropSrc(null); setCroppingFile(null) }}
          setProfile={setProfile}
        />
      )}

      {/* ── Banner crop modal ─────────────────────────────────────────── */}
      {bannerCropSrc && bannerCroppingFile && (
        <BannerCropModal
          file={bannerCroppingFile}
          previewSrc={bannerCropSrc}
          initialBlurBg={profile.bannerBlurBg}
          onClose={() => { setBannerCropSrc(null); setBannerCroppingFile(null) }}
          setProfile={setProfile}
        />
      )}

      {/* Upload consent modal */}
      {showConsent && (
        <UploadConsentModal onAccepted={handleConsentAccepted} onCancel={() => setShowConsent(false)} />
      )}
    </>
  )
}
