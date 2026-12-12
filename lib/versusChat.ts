/*
 * The versus chat's fixed vocabulary: the quick lines under the input ("GG",
 * "haha", "ale strzał!") and the few reactions a message can collect. Plain
 * data, no React, no Prisma: the socket server (lib/socket/chat.ts) checks
 * against it and the client (features/versus/ChatPanel.tsx) draws it.
 *
 * A quick line travels as its key and the server turns it into the text, so
 * nobody can smuggle free text through a "preset", and the line needs no
 * profanity pass.
 */

/** How many lines a room keeps and replays on join, rejoin and sync_state. */
export const CHAT_HISTORY_MAX = 30

export const CHAT_QUICK_KEYS = ['gg', 'haha', 'strzal', 'pech', 'blisko', 'rewanz'] as const
export type ChatQuickKey = (typeof CHAT_QUICK_KEYS)[number]

/** The shout each quick key sends, in Polish. */
export const CHAT_QUICK: Record<ChatQuickKey, string> = {
  gg: 'GG',
  haha: 'haha',
  strzal: 'ale strzał!',
  pech: 'pech…',
  blisko: 'było blisko!',
  rewanz: 'rewanż?',
}

export function isChatQuickKey(k: unknown): k is ChatQuickKey {
  return typeof k === 'string' && (CHAT_QUICK_KEYS as readonly string[]).includes(k)
}

/**
 * Reactions on a message, each a piece of the design's own icon art (no
 * system emoji: they render differently on every phone). Labels are Polish,
 * for the button's aria-label and the tooltip.
 */
export const CHAT_REACTION_KEYS = ['fire', 'laugh', 'thumbs', 'heart', 'skull'] as const
export type ChatReactionKey = (typeof CHAT_REACTION_KEYS)[number]

export const CHAT_REACTIONS: Record<ChatReactionKey, { label: string; icon: { group: 'emoji' | 'nature'; name: string } }> = {
  fire: { label: 'Ogień', icon: { group: 'nature', name: 'fire' } },
  laugh: { label: 'Śmiech', icon: { group: 'emoji', name: 'laughing' } },
  thumbs: { label: 'Kciuk w górę', icon: { group: 'emoji', name: 'thumbs-up' } },
  heart: { label: 'Serce', icon: { group: 'emoji', name: 'heart' } },
  skull: { label: 'Leżę', icon: { group: 'emoji', name: 'skull' } },
}

export function isChatReactionKey(k: unknown): k is ChatReactionKey {
  return typeof k === 'string' && (CHAT_REACTION_KEYS as readonly string[]).includes(k)
}

/** One player may put at most this many different reactions on one message. */
export const CHAT_REACTIONS_PER_USER = 2
