# Stan projektu

Ostatnia aktualizacja: 28.11.2026 (wersja 0.4.0)

## Zrobione
- Szkielet PWA (React + TS + Vite, vite-plugin-pwa, ikony, manifest).
- Motyw jasny / ciemny / systemowy (`src/ui/theme.css`, przełącznik w Ustawieniach).
- Pulpit: karta „Co dalej”, budżet (pusty), powierzchnia, szacunek Archon, licznik kosztorysu, dane projektu, szybkie kalkulatory.
- 11 kalkulatorów na wspólnym silniku (`src/calculators/`): bloczki, ścianka G-K, elewacja, dach, ocieplenie poddasza, beton, powierzchnia użytkowa, sufit, panele, płytki, farba. Ceny do wpisania przy każdym materiale. 72 testy (część zgodna z przykładami Baukit). Wzory przejrzane przez niezależnego recenzenta (poprawione: płyty G-K przy ściance > 2,6 m, chudziak +10 cm z każdej strony, wkręty przy 2 warstwach).
- „Dodaj do kosztorysu” zapisuje bloczki i zaprawę do bazy (z komunikatem „Cofnij” przez 8 s).
- Kosztorys: grupy wg etapów z sumami, edycja ilości i ceny w tabeli, ręczne pozycje, „brak ceny” i „stara cena” (90 dni), eksport Excel (formuły) i wydruk/PDF wg makiety. W programie Windows okno „Zapisz jako”.
- Ustawienia: motyw, kopia zapasowa JSON – zapis i przywracanie (z potwierdzeniem, w jednej transakcji).
- Budżet i harmonogram (db v2: planEtapow, wydatki, transze): budżet z rezerwą, plan i termin etapów, kwoty z kosztorysu, wydatki, transze kredytu (opcjonalne – Robert buduje bez kredytu) z przypomnieniem 31 dni wcześniej (baner + Pulpit), porównanie VAT 23/8%, Gantt z przeciąganiem pasków.
- CI: testy, typecheck i build przy każdym pushu; publikacja na GitHub Pages z gałęzi main.
- Program na Windows (Tauri 2, instalator NSIS, bez uprawnień administratora). Wydanie: zmiana `version` w package.json na main → GitHub Actions buduje instalator, tworzy tag i wydanie z `latest.json`.
- Aktualizacje: Ustawienia → „Sprawdź i zaktualizuj” (sprawdza, pobiera z paskiem postępu, instaluje, uruchamia ponownie); przy starcie ciche sprawdzenie i przycisk „Zaktualizuj do …” w górnym pasku. Podgląd stanów w trybie dev: `?demo-aktualizacji`.
- Czcionki IBM Plex wbudowane w program (działa offline).

- Rzut domu 2D (db v3 `rzuty`, `src/pages/Rzut.tsx`, geometria `src/lib/rzut.ts`): parter/poddasze, podkład obraz lub PDF (pdf.js), skala ze znanego wymiaru albo z powierzchni pokoju z tabeli, ściany 3 typów (rysowanie łańcuchem, 0/90°, siatka 10 cm, przyciąganie do końców, długość z klawiatury), okna i drzwi (przeciąganie wzdłuż ściany), pokoje z polem, Pu na poddaszu (kolankowa, kąt, kalenica – zgodne z kalkulatorem), przeciąganie końców ścian, cofanie Ctrl+Z, zestawienie → „Policz bloczki z rzutu”, kopiowanie ścian zewn. z parteru na poddasze.

## Następny krok
- Etap 5: planer instalacji (gniazdka, obwody, woda, odpływy) na rzucie 2D – najpierw makieta.
- Rzut: Robert ma tylko obrazki rzutów ze strony Archonu (bez PDF) – do obrysowania jako podkład.
- Ilości z PDF projektu Dom w anyżku 10 (wymiary ścian nie są na stronie Archonu).

## Uwagi
- 28.11 test na PC Roberta (Claude, computer use): kalkulatory, dodawanie do kosztorysu, Excel (okno Zapisz jako, plik otwiera się w Excelu, sumy się zgadzają) i Drukuj/PDF działają. Poprawione w 0.2.1: nagłówek/stopka przeglądarki na wydruku, ciągła linia przy sumie, daty cen w Excelu jako daty. Domyślna drukarka u Roberta to Brother QL-800 (etykiety) – do PDF wybrać „Save as PDF”.
- Klucz podpisu aktualizacji: sekret `TAURI_SIGNING_PRIVATE_KEY` w repo (Settings → Secrets → Actions). Klucz publiczny w `src-tauri/tauri.conf.json`. Utrata klucza = trzeba wygenerować nowy i raz zainstalować program ręcznie.
- Jak wydać nową wersję: podbić `version` w package.json (i w src-tauri/Cargo.toml), commit, push na main. (Sesje Claude nie mogą wypychać tagów – tag tworzy workflow.)
- Ceny startowe z Baukit (paź 2026) – do zastąpienia ofertami hurtowni.
