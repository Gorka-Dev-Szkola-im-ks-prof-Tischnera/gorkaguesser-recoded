import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

export default function Loading() {
  return (
    <GGLoadingScreen
      title="Versus"
      status="Wczytuję arenę"
      blob="blobNervousSm"
      pano={5}
      tipCategory="versus"
      tone="var(--gg-pink)"
      sticker={['fun', 'chess-pawn']}
    />
  )
}
