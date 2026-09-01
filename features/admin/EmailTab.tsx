'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon } from '@/components/gg'
import { META_LINE, TH, FIELD, FIELD_BASE, CTA_PINK } from './styleTokens'
import type { AdminUser } from './types'

/** The 'E-mail' compose tab. Receives the shared `users` list for its recipient quick-pick. */
export default function EmailTab({ users }: { users: AdminUser[] }) {
  const [composeTo, setComposeTo] = useState('')
  const [composeSubject, setComposeSubject] = useState('')
  const [composeBody, setComposeBody] = useState('')
  const [sendingEmail, setSendingEmail] = useState(false)
  const [userSearch, setUserSearch] = useState('')

  const filteredUsers = userSearch.trim().length > 0
    ? users.filter((u) =>
        u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase())
      ).slice(0, 6)
    : []

  async function handleSendEmail(e: React.FormEvent) {
    e.preventDefault()
    setSendingEmail(true)
    try {
      const res = await fetch('/api/admin/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: composeTo, subject: composeSubject, body: composeBody }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Email wysłany do ${composeTo}`)
        setComposeTo('')
        setComposeSubject('')
        setComposeBody('')
        setUserSearch('')
      } else {
        toast.error(j.error ?? 'Błąd wysyłania')
      }
    } finally {
      setSendingEmail(false)
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">

      {/* Compose form */}
      <div className="gg-surface -rotate-[0.3deg] overflow-hidden lg:col-span-2">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">WYŚLIJ WIADOMOŚĆ</span>
          <span className={TH}>LIMIT: 10 000 ZNAKÓW</span>
        </div>
        <form onSubmit={handleSendEmail} className="space-y-3.5 p-4 sm:p-5">
          {/* To field with user search */}
          <div className="flex flex-col gap-1.5">
            <label className="gg-meta" htmlFor="composeTo">ODBIORCA</label>
            <input
              id="composeTo"
              type="email"
              required
              placeholder="adres@email.com"
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              className={FIELD}
            />
            {/* User quick-pick */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="gg-meta shrink-0">LUB WYBIERZ GRACZA</span>
              <div className="relative min-w-[180px] flex-1">
                <input
                  placeholder="SZUKAJ PO NICKU / E-MAILU…"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  aria-label="Szukaj gracza po nicku lub e-mailu"
                  className="w-full border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[1px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
                />
                {filteredUsers.length > 0 && (
                  <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
                    {filteredUsers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => { setComposeTo(u.email); setUserSearch('') }}
                        className="flex w-full cursor-pointer items-center gap-2 border-0 border-b-2 border-dashed border-[var(--gg-rule)] bg-transparent px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]"
                      >
                        <span className="flex h-6 w-6 flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-num text-[12px] text-[#141118]">
                          {(u.displayName || u.username)[0].toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-ui text-[12px] font-bold text-[var(--gg-ink)]">{u.displayName || u.username}</span>
                          <span className={`block truncate ${META_LINE}`}>{u.email}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">TEMAT</span>
            <input
              required
              placeholder="Temat wiadomości"
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              className={`${FIELD_BASE} font-ui text-sm font-bold`}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">TREŚĆ</span>
            <textarea
              required
              rows={10}
              placeholder="Wpisz treść wiadomości…"
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              maxLength={10000}
              className={`${FIELD} min-h-[180px] resize-y leading-[1.6]`}
            />
            <span className="gg-meta text-right">
              <span className="font-num text-[13px] text-[var(--gg-ink)] tabular-nums">{composeBody.length}</span> / 10 000
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <span className="gg-meta mr-auto">NADAWCA: NOREPLY@GORKAGUESSER.PL</span>
            <button
              type="submit"
              disabled={sendingEmail}
              className={CTA_PINK}
              style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
            >
              {sendingEmail
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <GGIcon group="fun" name="rocket" size={16} />}
              Wyślij
            </button>
          </div>
        </form>
      </div>

      {/* Tips sidebar */}
      <div className="space-y-3">
        <div className="gg-surface rotate-[0.4deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="font-num text-[12px] tracking-[2px] text-white">WSKAZÓWKI</span>
          </div>
          <div className="space-y-2.5 p-4 font-ui text-[12px] leading-[1.55] text-[var(--gg-muted)]">
            <p>Email zostanie wysłany w imieniu <span className="font-bold text-[var(--gg-ink)]">noreply@gorkaguesser.pl</span> z brandingiem GórkaGuesser.</p>
            <p>Możesz wpisać dowolny adres e-mail lub wybrać zarejestrowanego użytkownika z listy obok.</p>
            <p>Nowe linie w treści są automatycznie zamieniane na <code className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1 font-mono text-[11px] text-[var(--gg-ink)]">{'<br>'}</code> w emailu.</p>
            <p className="border-l-[3px] border-[var(--gg-yellow)] bg-[var(--gg-paper)] px-3 py-2">
              Pamiętaj — emaile wysłane tą drogą nie są zapisywane w systemie. Zachowaj kopię jeśli potrzebujesz historii.
            </p>
          </div>
        </div>

        <div className="gg-surface -rotate-[0.4deg] overflow-hidden">
          <div className="gg-panel-head">
            <span className="font-num text-[12px] tracking-[2px] text-white">SZYBKIE SZABLONY</span>
          </div>
          <div className="p-3">
            {[
              { label: 'Odpowiedź na support', subject: 'Odpowiedź na Twoje zgłoszenie · GórkaGuesser', body: 'Cześć,\n\nDziękujemy za kontakt z zespołem GórkaGuesser.\n\n[Twoja odpowiedź]\n\nPozdrawiamy,\nZespół GórkaGuesser' },
              { label: 'Ostrzeżenie', subject: 'Ostrzeżenie na koncie · GórkaGuesser', body: 'Cześć,\n\nTwoje konto otrzymało ostrzeżenie z następującego powodu:\n\n[Powód]\n\nProsimy o przestrzeganie regulaminu. Kolejne naruszenia mogą skutkować banem.\n\nZespół GórkaGuesser' },
              { label: 'Info o aktualizacji', subject: 'Nowa aktualizacja GórkaGuesser!', body: 'Cześć,\n\nMamy świetne wiadomości — właśnie wylądowała nowa aktualizacja GórkaGuesser!\n\n[Co nowego]\n\nZapraszamy do gry!\nZespół GórkaGuesser' },
            ].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => { setComposeSubject(t.subject); setComposeBody(t.body) }}
                className="mb-2 flex w-full cursor-pointer items-center gap-2 border-2 border-dashed border-[var(--gg-sketch)] bg-transparent px-2.5 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors last:mb-0 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                <GGIcon group="fun" name="arrow" size={13} />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

    </div>
  )
}
