import { Btn } from '@/components/redesign/ui'

/** Blank slips where the content is going to be. */
export function Waiting({ name, rows = 4 }: { name: string; rows?: number }) {
  return (
    <div role="status" className="wp6-wait">
      <span className="sr-only">{name}…</span>
      {Array.from({ length: rows }, (_, i) => <i key={i} aria-hidden />)}
    </div>
  )
}

/** Something could not be read: why, and the way to try again. */
export function Failed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div className="empty" role="alert">
      <span aria-hidden className="ic i-wifi" style={{ width: 96, height: 96 }} />
      <b>Nie wczytało się</b>
      <p>{text}</p>
      <Btn tone="y" onClick={onRetry}>Spróbuj ponownie</Btn>
    </div>
  )
}
