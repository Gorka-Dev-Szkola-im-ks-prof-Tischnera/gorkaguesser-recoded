import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Klasy"
      status="Liczę punkty klas"
      blob="blobLaughingSm"
      pano={1}
      tipCategory="community"
      tone="var(--gg-orange)"
      sticker={['fun', 'flag']}
    />
  )
}
