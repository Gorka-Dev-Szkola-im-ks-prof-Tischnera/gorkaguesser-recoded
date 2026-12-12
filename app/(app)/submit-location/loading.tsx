import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Nowa lokacja"
      status="Rozkładam mapę"
      blob="blobThinkingSm"
      pano={3}
      tipCategory="map"
      tone="var(--gg-lime)"
      sticker={['fun', 'flag']}
    />
  )
}
