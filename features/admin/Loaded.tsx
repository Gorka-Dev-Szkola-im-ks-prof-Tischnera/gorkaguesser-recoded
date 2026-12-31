import type { ReactNode } from 'react'
import { settle } from './load/settle'
import { LoadFailed } from './LoadFailed'

/** Shows what `load` brings, or says that it did not come. */
export async function Loaded<T>({ what, load, children }: { /** for the log */ what: string; load: () => Promise<T>; children: (data: T) => ReactNode }) {
  const got = await settle(what, load)
  return got.ok ? children(got.data) : <LoadFailed />
}
