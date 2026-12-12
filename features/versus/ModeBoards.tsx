'use client'

import { COOP_LEVELS, formatFactor, formatMultiplier, modeRules } from '@/lib/versusModes'
import type { CoopStanding, Gamemode, PlayerRoundResult, RoundModeInfo, TeamStanding } from '@/lib/versusTypes'
import { ModeBadge, gamemodeMeta } from '@/features/versus/versusMeta'
import { CARD, PINK, TAPE, plural } from '@/features/versus/versusTheme'

/**
 * The round and the match in the mode's own terms: what the HP threshold
 * did, who took the duel hit and why, who went out, how the classes stand,
 * the team against Węglarz. Fed by `round_results.mode` and the
 * `game_finished` summary (lib/versusTypes.ts), so the copy can never
 * describe a rule the server did not apply.
 */

function nameOf(results: PlayerRoundResult[], username: string): string {
  const r = results.find((x) => x.username === username)
  return r?.displayName || username
}

function listNames(results: PlayerRoundResult[], usernames: string[]): string {
  return usernames.map((u) => nameOf(results, u)).join(', ')
}

/** One or two sentences: what this round did, in the mode's words. */
function roundStory(
  mode: RoundModeInfo,
  results: PlayerRoundResult[],
  username: string,
  shieldBlocked: number | null = null,
): { lead: string; detail?: string } | null {
  const me = results.find((r) => r.username === username)
  switch (mode.gamemode) {
    case 'health_loss': {
      const hit = results.filter((r) => (r.hpLost ?? 0) > 0)
      const lead = `Próg rundy: ${mode.hpThreshold ?? '?'} pkt. Kto zdobył mniej, traci różnicę z HP.`
      if (me?.hpLost) return { lead, detail: `Tracisz ${me.hpLost} HP, zostaje ci ${me.hp}.` }
      // Your own Tarcza (power-ups) took the hit: only you are told how much.
      if (shieldBlocked) return { lead, detail: `Tarcza zablokowała ${shieldBlocked} HP, twoje HP zostaje.` }
      if (hit.length === 0) return { lead, detail: 'Wszyscy przeszli próg, nikt nie traci HP.' }
      return { lead, detail: me && !me.eliminated ? 'Przeszedłeś próg, twoje HP zostaje.' : undefined }
    }
    case 'duel': {
      const d = mode.duel
      if (!d) return null
      const mult = `×${formatMultiplier(d.multiplier)}`
      if (!d.loser || d.diff === 0) return { lead: `Mnożnik rundy ${mult}. Remis punktowy, nikt nie traci HP.` }
      // A lost round that cost nothing: the loser's Tarcza (power-ups) took it.
      if (d.damage === 0) {
        if (d.loser === username) {
          return { lead: `Tarcza zablokowała cios: ${shieldBlocked ?? Math.round(d.diff * d.multiplier)} HP zostaje przy tobie.` }
        }
        return { lead: `${nameOf(results, d.loser)} przegrywa rundę o ${d.diff} pkt, ale nie traci HP.` }
      }
      const loser = d.loser === username ? 'Tracisz' : `${nameOf(results, d.loser)} traci`
      return {
        lead: `${loser} ${d.damage} HP: różnica ${d.diff} pkt razy mnożnik ${mult}.`,
        detail: d.multiplier > 1 ? 'Od 4. rundy mnożnik rośnie co dwie rundy.' : 'Do 3. rundy mnożnik to ×1, potem rośnie.',
      }
    }
    case 'blitz': {
      const secs = mode.blitz?.roundSeconds ?? 20
      const lead = `Wynik razy tempo: ×1 za strzał od razu, ×0,5 po ${secs} s.`
      if (me?.timeFactor !== undefined) {
        return { lead, detail: `Twoje tempo ×${formatFactor(me.timeFactor)}: ${me.baseScore ?? 0} pkt zamienia się w ${me.score}.` }
      }
      return { lead }
    }
    case 'best_score': {
      const out = mode.eliminated ?? []
      if (out.length === 0) return { lead: 'Remis na dole tabeli, tym razem nikt nie odpada.' }
      return { lead: `Najsłabszy wynik rundy: ${listNames(results, out)}. ${out.length > 1 ? 'Odpadają' : 'Odpada'}.` }
    }
    case 'sudden_death': {
      if (mode.allMissed) return { lead: 'Wszyscy pomylili piętro, więc nikt nie odpada. Gramy dalej.' }
      const out = mode.eliminated ?? []
      if (out.length === 0) return { lead: 'Wszyscy trafili piętro. Nikt nie odpada.' }
      const meOut = out.includes(username)
      return {
        lead: `Złe piętro albo brak strzału: ${meOut ? 'odpadasz' : `${out.length > 1 ? 'odpadają' : 'odpada'} ${listNames(results, out)}`}.`,
        detail: meOut ? 'Dalej oglądasz jako widz.' : undefined,
      }
    }
    case 'class_teams':
      return { lead: 'Każda klasa dostaje średnią swoich wyników z rundy. Wygrywa klasa z większą sumą.' }
    case 'coop': {
      const c = mode.coop
      if (!c) return null
      const lead = c.roundWinner === 'team'
        ? `Runda dla drużyny: ${c.teamScore} do ${c.botScore}.`
        : c.roundWinner === 'bot'
          ? `Runda dla ${c.botName}: ${c.botScore} do ${c.teamScore}.`
          : `Remis w rundzie: ${c.teamScore} do ${c.botScore}.`
      return { lead, detail: 'Liczy się średnia drużyny w każdej rundzie, sumowana do końca meczu.' }
    }
    default:
      return null
  }
}

