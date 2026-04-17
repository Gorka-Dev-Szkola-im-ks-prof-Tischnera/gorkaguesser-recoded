const BLOCKED = [
  // English
  'nigger','nigga','niga','niger','faggot','fag','retard','cunt','spic','kike','chink',
  'nazi','hitler',
  // Polish
  'cwel','cwelu','cwela',
  'pedal','pedzio','pedał',
  'kurwa','chuj','cipa','cipy','pizda','pizdzie',
  'jebany','jebac','pierdolony','pierdol',
]

export function containsProfanity(str: string): boolean {
  const s = str.toLowerCase().replace(/[_\-.]/g, '')
  return BLOCKED.some((w) => s.includes(w))
}
