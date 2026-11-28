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
- Program na Windows (Tauri 2, instalator NSIS, bez uprawnień administratora). Wydanie: zmiana `version` w package.json na main → GitHub Actions buduje instalator, tworzy tag i wydanie z `latest.json`.
- Aktualizacje: Ustawienia → „Sprawdź i zaktualizuj” (sprawdza, pobiera z paskiem postępu, instaluje, uruchamia ponownie); przy starcie ciche sprawdzenie i przycisk „Zaktualizuj do …” w górnym pasku. Podgląd stanów w trybie dev: `?demo-aktualizacji`.
- Czcionki IBM Plex wbudowane w program (działa offline).

## Następny krok
- Pozostałe 10 kalkulatorów (wzory w specyfikacji: Google Doc „Baukit.app – analiza i specyfikacja kopii”).
- Kosztorys: pozycje wpisywane ręcznie, grupowanie wg etapów, eksport PDF i Excel, import kopii JSON.
- Ilości z PDF projektu Dom w anyżku 10 (wymiary ścian nie są na stronie Archonu).

## Uwagi
- Klucz podpisu aktualizacji: sekret `TAURI_SIGNING_PRIVATE_KEY` w repo (Settings → Secrets → Actions). Klucz publiczny w `src-tauri/tauri.conf.json`. Utrata klucza = trzeba wygenerować nowy i raz zainstalować program ręcznie.
- Jak wydać nową wersję: podbić `version` w package.json (i w src-tauri/Cargo.toml), commit, push na main. (Sesje Claude nie mogą wypychać tagów – tag tworzy workflow.)
- Ceny startowe z Baukit (paź 2026) – do zastąpienia ofertami hurtowni.
