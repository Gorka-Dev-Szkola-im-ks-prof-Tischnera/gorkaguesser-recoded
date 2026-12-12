import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Kontakt"
      status="Otwieram skrzynkę"
      blob="blobThinkingSm"
      pano={3}
      tipCategory="community"
      tone="var(--gg-cyan)"
    />
  )
}
