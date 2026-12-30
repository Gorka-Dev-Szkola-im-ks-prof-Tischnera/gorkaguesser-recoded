'use client'

import { useState } from 'react'

const ROWS = 25

/** Pages of a list that is already here as a whole. */
export function usePage<Row>(all: readonly Row[]) {
  const [asked, setAsked] = useState(1)
  const pages = Math.max(1, Math.ceil(all.length / ROWS))
  const page = Math.min(asked, pages)
  return { rows: all.slice((page - 1) * ROWS, page * ROWS), page, pages, onPage: setAsked }
}
