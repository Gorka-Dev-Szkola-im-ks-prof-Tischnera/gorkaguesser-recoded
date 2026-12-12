'use client'

import { useState } from 'react'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { GGModal } from '@/components/gg'
import {
  DEFAULT_START_HP,
  type CoopLevel,
  type Gamemode,
  type Restriction,
  type RoomSettings,
} from '@/lib/versusTypes'
import { COOP_LEVELS, COOP_LEVEL_ORDER, MODE_ORDER, MODE_RULES, modeRule } from '@/lib/versusModes'
import { POWER_UPS, allowedPowerUps } from '@/lib/versusPowerUps'
import { PINK, PINK_TEXT_SHADOW, PURPLE, SOLID_BTN, pickClass, plural } from '@/features/versus/versusTheme'
import { GAMEMODE_META, ModIcon, ModeBadge, RESTRICTION_META } from '@/features/versus/versusMeta'
import { SettingSlider } from '@/features/versus/SettingSlider'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Room form ─────────────────────────────────────────────────────────────────

/** Everything the form edits: the room settings plus the two create-only fields. */
export interface RoomFormValues extends RoomSettings {
  name: string
  isPrivate: boolean
}

/** What each mode starts with when the player has not touched `rounds` for it. */
const DEFAULT_ROUNDS = Object.fromEntries(MODE_ORDER.map((g) => [g, MODE_RULES[g].defaults.rounds])) as Record<Gamemode, number>
/** The players slider never goes past this, even where the server allows 16. */
const PLAYERS_SLIDER_MAX = 10

const ROUNDS_MIN = 1
const ROUNDS_MAX = 20
/** Elimination cap slider: the stop past 20 means "no cap" (0 on the wire). */
const CAP_MIN = 3
const CAP_UNLIMITED = 21
/** Time slider: the stop past 180 s means "no limit" (0 on the wire). */
const TIME_MIN = 15
const TIME_STEP = 15
const TIME_UNLIMITED = 195
const HP_MIN = 500
const HP_MAX = 3000
const HP_STEP = 250

const BASE: RoomFormValues = {
  name: '',
  isPrivate: false,
  gamemode: 'standard',
  restriction: 'none',
  maxPlayers: 10,
  rounds: DEFAULT_ROUNDS.standard,
  timePerRound: 60,
  modifiers: [],
  guessStress: false,
  guessStressPercent: 25,
  startHp: DEFAULT_START_HP,
}

function formatTime(v: number) {
  if (v >= TIME_UNLIMITED || v === 0) return 'bez limitu'
  if (v >= 60) {
    const m = Math.floor(v / 60)
    const s = v % 60
    return s ? `${m} min ${s} s` : `${m} min`
  }
  return `${v} s`
}

function sameList(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((x) => b.includes(x))
}

interface CreateRoomModalProps {
  onClose: () => void
  /**
   * `values` is the whole form; `changed` holds only the fields that differ
   * from `initial`, which is what `change_settings` should carry.
   */
  onSubmit: (values: RoomFormValues, changed: Partial<RoomFormValues>) => void
  /** The room's current settings when editing; omitted when creating. */
  initial?: Partial<RoomFormValues>
  /** `edit` hides the name and the private switch, which only apply at creation. */
  variant?: 'create' | 'edit'
  /**
   * Bot rooms: only the modes a bot plays (Klasyk, Pojedynek), player count
   * fixed, rounds up to 10.
   */
  lockMode?: boolean
  submitLabel?: string
  title?: string
  busy?: boolean
}

