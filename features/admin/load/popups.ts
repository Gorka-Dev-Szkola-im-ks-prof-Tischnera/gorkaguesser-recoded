import type { AdminPopup } from '@/lib/apiTypes'
import { adminPopups } from '@/lib/popups'

export interface PopupsData {
  now: string
  popups: AdminPopup[]
}

export const loadPopups = async (): Promise<PopupsData> => ({ now: new Date().toISOString(), popups: await adminPopups() })
