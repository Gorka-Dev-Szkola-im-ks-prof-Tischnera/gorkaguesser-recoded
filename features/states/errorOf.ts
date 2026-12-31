/**
 * Why the server said no, as a whole sentence for the player.
 * `otherwise` stands in for its own faults (it only says "Błąd serwera" about them) and for an answer that is not ours, such as a proxy's page.
 */
export async function errorOf(res: Response, otherwise = 'Coś poszło nie tak. Spróbuj za chwilę.'): Promise<string> {
  if (res.status === 401) return 'Sesja wygasła. Zaloguj się jeszcze raz.'
  if (res.status >= 500) return otherwise
  const said: unknown = (await res.json().catch(() => null))?.error
  return typeof said === 'string' && said ? said.replace(/[^.!?]$/, '$&.') : otherwise
}
