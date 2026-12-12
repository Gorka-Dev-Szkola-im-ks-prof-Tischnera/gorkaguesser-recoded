import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Zdobywaj"
      status="Liczę nagrody"
      blob="blobMoneySm"
      pano={4}
      tipCategory="economy"
      tone="var(--gg-lime)"
      sticker={['fun', 'treasure-chest']}
    />
  )
}
