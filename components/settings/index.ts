'use client'

import { openShellSheet } from '@/components/shell/shellStore'

export { default as SettingsSheet } from './SettingsSheet'
export { LOW_TIME_FX_KEY, readLowTimeFx, useLowTimeFx, writeLowTimeFx } from './lowTimeFx'

/** Open the "Ustawienia" sheet from anywhere (a pause menu, a toast action). */
export function openSettingsSheet(): void {
  openShellSheet('settings')
}
