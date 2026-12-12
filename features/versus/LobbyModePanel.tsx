'use client'

import { useState, type FormEvent } from 'react'
import { calcGemsBoostFromRestriction, calcGemsBoostFromTime } from '@/lib/gameSettings'
import { modeGemBoost } from '@/lib/gems'
import { ggIcon } from '@/lib/ggAssets'
import {
  COOP_LEVELS,
  TEAM_MAX_CHARS,
  modeRule,
  modeRules,
  normalizeTeam,
} from '@/lib/versusModes'
import type { RoomSettings } from '@/lib/versusTypes'
import { ModeBadge, gamemodeMeta } from '@/features/versus/versusMeta'
import { CARD, TAPE } from '@/features/versus/versusTheme'
import type { Player } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

/**
 * The lobby's mode pieces: the header that says what this room plays, and
 * the class picker for `class_teams`. Presentational, like the lobby screen:
 * every emit goes through a prop from app/(app)/versus/page.tsx.
 */

/** The one extra fact a player needs before readying up, per mode. */
function modeFootnote(settings: RoomSettings): string | null {
  switch (settings.gamemode) {
    case 'duel':
      return 'Mnożnik obrażeń: ×1 w rundach 1 do 3, potem rośnie o 0,5 co dwie rundy.'
    case 'blitz':
      return 'Czas mierzy serwer od startu rundy, więc lag po twojej stronie nie pomaga ani nie szkodzi.'
    case 'class_teams':
      return 'Klasa przychodzi z konta (GorkaAPI albo klan klasowy). Bez niej wybierasz ją tutaj. Potrzeba co najmniej dwóch klas.'
    case 'coop':
      return COOP_LEVELS[settings.coopLevel ?? 'normal'].hint
    case 'sudden_death':
      return 'Jeśli w rundzie wszyscy pomylą piętro, nikt nie odpada.'
    case 'health_loss':
      return `Każdy zaczyna z ${settings.startHp} HP.`
    default:
      return null
  }
}

/** Gem bonus in percent: the room's restriction and clock, plus the mode. */
export function roomGemBonus(settings: RoomSettings): { total: number; modeShare: number; winnersOnly: boolean } {
  const rules = modeRules(settings.gamemode)
  const base = calcGemsBoostFromRestriction(settings.restriction) + calcGemsBoostFromTime(settings.timePerRound)
  const modeShare = Math.round(modeGemBoost(settings, true) * 100)
  return {
    total: Math.round((base + (rules.gemBonusWinnersOnly ? 0 : modeGemBoost(settings, true))) * 100),
    modeShare,
    winnersOnly: rules.gemBonusWinnersOnly,
  }
}

/** What this room plays, in the mode's own words, at the top of the lobby. */
export function LobbyModeHeader({ settings }: { settings: RoomSettings }) {
  const meta = gamemodeMeta(settings.gamemode)
  const rules = modeRules(settings.gamemode)
  const footnote = modeFootnote(settings)
  return (
    <section
      aria-label={`Tryb: ${meta.label}`}
      className={`flex items-start gap-3 px-4 py-3.5 ${CARD} -rotate-[0.2deg]`}
      style={{ borderLeftWidth: 10, borderLeftColor: meta.color }}
    >
      <ModeBadge gamemode={settings.gamemode} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Tryb</span>
          <h2 className="m-0 font-display text-[19px] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]">{meta.label}</h2>
          {rules.gemBonus > 0 && (
            <span className={`${TAPE} bg-[var(--gg-cyan)] text-[#141118]`}>
              +{rules.gemBonus}% 💎{rules.gemBonusWinnersOnly ? ' dla zwycięzców' : ''}
            </span>
          )}
          {rules.coop && (
            <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
              Węglarz: {COOP_LEVELS[settings.coopLevel ?? 'normal'].label}
            </span>
          )}
        </div>
        <p className="m-0 mt-1.5 font-ui text-[13px] leading-snug text-[var(--gg-ink)]">{modeRule(settings.gamemode, settings)}</p>
        {footnote && <p className="m-0 mt-1 font-ui text-xs leading-snug text-[var(--gg-muted)]">{footnote}</p>}
      </div>
    </section>
  )
}