/** The banner over the round's scoreboard. Nothing for Klasyk. */
export function RoundModeBanner({ mode, results, username, shieldBlocked = null }: {
  mode: RoundModeInfo | null
  results: PlayerRoundResult[]
  username: string
  /** HP your own Tarcza took this round (power-ups), or null. */
  shieldBlocked?: number | null
}) {
  if (!mode || mode.gamemode === 'standard') return null
  const story = roundStory(mode, results, username, shieldBlocked)
  const meta = gamemodeMeta(mode.gamemode)
  return (
    <section aria-label={`Runda w trybie ${meta.label}`} className="flex flex-col gap-3">
      {story && (
        <div className={`flex items-start gap-3 px-4 py-3 ${CARD} -rotate-[0.2deg]`} style={{ borderLeftWidth: 10, borderLeftColor: meta.color }}>
          <ModeBadge gamemode={mode.gamemode} size={34} />
          <div className="min-w-0 flex-1">
            <p className="m-0 font-ui text-sm font-bold leading-snug text-[var(--gg-ink)]">{story.lead}</p>
            {story.detail && <p className="m-0 mt-1 font-ui text-xs leading-snug text-[var(--gg-muted)]">{story.detail}</p>}
          </div>
        </div>
      )}
      {mode.teams && mode.teams.length > 0 && <TeamTable teams={mode.teams} myTeam={results.find((r) => r.username === username)?.team ?? null} showRound />}
      {mode.coop && <CoopBoard coop={mode.coop} />}
    </section>
  )
}

