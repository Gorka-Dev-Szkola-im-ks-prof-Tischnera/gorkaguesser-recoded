'use client'

import { usePresenceSettings } from '@/components/realtime'
import { INVITE_POLICIES, INVITE_POLICY_LABELS } from '@/lib/socket/realtimeContract'
import { Choice, Group, Row, Switch } from './parts'

const POLICIES = INVITE_POLICIES.map((id) => ({ id, name: INVITE_POLICY_LABELS[id] }))

/** Who sees that the player is here, and who may challenge or invite them. The socket server hears of a change at once. */
export function PrivacySettings() {
  const { value, saving, failed, save } = usePresenceSettings(true, true)
  const off = value === null || saving
  return (
    <Group name="Widoczność i zaproszenia" note="Konto">
      <Row
        icon="i-wifi"
        title="Pokazuj, że jestem online"
        hint={failed ? 'Nie udało się zapisać. Spróbuj jeszcze raz.' : 'Po wyłączeniu wyglądasz na offline dla wszystkich, także dla znajomych, i nie ma Cię na liście online.'}
        bad={failed}
        end={<Switch name="Pokazuj, że jestem online" on={value?.showOnline ?? true} off={off} onFlip={(showOnline) => save({ showOnline })} />}
      />
      <Row icon="ic-peace" title="Kto może mnie zapraszać" hint="Do pokoju i na pojedynek. Kto nie może, i tak zobaczy Cię online.">
        <Choice name="Kto może mnie zapraszać" options={POLICIES} value={value?.invitePolicy ?? null} off={off} onPick={(invitePolicy) => save({ invitePolicy })} />
      </Row>
    </Group>
  )
}
