'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AppPage } from '@/components/redesign/app/AppPage'
import { usePlayer } from '@/components/redesign/app/player'
import { SoundSettings } from '@/components/redesign/Sound'
import { PAGE_ROW } from '@/components/site/pages'
import { useLayout } from '@/components/redesign/useLayout'
import { MeTabs, type MeTab } from '@/features/profile/MeTabs'
import type { MyProfileState } from '@/features/profile/useMyProfile'
import { Failed, Waiting } from '@/features/profile/Waiting'
import { EmailRow, PasswordRow, SignOutRow } from './AccountRows'
import { GameSettings } from './GameSettings'
import { LookRows } from './LookRows'
import { Group } from './parts'
import { PrivacySettings } from './PrivacySettings'
import { ProfileFields } from './ProfileFields'
import { SchoolAccount } from './SchoolAccount'

/** /profile?tab=ustawienia: every switch and field saves itself. Only what cannot be taken back has a button and a question. */
export function SettingsTab({ my: { me, error, load, setMe, change }, tab, onTab, schoolLogin }: { my: MyProfileState; tab: MeTab; onTab: (tab: MeTab) => void; /** why the school login came back without a link */ schoolLogin: string | null }) {
  const router = useRouter()
  const { phone } = useLayout()
  const player = usePlayer()
  const school = me?.gorkaApi

  return (
    <AppPage name="Ustawienia" title="USTAWIENIA" icon="i-gear" look="me" max={[50, 86]} tape="Zapisują się od razu">
      <MeTabs tab={tab} onPick={onTab} />
      <div className={phone ? undefined : 'wp6-cols'}>
        {me ? (
          <Group name="Konto" note={!school?.enabled ? undefined : school.link ? 'Połączone' : 'Zajmie chwilę'}>
            <SchoolAccount school={me.gorkaApi} hasPassword={me.hasPassword} code={schoolLogin} onChange={(gorkaApi) => setMe((m) => m && { ...m, gorkaApi })} />
            <ProfileFields me={me} onSave={change} />
            <EmailRow email={me.email} verifyDaysLeft={player?.verifyDaysLeft ?? null} onChanged={(email) => {
              setMe((m) => m && { ...m, email })
              router.refresh()
            }} />
            <PasswordRow has={me.hasPassword} username={me.username} onSaved={() => setMe((m) => m && { ...m, hasPassword: true })} />
            <SignOutRow />
          </Group>
        ) : error ? <Failed text={error} onRetry={() => void load()} /> : <Waiting name="Wczytuję konto" />}
        <SoundSettings />
        <Group name="Wygląd i ruch" note="Ta przeglądarka"><LookRows /></Group>
        <GameSettings />
        <PrivacySettings />
        <Group name="Pomoc i zasady">
          <div className="rww"><nav className="set sthelp" aria-label="Pomoc i zasady">{PAGE_ROW.map((p) => <Link key={p.id} href={p.href}>{p.name}</Link>)}</nav></div>
        </Group>
      </div>
      <p className="hint wp6-end">Dźwięk, wygląd, ruch i efekt czasu zapisują się w tej przeglądarce, reszta na koncie.</p>
    </AppPage>
  )
}
