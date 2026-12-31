'use client'

import { useState } from 'react'

/**
 * What is open next to a list. The list's own row is the freshest; when a change moved it out of the filter, what was known about it stays
 * open together with what was changed here. Until something is picked it is the first row, as there is room for it on a computer.
 */
export function usePicked<Row extends { id: number }>(rows: Row[]) {
  const [picked, setPicked] = useState<Row | null>(null)
  const row = picked ? (rows.find((r) => r.id === picked.id) ?? picked) : rows.at(0)
  return {
    row,
    open: picked !== null,
    pick: setPicked,
    /** Something changed about the open one: keep it open, whatever the list does next. */
    patch: (change: Partial<Row>) => {
      if (row) setPicked({ ...row, ...change })
    },
  }
}