/** Classes, best total first. `showRound` adds this round's average. */
export function TeamTable({ teams, myTeam, showRound = false, winners }: {
  teams: TeamStanding[]
  myTeam: string | null
  showRound?: boolean
  /** Classes that won, when the match is over (empty: a draw). */
  winners?: string[]
}) {
  const ink = 'var(--gg-ink)'
  const meta = 'var(--gg-meta)'
  return (
    <div className={`overflow-hidden ${CARD}`}>
      <div className="gg-panel-head py-2">
        <span className="font-num text-[13px] tracking-[2px] text-white">Klasy</span>
        <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
          {showRound ? 'runda · suma' : 'suma średnich'}
        </span>
      </div>
      <ol className="m-0 list-none p-0">
        {teams.map((t) => {
          const mine = t.team === myTeam
          const won = winners?.includes(t.team)
          return (
            <li
              key={t.team}
              className="flex min-h-11 items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2 last:border-b-0"
              style={{ borderLeft: mine ? `4px solid ${PINK}` : undefined }}
            >
              <span className="w-5 flex-none text-center font-num text-[15px]" style={{ color: meta }}>{t.rank}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-ui text-sm font-bold" style={{ color: ink }}>Klasa {t.team}</span>
                  {mine && <span className="font-mono text-[11px] font-bold uppercase tracking-[1px]" style={{ color: meta }}>(twoja)</span>}
                  {won && <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>Wygrywa</span>}
                </span>
                <span className="block font-mono text-[11px] font-bold uppercase tracking-[1px]" style={{ color: meta }}>
                  {t.members} {plural(t.members, 'osoba', 'osoby', 'osób')}
                </span>
              </span>
              {showRound && t.roundScore !== undefined && (
                <span className="flex-none font-num text-[15px] leading-none text-[var(--gg-lime)]">+{t.roundScore}</span>
              )}
              <span className="w-16 flex-none text-right font-num text-[17px] leading-none" style={{ color: ink }}>
                {t.total.toLocaleString('pl-PL')}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/**
 * The team against Węglarz: both running totals on one bar, so who is ahead
 * reads at a glance, and rounds taken off him.
 */
export function CoopBoard({ coop, won }: {
  coop: CoopStanding
  /** Set on the podium: the match result. */
  won?: boolean
}) {
  const total = Math.max(1, coop.teamTotal + coop.botTotal)
  const teamShare = Math.round((coop.teamTotal / total) * 100)
  const ink = 'var(--gg-ink)'
  const meta = 'var(--gg-meta)'
  return (
    <div className={`overflow-hidden ${CARD}`}>
      <div className="gg-panel-head py-2">
        <span className="font-num text-[13px] tracking-[2px] text-white">Drużyna kontra {coop.botName}</span>
        <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">{COOP_LEVELS[coop.level]?.label ?? coop.level}</span>
      </div>
      <div className="flex flex-col gap-2.5 px-4 py-3">
        <div className="flex items-end justify-between gap-3">
          <span className="flex flex-col">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[1px]" style={{ color: meta }}>Drużyna</span>
            <span className="font-num text-[22px] leading-none" style={{ color: ink }}>{coop.teamTotal.toLocaleString('pl-PL')}</span>
          </span>
          {won !== undefined ? (
            <span className={`${TAPE} ${won ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-pink)] text-white'}`}>
              {won ? 'Węglarz pokonany' : coop.teamTotal === coop.botTotal ? 'Remis, Węglarz zostaje' : 'Węglarz wygrywa'}
            </span>
          ) : (
            <span className="font-mono text-[11px] font-bold uppercase tracking-[1px]" style={{ color: meta }}>
              rundy wygrane: {coop.roundsWon}
            </span>
          )}
          <span className="flex flex-col items-end">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[1px]" style={{ color: meta }}>{coop.botName}</span>
            <span className="font-num text-[22px] leading-none" style={{ color: ink }}>{coop.botTotal.toLocaleString('pl-PL')}</span>
          </span>
        </div>
        <div
          role="img"
          aria-label={`Drużyna ${coop.teamTotal} punktów, ${coop.botName} ${coop.botTotal}`}
          className="flex h-3.5 w-full overflow-hidden border-2 border-[var(--gg-edge)]"
        >
          <span style={{ width: `${teamShare}%`, background: 'var(--gg-lime)' }} />
          <span className="flex-1" style={{ background: '#9C0055' }} />
        </div>
      </div>
    </div>
  )
}

/** One row's extra, in the mode's terms: HP lost, the blitz factor, out now. */
export function RoundRowNote({ r, gamemode }: { r: PlayerRoundResult; gamemode: Gamemode }) {
  const parts: { text: string; tone: 'warn' | 'info' }[] = []
  if (r.eliminatedNow) parts.push({ text: gamemode === 'sudden_death' ? 'odpada, teraz widz' : 'odpada', tone: 'warn' })
  if ((r.hpLost ?? 0) > 0) parts.push({ text: `-${r.hpLost} HP`, tone: 'warn' })
  if (r.timeFactor !== undefined) parts.push({ text: `${r.baseScore ?? 0} × ${formatFactor(r.timeFactor)}`, tone: 'info' })
  if (r.isBot) parts.push({ text: 'bot', tone: 'info' })
  else if (r.team && modeRules(gamemode).teams) parts.push({ text: `klasa ${r.team}`, tone: 'info' })
  if (parts.length === 0) return null
  return (
    <span className="mt-1 flex flex-wrap gap-1.5">
      {parts.map((p) => (
        <span
          key={p.text}
          className={`font-mono text-[11px] font-bold uppercase tracking-[1px] ${p.tone === 'warn' ? 'text-[var(--gg-pink)]' : 'text-[var(--gg-meta)]'}`}
        >
          {p.text}
        </span>
      ))}
    </span>
  )
}
