/**
 * Player-controlled accessibility settings.
 *
 * The design is deliberately loud: everything tilts, animates, and leans on
 * muted ink over patterned paper. That is the point of the brand, but it is
 * also a wall for anyone with vestibular sensitivity, low vision, or a screen
 * they cannot read at 14px. These five switches let a player turn the noise
 * down without leaving the site.
 *
 * The settings live in `localStorage` and are mirrored onto `<html>` as data
 * attributes, so almost all of the work is done by plain CSS in globals.css.
 * Nothing here is personal data and nothing is ever sent to the server, which
 * is also what the accessibility statement at /dostepnosc promises.
 */

export const A11Y_STORAGE_KEY = 'gg_a11y'

/** Interface scale, in percent. 100 is the design as drawn. */
export const A11Y_ZOOM_STEPS = [100, 110, 125, 150] as const
export type A11yZoom = (typeof A11Y_ZOOM_STEPS)[number]

export interface A11ySettings {
  /** Collapse animations even when the OS never asked for it. */
  reduceMotion: boolean
  /** Darker body copy, solid borders, visible focus ring. */
  highContrast: boolean
  /** Straighten every rotated card, chip and sticker. */
  noTilt: boolean
  /** Underline links in body copy instead of colour alone. */
  underlineLinks: boolean
  /** Whole-interface scale, the same idea as browser zoom. */
  zoom: A11yZoom
}

export const A11Y_DEFAULTS: A11ySettings = {
  reduceMotion: false,
  highContrast: false,
  noTilt: false,
  underlineLinks: false,
  zoom: 100,
}

const isZoom = (value: unknown): value is A11yZoom =>
  typeof value === 'number' && (A11Y_ZOOM_STEPS as readonly number[]).includes(value)

/**
 * Read a stored blob back into settings, keeping the defaults for anything
 * missing or malformed. A settings file written by an older build must never
 * throw the provider on mount, so every field is validated on its own.
 */
export function parseA11ySettings(raw: string | null): A11ySettings {
  if (!raw) return A11Y_DEFAULTS
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return A11Y_DEFAULTS
  }
  if (typeof parsed !== 'object' || parsed === null) return A11Y_DEFAULTS
  const o = parsed as Record<string, unknown>
  return {
    reduceMotion: o.reduceMotion === true,
    highContrast: o.highContrast === true,
    noTilt: o.noTilt === true,
    underlineLinks: o.underlineLinks === true,
    zoom: isZoom(o.zoom) ? o.zoom : A11Y_DEFAULTS.zoom,
  }
}

/**
 * Stamp the settings onto `<html>`. Attributes are removed rather than set to
 * a falsy string so the CSS can use plain presence selectors.
 */
export function applyA11ySettings(settings: A11ySettings, root: HTMLElement): void {
  const flags: Array<[string, boolean]> = [
    ['data-a11y-motion', settings.reduceMotion],
    ['data-a11y-contrast', settings.highContrast],
    ['data-a11y-flat', settings.noTilt],
    ['data-a11y-links', settings.underlineLinks],
  ]
  for (const [name, on] of flags) {
    if (on) root.setAttribute(name, '')
    else root.removeAttribute(name)
  }
  if (settings.zoom === 100) root.removeAttribute('data-a11y-zoom')
  else root.setAttribute('data-a11y-zoom', String(settings.zoom))
}

/**
 * The same logic as `parseA11ySettings` + `applyA11ySettings`, compiled down to
 * one inline `<script>` for the document head.
 *
 * It has to run before first paint. Doing it in an effect instead would show
 * every player who asked for calm a full frame of tilted, animated, 14px
 * interface first, which is precisely what they turned off.
 */
export const A11Y_BOOT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  A11Y_STORAGE_KEY,
)})||'{}');var r=document.documentElement;if(s.reduceMotion===true)r.setAttribute('data-a11y-motion','');if(s.highContrast===true)r.setAttribute('data-a11y-contrast','');if(s.noTilt===true)r.setAttribute('data-a11y-flat','');if(s.underlineLinks===true)r.setAttribute('data-a11y-links','');if([110,125,150].indexOf(s.zoom)>=0)r.setAttribute('data-a11y-zoom',String(s.zoom));}catch(e){}})();`
