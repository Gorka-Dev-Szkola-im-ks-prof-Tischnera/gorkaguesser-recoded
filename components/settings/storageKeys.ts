/**
 * The browser-storage key of the low-time effects, in a plain module (no 'use client'), so server code such as the /cookies page can import
 * the real string: from a 'use client' file it would get a reference instead. The accessibility switches keep theirs in lib/accessibility.ts.
 */
export const LOW_TIME_FX_KEY = 'gg-lowtime-fx'
