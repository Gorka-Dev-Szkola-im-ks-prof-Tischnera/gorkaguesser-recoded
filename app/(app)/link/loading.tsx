import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Połączenie"
      status="Łączę konta"
      blob="blobIdleSm"
      pano={1}
      tipCategory="community"
      tone="var(--gg-cyan)"
    />
  )
}
