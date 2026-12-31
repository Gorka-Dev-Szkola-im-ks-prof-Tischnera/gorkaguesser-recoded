'use client'

import { useLayoutEffect, useRef, type RefObject } from 'react'
import { PlayerName } from '@/components/player/PlayerName'
import { fitWord, WordArt } from '@/components/redesign/WordArt'
import { SEASON_FONTS } from '@/lib/shopFonts'

/** Smaller than this, and the name goes into two lines instead. */
const TWO_LINES = 24

/** A long name in two lines: broken where it has a space, a dash or an underscore near the middle, else right in the middle. */
function inTwo(name: string): string[] {
  const letters = Array.from(name)
  const middle = letters.length / 2
  const breaks = letters.flatMap((ch, i) => (' -_'.includes(ch) && i > 1 && i < letters.length - 2 ? [i + 1] : []))
  const near = breaks.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0]
  const at = near && Math.abs(near - middle) < letters.length / 3.5 ? near : Math.ceil(middle)
  return [letters.slice(0, at).join('').trim(), letters.slice(at).join('').trim()]
}

/** Makes the text inside `ref` as big as fits into `width`, again when its font arrives. Written to the element itself: React never sees it. */
function useFit(ref: RefObject<HTMLElement | null>, width: number, max: number) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const size = parseFloat(getComputedStyle(el).fontSize)
      if (el.offsetWidth && size) el.style.fontSize = `${Math.round(Math.max(16, Math.min(max, (width / el.offsetWidth) * size)) * 2) / 2}px`
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [ref, width, max])
}

/** The name on top of a profile: in stickers, or in the font and the nick style its owner wears. */
export function ProfileName({ name, nameEffect, fontName, phone }: { name: string; nameEffect: string | null; fontName: string | null; phone: boolean }) {
  const [max, width] = phone ? [46, 232] : [64, 330]
  const long = fitWord(name, max, width) < TWO_LINES
  const rows = long ? inTwo(name) : [name]
  const tilt = phone ? '-3deg' : '-4deg'

  if (nameEffect || fontName) {
    return <Styled key={`${name} ${fontName}`} name={name} rows={rows} nameEffect={nameEffect} fontName={fontName} tilt={tilt} max={long ? max * 0.62 : max - (phone ? 2 : 6)} width={width} />
  }
  const size = Math.min(long ? max * 0.62 : max, ...rows.map((row) => fitWord(row, max, width)))
  return (
    <h1 aria-label={name} style={{ rotate: tilt, maxWidth: '100%' }}>
      {rows.map((row, i) => <WordArt key={i} text={row.toLocaleUpperCase('pl')} max={size} width={width} delay={40 + i * 120} seed={i * 3} className={long ? 'wp6-row' : ''} />)}
    </h1>
  )
}

function Styled({ name, rows, nameEffect, fontName, tilt, max, width }: { name: string; rows: string[]; nameEffect: string | null; fontName: string | null; tilt: string; max: number; width: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useFit(ref, width, max)
  // Letters of a face that has only capitals look best as capitals; a handwritten one is read as it was typed.
  const caps = !fontName || SEASON_FONTS.some((f) => f.name === fontName && f.displayOnly)
  const first = Math.max(16, Math.min(max, width / (Math.max(...rows.map((r) => r.length)) * 0.7)))
  return (
    <span className="pnamew" style={{ rotate: tilt }}>
      <h1 aria-label={name} className={`pname ${fontName ? 'ff-own' : ''} ${caps ? 'wp6-caps' : ''}`}>
        <span ref={ref} aria-hidden className="wp6-fit" style={{ fontSize: first }}>
          {rows.map((row, i) => <PlayerName key={i} name={row} nameEffect={nameEffect} fontName={fontName} truncate={false} className="wp6-line" />)}
        </span>
      </h1>
    </span>
  )
}
