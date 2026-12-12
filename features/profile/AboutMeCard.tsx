'use client'

import { useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { GGButton, GGIcon, GGMeta, GGPanel } from '@/components/gg'
import type { Profile } from './types'

export function AboutMeCard({
  profile,
  setProfile,
  cardStyle,
}: {
  profile: Profile
  setProfile: Dispatch<SetStateAction<Profile | null>>
  cardStyle: React.CSSProperties | undefined
}) {
  const { update: updateSession } = useSession()
  const [saving, setSaving] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setSaving(true)
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bio: data.get('bio'),
          instagram: data.get('instagram'),
          discord: data.get('discord'),
          displayName: data.get('displayName'),
        }),
      })
      if (res.ok) {
        toast.success('Profil zaktualizowany')
        const newProfile = await fetch('/api/profile').then((r) => r.json())
        setProfile(newProfile)
        if (newProfile.displayName) updateSession({ displayName: newProfile.displayName })
        setEditOpen(false)
      } else {
        const j = await res.json()
        toast.error(j.error)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <GGPanel
      tilt="l"
      title="O mnie"
      action={
        <button
          type="button"
          onClick={() => setEditOpen(!editOpen)}
          className="cursor-pointer border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
        >
          {editOpen ? 'Zwiń' : 'Edytuj'}
        </button>
      }
    >
      <div className="flex flex-col gap-3 p-4" style={cardStyle}>
        {!editOpen && (
          <>
            {profile.bio ? (
              <p className="m-0 font-ui text-sm leading-relaxed text-[var(--gg-muted)]">{profile.bio}</p>
            ) : (
              <p className="m-0 font-hand text-[20px] text-[var(--gg-muted)]">brak opisu · kliknij „Edytuj”, żeby coś napisać</p>
            )}
            <div className="flex flex-wrap gap-2.5">
              {profile.instagram && (
                <a
                  href={`https://instagram.com/${profile.instagram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline shadow-[2px_2px_0_var(--gg-shadow)] transition-colors hover:text-[var(--gg-pink)]"
                >
                  <GGIcon group="emoji" name="wink" size={14} />
                  IG: @{profile.instagram.replace('@', '')}
                </a>
              )}
              {profile.discord && (
                <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
                  <GGIcon group="emoji" name="ghost" size={14} />
                  DISCORD: {profile.discord}
                </span>
              )}
            </div>
          </>
        )}

        {editOpen && (
          <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <GGMeta>NAZWA WYŚWIETLANA</GGMeta>
              <input
                name="displayName"
                defaultValue={profile.displayName || profile.username}
                maxLength={32}
                placeholder="Twoja nazwa widoczna publicznie"
                className="gg-field px-3.5 py-2.5 font-ui text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <GGMeta>BIO</GGMeta>
              <textarea
                name="bio"
                defaultValue={profile.bio}
                maxLength={300}
                rows={3}
                placeholder="Napisz coś o sobie…"
                className="gg-field resize-none px-3.5 py-2.5 font-ui text-sm"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <GGMeta>INSTAGRAM</GGMeta>
                <input name="instagram" defaultValue={profile.instagram} placeholder="@username" className="gg-field px-3.5 py-2.5 font-ui text-sm" />
              </label>
              <label className="flex flex-col gap-1.5">
                <GGMeta>DISCORD</GGMeta>
                <input name="discord" defaultValue={profile.discord} placeholder="username" className="gg-field px-3.5 py-2.5 font-ui text-sm" />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <GGButton type="submit" disabled={saving} size="sm" className="text-sm">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="checkmark" size={16} />}
                Zapisz
              </GGButton>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Anuluj
              </button>
            </div>
          </form>
        )}
      </div>
    </GGPanel>
  )
}
