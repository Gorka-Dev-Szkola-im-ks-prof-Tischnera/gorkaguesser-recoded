'use client'

import { useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { signOut } from 'next-auth/react'
import { ggSvg } from '@/lib/ggAssets'
import { GGButton, GGIcon, GGMeta, GGSurface } from '@/components/gg'
import { GorkaApiSection } from './GorkaApiSection'
import type { Profile } from './types'

const DISCLOSURE =
  'flex w-full cursor-pointer items-center gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-3.5 text-left transition-colors duration-150 hover:border-[var(--gg-pink)]'

export function AccountSecuritySection({
  profile,
  setProfile,
  cardStyle,
}: {
  profile: Profile
  setProfile: Dispatch<SetStateAction<Profile | null>>
  cardStyle: React.CSSProperties | undefined
}) {
  // An account that arrived through GorkaAPI has a random unusable hash behind
  // it, so there is no current password to ask for and nothing to confirm
  // against. The same form sets the first one.
  const hasPassword = profile.hasPassword
  const [changingPw, setChangingPw] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [changingEmail, setChangingEmail] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailCodeSent, setEmailCodeSent] = useState(false)
  const [emailCode, setEmailCode] = useState('')
  const [verifyingEmailCode, setVerifyingEmailCode] = useState(false)

  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    if (data.get('newPw') !== data.get('confirmPw')) {
      toast.error('Hasła nie są identyczne')
      return
    }
    setChangingPw(true)
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(hasPassword ? { currentPassword: data.get('currentPw') } : null),
          newPassword: data.get('newPw'),
        }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success(hasPassword ? 'Hasło zmienione' : 'Hasło ustawione')
        setPwOpen(false)
        ;(e.target as HTMLFormElement).reset()
        // Unlocks the GorkaAPI unlink button next door, which refuses to leave
        // an account with no way back in.
        setProfile((p) => (p ? { ...p, hasPassword: true } : p))
      } else {
        toast.error(j.error)
      }
    } finally {
      setChangingPw(false)
    }
  }

  async function handleChangeEmail(e: React.FormEvent) {
    e.preventDefault()
    if (!newEmail.trim()) return
    setChangingEmail(true)
    try {
      const res = await fetch('/api/profile/email', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('Kod weryfikacyjny wysłany na nowy adres e-mail')
        setEmailCodeSent(true)
        setEmailCode('')
      } else {
        toast.error(j.error)
      }
    } finally {
      setChangingEmail(false)
    }
  }

  async function handleVerifyEmailCode(e: React.FormEvent) {
    e.preventDefault()
    if (!emailCode.trim()) return
    setVerifyingEmailCode(true)
    try {
      const res = await fetch('/api/profile/email/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: emailCode.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('Adres e-mail został zmieniony!')
        setEmailOpen(false)
        setEmailCodeSent(false)
        setNewEmail('')
        setEmailCode('')
        setProfile((p) => p ? { ...p, email: newEmail.trim() } : p)
      } else {
        toast.error(j.error)
      }
    } finally {
      setVerifyingEmailCode(false)
    }
  }

  const passwordFields = [
    ...(hasPassword ? [{ name: 'currentPw', label: 'OBECNE HASŁO', minLength: undefined }] : []),
    { name: 'newPw', label: 'NOWE HASŁO', minLength: 6 },
    { name: 'confirmPw', label: 'POTWIERDŹ NOWE HASŁO', minLength: undefined },
  ]

  return (
    <div className="flex flex-col gap-2.5">
      <GorkaApiSection profile={profile} setProfile={setProfile} cardStyle={cardStyle} />

      <button type="button" onClick={() => setPwOpen(!pwOpen)} aria-expanded={pwOpen} className={DISCLOSURE} style={cardStyle}>
        <GGIcon group="object" name="key" size={24} />
        <span className="flex-1 font-ui text-sm font-bold text-[var(--gg-ink)]">
          {hasPassword ? 'Zmień hasło' : 'Ustaw hasło'}
        </span>
        <span className="font-mono text-[13px] text-[var(--gg-meta)]">{pwOpen ? '▴' : '▾'}</span>
      </button>

      {pwOpen && (
        <GGSurface style={cardStyle} className="p-4">
          <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
            {passwordFields.map(({ name, label, minLength }) => (
              <label key={name} className="flex flex-col gap-1.5">
                <GGMeta>{label}</GGMeta>
                <input name={name} type="password" required minLength={minLength} className="gg-field px-3.5 py-2.5 font-mono text-sm" />
              </label>
            ))}
            <GGButton type="submit" disabled={changingPw} size="sm" className="self-start text-sm">
              {changingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              {hasPassword ? 'Zmień hasło' : 'Ustaw hasło'}
            </GGButton>
          </form>
        </GGSurface>
      )}

      <button
        type="button"
        onClick={() => { setEmailOpen(!emailOpen); setEmailCodeSent(false); setEmailCode('') }}
        aria-expanded={emailOpen}
        className={DISCLOSURE}
        style={cardStyle}
      >
        <GGIcon group="object" name="book" size={24} />
        <span className="flex-1 font-ui text-sm font-bold text-[var(--gg-ink)]">
          Zmień adres e-mail <span className="font-mono text-[10px] font-normal text-[var(--gg-meta)]">(kod 6-cyfrowy)</span>
        </span>
        <span className="font-mono text-[13px] text-[var(--gg-meta)]">{emailOpen ? '▴' : '▾'}</span>
      </button>

      {emailOpen && !emailCodeSent && (
        <GGSurface style={cardStyle} className="p-4">
          <form onSubmit={handleChangeEmail} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <GGMeta>NOWY ADRES E-MAIL</GGMeta>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nowy@email.com"
                className="gg-field px-3.5 py-2.5 font-mono text-sm"
              />
            </label>
            <GGMeta>NA NOWY ADRES WYŚLEMY 6-CYFROWY KOD WERYFIKACYJNY</GGMeta>
            <GGButton type="submit" disabled={changingEmail} size="sm" className="self-start text-sm">
              {changingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
              Wyślij kod
            </GGButton>
          </form>
        </GGSurface>
      )}

      {emailOpen && emailCodeSent && (
        <GGSurface style={cardStyle} className="p-4">
          <form onSubmit={handleVerifyEmailCode} className="flex flex-col gap-3">
            <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
              Wysłaliśmy kod na <span className="font-bold text-[var(--gg-ink)]">{newEmail}</span>. Wpisz go poniżej, aby potwierdzić zmianę.
            </p>
            <label className="flex flex-col gap-1.5">
              <GGMeta>KOD WERYFIKACYJNY</GGMeta>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={emailCode}
                onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="gg-field px-3.5 py-2.5 text-center font-num text-xl tracking-[8px]"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => { setEmailCodeSent(false); setEmailCode('') }}
                className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Wróć
              </button>
              <GGButton type="submit" disabled={verifyingEmailCode || emailCode.length < 6} size="sm" className="text-sm">
                {verifyingEmailCode && <Loader2 className="h-4 w-4 animate-spin" />}
                Potwierdź zmianę
              </GGButton>
            </div>
          </form>
        </GGSurface>
      )}

      <button
        type="button"
        onClick={() => signOut({ callbackUrl: '/login' })}
        className="mt-1 inline-flex cursor-pointer items-center gap-2 self-start border-0 border-b-[3px] border-dashed border-[var(--gg-pink)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggSvg('log-out')}
          alt=""
          aria-hidden
          draggable={false}
          className="w-3.5"
          style={{ filter: 'invert(38%) sepia(84%) saturate(3243%) hue-rotate(310deg) brightness(101%) contrast(101%)' }}
        />
        Wyloguj się
      </button>
    </div>
  )
}
