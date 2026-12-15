/*
 * Odliczanie na stronie startowej: do nowego sezonu i do dropu monet.
 *
 * Daty zmieniasz TYLKO w CONFIG poniżej (czas UTC, z "Z" na końcu).
 * Sekcje w index.html mówią, do której daty liczą: data-countdown="season"
 * albo data-countdown="drop". Teksty (zdania, tytuł po starcie) też są w HTML.
 *
 * Zasady: bez cookies, localStorage i sessionStorage, bez analityki, żadnych
 * zapytań poza ten serwer. Cyfry zmieniają się tylko jako tekst, a obrót
 * kafelka robi CSS po przełączeniu klasy, więc "mniej ruchu" w systemie go
 * wyłącza. Żadnej pętli animacji w JS.
 */
(() => {
  'use strict'

  const CONFIG = {
    // 1 stycznia 2027, 00:00 czasu polskiego (zimą Polska to UTC+1).
    season: '2026-12-31T23:00:00Z',
    // 15 grudnia 2026, 18:00 czasu polskiego.
    drop: '2026-12-15T17:00:00Z',
    // Ostre zdjęcie dropu. Dopóki go nie ma, karta pokazuje "Drop już jest!".
    revealImage: '/assets/drop-reveal.webp',
    // Obracająca się moneta (animowany WebP) w miejscu zdjęcia. Dostaje ją
    // tylko ktoś bez "ogranicz ruch", reszta widzi nieruchome zdjęcie.
    revealMotion: '/assets/drop-spin.webp',
    // Po starcie sezonu strona co 30 s pyta grę, czy już działa.
    healthUrl: '/api/health',
    healthEveryMs: 30000,
    // Po godzinie dropu strona jeszcze przez 2 godziny co minutę sprawdza, czy
    // pojawiło się zdjęcie (gdyby trafiło na serwer chwilę po czasie).
    revealRetryMs: 60000,
    revealRetryForMs: 2 * 60 * 60 * 1000,
    // Zegar urządzenia poprawiamy, kiedy różni się od serwera o więcej niż 2 s.
    maxDriftMs: 2000,
  }

  const sections = Array.from(document.querySelectorAll('[data-countdown]'))
  if (!sections.length) return

  const announcer = document.querySelector('[data-announce]')

  /* ── Zegar serwera ─────────────────────────────────── */

  let offset = 0
  // Dopóki nie zapytamy serwera, licznik nie ogłasza zera: zegar urządzenia
  // może się spieszyć o całe dni.
  let synced = false

  const now = () => Date.now() + offset

  async function syncClock() {
    try {
      const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(4000) : undefined
      const sent = Date.now()
      const res = await fetch('/', { method: 'HEAD', cache: 'no-store', signal })
      const received = Date.now()
      const header = res.headers.get('Date')
      const server = header ? Date.parse(header) : NaN
      if (Number.isNaN(server)) return
      // Nagłówek Date ma pełne sekundy, więc celujemy w środek sekundy.
      const diff = server + 500 - (sent + received) / 2
      offset = Math.abs(diff) > CONFIG.maxDriftMs ? diff : 0
    } catch {
      // Bez sieci zostaje zegar urządzenia.
    } finally {
      synced = true
    }
  }

  /* ── Polskie liczebniki ────────────────────────────── */

  // 1 / 2-4 (bez 12-14) / reszta: 1 godzina, 2 godziny, 5 godzin, 22 godziny.
  function form(n, one, few, many) {
    if (n === 1) return one
    const last = n % 10
    const lastTwo = n % 100
    if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few
    return many
  }

  const NOUNS = {
    d: ['dzień', 'dni', 'dni'],
    h: ['godzina', 'godziny', 'godzin'],
    m: ['minuta', 'minuty', 'minut'],
  }

  // "Został 1 dzień", "została 1 godzina", "zostały 2 dni", "zostało 5 dni".
  const VERB_ONE = { d: 'został', h: 'została', m: 'została' }

  function amount(n, unit) {
    return `${n} ${form(n, ...NOUNS[unit])}`
  }

  function sentence(prefix, parts) {
    const total = parts.d * 86400 + parts.h * 3600 + parts.m * 60 + parts.s
    if (total < 60) return `${prefix} została mniej niż minuta.`
    let pair
    if (parts.d > 0) pair = [['d', parts.d], ['h', parts.h]]
    else if (parts.h > 0) pair = [['h', parts.h], ['m', parts.m]]
    else pair = [['m', parts.m]]
    const [unit, n] = pair[0]
    const verb = form(n, VERB_ONE[unit], 'zostały', 'zostało')
    let text = `${prefix} ${verb} ${amount(n, unit)}`
    if (pair[1] && pair[1][1] > 0) text += ` i ${amount(pair[1][1], pair[1][0])}`
    return `${text}.`
  }

  function split(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000))
    return {
      d: Math.floor(total / 86400),
      h: Math.floor((total % 86400) / 3600),
      m: Math.floor((total % 3600) / 60),
      s: total % 60,
    }
  }

  const pad = (n) => String(n).padStart(2, '0')

  /* ── Jeden licznik na sekcję ───────────────────────── */

  function setDigits(box, text) {
    const cells = box.children
    if (cells.length !== text.length) {
      box.textContent = ''
      for (const ch of text) {
        const cell = document.createElement('span')
        cell.className = 'digit'
        cell.textContent = ch
        box.append(cell)
      }
      return
    }
    for (let i = 0; i < text.length; i += 1) {
      const cell = cells[i]
      if (cell.textContent === text[i]) continue
      cell.textContent = text[i]
      // Dwie identyczne animacje na zmianę: przełączenie klasy restartuje obrót.
      const next = cell.classList.contains('flip-a') ? 'flip-b' : 'flip-a'
      cell.classList.remove('flip-a', 'flip-b')
      cell.classList.add(next)
    }
  }

  function makeTimer(section) {
    const key = section.dataset.countdown
    const target = Date.parse(CONFIG[key])
    if (Number.isNaN(target)) return null

    const boxes = {}
    for (const box of section.querySelectorAll('[data-unit]')) boxes[box.dataset.unit] = box
    const dayLabel = section.querySelector('[data-label="d"]')
    const said = section.querySelector('[data-sentence]')
    const prefix = section.dataset.sentencePrefix || 'Do startu'

    const timer = {
      key,
      target,
      section,
      finished: false,
      render() {
        const left = target - now()
        if (left <= 0) return false
        const parts = split(left)
        setDigits(boxes.d, pad(parts.d))
        setDigits(boxes.h, pad(parts.h))
        setDigits(boxes.m, pad(parts.m))
        setDigits(boxes.s, pad(parts.s))
        if (dayLabel) dayLabel.textContent = parts.d === 1 ? 'dzień' : 'dni'
        // Zdanie dla czytników ekranu: zmienia się najwyżej raz na minutę.
        const text = sentence(prefix, parts)
        if (said && said.textContent !== text) said.textContent = text
        return true
      },
    }
    return timer
  }

  function announce(text) {
    if (announcer && text) announcer.textContent = text
  }

  /* ── Po zerze: sezon ───────────────────────────────── */

  let healthTimer = 0

  function finishSeason(timer, live) {
    const { section } = timer
    const title = section.querySelector('[data-title]')
    if (title && section.dataset.doneTitle) title.textContent = section.dataset.doneTitle
    section.dataset.state = 'done'
    if (live) announce(section.dataset.doneAnnounce)
    pollHealth()
  }

  // Kiedy Railway przełączy się z powrotem na grę, /api/health odpowie
  // 200 i {"status":"ok"}. Ta strona zwraca tam 404, więc nie ma pomyłki.
  async function checkHealth() {
    try {
      const res = await fetch(CONFIG.healthUrl, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
      if (res.ok) {
        const body = await res.json().catch(() => null)
        if (body && body.status === 'ok') {
          window.location.reload()
          return
        }
      }
    } catch {
      // Serwer się przełącza albo nie ma sieci. Spróbujemy za chwilę.
    }
    pollHealth()
  }

  function pollHealth() {
    clearTimeout(healthTimer)
    if (document.hidden) return
    healthTimer = setTimeout(checkHealth, CONFIG.healthEveryMs)
  }

  /* ── Po zerze: drop ────────────────────────────────── */

  let revealTimer = 0
  let revealed = false
  let revealing = false

  async function revealExists() {
    try {
      const res = await fetch(CONFIG.revealImage, { method: 'HEAD', cache: 'no-store' })
      const type = res.headers.get('Content-Type') || ''
      return res.ok && type.startsWith('image/')
    } catch {
      return false
    }
  }

  async function tryReveal(timer, live) {
    if (revealed || revealing) return
    revealing = true
    try {
      await revealOrWait(timer, live)
    } finally {
      revealing = false
    }
  }

  async function revealOrWait(timer, live) {
    const { section } = timer
    if (await revealExists()) {
      // <picture>: animacja tylko bez "ogranicz ruch" (wybiera przeglądarka,
      // więc zmiana ustawienia w systemie działa od razu), inaczej zdjęcie.
      const picture = document.createElement('picture')
      if (CONFIG.revealMotion) {
        const moving = document.createElement('source')
        moving.type = 'image/webp'
        moving.media = '(prefers-reduced-motion: no-preference)'
        moving.srcset = CONFIG.revealMotion
        picture.append(moving)
      }
      const img = new Image()
      img.className = 'drop-reveal'
      img.alt = section.dataset.revealAlt || ''
      img.width = 640
      img.height = 400
      picture.append(img)
      img.src = CONFIG.revealImage
      try {
        await img.decode()
      } catch {
        // Nie dało się wczytać: zostaje wersja bez zdjęcia.
        section.dataset.state = 'done'
        scheduleRevealRetry(timer)
        return
      }
      revealed = true
      const pic = section.querySelector('[data-drop-pic]')
      if (pic) pic.append(picture)
      section.dataset.state = 'revealed'
      if (live) announce(section.dataset.doneAnnounce)
      return
    }
    if (section.dataset.state !== 'done') {
      section.dataset.state = 'done'
      if (live) announce(section.dataset.doneAnnounce)
    }
    scheduleRevealRetry(timer)
  }

  function scheduleRevealRetry(timer) {
    clearTimeout(revealTimer)
    if (revealed || document.hidden) return
    if (now() - timer.target > CONFIG.revealRetryForMs) return
    revealTimer = setTimeout(() => tryReveal(timer, false), CONFIG.revealRetryMs)
  }

  function finish(timer, live) {
    timer.finished = true
    if (timer.key === 'season') finishSeason(timer, live)
    else if (timer.key === 'drop') tryReveal(timer, live)
    else timer.section.dataset.state = 'done'
  }

  /* ── Tyknięcie co sekundę ──────────────────────────── */

  const timers = sections.map(makeTimer).filter(Boolean)
  let tickTimer = 0

  function tick(live) {
    for (const timer of timers) {
      if (timer.finished) continue
      if (timer.render()) {
        if (timer.section.dataset.state !== 'counting') timer.section.dataset.state = 'counting'
      } else if (synced) {
        finish(timer, live)
      }
    }
    schedule()
  }

  function schedule() {
    clearTimeout(tickTimer)
    if (document.hidden) return
    if (timers.every((t) => t.finished)) return
    // Następne tyknięcie tuż po pełnej sekundzie, żeby cyfry nie pływały.
    const wait = 1000 - (now() % 1000) + 15
    tickTimer = setTimeout(() => tick(true), wait)
  }

  function pause() {
    clearTimeout(tickTimer)
    clearTimeout(healthTimer)
    clearTimeout(revealTimer)
  }

  async function resume() {
    await syncClock()
    if (document.hidden) return
    tick(true)
    for (const timer of timers) {
      if (!timer.finished) continue
      if (timer.key === 'season') pollHealth()
      if (timer.key === 'drop' && !revealed) tryReveal(timer, false)
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
    else resume()
  })

  // Najpierw od razu z zegarem urządzenia, potem poprawka z serwera.
  tick(false)
  syncClock().then(() => tick(false))
})()
