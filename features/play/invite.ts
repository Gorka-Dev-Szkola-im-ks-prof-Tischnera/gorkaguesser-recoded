import { isRoomCode, readCode } from './room'

/** `/?kod=A41F9C`, the short invitation to a room of Versus; `room` is the same in English. */
export interface InviteQuery {
  kod?: string | string[]
  room?: string | string[]
}

/** The room in the address, or '' when there is none. */
export function invitedTo({ kod, room }: InviteQuery): string {
  const code = readCode([kod ?? room ?? ''].flat()[0] ?? '')
  return isRoomCode(code) ? code : ''
}
