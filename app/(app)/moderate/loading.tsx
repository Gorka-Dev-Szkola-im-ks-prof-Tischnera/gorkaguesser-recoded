import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Moderacja"
      status="Otwieram kolejkę"
      blob="blobThinkingSm"
      pano={2}
      tipCategory="community"
      tone="var(--gg-purple)"
      ink="#fff"
    />
  )
}
