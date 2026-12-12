import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Sklep"
      status="Otwieram sklep"
      blob="blobMoneySm"
      pano={4}
      tipCategory="economy"
      sticker={['fun', 'gift']}
    />
  )
}
