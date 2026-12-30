import type { Overview } from './load/overview'
import { clock, day } from './when'
import { count } from './words'

/** By Date.getUTCDay(). */
const WEEKDAYS = ['nd', 'pon', 'wt', 'śr', 'czw', 'pt', 'sob']

function Figure({ name, value, note, tone = '' }: { name: string; value: number; note: string; tone?: '' | 'dn' | 'wp13-even' }) {
  return <div className="card"><small>{name}</small><b>{count(value)}</b><em className={tone}>{note}</em></div>
}

/** A number next to the same hour of yesterday. */
function Compared({ name, today, before }: { name: string; today: number; before: number }) {
  const more = today - before
  const note = more ? `o ${count(Math.abs(more))} ${more > 0 ? 'więcej' : 'mniej'} niż wczoraj o tej porze` : 'tyle co wczoraj o tej porze'
  return <Figure name={name} value={today} note={note} tone={more < 0 ? 'dn' : more ? '' : 'wp13-even'} />
}

/** Przegląd: today at a glance. */
export function OverviewTab({ data }: { data: Overview }) {
  const { now, players, games, accounts, reports, week, events } = data
  const top = Math.max(1, ...week.map((d) => d.games))
  const days = week.map((d) => ({ ...d, name: WEEKDAYS[new Date(d.day).getUTCDay()] }))
  return (
    <>
      <div className="cards">
        <Compared name="Gracze dziś" today={players.today} before={players.before} />
        <Compared name="Gry dziś" today={games.today} before={games.before} />
        <Figure name="Nowe konta" value={accounts.today} note={accounts.today ? `${count(accounts.school)} przez Gorka API` : 'dziś jeszcze żadnego'} tone={accounts.today ? '' : 'wp13-even'} />
        <Figure name="Otwarte zgłoszenia" value={reports} note={reports ? 'czekają na decyzję' : 'czysto'} tone={reports ? 'dn' : ''} />
      </div>
      <div className="two">
        <section className="card">
          <h2 className="h2">Gry dziennie, ostatni tydzień</h2>
          <div className="bars" role="img" aria-label={`Gry dziennie w ostatnim tygodniu: ${days.map((d) => `${d.name} ${d.games}`).join(', ')}`}>
            {days.map((d) => <span key={d.day} title={`${d.name}: ${count(d.games)}`}><i style={{ height: `${(d.games / top) * 100}%` }} />{d.name}</span>)}
          </div>
        </section>
        <section className="card">
          <h2 className="h2">Ostatnie zdarzenia</h2>
          {events.length ? (
            <div className="log">
              {events.map((e) => {
                const when = day(e.at, now)
                return <div key={e.id}><time dateTime={e.at}>{when === 'dziś' ? clock(e.at) : when}</time><span>{e.text}</span></div>
              })}
            </div>
          ) : <p className="empty2">Jeszcze nic się nie wydarzyło.</p>}
        </section>
      </div>
    </>
  )
}
