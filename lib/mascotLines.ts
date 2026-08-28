/**
 * Gorek's script.
 *
 * Voice: a blob that lives in the school corridor. Dry, short, a bit tired of
 * you, never a cheerleader. Polish, teenage register, school-flavoured. He is
 * allowed to be unhelpful. He is not allowed to be twee, to pile up exclamation
 * marks, or to say "Świetnie!" about anything.
 *
 * Rules for adding a line:
 *  - one sentence, two at the outside; the bubble is small
 *  - no player name, and no numbers baked into the string — pass those through
 *    the {streak} / {best} placeholders so one line works at every value
 *  - nothing that reads as a lie if the state behind it is stale
 *
 * `lib/mascot.ts` picks a bucket from context, then a line from the bucket.
 * Every bucket must be non-empty.
 */

export type MascotBucket =
  | 'firstVisit'
  | 'streakAtRisk'
  | 'streakMilestone'
  | 'streakAlive'
  | 'boostActive'
  | 'postChest'
  | 'postWin'
  | 'postLoss'
  | 'greetingMorning'
  | 'greetingDay'
  | 'greetingNight'
  | 'idlePoke'
  | 'rare'

/** Placeholders a line may use: `{streak}`, `{best}`. */
export const MASCOT_LINES: Record<MascotBucket, string[]> = {
  firstVisit: [
    'O. Nowy.',
    'Cześć. Jestem Gorek. Mieszkam w tym rogu.',
    'Zgadujesz, gdzie zrobiono zdjęcie. To całe zasady.',
    'Nie pytaj, co ja tu robię.',
    'Powodzenia. Serio, przyda ci się.',
    'Pierwsza rada: patrz na podłogę. Zawsze na podłogę.',
  ],

  streakAtRisk: [
    'Seria {streak} dni. Byłoby szkoda, nie?',
    'Jeszcze dziś nic nie zrobiłeś. Tak tylko mówię.',
    '{streak} dni. Jedna gra i dalej masz {streak}.',
    'Nie musisz. Ale licznik patrzy.',
    'Twoja seria wisi na włosku i wcale mi to nie przeszkadza.',
    'Kończy się dzień, kończy się seria. Matematyka.',
  ],

  streakMilestone: [
    '{streak} DNI. Jesteś stałym bywalcem korytarza.',
    '{streak} dni z rzędu. Dobra, jestem pod wrażeniem. Trochę.',
    'Okrągłe {streak}. Nikt cię o to nie prosił.',
    '{streak} dni. Twój rekord to {best}.',
    'Zrobione, {streak} dni. Odpocznij. Żartowałem, wracaj jutro.',
  ],

  streakAlive: [
    'Seria: {streak}. Nie zepsuj tego.',
    '{streak} dni. Rekord: {best}.',
    'Dzień {streak}. Widzę cię tu częściej niż niektórych nauczycieli.',
    'Licznik bije. {streak}.',
    'Jesteś na {streak}. Do rekordu jeszcze trochę.',
    'Seria trzyma się mocno. Zaskakująco.',
  ],

  boostActive: [
    'Boost leci. Wykorzystaj go, nie klikaj mnie.',
    'Masz aktywny boost, a rozmawiasz z blobem.',
    'Ekran świeci. To znaczy, że zarabiasz więcej.',
    'Boost tyka. Czas to XP.',
  ],

  postChest: [
    'Otworzyłeś skrzynkę. Nie dostałem nic.',
    'Ładny łup. Podzielisz się? Nie? No dobra.',
    'Skrzynka pusta, kieszeń pełna. Standard.',
    'Codziennie jedna. Wróć jutro po następną.',
  ],

  postWin: [
    'Wygrana. Dobra robota, chyba.',
    'Wygrałeś. Nie przyzwyczajaj się.',
    'Ładnie. Powtórz to jeszcze raz, wtedy uwierzę.',
    'Punkt dla ciebie.',
  ],

  postLoss: [
    'Trzecie piętro. Zawsze trzecie piętro.',
    'Blisko. Znaczy: nie.',
    'Bywa. Zwykle bywa gorzej.',
    'Ta sama ściana co wszędzie, co? Widzę to codziennie.',
    'Następnym razem sprawdź okna.',
  ],

  greetingMorning: [
    'Rano. Kto tak ma.',
    'Pierwsza lekcja jeszcze się nie zaczęła, a ty już zgadujesz.',
    'Dzień dobry. Kawy nie mam.',
    'Wcześnie. Szanuję albo współczuję, sam nie wiem.',
  ],

  greetingDay: [
    'No cześć.',
    'Znowu ty.',
    'Korytarz jest twój.',
    'Jestem tu. Zawsze tu jestem.',
    'Co, przerwa?',
  ],

  greetingNight: [
    'Późno. Ale nie mnie oceniać.',
    'O tej porze szkoła jest pusta. Zdjęcia zostały.',
    'Idź spać. Po jednej rundzie.',
    'Nocna zmiana.',
  ],

  idlePoke: [
    'Klikasz mnie zamiast grać. Szanuję.',
    'To wszystko, co robię.',
    'Dalej nic.',
    'Możesz tak przez cały dzień. Ja mogę.',
    'Nie mam więcej kwestii. Dobra, mam jedną.',
    'Serio? Jeszcze raz?',
    'Jestem blobem, nie automatem z żartami.',
  ],

  rare: [
    'Kiedyś byłem panoramą.',
    'Widziałem różne rzeczy w tej serwerowni.',
    'WF-2 nie istnieje. Nie pytaj.',
    'Ktoś zostawił klucz API w konsoli. Nie powiem kto.',
    'Piętro zero to mit.',
  ],
}
