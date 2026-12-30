import type { YearReview } from '@/lib/apiTypes'
import { DEFAULT_FACES } from '@/lib/redesign/faces'

/** Everything the card of the year says, on the page and on the picture. */
export interface YearCard {
  year: number
  name: string
  /** under the name: "LIZUS · LVL 40" */
  note: string
  face: string
  rank: number
  /** three or four: a number and what it counts */
  facts: { value: string; name: string }[]
}

export const YEAR_FOOT = 'gorkaguesser.pl · rok w starym stylu'

const count = new Intl.NumberFormat('pl-PL', { useGrouping: 'always' })
const words = (n: number, one: string, few: string, many: string) => ({ value: count.format(n).replace(/\s/g, ' '), name: n === 1 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : many })

export const yearFacts = ({ games, wins, points, floor }: YearReview): YearCard['facts'] => [
  words(games, 'gra', 'gry', 'gier'),
  words(wins, 'wygrana', 'wygrane', 'wygranych'),
  words(points, 'punkt', 'punkty', 'punktów'),
  ...(floor ? [{ value: floor, name: 'ulubione piętro' }] : []),
]

/** The card in its own pixels, as `.wr` lays it out on a computer, and how many times bigger the picture is. */
const [W, H] = [404, 309]
const K = 1080 / W
const INK = '#141118'
const ICE = '#b9f3ff'
const LEMON = '#fff36b'

const loadPicture = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const picture = new Image()
  // one from another address that does not allow it would spoil the canvas, which could then not be saved
  picture.crossOrigin = 'anonymous'
  picture.onload = () => done(picture)
  picture.onerror = () => done(null)
  picture.src = src
})

