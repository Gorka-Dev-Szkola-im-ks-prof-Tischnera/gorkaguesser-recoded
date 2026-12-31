import { money } from '@/components/redesign/Island'
import { DEFAULT_FACES } from '@/lib/redesign/faces'
import type { GradeInfo } from '../grade'

/**
 * The result as a square picture for a chat: who played, the score, the grade, a line in a speech bubble and the points of every round.
 * It is drawn on a canvas that never gets onto the page, 1080 px wide, with the measures of the Game board.
 */
export interface CardData {
  total: number
  max: number
  /** points, round by round */
  rounds: number[]
  grade: GradeInfo
  /** in the bubble */
  line: string
  nick: string
  /** on the tape under the nick */
  tape: string
  /** null for a guest */
  level: number | null
  face: string
  /** the corner: "Solo · 5 rund" */
  mode: string
}

const SIZE = 1080
const INK = '#141118'
const CREAM = '#fff8ec'
const SHADOW = 'rgba(26,6,56,.55)'
type Point = readonly [number, number]

/** The fonts by the names next/font gave them, loaded with the letters that will be drawn. */
async function loadFonts(text: string) {
  const css = getComputedStyle(document.documentElement)
  const family = (name: string, rest: string) => [css.getPropertyValue(`--font-${name}`).trim(), rest].filter(Boolean).join(', ')
  const fonts = {
    title: family('palamecia', 'monospace'),
    tape: family('zupiter', family('pakenham', 'sans-serif')),
    text: family('pakenham', 'sans-serif'),
  }
  await Promise.all(Object.values(fonts).map((f) => document.fonts.load(`48px ${f}`, text).catch(() => [])))
  return fonts
}

/** A picture, or null. Asked for with CORS: one from another address that does not allow it must not spoil the canvas, which could then not be saved. */
const loadPicture = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const picture = new Image()
  picture.crossOrigin = 'anonymous'
  picture.onload = () => done(picture)
  picture.onerror = () => done(null)
  picture.src = src
})

