'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { LayoutSide } from '@/lib/redesign/layoutGuess'

const Guess = createContext<LayoutSide>('ph')

/** Carries the server's guess (lib/redesign/layoutGuess.ts) from the root layout to every useLayout(). */
export function LayoutGuess({ side, children }: { side: LayoutSide; children: ReactNode }) {
  return <Guess.Provider value={side}>{children}</Guess.Provider>
}

export const useLayoutGuess = () => useContext(Guess)
