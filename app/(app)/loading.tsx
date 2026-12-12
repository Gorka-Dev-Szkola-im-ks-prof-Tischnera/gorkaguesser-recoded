import GGLoadingScreen from '@/components/gg/GGLoadingScreen'

/* The fallback for every (app) route without a loading screen of its own.
   Per-segment screens set the title, blob and tip pool; see GGLoadingScreen. */
export default function Loading() {
  return (
    <GGLoadingScreen
      title="Chwileczkę"
      status="Wczytuję"
      blob="blobIdleSm"
      pano={2}
    />
  )
}
