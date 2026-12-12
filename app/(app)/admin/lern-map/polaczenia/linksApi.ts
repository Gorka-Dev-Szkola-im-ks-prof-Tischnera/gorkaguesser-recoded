import type {
  LinkCoverage,
  LinkKind,
  LinkPanoramaDTO,
  LinkSuggestionDTO,
  LinkSuggestionReport,
  PanoramaLinkDTO,
} from '@/lib/panoramaLinkTypes'

/** Client calls for the "Połączenia" tool. Every error carries a Polish message. */

export type Scope = 'explore' | 'all'

export interface LinksData {
  panoramas: LinkPanoramaDTO[]
  links: PanoramaLinkDTO[]
  coverage: LinkCoverage
}

export interface LinkPreview {
  kind: LinkKind
  label: string
  labelBack: string
  crossesWall: boolean
  distance: number
  existingId: number | null
  ok: boolean
  code: string | null
  message: string | null
}

export class LinkApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
    readonly linkId: number | null,
  ) {
    super(message)
  }
}

const BASE = '/api/admin/panorama-links'

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    cache: 'no-store',
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const message =
      (data && typeof data.message === 'string' && data.message) ||
      (res.status === 403 ? 'Brak uprawnień.' : 'Nie udało się. Spróbuj jeszcze raz.')
    throw new LinkApiError(message, res.status, data?.error ?? null, typeof data?.linkId === 'number' ? data.linkId : null)
  }
  return data as T
}

export const fetchLinks = (scope: Scope) => call<LinksData>(`${BASE}?scope=${scope}`)

export const fetchPreview = (fromId: number, toId: number, kind?: LinkKind) =>
  call<LinkPreview>(`${BASE}/preview?fromId=${fromId}&toId=${toId}${kind ? `&kind=${kind}` : ''}`)

export interface LinkDraftBody {
  fromId: number
  toId: number
  kind: LinkKind
  label: string
  labelBack: string
  bidirectional: boolean
  forceReason?: string | null
}

export const createLink = (body: LinkDraftBody) =>
  call<{ link: PanoramaLinkDTO }>(BASE, { method: 'POST', body: JSON.stringify(body) })

export interface LinkPatchBody {
  label?: string
  labelBack?: string
  kind?: LinkKind
  forceReason?: string | null
  direction?: 'both' | 'forward' | 'backward'
}

export const updateLink = (id: number, body: LinkPatchBody) =>
  call<{ link: PanoramaLinkDTO }>(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify(body) })

export const deleteLink = (id: number) => call<{ ok: true }>(`${BASE}/${id}`, { method: 'DELETE' })

export const fetchSuggestions = (scope: Scope) => call<LinkSuggestionReport>(`${BASE}/suggest?scope=${scope}`)

export const applySuggestions = (items: LinkSuggestionDTO[]) =>
  call<{ created: number; skipped: Array<{ fromId: number; toId: number; reason: string }> }>(`${BASE}/apply`, {
    method: 'POST',
    body: JSON.stringify({
      items: items.map((s) => ({ fromId: s.fromId, toId: s.toId, kind: s.kind, label: s.label, labelBack: s.labelBack })),
    }),
  })

export const savePositions = (panoramaId: number, arrows: Array<{ linkId: number; yaw: number | null; pitch: number | null }>) =>
  call<{ ok: true; saved: number }>(`${BASE}/positions`, {
    method: 'POST',
    body: JSON.stringify({ panoramaId, arrows }),
  })

export const suggestionKey = (s: Pick<LinkSuggestionDTO, 'fromId' | 'toId'>) =>
  s.fromId < s.toId ? `${s.fromId}:${s.toId}` : `${s.toId}:${s.fromId}`
