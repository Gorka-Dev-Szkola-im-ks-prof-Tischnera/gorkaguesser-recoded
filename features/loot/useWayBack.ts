import { usePathname } from 'next/navigation'

const WAYS: [page: string, words: string][] = [
  ['/home', 'Wróć do gry'],
  ['/shop', 'Wróć do sklepu'],
  ['/profile', 'Wróć do profilu'],
  ['/level-rewards', 'Wróć do karnetu'],
  ['/puzzle', 'Wróć do puzzli'],
  ['/game', 'Wróć do wyniku'],
  ['/versus', 'Wróć do wyniku'],
]

/** What the button says that uncovers the page below. */
export function useWayBack(): string {
  const path = usePathname()
  return WAYS.find(([page]) => path === page || path.startsWith(`${page}/`))?.[1] ?? 'Wróć'
}
