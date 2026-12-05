# Decyzje

## 28.11.2026
- **Kolejność:** program teraz; wiedza z grupy FB zbierana w tle jako próbka (posty z 15+ komentarzami), nie całość.
- **Technologia:** PWA (React + TypeScript + Vite) zamiast Tauri – Windows i telefon z jednego kodu, łatwiejsze debugowanie. Etap 1: dane lokalnie (IndexedDB). Później Supabase do synchronizacji PC–telefon i zdjęć.
- **Zakres:** edytor 3D wypada. Zostaje prosty rzut 2D, bo jest potrzebny planerowi instalacji (gniazdka, hydraulika).
- **Nowy moduł „Prowadzenie budowy”:** dziennik ze zdjęciami, odbiory etapów z checklistami, ekipy i płatności po odbiorze, faktury, kalendarz terminów.
- **Z Baukit nie bierzemy:** pełnego CAD, mebli, renderu AI, panelu słońca, eksportu FBX/STL, katalogu 33 ścian.
- **Design „Papier kreślarski”:** IBM Plex Sans + Plex Mono, akcent #2B59C3, siatka 4 px, bez cieni. Makieta zaakceptowana 28.11.
- **Poczta do zapytań ofertowych:** Gmail.
- **Hurtownie:** woj. lubelskie (najlepiej okolice Lublina), ale bez ograniczania – dostawa możliwa z całej Polski.
- **Projekt:** Dom w anyżku 7 (E) (Archon) od 28.11.2026 – karta projektu i zestawienie materiałów w PDF od Roberta (wcześniej testowo Dom w anyżku 10).
- **Asystent AI:** własny klucz Claude API (osobne rozliczenie, nie plan Pro); decyzja o zakupie – przy etapie 8. Program działa bez AI.
- **Program na Windows:** instalator .exe (Tauri 2) budowany na GitHubie, aktualizacje jednym przyciskiem z paskiem postępu. Ostrzeżenie SmartScreen (brak płatnego certyfikatu) i osobne dane względem przeglądarki – zaakceptowane przez Roberta.
- **Budżet (28.11):** wydatki wpisywane ręcznie (faktury ze zdjęciami w etapie 7). Transze kredytu jako opcja z przypomnieniem – Robert osobiście buduje bez kredytu.

## 29.11.2026 – instalacje
- **Elektryka:** trasy kabli wybiera program (gniazda nisko – podłogą, światło/blat – górą; sufit podwieszany – wszystko górą), z uzasadnieniem; czynniki: strop, podłogówka, sufit podwieszany, poddasze.
- **Woda i kanalizacja (przed makietą, rozeznanie zrobione):** ścieki do **przydomowej oczyszczalni**; ciepła woda z **pompy ciepła z zasobnikiem** (z cyrkulacją); system rozprowadzenia wody (rozdzielacz/trójniki) **wybiera program** z uzasadnieniem. Zasady: podejścia Ø40 umywalka, Ø50 zlew/prysznic/pralka, Ø110 WC i pion; spadek 2%; WC do 1 m od pionu, reszta do 3 m; na parterze poziom w gruncie; czyszczak na pionie, wywiewka ponad dach; odległości oczyszczalni (osadnik 5 m od okien/drzwi, drenaż 3 m od budynku, 2 m od granicy, 30 m od studni).

## 29.11.2026 – wygląd
- Robert: dotychczasowy wygląd „do dupy”, przysłał inspirację (ArchVolt BIM / obraz z Qwen). Decyzja: własna wersja „Plan nocny” – ciemny granat z siatką kreślarską, szklane panele, kolor = branża, warstwy instalacji jako przełączniki, kosztorys na żywo, 3D z prześwietlonymi ścianami. Bez ozdobników z inspiracji (FPS, VRAM, konsola, eksport IFC, wymyślone ceny). Ciemny motyw domyślny, jasny zostaje.

## 05.12.2026 – wydania
- **Wydania rzadziej, zmiany małymi krokami (decyzja Roberta):** w trakcie sesji każda poprawka to osobny commit na main (testy przed każdym), ale BEZ podbijania `version`. Nowa wersja (instalator + aktualizacja) – jedna na koniec sesji albo gdy Robert napisze „wgraj”. Wyjątek: pilna poprawka błędu, który przeszkadza w pracy z programem.