export function CreateRoomModal({
  onClose,
  onSubmit,
  initial,
  variant = 'create',
  lockMode = false,
  submitLabel = 'Stwórz pokój',
  title = 'Stwórz pokój',
  busy = false,
}: CreateRoomModalProps) {
  const start: RoomFormValues = { ...BASE, ...initial }
  const [name, setName] = useState(start.name)
  const [maxPlayers, setMaxPlayers] = useState(start.maxPlayers)
  const [isPrivate, setIsPrivate] = useState(start.isPrivate)
  const [gamemode, setGamemode] = useState<Gamemode>(start.gamemode)
  const [restriction, setRestriction] = useState<Restriction>(start.restriction)
  // Rounds are remembered per mode: "10 rounds" in Klasyk and "no cap" in an
  // elimination mode are different answers, and switching back and forth
  // should not lose either.
  const [roundsByMode, setRoundsByMode] = useState<Record<Gamemode, number>>(() => ({
    ...DEFAULT_ROUNDS,
    [start.gamemode]: start.rounds,
  }))
  // A fixed-clock mode (blitz) must not leave its 20 s behind in the slider.
  const [time, setTime] = useState(MODE_RULES[start.gamemode].fixedTime !== undefined ? BASE.timePerRound : start.timePerRound)
  const [startHp, setStartHp] = useState(start.startHp)
  const [coopLevel, setCoopLevel] = useState<CoopLevel>(start.coopLevel ?? 'normal')
  const [modifiers, setModifiers] = useState<ModifierKey[]>(start.modifiers)
  const [guessStress, setGuessStress] = useState(start.guessStress)
  const [guessStressPercent, setGuessStressPercent] = useState(start.guessStressPercent)
  // Power-ups (lib/versusPowerUps.ts): on for a new room, as the room has
  // them when editing. Never in a bot match (lockMode).
  const [powerUps, setPowerUps] = useState(variant === 'create' ? start.powerUps !== false : start.powerUps === true)

  const rules = MODE_RULES[gamemode]
  const meta = GAMEMODE_META[gamemode]
  const shows = (setting: (typeof rules.settings)[number]) => rules.settings.includes(setting)
  const rounds = roundsByMode[gamemode]
  const roundsMax = lockMode ? 10 : ROUNDS_MAX
  const playersMax = Math.min(PLAYERS_SLIDER_MAX, rules.maxPlayers)
  // A two-seat duel room the host switches back to Klasyk should not stay at 2.
  const players = rules.maxPlayers <= 2 ? rules.maxPlayers : Math.min(playersMax, Math.max(2, maxPlayers <= 2 && start.gamemode === 'duel' ? rules.defaults.maxPlayers : maxPlayers))

  function setRounds(v: number) {
    setRoundsByMode((prev) => ({ ...prev, [gamemode]: v }))
  }

  function pickMode(next: Gamemode) {
    if (next === gamemode) return
    // Leaving the duel's two seats: start from the new mode's own default.
    if (MODE_RULES[gamemode].maxPlayers <= 2) setMaxPlayers(MODE_RULES[next].defaults.maxPlayers)
    setGamemode(next)
  }

  function toggleModifier(key: ModifierKey) {
    setModifiers((prev) => prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key])
  }

  function submit() {
    // Only what this mode uses; the server fits the rest to the mode anyway
    // (lib/socket/modes), this just keeps the form from sending stale values.
    const values: RoomFormValues = {
      name: name.trim() || 'Pokój',
      isPrivate,
      gamemode,
      restriction,
      maxPlayers: lockMode ? 2 : players,
      rounds,
      timePerRound: rules.fixedTime ?? time,
      modifiers,
      guessStress: shows('guessStress') ? guessStress : false,
      guessStressPercent,
      startHp,
      ...(rules.coop ? { coopLevel } : {}),
      ...(lockMode ? {} : { powerUps }),
    }
    const changed: Partial<RoomFormValues> = {}
    const put = <K extends keyof RoomFormValues>(k: K) => { changed[k] = values[k] }
    for (const k of Object.keys(values) as (keyof RoomFormValues)[]) {
      const before = initial?.[k]
      const now = values[k]
      if (before === undefined) { put(k); continue }
      if (Array.isArray(now) && Array.isArray(before)) {
        if (!sameList(now, before)) put(k)
      } else if (now !== before) {
        put(k)
      }
    }
    // A mode switch always carries its rounds, seats and clock: the server
    // reads a missing field as "keep", which would carry a Klasyk count into
    // a cap, or a duel's two seats into Klasyk.
    if (changed.gamemode !== undefined) {
      changed.rounds = values.rounds
      changed.maxPlayers = values.maxPlayers
      changed.timePerRound = values.timePerRound
      if (values.coopLevel) changed.coopLevel = values.coopLevel
    }
    onSubmit(values, changed)
  }

  const timeValue = time === 0 ? TIME_UNLIMITED : time

  return (
    <GGModal
      title={title}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button
            onClick={onClose}
            className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <button
            onClick={submit}
            disabled={busy}
            className={`${SOLID_BTN} -rotate-1 px-7 py-3 text-[17px] tracking-[1.5px]`}
            style={PINK_TEXT_SHADOW}
          >
            {submitLabel}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5 p-5">
          {/* The mode first: everything below is that mode's settings only. */}
          <div>
            <span className="gg-meta mb-2 block">Tryb gry</span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="radiogroup" aria-label="Tryb gry">
              {MODE_ORDER.map((k) => {
                const m = GAMEMODE_META[k]
                const active = gamemode === k
                const locked = lockMode && !MODE_RULES[k].botMatch
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={locked}
                    onClick={() => pickMode(k)}
                    className={`${pickClass(active, 'flex min-h-[88px] flex-col items-center justify-center gap-1.5 px-2 py-3 text-center')} disabled:cursor-not-allowed disabled:opacity-40`}
                    style={active ? { background: m.color, color: m.ink } : undefined}
                  >
                    <img src={m.icon} alt="" aria-hidden draggable={false} className="h-9 w-9 object-contain" />
                    <span className="font-ui text-[13px] font-bold leading-tight">{m.label}</span>
                    <span className="font-ui text-[11px] leading-tight opacity-80">{m.desc}</span>
                  </button>
                )
              })}
            </div>

            {/* The chosen mode's rule, in full, with what it pays. */}
            <div className="mt-3 flex items-start gap-3 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] p-3 shadow-[3px_3px_0_var(--gg-shadow)]" aria-live="polite">
              <ModeBadge gamemode={gamemode} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display text-[17px] uppercase leading-none tracking-[0.5px] text-[var(--gg-ink)]">{meta.label}</span>
                  {meta.gemBonus !== undefined && (
                    <span className="font-mono text-[11px] font-bold text-[var(--gg-ink)]">
                      +{meta.gemBonus}% 💎{meta.gemBonusWinnersOnly ? ' dla zwycięzców' : ''}
                    </span>
                  )}
                  {rules.quickMatch && <span className="font-mono text-[11px] font-bold uppercase text-[var(--gg-muted)]">też w szybkiej grze</span>}
                </div>
                <p className="m-0 mt-1 font-ui text-[13px] leading-snug text-[var(--gg-ink)]">
                  {modeRule(gamemode, { startHp })}
                </p>
                {lockMode && (
                  <p className="m-0 mt-1 font-ui text-[12px] text-[var(--gg-muted)]">Z botem grasz Klasyk albo Pojedynek.</p>
                )}
                {rules.teams && (
                  <p className="m-0 mt-1 font-ui text-[12px] text-[var(--gg-muted)]">
                    Klasa przychodzi z konta GorkaAPI albo z klanu klasowego. Kto jej nie ma, wybiera ją w lobby.
                  </p>
                )}
              </div>
            </div>
          </div>

          {variant === 'create' && (
            <div>
              <span className="gg-meta mb-2 block">Nazwa pokoju</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
                aria-label="Nazwa pokoju"
                placeholder="Górka ze znajomymi"
                className="w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-ui text-[15px] font-bold text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
              />
            </div>
          )}

          {!lockMode && shows('players') && (
            <SettingSlider
              label={rules.coop ? 'Gracze (bez Węglarza)' : 'Gracze'}
              min={2}
              max={playersMax}
              value={players}
              onChange={setMaxPlayers}
              format={(v) => rules.coop ? `do ${v} + Węglarz` : `do ${v} ${plural(v, 'gracza', 'graczy', 'graczy')}`}
              hint={rules.coop
                ? `Potrzeba co najmniej dwóch osób. Węglarz siada na dodatkowym miejscu.`
                : 'Ile osób zmieści pokój.'}
            />
          )}
          {!lockMode && !shows('players') && rules.maxPlayers <= 2 && (
            <p className="m-0 font-ui text-[12px] text-[var(--gg-muted)]">Dwa miejsca: ten tryb jest jeden na jednego.</p>
          )}

          {rules.coop && (
            <div>
              <span className="gg-meta mb-2 block">Jak gra Węglarz</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Poziom Węglarza">
                {COOP_LEVEL_ORDER.map((level) => {
                  const active = coopLevel === level
                  return (
                    <button
                      key={level}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setCoopLevel(level)}
                      className={pickClass(active, 'min-h-[44px] px-2 py-2 text-center font-ui text-[13px] font-bold')}
                      style={active ? { background: meta.color, color: meta.ink } : undefined}
                    >
                      {COOP_LEVELS[level].label}
                    </button>
                  )
                })}
              </div>
              <p className="m-0 mt-2 font-ui text-xs text-[var(--gg-muted)]">{COOP_LEVELS[coopLevel].hint}</p>
            </div>
          )}

          {shows('roundCap') ? (
            <SettingSlider
              label="Limit rund"
              min={lockMode ? 1 : CAP_MIN}
              max={lockMode ? 11 : CAP_UNLIMITED}
              value={rounds === 0 ? (lockMode ? 11 : CAP_UNLIMITED) : rounds}
              onChange={(v) => setRounds(v >= (lockMode ? 11 : CAP_UNLIMITED) ? 0 : v)}
              format={(v) => v >= (lockMode ? 11 : CAP_UNLIMITED) ? 'bez limitu' : `${v} ${plural(v, 'runda', 'rundy', 'rund')}`}
              hint={rounds === 0
                ? (gamemode === 'duel' ? 'Gra trwa, aż komuś skończy się HP.' : 'Gra trwa, aż zostanie jeden gracz.')
                : rules.hp
                  ? 'Jeśli po limicie nikt nie odpadnie, wygrywa ten z większym HP.'
                  : 'Jeśli po limicie zostanie kilku graczy, wygrywa najwyższa suma punktów.'}
            />
          ) : shows('rounds') ? (
            <SettingSlider
              label="Rundy"
              min={ROUNDS_MIN}
              max={roundsMax}
              value={rounds}
              onChange={setRounds}
              format={(v) => `${v} ${plural(v, 'runda', 'rundy', 'rund')}`}
              hint="Każdy gra wszystkie rundy."
            />
          ) : null}

          {shows('startHp') && (
            <SettingSlider
              label="Start HP"
              min={HP_MIN}
              max={HP_MAX}
              step={HP_STEP}
              value={startHp}
              onChange={setStartHp}
              format={(v) => `${v} HP`}
              hint={gamemode === 'duel'
                ? 'Słabszy w rundzie traci różnicę punktów, od 4. rundy razy 1,5, potem coraz więcej.'
                : 'Próg to 250 pkt w 1. rundzie i 12% więcej w każdej kolejnej. Brakujące punkty schodzą z HP.'}
            />
          )}

          {shows('time') ? (
            <SettingSlider
              label="Czas na rundę"
              min={TIME_MIN}
              max={TIME_UNLIMITED}
              step={TIME_STEP}
              value={timeValue}
              onChange={(v) => setTime(v >= TIME_UNLIMITED ? 0 : v)}
              format={formatTime}
              hint="Tyle ma każdy na strzał."
            />
          ) : rules.fixedTime !== undefined ? (
            <div className="flex items-center justify-between border-[3px] border-dashed border-[var(--gg-sketch)] px-3 py-2.5">
              <span className="gg-meta">Czas na rundę</span>
              <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{rules.fixedTime} s, stałe</span>
            </div>
          ) : null}

          {/* Restriction */}
          <div>
            <span className="gg-meta mb-2 block">Tryb panoramy</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.entries(RESTRICTION_META) as [Restriction, typeof RESTRICTION_META[Restriction]][]).map(([k, meta]) => {
                const active = restriction === k
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRestriction(k)}
                    className={pickClass(active, 'flex flex-col gap-0.5 p-3 text-left')}
                    style={active ? { background: meta.color, color: meta.ink } : undefined}
                  >
                    <span className="font-ui text-[13px] font-bold">{meta.label}</span>
                    <span className="font-ui text-[11px] opacity-80">{meta.desc}</span>
                    {meta.gemBonus > 0 && (
                      <span className="font-mono text-[11px] font-bold">+{meta.gemBonus}% 💎</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Modifiers */}
          <div>
            <span className="gg-meta mb-2 block">Modyfikatory</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.entries(MODIFIERS) as [ModifierKey, typeof MODIFIERS[ModifierKey]][]).map(([key, conf]) => {
                const active = modifiers.includes(key)
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleModifier(key)}
                    className={pickClass(active, 'flex flex-col gap-1 p-2.5 text-left')}
                    style={active ? { background: PURPLE, color: '#ffffff' } : undefined}
                  >
                    <span className="flex items-center gap-1.5">
                      <ModIcon icon={conf.icon} size={19} />
                      <span className="font-ui text-[13px] font-bold">{conf.label}</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold opacity-80">
                      +{Math.round(conf.xpBoost * 100)}% XP · +{Math.round(conf.coinsBoost * 100)}% 🪙
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Guess Stress toggle */}
          {shows('guessStress') && (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              aria-pressed={guessStress}
              onClick={() => setGuessStress((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-2.5 self-start px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-all duration-150 ${
                guessStress
                  ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-edge)]'
                  : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
              }`}
            >
              <span
                aria-hidden
                className="h-3.5 w-3.5 flex-none border-[3px]"
                style={{
                  background: guessStress ? '#141118' : 'transparent',
                  borderColor: guessStress ? '#141118' : 'var(--gg-sketch)',
                }}
              />
              Guess Stress
            </button>
            <p className="m-0 font-ui text-xs text-[var(--gg-muted)]">Zgadnięcie skraca czas pozostałym graczom</p>
            {guessStress && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="gg-meta">Skrócenie czasu po zgadnięciu</span>
                  <span className="font-num text-base text-[var(--gg-pink)]">−{guessStressPercent}%</span>
                </div>
                <input
                  type="range" min={5} max={75} step={5}
                  value={guessStressPercent}
                  aria-label="Skrócenie czasu po zgadnięciu"
                  onChange={(e) => setGuessStressPercent(Number(e.target.value))}
                  className="gg-slider h-3.5 w-full cursor-pointer appearance-none border-2 border-[var(--gg-edge)] outline-none"
                  style={{ background: `linear-gradient(to right, ${PINK} ${((guessStressPercent - 5) / 70) * 100}%, var(--gg-track) ${((guessStressPercent - 5) / 70) * 100}%)` }}
                />
                <div className="mt-1 flex justify-between">
                  <span className="gg-meta">5%</span><span className="gg-meta">75%</span>
                </div>
              </div>
            )}
          </div>
          )}

          {/* Power-ups toggle */}
          {!lockMode && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={powerUps}
                onClick={() => setPowerUps((v) => !v)}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2.5 self-start px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-all duration-150 ${
                  powerUps
                    ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-edge)]'
                    : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
                }`}
              >
                <span
                  aria-hidden
                  className="h-3.5 w-3.5 flex-none border-[3px]"
                  style={{
                    background: powerUps ? '#141118' : 'transparent',
                    borderColor: powerUps ? '#141118' : 'var(--gg-sketch)',
                  }}
                />
                Power-upy
              </button>
              <p className="m-0 font-ui text-xs text-[var(--gg-muted)]">
                Za dobre rundy gracze dostają dodatki. W tym trybie:{' '}
                {allowedPowerUps({ gamemode, timePerRound: rules.fixedTime ?? time, modifiers, powerUps: true })
                  .map((k) => POWER_UPS[k].label)
                  .join(', ')}
                . Każdy może je wyłączyć u siebie w Ustawieniach.
              </p>
            </div>
          )}

          {variant === 'create' && (
            <button
              type="button"
              aria-pressed={isPrivate}
              onClick={() => setIsPrivate(!isPrivate)}
              className={`inline-flex cursor-pointer items-center gap-2.5 self-start px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-all duration-150 ${
                isPrivate
                  ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-edge)]'
                  : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
              }`}
            >
              <span
                aria-hidden
                className="h-3.5 w-3.5 flex-none border-[3px]"
                style={{
                  background: isPrivate ? '#141118' : 'transparent',
                  borderColor: isPrivate ? '#141118' : 'var(--gg-sketch)',
                }}
              />
              Prywatny pokój · tylko po kodzie
            </button>
          )}
      </div>
    </GGModal>
  )
}
