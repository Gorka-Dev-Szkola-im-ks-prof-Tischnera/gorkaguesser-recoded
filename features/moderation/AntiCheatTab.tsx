'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Decided, Failed, Loading, Note, Pager, Pill, Segs, Table } from '@/features/admin/parts'
import { send, sendLast } from '@/features/admin/send'
import { useDo } from '@/features/admin/useDo'
import { useGet } from '@/features/admin/useGet'
import { useLater } from '@/features/admin/useLater'
import { usePage } from '@/features/admin/usePage'
import { ago, day } from '@/features/admin/when'
import { count } from '@/features/admin/words'
import type { AltSuspect } from '@/lib/altLinks'
import { BOT_SIGNAL_LABEL, type BotSignal } from '@/lib/botSignals'
import { BotCard } from './BotCard'

interface Person {
  id: number
  username: string
  isBanned: boolean
}

export interface BotFlag {
  id: number
  /** high: the class points of these games wait for the decision */
  severity: 'medium' | 'high'
  hits: number
  createdAt: string
  lastSeenAt: string
  signals: BotSignal[]
  user: Person & { gamesPlayed: number; createdAt: string; clan: string | null }
}

interface Verdict {
  id: number
  status: 'confirmed' | 'rejected'
  note: string
  updatedAt: string
  a: Person
  b: Person
}

interface AntiCheat {
  flags: BotFlag[]
  suspects: AltSuspect[]
  links: Verdict[]
}

/** Anty-bot: results no person gets, and accounts that look like one person. Nothing here punishes anybody by itself. */
export function AntiCheatTab({ now }: { now: string }) {
  const { data, error, reload } = useGet<AntiCheat>('/api/moderate/anticheat')
  const [view, setView] = useState<'bots' | 'pairs' | 'verdicts'>('bots')
  if (error) return <Failed text={error} onRetry={reload} />
  if (!data) return <Loading />
  const views = [{ id: 'bots', name: `Boty (${data.flags.length})` }, { id: 'pairs', name: `Podobne konta (${data.suspects.length})` }, { id: 'verdicts', name: `Ocenione pary (${data.links.length})` }] as const
  const again = () => reload(true)
  return (
    <>
      <div className="bar2"><Segs name="Co pokazać" value={view} items={views} onPick={setView} /></div>
      <Flags hidden={view !== 'bots'} flags={data.flags} now={now} onChange={again} />
      {view === 'pairs' && <Pairs pairs={data.suspects} now={now} onChange={again} />}
      {view === 'verdicts' && <Verdicts links={data.links} now={now} onChange={again} />}
    </>
  )
}

/** Stays while another view is open, so a decision that still waits is not hurried. */
function Flags({ hidden, flags, now, onChange }: { hidden: boolean; flags: BotFlag[]; now: string; onChange: () => void }) {
  const { rows, ...pages } = usePage(flags)
  const [open, setOpen] = useState<{ flag: BotFlag; ban: boolean } | null>(null)
  const { decisions, note, decide, undo } = useLater<'dismiss'>({
    request: (id, action) => send(`/api/moderate/anticheat/flags/${id}`, 'POST', { action }),
    leave: (id, action) => sendLast(`/api/moderate/anticheat/flags/${id}`, 'POST', { action }),
    after: onChange,
  })
  return (
    <div hidden={hidden}>
      <Table cols="1fr 1.8fr .9fr .9fr 1.7fr" head={['Gracz', 'Co go wydało', 'Siła', 'Ostatnio', 'Decyzja']} empty={!flags.length && 'Żadnych botów. Nic nie czeka na decyzję.'}>
        {rows.map((f) => {
          const decided = decisions.get(f.id)
          return (
            <div key={f.id} className={`tr wp13-tall ${decided || f.user.isBanned ? 'off' : ''}`}>
              <span><button type="button" className="wp13-open" aria-label={`Co wiadomo: ${f.user.username}`} onClick={() => setOpen({ flag: f, ban: false })}><b>{f.user.username}</b></button>{f.user.clan && <span className="by">klasa {f.user.clan}</span>}</span>
              <span data-l="Co go wydało">{[...new Set(f.signals.map((s) => BOT_SIGNAL_LABEL[s.kind] ?? s.kind))].join(', ')}</span>
              <span data-l="Siła"><Pill tone={f.severity === 'high' ? 'bad' : 'w2'}>{f.severity === 'high' ? 'Mocne' : 'Do sprawdzenia'}</Pill></span>
              <span data-l="Ostatnio">{ago(f.lastSeenAt, now)}<span className="by">{f.hits > 1 ? `${count(f.hits)} razy` : 'raz'}</span></span>
              <span data-l="Decyzja" className="row2">
                {decided ? <Decided name="Fałszywy alarm" sent={decided.sent} onUndo={() => undo(f.id)} /> : f.user.isBanned ? <Pill>Zbanowany</Pill> : (
                  <>
                    <button type="button" className="b g s" aria-label={`Fałszywy alarm: ${f.user.username}`} onClick={() => decide(f.id, 'dismiss')}>Fałszywy alarm</button>
                    <button type="button" className="b r s" aria-label={`Ban za botowanie: ${f.user.username}`} onClick={() => setOpen({ flag: f, ban: true })}>Ban</button>
                  </>
                )}
              </span>
            </div>
          )
        })}
      </Table>
      <Note note={note} />
      <p className="wp13-quiet wp13-gap">Po fałszywym alarmie te same sygnały wracają najwcześniej za tydzień.</p>
      <Pager {...pages} />
      {open && <BotCard flag={open.flag} startWithBan={open.ban} now={now} onBan={() => { undo(open.flag.id); onChange() }} onClose={() => setOpen(null)} />}
    </div>
  )
}

