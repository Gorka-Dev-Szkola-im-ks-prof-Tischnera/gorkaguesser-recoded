import type { LinkKind } from '@/lib/panoramaLinkTypes'

const PATHS: Record<LinkKind, string> = {
  walk: 'M6 15l6-6 6 6',
  door: 'M6 21V4h12v17M3 21h18M14 12v2',
  stairs_up: 'M12 19V5M6 11l6-6 6 6',
  stairs_down: 'M12 5v14M6 13l6 6 6-6',
}

/** Which way a link leads: on, through a door, up or down the stairs. */
export function KindIcon({ kind }: { kind: LinkKind }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true"><path d={PATHS[kind]} /></svg>
}
