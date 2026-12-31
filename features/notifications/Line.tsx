'use client'

import { useState, type ReactNode } from 'react'
import { PlayerName } from '@/components/player'
import { Face } from '@/features/people/Face'
import { nick } from '@/features/people/Person'
import type { Actor } from './useNotifications'

/** Longer than this is folded until the player asks for the rest. */
const SHORT = 130

function Words({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  if (text.length <= SHORT) return <p className="wp6-say">{text}</p>
  return (
    <>
      <p className={`wp6-say ${open ? '' : 'fold'}`}>{text}</p>
      <button type="button" className="lnk" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Zwiń' : 'Rozwiń'}</button>
    </>
  )
}

/**
 * One notification: the face of the player it is about (their nick starts the sentence, worn as they wear it) or an icon, what happened,
 * when, and under it what can be done, or how it ended.
 */
export function Line({ who, icon, title, when, text, fresh, done, tall, children }: {
  who?: Actor | null
  icon: string
  title: string
  when: string
  text?: string
  /** nobody has read it yet */
  fresh: boolean
  done?: string
  /** has more than one row of buttons */
  tall?: boolean
  children?: ReactNode
}) {
  return (
    <li className="rww">
      <div className={`rw wp6-note ${fresh ? '' : 'dim'} ${tall ? 'ntall' : ''}`}>
        {who ? <Face who={who} /> : <span aria-hidden className="nic"><span className={`ic ${icon}`} /></span>}
        <div className="gg-grow">
          <b>{who && <><PlayerName name={nick(who)} nameEffect={who.cosmetics.nameEffect} fontName={who.cosmetics.fontName} truncate={false} />{' '}</>}{title}</b>
          <small>{when}</small>
          {text && <Words text={text} />}
          {done ? <span className="sent">{done}</span> : children}
        </div>
        {fresh && <span className="dotn" role="img" aria-label="Nowe" />}
      </div>
    </li>
  )
}

/** The answers of a line. */
export const Answers = ({ children }: { children: ReactNode }) => <div className="wp6-ans">{children}</div>
