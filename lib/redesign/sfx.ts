'use client'

import { useSyncExternalStore } from 'react'
import { SFX, SFX_GROUPS, TAKE, type SfxId } from './sfxList'

/**
 * The game's sounds. All of them are recordings, nothing is synthesized.
 *
 *   sfx.play('coin')                        one sound
 *   sfx.play('beep', { rate: 1.16 })        a little higher
 *   sfx.play('bad', { at: 1.5 })            in a second and a half
 *   sfx.roll(600)                           the ticks under a number that counts up for 600 ms
 *   sfx.coins(7)                            coins landing one after another, each a little higher
 *   sfx.loop('slurp'), sfx.stop('slurp')    as long as the finger is down
 *   sfx.hush()                              silence, now
 *
 * Nothing plays before the first touch or key, with the sound off, or while the page is in the background.
 * The quiet click under every button comes from <SoundRoot/>; a handler that plays something of its own silences it.
 */

export interface PlayOptions {
  /** 1 is as recorded, 1.06 is a semitone up */
  rate?: number
  /** 1 is as levelled. The files already have the loudness they should have next to each other */
  gain?: number
  /** seconds from now */
  at?: number
}

interface Settings {
  on: boolean
  /** 0 to 1.5 */
  volume: number
}

type Take = { buffer: AudioBuffer; lead: number }
type Voice = { source: AudioBufferSourceNode; gain: GainNode }

const DIR = '/gg/r/sfx/'
const KEY = 'gg-sfx'
const FIRST: Settings = { on: true, volume: 0.8 }
/** Asleep after so many quiet milliseconds: a running audio context costs battery. The next touch wakes it before the finger is up. */
const NAP = 15_000
/** A sound that arrives later than this after its click is worse than none. */
const LATE = 380

let settings: Settings | null = null
let ctx: AudioContext | null = null
let out: GainNode | null = null
let nap = 0
let touched = false
/** how many sounds were asked for: tells the generic click that a handler has spoken */
let asked = 0
let era = 0
const readers = new Set<() => void>()
const bytes = new Map<string, Promise<ArrayBuffer>>()
const ready = new Map<string, Take | Promise<Take | null>>()
const lastAt = new Map<string, number>()
const loops = new Map<string, { off: boolean; voice: Voice | null }>()
const voices = new Set<Voice>()

/* ---------------------------------------------------------------- settings: this browser's, like the theme */

function read(): Settings {
  if (settings) return settings
  if (typeof window === 'undefined') return FIRST
  settings = FIRST
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    settings = { on: saved.on !== false, volume: typeof saved.volume === 'number' ? Math.min(1.5, Math.max(0, saved.volume)) : FIRST.volume }
  } catch {
    // a private window: the defaults do
  }
  return settings
}

function tell() {
  const s = read()
  if (ctx && out) out.gain.setTargetAtTime(s.on ? s.volume : 0, ctx.currentTime, 0.015)
  readers.forEach((f) => f())
}

function change(next: Partial<Settings>) {
  settings = { ...read(), ...next }
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // a private window
  }
  if (!settings.on) sfx.hush()
  tell()
}

function subscribe(f: () => void) {
  readers.add(f)
  return () => {
    readers.delete(f)
  }
}

/** The one switch and the volume, for Settings and for every other place that shows them. */
export function useSfx() {
  const { on, volume } = useSyncExternalStore(subscribe, read, () => FIRST)
  return { on, volume, setOn: (v: boolean) => change({ on: v }), setVolume: (v: number) => change({ on: true, volume: v }) }
}

/* ---------------------------------------------------------------- audio */

/** Browsers refuse a context before the first touch. "ambient" leaves the player's own music alone and obeys the phone's silent switch. */
function wake(): AudioContext | null {
  if (!read().on || typeof AudioContext === 'undefined') return null
  if (!ctx) {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    try {
      if (session) session.type = 'ambient'
    } catch {
      // older Safari
    }
    ctx = new AudioContext({ latencyHint: 'interactive' })
    out = ctx.createGain()
    out.gain.value = read().volume
    // a limiter, so twenty coins at once do not crackle
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -7
    limit.knee.value = 4
    limit.ratio.value = 14
    limit.attack.value = 0.002
    limit.release.value = 0.12
    out.connect(limit)
    limit.connect(ctx.destination)
  }
  if (ctx.state !== 'running') void ctx.resume()
  rest()
  return ctx
}

