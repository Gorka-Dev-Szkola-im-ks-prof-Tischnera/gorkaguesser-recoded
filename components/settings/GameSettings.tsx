'use client'

import { useEffect, useState } from 'react'
import { call } from '@/features/profile/api'
import { useLowTimeFx, writeLowTimeFx } from './lowTimeFx'
import { Group, Row, Switch } from './parts'

const POWER = 'Zdobywasz je w meczach Versus za dobre rundy, używasz dotykiem albo klawiszami Q i E. Zmiana działa od następnego meczu.'

/** The account's own switch for power-ups in versus. The server reads it at every match start. */
function PowerUps() {
  const [on, setOn] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [no, setNo] = useState<string | null>(null)
  useEffect(() => {
    let gone = false
    void call<{ enabled: boolean }>('GET', '/api/profile/power-ups').then((answer) => {
      if (gone) return
      if (answer.ok) setOn(answer.data.enabled)
      else setNo(answer.error)
    })
    return () => {
      gone = true
    }
  }, [])
  const flip = async (enabled: boolean) => {
    setOn(enabled)
    setNo(null)
    setSaving(true)
    const answer = await call<{ enabled: boolean }>('PUT', '/api/profile/power-ups', { enabled })
    setSaving(false)
    setOn(answer.ok ? answer.data.enabled : !enabled)
    if (!answer.ok) setNo('Nie udało się zapisać. Spróbuj jeszcze raz.')
  }
  return <Row icon="ic-bolt" title="Power-upy w grach online" hint={no ?? POWER} bad={no !== null} end={<Switch name="Power-upy w grach online" on={on ?? true} off={on === null || saving} onFlip={(next) => void flip(next)} />} />
}

export function GameSettings() {
  const lowTimeFx = useLowTimeFx()
  return (
    <Group name="Gra">
      <Row
        icon="ic-fire"
        title="Efekt kończącego się czasu"
        hint="Czerwona winieta na brzegach ekranu i lekkie drżenie w ostatnich sekundach rundy, a na koniec bicie serca. Przy ograniczonym ruchu zostaje sama czerwona ramka."
        end={<Switch name="Efekt kończącego się czasu" on={lowTimeFx} onFlip={writeLowTimeFx} />}
      />
      <PowerUps />
    </Group>
  )
}
