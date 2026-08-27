'use client'

import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalWarning,
  type LegalSection,
} from '../_shared/LegalShell'

const SECTIONS: LegalSection[] = [
  {
    id: 'opis-serwisu',
    title: 'Opis serwisu',
    content: (
      <LegalP>
        GórkaGuesser to gra edukacyjna polegająca na odgadywaniu miejsc na terenie szkoły na podstawie
        zdjęć panoramicznych. Serwis przeznaczony jest dla uczniów i pracowników szkoły.
      </LegalP>
    ),
  },
  {
    id: 'zasady-konta',
    title: 'Zasady konta',
    content: (
      <LegalList>
        <LegalItem>Każda osoba może posiadać jedno konto.</LegalItem>
        <LegalItem>Zabrania się udostępniania konta innym osobom.</LegalItem>
        <LegalItem>Nazwa użytkownika nie może zawierać wulgaryzmów ani treści obraźliwych.</LegalItem>
        <LegalItem>Administrator może zablokować lub usunąć konto naruszające regulamin.</LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'dodawanie-tresci',
    title: 'Dodawanie treści',
    content: (
      <LegalList>
        <LegalItem>Przesyłane zdjęcia panoramiczne muszą być wykonane wyłącznie na terenie szkoły.</LegalItem>
        <LegalItem>Zabrania się przesyłania zdjęć przedstawiających osoby bez ich zgody.</LegalItem>
        <LegalItem>Wszystkie lokacje przechodzą weryfikację przez moderatora przed opublikowaniem.</LegalItem>
        <LegalItem>Administrator zastrzega sobie prawo do usunięcia dowolnej treści bez podania przyczyny.</LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'odpowiedzialnosc',
    title: 'Odpowiedzialność',
    content: (
      <LegalP>
        Serwis dostarczany jest w stanie „takim jaki jest&quot;, bez gwarancji ciągłości działania. Twórcy nie
        ponoszą odpowiedzialności za ewentualne przerwy w działaniu lub utratę danych.
      </LegalP>
    ),
  },
  {
    id: 'zmiany-regulaminu',
    title: 'Zmiany regulaminu',
    content: (
      <LegalP>
        Regulamin może być zmieniany. O istotnych zmianach użytkownicy będą informowani za pośrednictwem
        serwisu.
      </LegalP>
    ),
  },
]

export default function TermsPage() {
  return (
    <LegalShell
      title="Warunki korzystania"
      updated="marzec 2026"
      intro="Krótko i po ludzku — na czym polega gra i czego od Ciebie oczekujemy."
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Korzystanie z GórkaGuesser oznacza akceptację tych warunków oraz regulaminu serwisu.
        </LegalWarning>
      }
      footerLinks={[
        { href: '/privacy', label: 'Polityka prywatności' },
        { href: '/regulamin', label: 'Regulamin' },
      ]}
    />
  )
}
