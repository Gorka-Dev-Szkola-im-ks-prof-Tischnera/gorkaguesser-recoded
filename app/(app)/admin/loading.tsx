import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Panel admina"
      status="Otwieram panel"
      blob="blobCoolSm"
      pano={2}
      tone="var(--gg-purple)"
      ink="#fff"
      sticker={['fun', 'chart']}
    />
  )
}
