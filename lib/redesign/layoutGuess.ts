/** `ph` is the phone's layout, `dt` the computer's. Two drawings, never one stretched. */
export type LayoutSide = 'ph' | 'dt'

/**
 * Which layout the first HTML is drawn in, before the browser has measured its window: useLayout() decides for real once
 * the page runs. A tablet counts as a phone here, because upright it gets the phone's layout.
 */
export function guessLayout(headers: { get(name: string): string | null }): LayoutSide {
  if (headers.get('sec-ch-ua-mobile') === '?1') return 'ph'
  return /Mobi|Android|iPhone|iPad|iPod|Windows Phone|Tablet/i.test(headers.get('user-agent') ?? '') ? 'ph' : 'dt'
}

/** The window becomes this many of the layout's pixels: see useLayout(). Kept in one place because the script below repeats it. */
export const PHONE_WIDTH = 390
export const DESK_WIDTH = 1300
export const DESK_HEIGHT = 760

/**
 * Runs in <head>, before anything is painted: sets --gg-zoom, the zoom of the page in this window, so the first picture already has
 * the right size and does not jump when React takes over. The same sums as read() in components/redesign/useLayout.ts.
 */
export const ZOOM_BOOT_SCRIPT = `(function(){function f(){var w=innerWidth,h=innerHeight,p=w<=620||(w<900&&h>w);function b(v,a,c){return Math.min(c,Math.max(a,v))}document.documentElement.style.setProperty('--gg-zoom',p?b(w/${PHONE_WIDTH},.82,1.35):b(Math.min(h/${DESK_HEIGHT},w/${DESK_WIDTH}),.58,1.5))}f();addEventListener('resize',f)})();`
