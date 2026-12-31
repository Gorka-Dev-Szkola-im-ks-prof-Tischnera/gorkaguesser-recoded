'use client'

import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import type { BrandColor } from './brand'

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text)
    say(done, { sound: 'copy', id: 'kolor' })
  } catch {
    // No clipboard without https or without permission; the code stands on the swatch.
    say('Przeglądarka nie pozwala kopiować. Przepisz kod z ekranu.', { bad: true, id: 'kolor' })
  }
}

/** A colour you copy with one tap. */
export function Swatch({ color }: { color: BrandColor }) {
  const hex = color.hex.toUpperCase()
  return (
    <button type="button" className="wp12-sw" data-sfx="none" onClick={() => copy(hex, `Skopiowano ${hex}`)}>
      <span className="wp12-hex" style={{ background: color.hex, color: color.on }}><span className="sr-only">Skopiuj </span>{hex}</span>
      <span className="wp12-swn"><span className="t">{color.name}</span><small>{color.role}</small></span>
    </button>
  )
}

/** "Górka Pink" to "gorka-pink" */
const slug = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-')

/** The whole palette as CSS variables, for people who build things. */
export function CopyCss({ colors }: { colors: readonly BrandColor[] }) {
  const css = `:root {\n${colors.map((c) => `  --gg-${slug(c.name)}: ${c.hex};`).join('\n')}\n}\n`
  return <Btn tone="c" small data-sfx="none" onClick={() => copy(css, 'Skopiowano całą paletę')}>Skopiuj paletę jako CSS</Btn>
}
