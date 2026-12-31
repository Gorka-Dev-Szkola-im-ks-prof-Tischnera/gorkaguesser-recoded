'use client'

import { ErrorEnd } from '@/features/states/ErrorEnd'

/** The same for the pages to read, the guest game and the notices about one account. */
export default function PublicError(props: { error: unknown; retry: () => void }) {
  return <ErrorEnd {...props} />
}
