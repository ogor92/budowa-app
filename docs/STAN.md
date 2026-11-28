# Stan projektu

Ostatnia aktualizacja: 28.11.2026

## Zrobione
- Szkielet PWA (React + TS + Vite, vite-plugin-pwa, ikony, manifest).
- Motyw jasny / ciemny / systemowy (`src/ui/theme.css`, przełącznik w Ustawieniach).
- Pulpit: karta „Co dalej”, budżet (pusty), powierzchnia, szacunek Archon, licznik kosztorysu, dane projektu, szybkie kalkulatory.
- Kalkulator „Bloczki i pustaki” z testami (`src/calculators/bloczki.ts`), VAT 23/8%, „Pokaż obliczenie”, zapas 3/5%, walidacja pól.
- „Dodaj do kosztorysu” zapisuje bloczki i zaprawę do bazy (z komunikatem „Cofnij” przez 8 s).
- Kosztorys: tabela pozycji, suma brutto i netto, źródło i data ceny, ostrzeżenie „stara cena” po 90 dniach, usuwanie.
- Ustawienia: motyw, kopia zapasowa JSON.
- CI: testy, typecheck i build przy każdym pushu; publikacja na GitHub Pages z gałęzi main.

## Następny krok
- Pozostałe 10 kalkulatorów (wzory w specyfikacji: Google Doc „Baukit.app – analiza i specyfikacja kopii”).
- Kosztorys: pozycje wpisywane ręcznie, grupowanie wg etapów, eksport PDF i Excel, import kopii JSON.
- Ilości z PDF projektu Dom w anyżku 10 (wymiary ścian nie są na stronie Archonu).

## Uwagi
- Ceny startowe z Baukit (paź 2026) – do zastąpienia ofertami hurtowni.
