import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Puzzle dnia"
      status="Tasuję kawałki"
      blob="blobThinkingSm"
      pano={3}
      tipCategory="map"
      tone="var(--gg-cyan)"
      sticker={['fun', 'puzzle']}
    />
  )
}
