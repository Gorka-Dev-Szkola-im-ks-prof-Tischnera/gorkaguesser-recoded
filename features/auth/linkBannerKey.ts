/**
 * Where "Połącz konto szkolne" on the play screen (features/play/noticesOff.ts) remembers that it was put away: localStorage holds the moment
 * until which it stays quiet. A plain module without 'use client', so the /cookies page can name the real key.
 */
export const LINK_BANNER_DISMISS_KEY = 'gg-link-banner'
export const LINK_BANNER_DISMISS_DAYS = 7