function rest() {
  window.clearTimeout(nap)
  nap = window.setTimeout(() => {
    if (!voices.size && ctx?.state === 'running') void ctx.suspend()
  }, NAP)
}

function fileOf(id: SfxId) {
  const take = TAKE[id] ?? 'a'
  return `${take}/${id}.${SFX[id]['abc'.indexOf(take)]}`
}

function fetchFile(file: string) {
  let job = bytes.get(file)
  if (!job) {
    job = fetch(DIR + file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${file}`))))
    job.catch(() => bytes.delete(file))
    bytes.set(file, job)
  }
  return job
}

/** Decoded once. An MP3 starts with a few milliseconds of silence, so playing begins at the first sample one can hear. */
function takeOf(id: SfxId, audio: AudioContext): Take | Promise<Take | null> {
  const file = fileOf(id)
  const known = ready.get(file)
  if (known) return known
  const job = fetchFile(file)
    .then((data) => audio.decodeAudioData(data.slice(0)))
    .then((buffer) => {
      const wave = buffer.getChannelData(0)
      let i = 0
      while (i < wave.length && Math.abs(wave[i]) < 0.004) i++
      const take = { buffer, lead: Math.max(0, i / buffer.sampleRate - 0.001) }
      ready.set(file, take)
      bytes.delete(file)
      return take
    })
    .catch(() => {
      ready.delete(file)
      return null
    })
  ready.set(file, job)
  return job
}

function start(take: Take, o: PlayOptions & { loop?: boolean }, since: number): Voice | null {
  if (!ctx || !out || voices.size > 40) return null
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  source.buffer = take.buffer
  source.playbackRate.value = o.rate ?? 1
  gain.gain.value = o.gain ?? 1
  if (o.loop) {
    source.loop = true
    source.loopStart = take.lead
    source.loopEnd = take.buffer.duration
  }
  source.connect(gain).connect(out)
  source.start(ctx.currentTime + Math.max(0, (o.at ?? 0) - (performance.now() - since) / 1000), take.lead)
  const voice = { source, gain }
  voices.add(voice)
  source.onended = () => {
    voices.delete(voice)
    source.disconnect()
    gain.disconnect()
    if (!voices.size) rest()
  }
  return voice
}

function fade(voice: Voice, seconds: number) {
  if (!ctx) return
  try {
    voice.gain.gain.setTargetAtTime(0, ctx.currentTime, seconds / 5)
    voice.source.stop(ctx.currentTime + seconds)
  } catch {
    // already over
  }
}

export const sfx = {
  play(id: SfxId, options: PlayOptions = {}) {
    asked++
    if (!touched || document.hidden) return
    const audio = wake()
    if (!audio) return
    const since = performance.now()
    if (!options.at) {
      // the same sound twice in one moment is one sound
      if (since - (lastAt.get(id) ?? -99) < 38) return
      lastAt.set(id, since)
    }
    const take = takeOf(id, audio)
    const mine = era
    if (!(take instanceof Promise)) start(take, options, since)
    else void take.then((t) => {
      if (t && mine === era && performance.now() - since < LATE + (options.at ?? 0) * 1000) start(t, options, since)
    })
  },

  loop(id: SfxId, options: PlayOptions = {}) {
    if (loops.has(id)) return
    asked++
    const audio = touched ? wake() : null
    if (!audio) return
    const one: { off: boolean; voice: Voice | null } = { off: false, voice: null }
    loops.set(id, one)
    void Promise.resolve(takeOf(id, audio)).then((t) => {
      if (t && !one.off) one.voice = start(t, { ...options, loop: true }, performance.now())
    })
  },

  stop(id: SfxId) {
    const one = loops.get(id)
    if (!one) return
    loops.delete(id)
    one.off = true
    if (one.voice) fade(one.voice, 0.15)
  },

  hush() {
    era++
    loops.forEach((one) => {
      one.off = true
    })
    loops.clear()
    voices.forEach((voice) => fade(voice, 0.1))
  },

  /** Quick at first, slower and higher towards the end, like the number itself. */
  roll(ms: number, id: SfxId = 'count') {
    const n = Math.max(4, Math.min(22, Math.round(ms / 46)))
    for (let i = 0; i < n; i++) {
      sfx.play(id, { at: ((1 - Math.pow(1 - i / n, 1 / 2.2)) * ms) / 1000 + 0.001, rate: 0.92 + (0.5 * i) / n, gain: 0.55 + (0.45 * i) / n })
    }
  },

  coins(n: number, gap = 0.06) {
    for (let i = 0; i < n; i++) sfx.play('coin', { at: i * gap + 0.001, rate: Math.pow(2, (Math.min(i, 12) / 12) * 0.75), gain: 0.8 })
  },

  /** Fetches files ahead of time, for example `sfx.warm(SFX_GROUPS.game)` when a round starts. */
  warm(ids: readonly SfxId[]) {
    if (read().on) ids.forEach((id) => { if (!ready.has(fileOf(id))) fetchFile(fileOf(id)).catch(() => {}) })
  },

  /** What the 3D scenes call (`sfx` in their options): they name the sound, this plays it. */
  scene(name: string, options?: PlayOptions & { loop?: boolean }) {
    if (!(name in SFX)) return
    const id = name as SfxId
    if (options?.loop === false) sfx.stop(id)
    else if (options?.loop) sfx.loop(id, options)
    else sfx.play(id, options)
  },
}

/* ---------------------------------------------------------------- the click under every control */

/** Which sound a control makes by itself. `data-sfx="open"` on it says another one, `data-sfx="none"` none. */
export function clickSound(target: EventTarget | null): SfxId | null {
  const el = target instanceof Element ? target.closest<HTMLElement>('[data-sfx], button, a[href], summary, [role="tab"], [role="switch"], label') : null
  // the old screens stay silent until they are moved
  if (!el?.closest('.gg')) return null
  const said = el.dataset.sfx
  if (said !== undefined) return said in SFX ? (said as SfxId) : null
  if ((el instanceof HTMLButtonElement && el.disabled) || el.getAttribute('aria-disabled') === 'true') return null
  if (el.getAttribute('role') === 'switch') return el.getAttribute('aria-checked') === 'true' ? 'off' : 'on'
  const has = (...names: string[]) => names.some((n) => el.classList.contains(n))
  if (has('lk')) return 'nope'
  if (has('xbtn', 'nagx', 'xclr') || /^(Zamknij|Wróć|Schowaj)/.test(el.getAttribute('aria-label') ?? '')) return 'close'
  if (has('tab', 'rtab', 'rav', 'flr', 'chip')) return 'tab'
  // coloured buttons do something, cream and black ones are quiet
  if (has('go', 'gapib') || (has('btn') && !has('c', 'k'))) return 'press'
  return 'tap'
}

/** Listens on the whole document. Called by <SoundRoot/>, once. */
export function watchClicks() {
  const touch = () => {
    touched = true
    wake()
  }
  const click = (e: Event) => {
    touch()
    const id = clickSound(e.target)
    const before = asked
    // after the handlers: if one of them has played something, this stays quiet
    if (id) window.setTimeout(() => { if (asked === before) sfx.play(id, id === 'tap' ? { rate: 0.97 + Math.random() * 0.06 } : undefined) }, 0)
  }
  const seen = () => {
    if (!ctx) return
    if (document.hidden) void ctx.suspend()
    else if (touched && read().on && voices.size) void ctx.resume()
  }
  const other = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return
    settings = null
    tell()
  }
  const touches = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const
  touches.forEach((n) => document.addEventListener(n, touch, { passive: true, capture: true }))
  document.addEventListener('click', click, true)
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('storage', other)
  const idle = window.setTimeout(() => sfx.warm(SFX_GROUPS.ui), 1500)
  return () => {
    touches.forEach((n) => document.removeEventListener(n, touch, true))
    document.removeEventListener('click', click, true)
    document.removeEventListener('visibilitychange', seen)
    window.removeEventListener('storage', other)
    window.clearTimeout(idle)
  }
}
