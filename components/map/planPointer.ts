/**
 * Where a finger is on the plan's window, in the window's own pixels.
 *
 * The map lies on a sheet of paper that is a little crooked and grows with the screen, so a plain getBoundingClientRect() would put a pin
 * up to a metre away from the finger at the corners. Three marks in the corners of the window (CORNER) say where it really is,
 * however it is turned, zoomed or on its way in.
 */

export const CORNER = { a: 'data-fp-a', b: 'data-fp-b', c: 'data-fp-c' } as const

/** Browsers from before the standard `zoom` answer in the element's own pixels, while a pointer is always in the page's. Asked once. */
let zoomedRects: boolean | null = null

function rectsKnowZoom(): boolean {
  if (zoomedRects !== null) return zoomedRects
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;visibility:hidden;zoom:2'
  document.body.append(box)
  zoomedRects = box.getBoundingClientRect().width > 15
  box.remove()
  return zoomedRects
}

function zoomOf(el: Element): number {
  let zoom = 1
  for (let e: Element | null = el; e; e = e.parentElement) zoom *= parseFloat(getComputedStyle(e).zoom) || 1
  return zoom
}

export type ToLocal = (clientX: number, clientY: number) => { x: number; y: number }

/** Reads the corners once and returns the way from the page to the window. Null while the window is not drawn. */
export function windowPoints(el: HTMLElement | null, w: number, h: number): ToLocal | null {
  const [a, b, c] = Object.values(CORNER).map((name) => el?.querySelector(`:scope > [${name}]`)?.getBoundingClientRect())
  if (!el || !a || !b || !c) return null
  const z = rectsKnowZoom() ? 1 : zoomOf(el)
  const [ux, uy, vx, vy] = [(b.left - a.left) * z, (b.top - a.top) * z, (c.left - a.left) * z, (c.top - a.top) * z]
  const area = ux * vy - uy * vx
  if (!area) return null
  return (clientX, clientY) => {
    const dx = clientX - a.left * z
    const dy = clientY - a.top * z
    return { x: ((dx * vy - dy * vx) / area) * w, y: ((dy * ux - dx * uy) / area) * h }
  }
}
