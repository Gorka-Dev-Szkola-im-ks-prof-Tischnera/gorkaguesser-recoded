import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Profil"
      status="Wczytuję profil"
      blob="blobCoolSm"
      pano={6}
      tipCategory="progression"
      tone="var(--gg-cyan)"
      sticker={['fun', 'trophy']}
    />
  )
}
