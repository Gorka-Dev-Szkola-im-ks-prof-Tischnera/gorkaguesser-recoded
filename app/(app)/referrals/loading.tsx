import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Zaproszenia"
      status="Wczytuję zaproszenia"
      blob="blobLaughingSm"
      pano={5}
      tipCategory="social"
      tone="var(--gg-pink)"
      sticker={['fun', 'gift']}
    />
  )
}
