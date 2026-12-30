'use client'

import { useEffect, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'

/** A place as the browser knows it: a sealed ticket and the floors to choose from (app/(auth)/_lib/quiz.ts). */
export interface QuizPlace {
  ticket: string
  floors: number[]
}

interface Answer {
  right: boolean
  floor: number
  next: QuizPlace | null
}

export const pictureOf = (place: QuizPlace) => `/login/quiz?t=${place.ticket}`

/**
 * One round before you sign in: a photo and three floors, answered by the server, then the next photo.
 * A picture that does not come is skipped. `src` is null when there is nothing left to guess.
 */
export function useQuiz(first: QuizPlace[]) {
  const [queue, setQueue] = useState(first)
  const [turn, setTurn] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [streak, setStreak] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const place = queue.at(0)
  const src = place ? pictureOf(place) : null

  useEffect(() => () => clearTimeout(timer.current), [])

  // The strip shows the picture as a CSS background, which says nothing when it fails.
  useEffect(() => {
    if (!src) return
    const picture = new Image()
    picture.onerror = () => setQueue((q) => q.slice(1))
    picture.src = src
    return () => {
      picture.onerror = null
    }
  }, [src])

  const pick = async (floor: number) => {
    if (!place || picked !== null) return
    setPicked(floor)
    const res = await fetch('/login/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket: place.ticket, floor }),
    }).catch(() => null)
    const said: Answer | null = res?.ok ? await res.json().catch(() => null) : null
    if (!said) {
      setPicked(null)
      // a ticket lasts for hours, so mostly this is a page that was left open since yesterday
      say(res?.status === 429 ? 'Za szybko. Chwila przerwy.' : 'Nie udało się sprawdzić. Odśwież stronę.', { bad: true })
      return
    }
    setAnswer(said)
    setStreak((n) => (said.right ? n + 1 : 0))
    sfx.play(said.right ? 'good' : 'bad')
    const rest = [...queue.slice(1), ...(said.next ? [said.next] : [])]
    if (rest[0]) new Image().src = pictureOf(rest[0])
    timer.current = setTimeout(() => {
      setQueue(rest)
      setTurn((n) => n + 1)
      setPicked(null)
      setAnswer(null)
    }, prefersReducedMotion() ? 1400 : 2100)
  }

  return { src, turn, floors: place?.floors ?? [], picked, answer, streak, pick }
}
