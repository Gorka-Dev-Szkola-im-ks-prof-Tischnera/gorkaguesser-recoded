'use client'

import { Toast } from '../ui'
import { useLayout } from '../useLayout'
import { Over } from './Over'
import { hush, useSay } from './say'

/** Draws what say() was told. Once, in the root layout. */
export function SayHost() {
  const line = useSay((s) => s.line)
  const { phone } = useLayout()
  if (!line) return null
  return (
    <Over layer="say" key={line.n}>
      <Toast
        phone={phone}
        loud={line.bad}
        undoText={line.undoText}
        undo={line.undo && (() => {
          hush(line.n)
          line.undo?.()
        })}
      >
        {line.text}
      </Toast>
    </Over>
  )
}
