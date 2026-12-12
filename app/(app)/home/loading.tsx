import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Menu"
      status="Rozkładam menu"
      blob="blobCoolSm"
      pano={1}
      tipCategory="progression"
      sticker={['fun', 'rocket']}
    />
  )
}
