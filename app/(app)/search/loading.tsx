import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Szukaj"
      status="Przeglądam graczy"
      blob="blobShockedSm"
      pano={6}
      tipCategory="social"
      tone="var(--gg-cyan)"
    />
  )
}
