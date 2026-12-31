import { prisma } from '@/lib/prisma'

/** One message of a conversation. */
export interface Line {
  id: number
  text: string
  /** the player wrote it, not the team */
  mine: boolean
  /** who answered */
  by: string | null
  at: string
}

/** A conversation with the team. In the list it carries only its last line. */
export interface Talk {
  id: number
  subject: string
  /** open | solved | closed; a closed one takes no more answers */
  status: string
  lines: Line[]
}

export interface Desk {
  talks: Talk[]
  /** the one that is open, `null` when the address names one that is not there or belongs to somebody else */
  open: Talk | null
  /** the server's clock, so the first paint in the browser says the same "2 godz. temu" */
  now: number
}

const TALK = { id: true, subject: true, status: true } as const
const LINE = { id: true, body: true, authorId: true, createdAt: true, author: { select: { username: true } } } as const

type Row = { id: number; body: string; authorId: number | null; createdAt: Date; author: { username: string } | null }
const lineOf = (me: number) => (m: Row): Line => ({ id: m.id, text: m.body, mine: m.authorId === me, by: m.author?.username ?? null, at: m.createdAt.toISOString() })

/**
 * A player's own conversations, the freshest first, and the one they opened. Only their own, for the staff too: what everybody else writes is in the
 * moderation panel.
 */
export async function loadDesk(me: number, id: number | null): Promise<Desk> {
  const [rows, open] = await Promise.all([
    prisma.contactThread.findMany({ where: { userId: me }, orderBy: { updatedAt: 'desc' }, select: { ...TALK, messages: { orderBy: { createdAt: 'desc' }, take: 1, select: LINE } } }),
    id === null ? null : prisma.contactThread.findFirst({ where: { id, userId: me }, select: { ...TALK, messages: { orderBy: { createdAt: 'asc' }, select: LINE } } }),
  ])
  const talkOf = ({ messages, ...talk }: (typeof rows)[number]): Talk => ({ ...talk, lines: messages.map(lineOf(me)) })
  return { talks: rows.map(talkOf), open: open && talkOf(open), now: Date.now() }
}
