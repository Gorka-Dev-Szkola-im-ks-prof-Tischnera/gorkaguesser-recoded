'use client'

import { usePlayer } from '@/components/redesign/app/player'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { Answers, Line } from './Line'
import { ago, iconOf, linkOf, openWord, titleOf } from './look'
import type { Actor, NotificationItem } from './useNotifications'

export interface RowProps {
  n: NotificationItem
  now: number
  onRead: () => void
}

/** Everything that is only read: what happened, and the way to the page it is about. `about` is somebody who did something: their face, and the sentence after their nick. */
export function PlainRow({ n, now, onRead, about }: RowProps & { about?: { who: Actor; does: string } }) {
  const me = usePlayer()
  const link = linkOf(n, me?.username)
  return (
    <Line who={about?.who} icon={iconOf(n.type)} title={about?.does ?? titleOf(n)} when={ago(n.createdAt, now)} text={about ? undefined : n.body} fresh={!n.read}>
      {link
        ? <Answers><BtnLink tone="y" small href={link} aria-label={`${openWord(link)}: ${titleOf(n)}`} onClick={onRead}>{openWord(link)}</BtnLink></Answers>
        : !n.read && <Answers><Btn tone="c" small className="wp6-ink" aria-label={`Przeczytane: ${titleOf(n)}`} onClick={onRead}>Jasne</Btn></Answers>}
    </Line>
  )
}