export async function paintCard(card: CardData): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const c = canvas.getContext('2d')
  if (!c) throw new Error('no canvas')
  const [font, face, logo, splat] = await Promise.all([
    loadFonts(`${card.nick} ${card.nick.toUpperCase()} ${card.tape.toUpperCase()} ${card.line} ${card.mode.toUpperCase()} 0123456789 PUNKTÓW GORKAGUESSER.PL SABC`),
    loadPicture(card.face).then((own) => own ?? loadPicture(DEFAULT_FACES[0])),
    loadPicture('/gg/r/brand/logo.webp'),
    loadPicture(card.grade.splat),
  ])

  const poly = (points: Point[]) => {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
  }
  const fill = (colour: string, points: Point[]) => {
    c.fillStyle = colour
    poly(points)
    c.fill()
  }
  const disc = (colour: string, x: number, y: number, r: number) => {
    c.fillStyle = colour
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  const burst = (colour: string, x: number, y: number, far: number, near: number, spikes: number, turn: number) =>
    fill(colour, Array.from({ length: spikes * 2 }, (_, i): Point => {
      const [angle, r] = [turn + (i * Math.PI) / spikes, i % 2 ? near : far]
      return [x + Math.cos(angle) * r, y + Math.sin(angle) * r]
    }))
  /** Moves the origin and turns the paper for one thing. */
  const at = (x: number, y: number, turn: number, draw: () => void) => {
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    draw()
    c.restore()
  }
  /** Lettering as a sticker: cream halo, ink ring, colour, and a hard shadow under all of it. */
  const sticker = (text: string, x: number, y: number, size: number, colour: string, { turn = 0, ring = size * 0.11, halo = size * 0.2, most = Infinity }: { turn?: number; ring?: number; halo?: number; /** it shrinks to fit this many px */ most?: number } = {}) =>
    at(x, y, turn, () => {
      c.font = `400 ${size}px ${font.title}`
      const fit = Math.min(1, most / c.measureText(text).width)
      c.scale(fit, fit)
      c.textAlign = 'center'
      c.textBaseline = 'alphabetic'
      c.lineJoin = 'round'
      if (halo) {
        c.lineWidth = halo
        c.strokeStyle = 'rgba(20,9,48,.55)'
        c.strokeText(text, size * 0.07, size * 0.09)
        c.strokeStyle = CREAM
        c.strokeText(text, 0, 0)
      }
      c.strokeStyle = INK
      c.lineWidth = ring
      c.strokeText(text, 0, 0)
      c.fillStyle = colour
      c.fillText(text, 0, 0)
    })
  const tape = (text: string, x: number, y: number, size: number, turn: number, paper = INK, ink = CREAM) =>
    at(x, y, turn, () => {
      const words = text.toUpperCase()
      c.font = `400 ${size}px ${font.tape}`
      const [w, h] = [(c.measureText(words).width + size * 1.3) / 2, (size * 1.75) / 2]
      fill('rgba(20,9,48,.5)', [[8 - w, 12 - h], [w + 8, 4 - h], [w + 2, h + 10], [12 - w, h + 14]])
      fill(CREAM, [[-w - 6, -h - 3], [w + 6, -h - 9], [w + 1, h + 5], [-w - 2, h + 8]])
      fill(paper, [[-w, 3 - h], [w, -h - 3], [w - 5, h], [4 - w, h + 3]])
      c.fillStyle = ink
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(words, 0, size * 0.08)
    })

  /* the wall: the game's purple, a halftone corner, a checker band torn along its upper edge */
  const wall = c.createLinearGradient(0, 0, 420, SIZE)
  wall.addColorStop(0, '#3a0f86')
  wall.addColorStop(0.46, '#5d18bd')
  wall.addColorStop(1, '#93209f')
  c.fillStyle = wall
  c.fillRect(0, 0, SIZE, SIZE)
  for (let y = -10; y < 620; y += 30) {
    for (let x = 520 + ((y / 30) % 2 ? 15 : 0); x < 1110; x += 30) {
      const r = 13 * Math.max(0, 1 - Math.hypot(x - SIZE, y) / 640)
      if (r > 1) disc('rgba(255,122,192,.85)', x, y, r)
    }
  }
  const edge = Array.from({ length: SIZE / 36 + 1 }, (_, i): Point => [i * 36, 838 + (i % 2 ? 16 : -6) + Math.sin(i * 36) * 7])
  fill('rgba(26,6,56,.6)', [...edge.map(([x, y]): Point => [x + 10, y + 14]), [1090, 1100], [0, 1100]])
  fill(CREAM, [...edge.map(([x, y]): Point => [x, y - 9]), [SIZE, SIZE], [0, SIZE]])
  c.save()
  poly([...edge, [SIZE, SIZE], [0, SIZE]])
  c.clip()
  for (let y = 800; y < SIZE; y += 60) {
    for (let x = 0; x < SIZE; x += 60) {
      c.fillStyle = (x / 60 + Math.floor(y / 60)) % 2 ? '#ff3d9a' : '#2a0b5e'
      c.fillRect(x, y, 60, 60)
    }
  }
  c.restore()

  /* the player */
  burst(SHADOW, 322, 520, 262, 208, 14, 0.2)
  burst('#ffd02e', 308, 504, 262, 208, 14, 0.2)
  disc(INK, 308, 504, 186)
  disc(CREAM, 308, 504, 176)
  disc(INK, 308, 504, 162)
  c.save()
  c.beginPath()
  c.arc(308, 504, 154, 0, Math.PI * 2)
  c.clip()
  c.fillStyle = '#7b2ff2'
  c.fillRect(154, 350, 308, 308)
  if (face) {
    // Covers the circle like the avatar on a page. The ghost of a guest stands in it with room around.
    const [box, side] = card.level === null ? [208, Math.max(face.width, face.height)] : [308, Math.min(face.width, face.height)]
    const [w, h] = [(face.width * box) / side, (face.height * box) / side]
    c.drawImage(face, 308 - w / 2, 504 - h / 2, w, h)
  }
  c.restore()
  if (card.level !== null) {
    burst(INK, 176, 640, 70, 54, 12, 0)
    burst('#ffd02e', 176, 640, 60, 46, 12, 0)
    c.fillStyle = INK
    c.font = `400 ${card.level > 99 ? 36 : 46}px ${font.title}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(String(card.level), 176, 646)
  }
  sticker(card.nick.toUpperCase(), 308, 772, card.level === null ? 58 : 78, CREAM, { turn: -0.05, most: 520 })
  tape(card.tape, 308, 822, 26, 0.03, '#ff3d9a', '#fff')

  /* what they say, the tail of the bubble on the avatar */
  c.font = `400 50px ${font.text}`
  const rows: string[] = []
  for (const word of card.line.split(' ')) {
    const longer = rows.length ? `${rows[rows.length - 1]} ${word}` : word
    if (rows.length && c.measureText(longer).width <= 470) rows[rows.length - 1] = longer
    else rows.push(word)
  }
  const [bw, bh] = [Math.min(540, Math.max(...rows.map((row) => c.measureText(row).width)) + 76), rows.length * 60 + 58]
  const [bx, by] = [1034 - bw, 206]
  const bubble = (colour: string, dx: number, dy: number, grow: number) => {
    const [x, y, w, h, r] = [bx + dx - grow, by + dy - grow, bw + grow * 2, bh + grow * 2, 34 + grow]
    c.fillStyle = colour
    c.beginPath()
    c.moveTo(x + r, y)
    c.lineTo(x + w - r, y)
    c.quadraticCurveTo(x + w, y, x + w, y + r)
    c.lineTo(x + w, y + h - r)
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    c.lineTo(x + 150 + grow, y + h)
    c.lineTo(x + 26 - grow * 2.4, y + h + 86 + grow * 2.2)
    c.lineTo(x + 74 - grow, y + h)
    c.lineTo(x + r, y + h)
    c.quadraticCurveTo(x, y + h, x, y + h - r)
    c.lineTo(x, y + r)
    c.quadraticCurveTo(x, y, x + r, y)
    c.closePath()
    c.fill()
  }
  bubble('rgba(20,9,48,.55)', 10, 14, 9)
  bubble(INK, 0, 0, 9)
  bubble(CREAM, 0, 0, 0)
  c.fillStyle = INK
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  rows.forEach((row, i) => c.fillText(row, bx + 38, by + 62 + i * 60))

  /* the score and its grade */
  sticker(money(card.total), 742, 618, card.total > 999 ? 176 : 200, '#ffffff', { turn: -0.05, ring: 20, halo: 36, most: 560 })
  tape(`z ${money(card.max)} punktów`, 742, 688, 28, -0.03)
  if (splat) at(948, 792, 0.12, () => c.drawImage(splat, -112, -112, 224, 224))
  sticker(card.grade.grade, 948, 846, 150, card.grade.ink, { turn: -0.12, ring: 16, halo: 0 })

  /* the rounds on the band: five in a row, more than five in two rows of smaller tiles */
  const two = card.rounds.length > 5
  const [size, perRow] = [two ? 0.72 : 1, two ? Math.ceil(card.rounds.length / 2) : 5]
  card.rounds.forEach((points, i) => {
    const [x, y] = [96 * (two ? 0.86 : 1) + (i % perRow) * 142 * size, two ? 922 + Math.floor(i / perRow) * 84 : 968]
    at(x, y, (i % 2 ? 1 : -1) * 0.035, () => {
      c.scale(size, size)
      c.fillStyle = 'rgba(20,9,48,.55)'
      c.fillRect(-56, -40, 124, 96)
      fill(CREAM, [[-62, -50], [60, -46], [58, 44], [-60, 48]])
      c.fillStyle = points >= 400 ? '#8fd41f' : points >= 200 ? '#ffd02e' : '#ff3d9a'
      c.fillRect(-60, 30, 119, 16)
      c.fillStyle = INK
      c.font = `400 50px ${font.title}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(String(points), 0, -6)
    })
  })
  if (logo) at(42, 26, -0.1, () => c.drawImage(logo, 0, 14, (176 * logo.width) / logo.height, 176))
  tape('gorkaguesser.pl', 900, 1000, 30, -0.04, '#ffd02e', INK)
  tape(card.mode, 884, 110, 28, 0.04)

  return new Promise((done, failed) => canvas.toBlob((blob) => (blob ? done(blob) : failed(new Error('empty canvas'))), 'image/png'))
}
