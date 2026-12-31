import { say } from '@/components/redesign/app/say'

/** Copies and says so. Resolves to false where the browser keeps the clipboard shut (an http test server): the text is always on the screen too, to be copied by hand. */
export async function copyText(text: string, done: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    say(done, { sound: 'copy' })
    return true
  } catch {
    say('Przeglądarka nie pozwala kopiować. Zaznacz i skopiuj ręcznie.', { bad: true })
    return false
  }
}