/** The year as a picture for a chat: the same card as on the page, 1080 px wide. */
export async function paintYear(card: YearCard): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W * K
  canvas.height = Math.round(H * K)
  const c = canvas.getContext('2d')
  if (!c) throw new Error('no canvas')

  const css = getComputedStyle(document.documentElement)
  const [pixel, screen] = ['--font-shop-pressstart', '--font-shop-vt323'].map((name) => [css.getPropertyValue(name).trim(), 'monospace'].filter(Boolean).join(', '))
  const letters = [card.name, card.note, YEAR_FOOT, 'MIEJSCE W SZKOLE GÓRKA WRAPPED #0123456789', ...card.facts.flatMap((f) => [f.value, f.name.toUpperCase()])].join(' ')
  const [face, cd, star] = await Promise.all([
    loadPicture(card.face).then((own) => own ?? loadPicture(DEFAULT_FACES[0])),
    loadPicture('/gg/r/3d/cd.webp'),
    loadPicture('/gg/r/3d/star.webp'),
    ...[pixel, screen].map((font) => document.fonts.load(`20px ${font}`, letters).catch(() => null)),
  ])
  await document.fonts.ready
  c.scale(K, K)

  /** One line. `most`: it gets smaller to fit, a very long one also ends with dots. */
  const write = (text: string, x: number, y: number, size: number, ink: string | CanvasGradient, { font = screen, align = 'left', shadow = 0, most = Infinity }: { font?: string; align?: CanvasTextAlign; shadow?: number; most?: number } = {}) => {
    c.font = `400 ${size}px ${font}`
    const fit = Math.max(16, Math.min(size, Math.floor((size * most) / c.measureText(text).width)))
    c.font = `400 ${fit}px ${font}`
    let line = text
    while (line.length > 1 && c.measureText(line).width > most) line = `${line.replace(/…$/, '').slice(0, -1)}…`
    c.textAlign = align
    if (shadow) {
      c.fillStyle = INK
      c.fillText(line, x + shadow, y + shadow)
    }
    c.fillStyle = ink
    c.fillText(line, x, y)
  }
  const frame = (colour: string, x: number, y: number, w: number, h: number, thick: number) => {
    c.strokeStyle = colour
    c.lineWidth = thick
    c.strokeRect(x + thick / 2, y + thick / 2, w - thick, h - thick)
  }
  const across = (...stops: [number, string][]) => (x0: number, y0: number, x1: number, y1: number) => {
    const paint = c.createLinearGradient(x0, y0, x1, y1)
    for (const [at, colour] of stops) paint.addColorStop(at, colour)
    return paint
  }

  /* night over a grid that runs away from the viewer */
  const [dx, dy] = [Math.sin((160 * Math.PI) / 180), -Math.cos((160 * Math.PI) / 180)]
  const far = (W * dx + H * dy) / 2
  c.fillStyle = across([0, '#140a4a'], [0.48, '#5b2bd6'], [1, '#ff5fb2'])(W / 2 - dx * far, H / 2 - dy * far, W / 2 + dx * far, H / 2 + dy * far)
  c.fillRect(0, 0, W, H)
  const top = H * 0.4
  c.fillStyle = across([0, 'rgba(185,243,255,0)'], [1, 'rgba(185,243,255,.35)'])(0, top, 0, H)
  for (let y = top; y < H; y += 16) c.fillRect(0, y, W, 1)
  for (let x = 0; x < W; x += 16) c.fillRect(x, top, 1, H - top)
  c.save()
  // canvas shadows are measured in the picture's pixels
  c.shadowColor = 'rgba(26,6,56,.55)'
  c.shadowOffsetX = 4 * K
  c.shadowOffsetY = 6 * K
  if (cd) c.drawImage(cd, W + 20 - 78, -18, 78, 78)
  if (star) c.drawImage(star, -12, H - 34 - 46, 46, 46)
  c.restore()
  frame(INK, 0, 0, W, H, 3)
  frame(ICE, 3, 3, W - 6, H - 6, 3)

  write('GÓRKA WRAPPED', 14, 29, 12, ICE, { font: pixel, shadow: 2 })
  write(String(card.year), 14, 72, 38, across([0, '#ffffff'], [0.46, '#aab6d3'], [0.52, '#4d5a80'], [1, '#dbe4f7'])(0, 32, 0, 74), { font: pixel, shadow: 3 })

  /* who */
  const disc = (colour: string, r: number) => {
    c.fillStyle = colour
    c.beginPath()
    c.arc(49, 119, r, 0, Math.PI * 2)
    c.fill()
  }
  disc(INK, 33)
  disc('#ffd02e', 31)
  disc(INK, 27)
  if (face) {
    c.save()
    c.beginPath()
    c.arc(49, 119, 25.5, 0, Math.PI * 2)
    c.clip()
    const side = Math.min(face.width, face.height)
    c.drawImage(face, (face.width - side) / 2, (face.height - side) / 2, side, side, 23.5, 93.5, 51, 51)
    c.restore()
  }
  const place = `#${count.format(card.rank).replace(/\s/g, ' ')}`
  c.font = `400 40px ${screen}`
  const wide = Math.max(c.measureText(place).width, 102) + 18
  write(card.name, 92, 118, 30, LEMON, { shadow: 2, most: W - 14 - wide - 8 - 92 })
  write(card.note, 92, 139, 17, ICE, { most: W - 14 - wide - 8 - 92 })
  c.save()
  c.translate(W - 14 - wide / 2, 119)
  c.rotate((3 * Math.PI) / 180)
  c.fillStyle = LEMON
  c.fillRect(-wide / 2 - 2, -32, wide + 4, 64)
  c.fillStyle = INK
  c.fillRect(-wide / 2, -30, wide, 60)
  write('MIEJSCE W SZKOLE', 0, -14, 14, ICE, { align: 'center', most: wide - 8 })
  write(place, 0, 21, 40, LEMON, { align: 'center' })
  c.restore()

  /* the numbers, two in a row; a lone last one takes the whole row */
  card.facts.forEach(({ value, name }, k) => {
    const alone = k % 2 === 0 && k === card.facts.length - 1
    const [x, y, w] = [14 + (k % 2) * 191, 164 + Math.floor(k / 2) * 58, alone ? 376 : 185]
    c.fillStyle = 'rgba(20,17,24,.6)'
    c.fillRect(x, y, w, 52)
    frame(ICE, x, y, w, 52, 2)
    write(value, x + 8, y + 27, 28, '#ffffff', { most: w - 16 })
    write(name.toUpperCase(), x + 8, y + 45, 15, ICE)
  })
  c.letterSpacing = '1px'
  write(YEAR_FOOT.toUpperCase(), W / 2, 296, 15, 'rgba(255,255,255,.85)', { align: 'center' })

  return new Promise((done, failed) => canvas.toBlob((blob) => (blob ? done(blob) : failed(new Error('empty canvas'))), 'image/png'))
}
