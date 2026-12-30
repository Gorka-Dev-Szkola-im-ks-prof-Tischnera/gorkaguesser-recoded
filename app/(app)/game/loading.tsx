import { GameStart } from '@/features/game/screen/GameStart'

/** The words of the first round come up here already, so the way from GRAJ to the photo is one picture. */
export default function Loading() {
  return <GameStart still={false} />
}
