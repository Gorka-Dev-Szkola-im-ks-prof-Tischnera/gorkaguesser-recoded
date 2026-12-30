import { useEffect, useState } from 'react'

let been = false

/** True the first time a play screen shows up in this tab: its rails slide in once, like the bar on top. On the way back from another page they are already there. */
export function useFirst(): boolean {
  const [first] = useState(() => !been)
  useEffect(() => {
    been = true
  }, [])
  return first
}
