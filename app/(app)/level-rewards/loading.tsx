import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Karnet"
      status="Liczę poziomy"
      blob="blobCelebrateSm"
      pano={2}
      tipCategory="progression"
      tone="var(--gg-lime)"
      sticker={['fun', 'treasure-chest']}
    />
  )
}
