'use client'

import Link from 'next/link'
import { ggArt } from '@/lib/ggAssets'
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
    id: 'postanowienia-ogolne',
    title: 'Postanowienia ogólne',
    content: (
      <LegalP>
        Niniejszy regulamin określa zasady korzystania z serwisu GórkaGuesser, przeznaczonego dla uczniów i
        pracowników Szkoły Górki. Korzystanie z serwisu oznacza akceptację niniejszego regulaminu.
      </LegalP>
    ),
  },
  {
    id: 'rejestracja-i-konto',
    title: 'Rejestracja i konto',
    content: (
      <LegalList>
        <LegalItem>Rejestracja w serwisie jest dobrowolna i bezpłatna.</LegalItem>
        <LegalItem>Każdy użytkownik może posiadać wyłącznie jedno konto.</LegalItem>
        <LegalItem>Zabrania się udostępniania danych logowania innym osobom.</LegalItem>
        <LegalItem>
          Nazwa użytkownika nie może zawierać wulgaryzmów, treści obraźliwych ani danych osobowych innych osób.
        </LegalItem>
        <LegalItem>Użytkownik jest odpowiedzialny za wszelkie działania podjęte z jego konta.</LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'zasady-korzystania',
    title: 'Zasady korzystania z serwisu',
    content: (
      <LegalList>
        <LegalItem>Zabrania się używania botów, skryptów lub innych automatycznych narzędzi.</LegalItem>
        <LegalItem>
          Wykrycie botowania skutkuje blokadą konta oraz wszystkich kont, które moderator uznał za należące do tej
          samej osoby. Punkty zdobyte w ten sposób dla klasy są jej odbierane.
        </LegalItem>
        <LegalItem>Zabrania się celowego zakłócania działania serwisu.</LegalItem>
        <LegalItem>
          Zabrania się próby uzyskania nieautoryzowanego dostępu do kont innych użytkowników.
        </LegalItem>
        <LegalItem>Użytkownicy zobowiązani są do wzajemnego poszanowania i kultury osobistej.</LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'przesylanie-tresci',
    title: 'Przesyłanie treści',
    content: (
      <LegalList>
        <LegalItem>Zdjęcia panoramiczne muszą być wykonane wyłącznie na terenie szkoły.</LegalItem>
        <LegalItem>Zabrania się przesyłania zdjęć przedstawiających osoby bez ich zgody.</LegalItem>
        <LegalItem>
          Wszystkie przesłane lokacje podlegają weryfikacji przez moderatora przed opublikowaniem.
        </LegalItem>
        <LegalItem>
          Administrator zastrzega sobie prawo do usunięcia dowolnej treści naruszającej regulamin.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'sklep-i-waluta',
    title: 'Sklep i waluta wirtualna',
    content: (
      <LegalList>
        <LegalItem>Monety i gemy są wirtualną walutą serwisu, która nie ma wartości pieniężnej.</LegalItem>
        <LegalItem>Zakupione przedmioty są przypisane do konta i nie podlegają zwrotowi ani wymianie.</LegalItem>
        <LegalItem>
          Administrator zastrzega sobie prawo do modyfikacji oferty sklepu bez wcześniejszego powiadomienia.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'sankcje',
    title: 'Sankcje',
    content: (
      <LegalP>
        Naruszenie niniejszego regulaminu może skutkować ostrzeżeniem, czasowym zawieszeniem lub trwałym
        usunięciem konta, w zależności od wagi naruszenia. Decyzja należy do administratora serwisu.
      </LegalP>
    ),
  },
  {
    id: 'zmiany-regulaminu',
    title: 'Zmiany regulaminu',
    content: (
      <LegalP>
        Administrator zastrzega sobie prawo do zmiany regulaminu. O istotnych zmianach użytkownicy będą
        informowani za pośrednictwem serwisu. Dalsze korzystanie z serwisu po wprowadzeniu zmian oznacza ich
        akceptację.
      </LegalP>
    ),
  },
  {
    id: 'kontakt',
    title: 'Kontakt',
    content: (
      <LegalP>
        W sprawach dotyczących regulaminu prosimy o kontakt poprzez stronę{' '}
        <Link href="/contact" className="font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]">
          Kontakt
        </Link>{' '}
        lub bezpośredni kontakt z administratorem szkoły.
      </LegalP>
    ),
  },
]

export default function ReguaminPage() {
  return (
    <LegalShell
      title="Regulamin"
      titleArt={ggArt('titleRules')}
      updated="marzec 2026"
      intro="Krótko i po ludzku. Zasady, które obowiązują wszystkich na Górce."
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Łamanie regulaminu = ostrzeżenie, blokada albo ban. Zgłoszenia rozpatruje moderacja.
        </LegalWarning>
      }
      footerLinks={[
        { href: '/terms', label: 'Warunki korzystania' },
        { href: '/privacy', label: 'Polityka prywatności' },
      ]}
    />
  )
}
