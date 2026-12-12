/**
 * The "Nie teraz" memory of the "Połącz z GorkaAPI" banner
 * (./LinkGorkaApiBanner.tsx), in a plain module with no 'use client' so the
 * /cookies page can import the real key: importing it from the client
 * component into a server component would hand back a client reference.
 *
 * localStorage holds the timestamp until which the banner stays hidden.
 */
export const LINK_BANNER_DISMISS_KEY = 'gg-link-banner'
export const LINK_BANNER_DISMISS_DAYS = 7
