'use client'

import { create } from 'zustand'
import type { ChatMessage, ChatReactions } from '@/lib/versusTypes'
import type { VersusSocket } from './versusSocket'

/*
 * What the server keeps of the room's chat: the last lines it replays on
 * join, rejoin and sync_state (`chat_history`), and every line's reactions
 * (`chat_reactions`). The versus page still collects live lines itself and
 * hands them to ChatPanel; the panel merges the two by message id, so a
 * reload or a reconnect no longer opens on an empty chat.
 *
 * The listeners go on the shared versus socket once (ChatPanel attaches them
 * when it mounts, and pulls the history with `chat_sync` at the same time,
 * so a push that landed before the panel existed is not lost).
 */

interface ChatStoreState {
  /** The room the history belongs to. */
  roomCode: string | null
  history: ChatMessage[]
  /** Reactions by message id: the latest set the server sent. */
  reactions: Record<string, ChatReactions>
  setHistory: (roomCode: string, messages: ChatMessage[]) => void
  setReactions: (id: string, reactions: ChatReactions) => void
}

export const useVersusChat = create<ChatStoreState>((set) => ({
  roomCode: null,
  history: [],
  reactions: {},
  setHistory: (roomCode, messages) => {
    const reactions: Record<string, ChatReactions> = {}
    for (const m of messages) if (m.id && m.reactions) reactions[m.id] = m.reactions
    set({ roomCode, history: messages, reactions })
  },
  setReactions: (id, reactions) => set((s) => ({ reactions: { ...s.reactions, [id]: reactions } })),
}))

const attached = new WeakSet<VersusSocket>()

/** Listen for history and reactions on the versus socket (once per socket). */
export function attachChatListeners(socket: VersusSocket): void {
  if (attached.has(socket)) return
  attached.add(socket)
  socket.on('chat_history', ({ roomCode, messages }) => {
    useVersusChat.getState().setHistory(roomCode, Array.isArray(messages) ? messages : [])
  })
  socket.on('chat_reactions', ({ id, reactions }) => {
    if (typeof id === 'string') useVersusChat.getState().setReactions(id, reactions ?? {})
  })
}

/** Ask the server for the room's history now (after a mount or a reconnect). */
export function pullChatHistory(socket: VersusSocket, roomCode: string): void {
  socket.emit('chat_sync', (messages) => {
    if (messages) useVersusChat.getState().setHistory(roomCode, messages)
  })
}
