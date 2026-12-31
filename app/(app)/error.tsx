'use client'

import { ErrorEnd } from '@/features/states/ErrorEnd'

/** A page of the game fell over. The shell around it stays: the socket, a chest that is being opened, the way back to a room. */
export default function AppError(props: { error: unknown; retry: () => void }) {
  return <ErrorEnd {...props} />
}
