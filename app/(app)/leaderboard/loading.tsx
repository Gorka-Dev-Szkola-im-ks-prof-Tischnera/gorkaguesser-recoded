import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Ranking"
      status="Liczę punkty"
      blob="blobCoolSm"
      pano={5}
      tipCategory="progression"
      tone="var(--gg-yellow)"
      sticker={['fun', 'trophy']}
    />
  )
}
