import type { ChatReactionKey } from '@/lib/versusChat'

/** The pictures of the five reactions: a class of an icon, or the address of a render. Their names are in lib/versusChat.ts. */
export const REACTION_ART: Record<ChatReactionKey, { icon: string } | { src: string }> = {
  fire: { icon: 'ic-fire' },
  laugh: { icon: 'j-smile' },
  thumbs: { icon: 'i-thumb' },
  heart: { icon: 'j-heart' },
  skull: { src: '/gg/r/3d/av-skull.webp' },
}
