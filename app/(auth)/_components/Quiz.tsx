'use client'

import { BtnLink } from '@/components/redesign/ui'
import { WordArt } from '@/components/redesign/WordArt'
import { useLayout } from '@/components/redesign/useLayout'
import type { useQuiz } from './useQuiz'

/** "GDZIE TO JEST?" on the strip with the photo, and three floors to choose from. Without a photo it leads to the guest game instead. */
export function Quiz({ src, floors, picked, answer, streak, pick }: ReturnType<typeof useQuiz>) {
  const { phone } = useLayout()
  const look = (floor: number) => (!answer ? '' : floor === answer.floor ? 'ok' : floor === picked ? 'no' : 'dim')
  return (
    <>
      <div role="img" aria-label="Gdzie to jest?"><WordArt text="GDZIE TO JEST?" cut max={phone ? 27 : 46} width={phone ? 340 : 620} /></div>
      {src ? (
        <div className="lans" role="group" aria-label="Na ścianie jest panorama ze szkoły. Które to piętro?">
          {floors.map((floor, k) => (
            <span className="btnw" key={k}>
              <button type="button" className={`lan ${look(floor)}`} aria-label={`P${floor}, piętro ${floor}`} aria-disabled={picked !== null || undefined} onClick={() => pick(floor)}>P{floor}</button>
            </span>
          ))}
          {!answer && <span className="lhint">Zgadnij piętro</span>}
          <span className="stks" role="status">
            {answer && (
              <span className={`tp lmsg ${answer.right ? 'ok' : 'bad'}`}>
                {answer.right ? (streak > 1 ? `Trafione! Seria: ${streak}` : 'Trafione! Masz oko.') : `Pudło, to było P${answer.floor}.`}
              </span>
            )}
          </span>
        </div>
      ) : (
        <div className="lans"><BtnLink href="/guest-game" tone="c">Zagraj i zgadnij</BtnLink></div>
      )}
    </>
  )
}
