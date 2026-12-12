import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Solo"
      status="Szukam miejsca"
      blob="blobThinkingSm"
      pano={3}
      tipCategory="gameplay"
      tone="var(--gg-pink)"
      sticker={['fun', 'target']}
    />
  )
}
