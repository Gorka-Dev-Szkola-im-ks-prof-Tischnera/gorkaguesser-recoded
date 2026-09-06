import type { GorkaApiErrorCode } from './types'

/**
 * A failure in the GorkaAPI flow that already knows how it should be reported.
 *
 * Everything under `lib/gorkaapi/` throws this instead of a bare `Error`, so a
 * route handler never has to guess a code from a message: it catches, reads
 * `.code`, and puts it in the done-page query string. `message` is for the
 * server log only and is never shown to a player.
 */
export class GorkaApiError extends Error {
  readonly code: GorkaApiErrorCode

  constructor(code: GorkaApiErrorCode, message?: string, options?: { cause?: unknown }) {
    super(message ?? code, options)
    this.name = 'GorkaApiError'
    this.code = code
  }
}