/** Same person or not: the server can take it back, so it is saved at once. */
function useVerdict(onChange: () => void) {
  const { busy, note, run } = useDo<'verdict'>()
  const say = async (a: Person, b: Person, status: 'confirmed' | 'rejected' | 'clear', done: string) => {
    if (!(await run('verdict', () => send('/api/moderate/anticheat/links', 'POST', { userAId: a.id, userBId: b.id, status }), done))) return false
    onChange()
    return true
  }
  return { busy: busy !== null, note, say }
}

function Who({ person, now, since }: { person: Person; now: string; since?: string }) {
  return (
    <span>
      <Link href={`/profile/${encodeURIComponent(person.username)}`} target="_blank"><b>{person.username}</b></Link>
      {person.isBanned && <> <Pill tone="bad">zbanowany</Pill></>}
      {since && <span className="by">konto od {day(since, now)}</span>}
    </span>
  )
}

function Pairs({ pairs, now, onChange }: { pairs: AltSuspect[]; now: string; onChange: () => void }) {
  const { rows, ...pages } = usePage(pairs)
  const { busy, note, say } = useVerdict(onChange)
  const [last, setLast] = useState<AltSuspect | null>(null)
  const judge = async (pair: AltSuspect, same: boolean) => {
    const names = `${pair.a.username} i ${pair.b.username}`
    if (await say(pair.a, pair.b, same ? 'confirmed' : 'rejected', same ? `${names} to ten sam gracz. Ban za botowanie obejmie oba konta.` : `${names} to różne osoby. Ta para nie wróci na listę.`)) setLast(pair)
  }
  const takeBack = async (pair: AltSuspect) => {
    if (await say(pair.a, pair.b, 'clear', `${pair.a.username} i ${pair.b.username} znowu czekają na ocenę.`)) setLast(null)
  }
  return (
    <>
      <p className="wp13-quiet wp13-lead">Konta, które grały z tej samej przeglądarki albo z tego samego prywatnego adresu. Szkolna sieć i komputery, z których korzysta wiele osób, się nie liczą. To tylko podpowiedź i nikogo nie blokuje. „Ten sam gracz” sprawia, że ban za botowanie obejmie oba konta.</p>
      <Table cols="1fr 1fr 2fr .5fr 1.8fr" head={['Konto', 'Drugie konto', 'Co je łączy', <span key="score" className="num">Wynik</span>, 'Decyzja']} empty={!pairs.length && 'Żadna para nie wygląda podejrzanie.'}>
        {rows.map((p) => (
          <div key={`${p.a.id}:${p.b.id}`} className="tr wp13-tall">
            <Who person={p.a} now={now} since={p.a.createdAt} />
            <Who person={p.b} now={now} since={p.b.createdAt} />
            <span data-l="Co je łączy" className="row2">
              {p.sharedDevices > 0 && <Pill tone="bad">ta sama przeglądarka{p.sharedDevices > 1 && `: ${p.sharedDevices}`}</Pill>}
              {p.sharedIps > 0 && <Pill tone="w2">ten sam prywatny adres{p.sharedIps > 1 && `: ${p.sharedIps}`}</Pill>}
              {p.referral && <Pill>jeden zaprosił drugiego</Pill>}
            </span>
            <span className="num" data-l="Wynik">{p.score}</span>
            <span data-l="Decyzja" className="row2">
              <button type="button" className="b g s" disabled={busy} onClick={() => judge(p, true)}>Ten sam gracz</button>
              <button type="button" className="b g s" disabled={busy} onClick={() => judge(p, false)}>Różne osoby</button>
            </span>
          </div>
        ))}
      </Table>
      <Note note={note} />
      {last && <button type="button" className="b g s wp13-gap" disabled={busy} onClick={() => takeBack(last)}>Cofnij</button>}
      <Pager {...pages} />
    </>
  )
}

function Verdicts({ links, now, onChange }: { links: Verdict[]; now: string; onChange: () => void }) {
  const { rows, ...pages } = usePage(links)
  const { busy, note, say } = useVerdict(onChange)
  return (
    <>
      <Table cols="1fr 1fr 1.4fr .8fr .9fr" head={['Konto', 'Drugie konto', 'Ocena', 'Kiedy', <span key="undo"><span className="sr-only">Cofnij</span></span>]} empty={!links.length && 'Nikt jeszcze nie ocenił żadnej pary.'}>
        {rows.map((l) => (
          <div key={l.id} className="tr wp13-tall">
            <Who person={l.a} now={now} />
            <Who person={l.b} now={now} />
            <span data-l="Ocena"><Pill tone={l.status === 'confirmed' ? 'bad' : 'ok'}>{l.status === 'confirmed' ? 'Ten sam gracz' : 'Różne osoby'}</Pill>{l.note && <span className="by">{l.note}</span>}</span>
            <span data-l="Kiedy">{ago(l.updatedAt, now)}</span>
            <span><button type="button" className="b g s" disabled={busy} aria-label={`Cofnij ocenę: ${l.a.username} i ${l.b.username}`} onClick={() => say(l.a, l.b, 'clear', `${l.a.username} i ${l.b.username} znowu czekają na ocenę.`)}>Cofnij</button></span>
          </div>
        ))}
      </Table>
      <Note note={note} />
      <Pager {...pages} />
    </>
  )
}
