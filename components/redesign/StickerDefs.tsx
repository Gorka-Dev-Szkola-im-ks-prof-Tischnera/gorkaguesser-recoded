/** SVG filters behind every sticker outline: `.stk` (big) and `.stks` (small). Render once, high in the layout. */
export function StickerDefs() {
  return (
    <svg aria-hidden width="0" height="0" style={{ position: 'absolute' }}><defs>
    <filter id="stk" x="-20%" y="-35%" width="140%" height="180%" colorInterpolationFilters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius="3" /><feGaussianBlur stdDeviation="1.3" /><feComponentTransfer result="ink"><feFuncA type="linear" slope="40" intercept="-14" /></feComponentTransfer>
    <feMorphology in="SourceAlpha" operator="dilate" radius="7" /><feGaussianBlur stdDeviation="1.6" /><feComponentTransfer result="rim"><feFuncA type="linear" slope="40" intercept="-14" /></feComponentTransfer>
    <feFlood floodColor="#fff8ec" /><feComposite in2="rim" operator="in" result="halo" />
    <feOffset in="rim" dx="6" dy="8" /><feColorMatrix type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.02  0 0 0 0 0.22  0 0 0 0.7 0" result="sh" />
    <feMerge><feMergeNode in="sh" /><feMergeNode in="halo" /><feMergeNode in="ink" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
    <filter id="stks" x="-15%" y="-35%" width="130%" height="180%" colorInterpolationFilters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius="1.5" /><feGaussianBlur stdDeviation="1" /><feComponentTransfer result="ink"><feFuncA type="linear" slope="40" intercept="-14" /></feComponentTransfer>
    <feMorphology in="SourceAlpha" operator="dilate" radius="4" /><feGaussianBlur stdDeviation="1.1" /><feComponentTransfer result="rim"><feFuncA type="linear" slope="40" intercept="-14" /></feComponentTransfer>
    <feFlood floodColor="#fff8ec" /><feComposite in2="rim" operator="in" result="halo" />
    <feOffset in="rim" dx="4" dy="5" /><feColorMatrix type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.02  0 0 0 0 0.22  0 0 0 0.7 0" result="sh" />
    <feMerge><feMergeNode in="sh" /><feMergeNode in="halo" /><feMergeNode in="ink" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
    <linearGradient id="holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb3ec" /><stop offset=".35" stopColor="#b9f3ff" /><stop offset=".65" stopColor="#fff6b0" /><stop offset="1" stopColor="#d6b8ff" /></linearGradient>
    </defs></svg>
  )
}
