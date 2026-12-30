/** ContactThread.status in words. */
export const THREAD_STATES: Record<string, { name: string; tone: '' | 'ok' | 'w2' }> = {
  open: { name: 'Otwarta', tone: 'w2' },
  solved: { name: 'Rozwiązana', tone: 'ok' },
  closed: { name: 'Zamknięta', tone: '' },
}
