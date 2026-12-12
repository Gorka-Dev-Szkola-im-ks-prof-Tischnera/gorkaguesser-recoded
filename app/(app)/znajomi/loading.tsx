import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Znajomi"
      status="Zbieram ekipę"
      blob="blobLaughingSm"
      pano={3}
      tipCategory="social"
      tone="var(--gg-lime)"
      sticker={['emoji', 'fist-bump']}
    />
  )
}