/** Why the room cannot start in this mode yet, from the server. */
export function StartBlockerNote({ text }: { text: string }) {
  return (
    <div role="status" className={`flex items-center gap-2.5 px-4 py-3 ${CARD}`} style={{ borderColor: 'var(--gg-orange)' }}>
      <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-6 shrink-0" />
      <span className="font-ui text-sm font-bold text-[var(--gg-ink)]">{text}</span>
    </div>
  )
}

/** Seats grouped by class, classes A to Z, then the seats without one. */
export function groupByTeam(players: Player[]): { team: string | null; players: Player[] }[] {
  const groups = new Map<string | null, Player[]>()
  for (const p of players) {
    const key = p.team ?? null
    groups.set(key, [...(groups.get(key) ?? []), p])
  }
  return Array.from(groups, ([team, list]) => ({ team, players: list }))
    .sort((a, b) => (a.team === null ? 1 : b.team === null ? -1 : a.team.localeCompare(b.team, 'pl')))
}

/**
 * `class_teams`: which class this seat plays for. A class that came from the
 * account is shown, not edited (the server refuses a change anyway); a seat
 * without one types it or taps a class already in the room.
 */
export function TeamPicker({ me, players, onSetTeam }: {
  me: Player | undefined
  players: Player[]
  onSetTeam: (team: string) => void
}) {
  const current = me?.team ?? null
  // Keyed by the server's value, so a confirmed change resets the field.
  return <TeamPickerForm key={current ?? '-'} me={me} current={current} players={players} onSetTeam={onSetTeam} />
}

function TeamPickerForm({ me, current, players, onSetTeam }: {
  me: Player | undefined
  current: string | null
  players: Player[]
  onSetTeam: (team: string) => void
}) {
  const [draft, setDraft] = useState(current ?? '')
  const [invalid, setInvalid] = useState(false)
  const others = Array.from(new Set(players.map((p) => p.team).filter((t): t is string => !!t && t !== current)))
    .sort((a, b) => a.localeCompare(b, 'pl'))

  function submit(e: FormEvent) {
    e.preventDefault()
    const team = normalizeTeam(draft)
    if (!team) { setInvalid(true); return }
    setInvalid(false)
    if (team !== current) onSetTeam(team)
  }

  return (
    <section aria-label="Twoja klasa" className={`overflow-hidden ${CARD} rotate-[0.2deg]`}>
      <div className="gg-panel-head">
        <span className="font-num text-[13px] tracking-[2px] text-white">Twoja klasa</span>
        {current && <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>{current}</span>}
      </div>
      <div className="flex flex-col gap-3 px-4 py-3.5">
        {me?.teamLocked ? (
          <p className="m-0 font-ui text-[13px] text-[var(--gg-ink)]">
            Grasz za <b>{current}</b>. Ta klasa jest przypisana do konta, więc w lobby jej nie zmienisz.
          </p>
        ) : (
          <>
            <form onSubmit={submit} className="flex flex-wrap items-end gap-2.5">
              <label className="flex min-w-[140px] flex-1 flex-col gap-1">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Klasa</span>
                <input
                  value={draft}
                  onChange={(e) => { setDraft(e.target.value); setInvalid(false) }}
                  maxLength={TEAM_MAX_CHARS + 2}
                  placeholder="np. 2B"
                  autoCapitalize="characters"
                  autoComplete="off"
                  aria-invalid={invalid}
                  aria-describedby={invalid ? 'gg-team-error' : undefined}
                  className="min-h-11 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2 font-mono text-sm font-bold uppercase tracking-[2px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
                />
              </label>
              <button
                type="submit"
                className="min-h-11 cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5"
              >
                {current ? 'Zmień klasę' : 'Gram za tę klasę'}
              </button>
            </form>
            {invalid && (
              <p id="gg-team-error" role="alert" className="m-0 font-ui text-xs font-bold text-[var(--gg-pink)]">
                Podaj klasę, np. 2B albo 1TL.
              </p>
            )}
            {others.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Albo dołącz:</span>
                {others.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onSetTeam(t)}
                    className="min-h-11 min-w-11 cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
