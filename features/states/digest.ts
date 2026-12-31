/** The number under which the server wrote an error down. In production it is all a browser gets to know about it. */
export function digestOf(error: unknown): string | null {
  const digest = error instanceof Error ? (error as Error & { digest?: unknown }).digest : null
  return typeof digest === 'string' && digest ? digest.slice(0, 10) : null
}
