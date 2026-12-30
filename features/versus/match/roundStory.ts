import { formatFactor, formatMultiplier } from '@/lib/versusModes'
import type { PlayerRoundResult, RoundModeInfo } from '@/lib/versusTypes'
import { nameOf } from '../lobby/people'

/** What a round did, in one or two sentences. `lead` is the fact or the rule, `detail` what it did to you. */
interface Story {
  lead: string
  detail?: string
}

const WATCHING = 'Dalej oglądasz jako widz.'

const byName = (rows: readonly PlayerRoundResult[], username: string) => {
  const r = rows.find((x) => x.username === username)
  return r ? nameOf(r) : username
}

/**
 * Why the round ended the way it did, in the words of its mode. Fed by `round_results.mode`, so it can never describe a rule the
 * server did not apply. `shield` is how many HP your own Tarcza took: only you are told that.
 */
export function roundStory(mode: RoundModeInfo | null, rows: readonly PlayerRoundResult[], username: string, shield: number | null, live: boolean): Story | null {
  if (!mode) return null
  const me = rows.find((r) => r.username === username)
  switch (mode.gamemode) {
    case 'standard':
      return live ? { lead: 'Punkty z rundy dodają się do sumy. Na koniec wygrywa większa suma.' } : null
    case 'health_loss': {
      const lead = `Próg rundy: ${mode.hpThreshold ?? '?'} pkt. Kto zdobył mniej, traci różnicę z HP.`
      if (me?.hpLost) return { lead, detail: `Tracisz ${me.hpLost} HP, zostaje ci ${me.hp}.` }
      if (shield) return { lead, detail: `Tarcza zablokowała ${shield} HP, twoje HP zostaje.` }
      if (!rows.some((r) => (r.hpLost ?? 0) > 0)) return { lead, detail: 'Wszyscy przeszli próg, nikt nie traci HP.' }
      return { lead, detail: me && !me.eliminated ? 'Przeszedłeś próg, twoje HP zostaje.' : undefined }
    }
    case 'duel': {
      const d = mode.duel
      if (!d) return null
      const times = `×${formatMultiplier(d.multiplier)}`
      if (!d.loser || d.diff === 0) return { lead: `Mnożnik rundy ${times}. Remis punktowy, nikt nie traci HP.` }
      if (d.damage === 0) {
        return d.loser === username
          ? { lead: `Tarcza zablokowała cios: ${shield ?? Math.round(d.diff * d.multiplier)} HP zostaje przy tobie.` }
          : { lead: `${byName(rows, d.loser)} przegrywa rundę o ${d.diff} pkt, ale nie traci HP.` }
      }
      return {
        lead: `${d.loser === username ? 'Tracisz' : `${byName(rows, d.loser)} traci`} ${d.damage} HP: różnica ${d.diff} pkt razy mnożnik ${times}.`,
        detail: !live ? undefined : d.multiplier > 1 ? 'Od 4. rundy mnożnik rośnie co dwie rundy.' : 'Do 3. rundy mnożnik to ×1, potem rośnie.',
      }
    }
    case 'blitz': {
      const lead = `Wynik razy tempo: ×1 za strzał od razu, ×0,5 po ${mode.blitz?.roundSeconds ?? 20} s.`
      return me?.timeFactor === undefined ? { lead } : { lead, detail: `Twoje tempo ×${formatFactor(me.timeFactor)}: ${me.baseScore ?? 0} pkt zamienia się w ${me.score}.` }
    }
    case 'best_score': {
      const out = mode.eliminated ?? []
      if (!out.length) return { lead: 'Remis na dole tabeli, tym razem nikt nie odpada.' }
      const mine = out.includes(username)
      const verb = out.length > 1 ? (mine ? 'Odpadacie' : 'Odpadają') : mine ? 'Odpadasz' : 'Odpada'
      return { lead: `Najsłabszy wynik rundy: ${out.map((u) => (u === username ? 'ty' : byName(rows, u))).join(', ')}. ${verb}.`, detail: mine && live ? WATCHING : undefined }
    }
    case 'sudden_death': {
      if (mode.allMissed) return { lead: 'Nikt nie trafił w piętro, więc nikt nie odpada.' }
      const out = mode.eliminated ?? []
      if (!out.length) return { lead: 'Wszyscy trafili piętro. Nikt nie odpada.' }
      if (out.includes(username)) return { lead: 'Złe piętro albo brak strzału: odpadasz.', detail: live ? WATCHING : undefined }
      return { lead: `Złe piętro albo brak strzału: ${out.length > 1 ? 'odpadają' : 'odpada'} ${out.map((u) => byName(rows, u)).join(', ')}.` }
    }
    case 'class_teams':
      return { lead: 'Każda klasa dostaje średnią swoich wyników z rundy. Wygrywa klasa z większą sumą.' }
    case 'coop': {
      const c = mode.coop
      if (!c) return null
      const lead = c.roundWinner === 'team'
        ? `Rundę bierze drużyna: ${c.teamScore} do ${c.botScore}.`
        : c.roundWinner === 'bot'
          ? `Rundę bierze ${c.botName}: ${c.botScore} do ${c.teamScore}.`
          : `Remis w rundzie: ${c.teamScore} do ${c.botScore}.`
      return { lead, detail: 'Liczy się średnia drużyny w każdej rundzie, sumowana do końca meczu.' }
    }
  }
}
