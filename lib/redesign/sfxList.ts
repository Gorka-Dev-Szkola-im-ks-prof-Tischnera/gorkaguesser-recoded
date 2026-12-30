/** Every sound of the game and the file type of its three takes: public/gg/r/sfx/<take>/<id>.<type>. What each one is for: docs/design/sounds.md. */
export const SFX = {
  // every screen
  tap: ['wav', 'wav', 'wav'],
  press: ['wav', 'mp3', 'wav'],
  tab: ['mp3', 'wav', 'mp3'],
  swipe: ['wav', 'mp3', 'wav'],
  open: ['mp3', 'mp3', 'mp3'],
  close: ['wav', 'wav', 'wav'],
  on: ['wav', 'wav', 'wav'],
  off: ['wav', 'wav', 'wav'],
  nope: ['mp3', 'wav', 'mp3'],
  toast: ['mp3', 'mp3', 'mp3'],
  copy: ['wav', 'mp3', 'wav'],
  sent: ['wav', 'wav', 'wav'],
  got: ['wav', 'wav', 'wav'],
  stick: ['mp3', 'mp3', 'mp3'],
  // a round
  map: ['mp3', 'mp3', 'mp3'],
  pin: ['wav', 'wav', 'wav'],
  guess: ['mp3', 'wav', 'wav'],
  line: ['mp3', 'mp3', 'mp3'],
  great: ['mp3', 'mp3', 'mp3'],
  good: ['mp3', 'mp3', 'mp3'],
  bad: ['mp3', 'mp3', 'mp3'],
  count: ['wav', 'wav', 'wav'],
  tick: ['wav', 'wav', 'wav'],
  low: ['mp3', 'mp3', 'mp3'],
  bell: ['mp3', 'mp3', 'mp3'],
  next: ['mp3', 'mp3', 'mp3'],
  photo: ['mp3', 'mp3', 'wav'],
  // Versus
  ping: ['mp3', 'wav', 'mp3'],
  match: ['mp3', 'mp3', 'mp3'],
  beep: ['wav', 'wav', 'wav'],
  go: ['mp3', 'mp3', 'mp3'],
  rival: ['mp3', 'wav', 'mp3'],
  hit: ['wav', 'wav', 'mp3'],
  win: ['mp3', 'mp3', 'mp3'],
  lose: ['mp3', 'mp3', 'mp3'],
  up: ['mp3', 'mp3', 'mp3'],
  down: ['mp3', 'mp3', 'mp3'],
  gone: ['mp3', 'mp3', 'mp3'],
  ptime: ['mp3', 'mp3', 'mp3'],
  phalf: ['mp3', 'wav', 'mp3'],
  pshield: ['mp3', 'mp3', 'mp3'],
  psteal: ['mp3', 'mp3', 'mp3'],
  psix: ['mp3', 'mp3', 'mp3'],
  pplane: ['mp3', 'mp3', 'mp3'],
  pink: ['mp3', 'mp3', 'mp3'],
  pquiz: ['mp3', 'mp3', 'wav'],
  pbell: ['mp3', 'mp3', 'mp3'],
  // rewards and the shop
  coin: ['mp3', 'mp3', 'mp3'],
  coins: ['mp3', 'mp3', 'mp3'],
  gem: ['mp3', 'mp3', 'mp3'],
  claim: ['mp3', 'mp3', 'mp3'],
  buy: ['mp3', 'mp3', 'mp3'],
  gift: ['mp3', 'mp3', 'mp3'],
  xp: ['mp3', 'mp3', 'mp3'],
  level: ['mp3', 'mp3', 'mp3'],
  streak: ['mp3', 'mp3', 'mp3'],
  friend: ['mp3', 'mp3', 'mp3'],
  // chests, juice, puzzle, the walk
  lock: ['mp3', 'wav', 'mp3'],
  unlock: ['mp3', 'mp3', 'mp3'],
  lid: ['mp3', 'mp3', 'wav'],
  burst: ['mp3', 'mp3', 'mp3'],
  drop1: ['mp3', 'mp3', 'wav'],
  drop2: ['mp3', 'mp3', 'mp3'],
  drop3: ['mp3', 'mp3', 'mp3'],
  straw: ['wav', 'wav', 'wav'],
  slurp: ['mp3', 'mp3', 'mp3'],
  empty: ['mp3', 'mp3', 'mp3'],
  burp: ['mp3', 'mp3', 'mp3'],
  piece: ['wav', 'wav', 'wav'],
  snap: ['wav', 'wav', 'wav'],
  step: ['mp3', 'mp3', 'mp3'],
} as const satisfies Record<string, readonly ['wav' | 'mp3', 'wav' | 'mp3', 'wav' | 'mp3']>

export type SfxId = keyof typeof SFX

/**
 * Which take plays; a when nothing is written here. The owner picks on the board "Dźwięki" and "Kopiuj mój wybór" gives a list
 * such as "Klik (tap): B": that is `tap: 'b'` here.
 */
export const TAKE: Partial<Record<SfxId, 'b' | 'c'>> = {}

/** For `sfx.warm()`: what a screen may need soon, so that its first sound is not late. */
export const SFX_GROUPS: Record<'ui' | 'game' | 'vs' | 'loot' | 'fun', readonly SfxId[]> = {
  /** every screen */
  ui: ['tap', 'press', 'tab', 'swipe', 'open', 'close', 'on', 'off', 'nope', 'toast', 'copy', 'sent', 'got', 'stick'],
  /** a round */
  game: ['map', 'pin', 'guess', 'line', 'great', 'good', 'bad', 'count', 'tick', 'low', 'bell', 'next', 'photo'],
  /** Versus */
  vs: ['ping', 'match', 'beep', 'go', 'rival', 'hit', 'win', 'lose', 'up', 'down', 'gone', 'ptime', 'phalf', 'pshield', 'psteal', 'psix', 'pplane', 'pink', 'pquiz', 'pbell'],
  /** rewards and the shop */
  loot: ['coin', 'coins', 'gem', 'claim', 'buy', 'gift', 'xp', 'level', 'streak', 'friend'],
  /** chests, juice, puzzle, the walk */
  fun: ['lock', 'unlock', 'lid', 'burst', 'drop1', 'drop2', 'drop3', 'straw', 'slurp', 'empty', 'burp', 'piece', 'snap', 'step'],
}
