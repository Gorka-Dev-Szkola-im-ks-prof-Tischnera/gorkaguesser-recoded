'use client'

import { ErrorEnd } from '@/features/states/ErrorEnd'

/** What the groups cannot catch themselves: signing in, and a layout of theirs that found no database (loadShell in each of them). */
export default function RootError(props: { error: unknown; retry: () => void }) {
  return <ErrorEnd {...props} />
}
