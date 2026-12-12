import { Loader2 } from 'lucide-react'
import { GGIcon, GGCurrencyIcon, GGEmptyState } from '@/components/gg'
import StatCard from './StatCard'
import { MiniLineChart, MiniBarChart, HorizBarChart } from './charts'
import { TH, TAPE } from './styleTokens'
import type { Stats } from './types'

function formatDuration(ms: number): string {
  if (ms <= 0) return '0 min'
  const totalMinutes = Math.floor(ms / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  if (hours < 24) return `${hours}h ${minutes}m`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

/** The 'Statystyki' tab: KPI grids, trend charts and the hardest-locations table. */
export default function StatsTab({ stats }: { stats: Stats | null }) {
  if (!stats) {
    return (
      <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" /></div>
    )
  }

  return (
    <div className="space-y-5">

      {/* ── Row 1: Core counters ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard tilt={-0.6} icon={<GGIcon group="emoji" name="smiley" size={24} />} label="Użytkownicy" value={stats.totalUsers} />
        <StatCard tilt={0.5} icon={<GGIcon group="fun" name="dice" size={24} />} label="Rozegrane gry" value={stats.totalGames} />
        <StatCard tilt={-0.4} icon={<GGIcon group="nature" name="fire" size={24} />} label="Aktywni dziś" value={stats.activeToday} accent="var(--gg-lime)" />
        <StatCard tilt={0.6} icon={<GGIcon group="ui" name="lightning-bolt" size={24} />} label="Aktywni (7 dni)" value={stats.activeLast7Days} accent="var(--gg-cyan)" />
      </div>

      {/* ── Row 2: Playtime & rounds ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard tilt={0.5} icon={<GGIcon group="fun" name="hourglass" size={24} />} label="Łączny czas gry" value={formatDuration(stats.totalPlaytimeMs)} />
        <StatCard tilt={-0.5} icon={<GGIcon group="fun" name="hourglass" size={24} />} label="Śr. czas / gracz" value={formatDuration(stats.avgPlaytimeMsPerPlayer)} />
        <StatCard tilt={0.4} icon={<GGIcon group="fun" name="chart" size={24} />} label="Rozegrane rundy" value={stats.totalRoundsPlayed} />
        <StatCard tilt={-0.6} icon={<GGIcon group="nature" name="mountain" size={24} />} label="Panoramy aktywne" value={stats.totalPanoramas} accent="var(--gg-yellow)" />
      </div>

      {/* ── Row 3: Economy ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard tilt={-0.4} icon={<GGCurrencyIcon kind="coins" size={24} />} label="Monety w obiegu" value={stats.totalCoinsInCirculation} accent="var(--gg-yellow)" />
        <StatCard tilt={0.6} icon={<GGCurrencyIcon kind="gems" size={24} />} label="Gemy w obiegu" value={stats.totalGemsInCirculation} accent="var(--gg-cyan)" />
        <StatCard tilt={-0.5} icon={<GGCurrencyIcon kind="coins" size={24} />} label="Monety zarobione (gry)" value={stats.totalCoinsEarnedAllTime} accent="var(--gg-yellow)" />
        <StatCard tilt={0.4} icon={<GGIcon group="object" name="shopping-cart" size={24} />} label="Zakupy w sklepie" value={stats.totalInventoryItems} />
      </div>

      {/* ── Row 4: Quests / versus / misc ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard tilt={0.5} icon={<GGIcon group="fun" name="trophy" size={24} />} label="Ukończone zadania" value={stats.totalQuestCompletions} accent="var(--gg-purple)" />
        <StatCard tilt={-0.6} icon={<GGIcon group="fun" name="gift" size={24} />} label="Odebrane nagrody zadań" value={stats.totalQuestClaims} accent="var(--gg-purple)" />
        <StatCard tilt={0.4} icon={<GGIcon group="emoji" name="fist-bump" size={24} />} label="Gry versus" value={stats.totalVersusGames} accent="var(--gg-pink)" />
        <StatCard tilt={-0.4} icon={<GGIcon group="fun" name="rocket" size={24} />} label="Nagrody z reklam" value={stats.totalAdRewards} />
      </div>

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="font-num text-[13px] tracking-[2px] text-white">NOWE REJESTRACJE · 30 DNI</span>
          </div>
          <div className="p-4">
            <MiniBarChart data={stats.registrationsPerDay} color="var(--gg-purple)" />
            <p className="mt-2 gg-meta">
              ŁĄCZNIE <span className="font-num text-[15px] text-[var(--gg-purple)] tabular-nums">{stats.registrationsPerDay.reduce((s, d) => s + d.count, 0)}</span> NOWYCH
            </p>
          </div>
        </div>

        <div className="gg-surface rotate-[0.4deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="font-num text-[13px] tracking-[2px] text-white">GRY DZIENNIE · 30 DNI</span>
          </div>
          <div className="p-4">
            <MiniLineChart data={stats.gamesPerDay} color="var(--gg-lime)" />
            <p className="mt-2 gg-meta">
              DZIŚ <span className="font-num text-[15px] text-[var(--gg-lime)] tabular-nums">{stats.gamesPerDay.at(-1)?.count ?? 0}</span> GIER
            </p>
          </div>
        </div>

        <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="font-num text-[13px] tracking-[2px] text-white">AKTYWNI (DAU) · 30 DNI</span>
          </div>
          <div className="p-4">
            <MiniLineChart data={stats.dauPerDay} color="var(--gg-cyan)" />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="gg-meta">DZIŚ <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{stats.activeToday}</span></span>
              <span className="gg-meta">7D <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{stats.activeLast7Days}</span></span>
              <span className="gg-meta">30D <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{stats.activeLast30Days}</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Coins earned per day ── */}
      <div className="gg-surface overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">MONETY ZAROBIONE DZIENNIE · 30 DNI</span>
          <span className="font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-yellow)]">
            {stats.coinsPerDay.reduce((s, d) => s + d.coins, 0).toLocaleString()} M
          </span>
        </div>
        <div className="p-4">
          <MiniBarChart
            data={stats.coinsPerDay.map(d => ({ date: d.date, count: d.coins }))}
            color="var(--gg-yellow)"
          />
          <p className="mt-2 gg-meta">ŁĄCZNIE W OSTATNICH 30 DNIACH</p>
        </div>
      </div>

      {/* ── Avg scores ── */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="font-num text-[13px] tracking-[2px] text-white">STATYSTYKI RUND</span>
          </div>
          <div className="space-y-3.5 p-4">
            <HorizBarChart
              data={[
                { label: 'Śr. wynik / rundę', value: stats.avgScorePerRound },
                { label: 'Śr. odległość (px)', value: stats.avgDistancePerRound },
              ]}
              color="var(--gg-purple)"
            />
            <div className="grid grid-cols-3 gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
              <div className="text-center">
                <p className="font-num text-[20px] text-[var(--gg-purple)] tabular-nums">{stats.avgScorePerRound}</p>
                <span className="gg-meta">ŚR. PKT/RUNDĘ</span>
              </div>
              <div className="text-center">
                <p className="font-num text-[20px] text-[var(--gg-pink)] tabular-nums">{stats.avgDistancePerRound}</p>
                <span className="gg-meta">ŚR. ODLEGŁOŚĆ</span>
              </div>
              <div className="text-center">
                <p className="font-num text-[20px] text-[var(--gg-yellow)] tabular-nums">{stats.totalRoundsPlayed.toLocaleString()}</p>
                <span className="gg-meta">RUND OGÓŁEM</span>
              </div>
            </div>
          </div>
        </div>

        <div className="gg-surface rotate-[0.4deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="font-num text-[13px] tracking-[2px] text-white">STAN KONT</span>
          </div>
          <div className="p-4">
            <HorizBarChart
              data={[
                { label: 'Aktywni (30 dni)', value: stats.activeLast30Days },
                { label: 'Aktywni (7 dni)', value: stats.activeLast7Days },
                { label: 'Aktywni dziś', value: stats.activeToday },
                { label: 'Zbanowani', value: stats.bannedUsers },
              ]}
              color="var(--gg-cyan)"
            />
          </div>
        </div>
      </div>

      {/* ── Najtrudniejsze lokacje ── */}
      <div className="gg-surface overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">NAJTRUDNIEJSZE LOKACJE · TOP 10</span>
        </div>
        {stats.hardestPanoramas.length === 0 ? (
          <GGEmptyState
            className="py-10"
            icon={<GGIcon group="emoji" name="ghost" size={40} className="opacity-65" />}
            title="za mało danych"
            hint="POTRZEBA MIN. 3 ZGADNIĘĆ"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)]">
                  <th className={`w-8 px-3 py-2 text-left ${TH}`}>#</th>
                  <th className={`px-3 py-2 text-left ${TH}`}>Lokacja</th>
                  <th className={`px-3 py-2 text-right ${TH}`}>Śr. wynik</th>
                  <th className={`hidden px-3 py-2 text-right sm:table-cell ${TH}`}>Śr. odl.</th>
                  <th className={`hidden px-3 py-2 text-right sm:table-cell ${TH}`}>Złe piętro</th>
                  <th className={`px-3 py-2 text-right ${TH}`}>Zgadnięcia</th>
                </tr>
              </thead>
              <tbody>
                {stats.hardestPanoramas.map((p, idx) => (
                  <tr key={p.panoramaId} className="border-b-2 border-dashed border-[var(--gg-rule)] transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]">
                    <td className="px-3 py-2 font-num text-[14px] text-[var(--gg-meta)] tabular-nums">{idx + 1}</td>
                    <td className="px-3 py-2">
                      <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{p.name}</span>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1.5 py-px font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-ink)]">{p.building}</span>
                        <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-1.5 py-px font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-muted)]">P{p.floor}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>{p.avgScore} PKT</span>
                    </td>
                    <td className="hidden px-3 py-2 text-right font-num text-[14px] text-[var(--gg-ink)] tabular-nums sm:table-cell">
                      {p.avgDistance != null ? `${p.avgDistance} px` : '-'}
                    </td>
                    <td className="hidden px-3 py-2 text-right sm:table-cell">
                      <span
                        className="font-num text-[14px] tabular-nums"
                        style={{ color: p.wrongFloorRate > 0.3 ? 'var(--gg-pink)' : 'var(--gg-meta)' }}
                      >
                        {Math.round(p.wrongFloorRate * 100)}%
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-num text-[14px] text-[var(--gg-ink)] tabular-nums">{p.guesses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  )
}
