# Stan projektu

Ostatnia aktualizacja: 28.11.2026, 16:45 (wersja 0.6.4)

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

- 28.11: projekt zmieniony na **Dom w anyżku 7 (E)** (`data/projekt-dom-w-anyzku-7e.json`, karta: 9,00 × 12,00 m, Pu 147,02 m², kalenica wzdłuż 12 m). Migracja bazy v4 przenosi dane ze starego id. Zestawienie materiałów Archon (133 poz., `data/zestawienie-dom-w-anyzku-7e.json`) wczytywane do kosztorysu jednym przyciskiem; ceny dopasowane z Baukit dla 13 pozycji, reszta „brak ceny”. Typ bloczka H+H 24 (62,5×25, 6,4 szt./m²) domyślny.

- 0.6.0: **Rozpoznaj rzut** (narzędzie „Rozpoznaj”, klawisz R; `src/lib/rozpoznajRzut.ts`, bez AI). Zaznaczasz prostokątem rzut na podkładzie, wymiary zewnętrzne z karty (9,00 × 12,00) → program: piksele kolorowe (rośliny, kominek, czerwone opisy) = tło, próg Otsu + drugi próg 200 (ściany szare / pod znakiem wodnym „archon”), obrys budynku z najgrubszych ścian (filtr 22/14/8 cm, wybór po proporcjach) + jasny pas ocieplenia, siatka 2 cm, odcinki ścian poziome/pionowe, typ po położeniu i grubości (zewn/nośna 24/działowa 12), dociąganie końców do osi, otwory: w ścianie zewn. każda pusta przerwa ≥ 50 cm (okna tarasowe do 6 m; łuk skrzydła → drzwi), wewnątrz 50–360 cm = drzwi. Pokoje: ściany + kreski rysunku (skrzydła i łuki drzwi domykają przejścia), meble w środku i przy ścianach pomijane (rozrost do ścian, udział ścian w obwodzie ≥ 60%), wnęki w obrysie bez ściany (wejście) = dwór. Nazwy: z warstwy tekstu PDF (napis w środku pokoju, np. „Salon + Jadalnia + Kuchnia”), bez tekstu – po powierzchni z karty (poddasze: powierzchnia podłogi z nawiasów, `podlogaPoddasza` w danych projektu). PDF renderowany w 288 dpi (było 144 – za mało na ściany 12 cm), napisy PDF zapisywane w `podklad.teksty`. Podkład sam się skaluje i ustawia pod ściany, widok przybliża się do rzutu. Wynik zastępuje ściany i pokoje (Ctrl+Z cofa).
- Test na karcie Dom w anyżku 7 (E) (28.11, w przeglądarce): parter – 4 ściany zewn., 4 okna, wszystkie pokoje nazwane (salon+jadalnia+kuchnia+korytarz to jedna otwarta przestrzeń), poddasze – 9 pokoi z nazwami, Pu liczone. Do ręcznej poprawki: wysunięcie 80 cm przy wejściu (obrys nie jest prostokątem), kilka fałszywych „drzwi” na poddaszu (11 zamiast ~8), schody łączone ze spiżarnią.

- 0.6.1: okienko na pustym rzucie nazywa się „Wgraj zrzut” (przycisk też); naprawione – przyciski w okienku nie reagowały (płótno przechwytywało kliknięcie przez setPointerCapture).
- 0.6.2: Rozpoznaj – zaznaczanie przeciąganiem (puszczenie przycisku od razu uruchamia rozpoznawanie; dwa kliknięcia też działają), po rozpoznaniu podkład przycinany do zaznaczenia (nie wraca cała karta A4), po otwarciu rzutu widok przybliżony do ścian, nie do całego podkładu.
- 0.6.3: nowy zrzut zastępuje cały rzut tej kondygnacji (ściany, otwory, pokoje; Ctrl+Z cofa). Jeśli coś już jest – okienko „Wgrać nowy zrzut?”: Zapisz i wgraj (pełna kopia JSON programu, z rzutami) / Wgraj bez zapisu / Anuluj. Druga kondygnacja zostaje bez zmian. Przycisk w pasku: „Wgraj zrzut” / „Zmień zrzut”.
- 0.6.4 (28.11, po przeglądzie 3 agentów: inżynier budowlany, tester, recenzent kodu):
  - Kalkulatory: elewacja ze szczytami (kąt dachu), łączniki EPS+klej+9 cm, Pu wg PN-70/B-02365 w stanie surowym (domyślnie 1,41 m / 40°), U poddasza Rse 0,10 +10% krokwie, płytki ≥60 cm klej 5,5–6,5 kg/m² i odpad ≥12%, sufit +7%, limit liczb 10 000. Zestawienie: zapas 3% (dachówka, bloczki, styropian, wełna), poprawione etapy klejów/styropianu podłogowego/M-12. Budżet: dopiski o VAT 8%.
  - Błędy: podwójne kliknięcie dodawało pozycje 2× (kalkulator, ręczna pozycja, zestawienie), „Usuń zestawienie” pyta drugim kliknięciem, Backspace nie usuwa elementu rzutu (tylko Delete), okienko „Wgraj zrzut” znika po wyborze narzędzia, panel okna/drzwi/pokoju widoczny od razu po dodaniu, złe wartości w polach wracają do poprzednich, limity (wysokość ścian ≤10 m, kolankowa ≤3 m, kąt ≤74°), komunikat przy pustej transzy, rezerwa z przecinkiem.
  - Rozpoznaj: limit wymiarów 3–40 m, brak wyścigu przy zmianie kondygnacji, nazwy po powierzchni mimo obcych napisów, PDF ≤16 Mpx, ostrzeżenie o sklejonych pomieszczeniach.
- Z przeglądu NIE zrobione (do decyzji / makiety): układ siatki pulpitu, Ustawienia wyśrodkowane, wyrównania w Budżecie (kafelek bez podpisu, „ustaw termin”, etykiety Od/Do), karta WYNIK wyżej niż Wymiary w kalkulatorze, pasek stanu ucina podpowiedź; Gantt przesuwa oś razem z jedynym paskiem; górny pasek (nazwa projektu, Ctrl+K) nic nie robi; brak etapów „SSZ/okna”, „elewacja”, „przyłącza i teren”; rozpoznanie: dolna ściana parteru przy wejściu (wysunięcie 80 cm) i fałszywe drzwi na poddaszu; podkład jako Blob (rozmiar bazy), Web Worker dla Rozpoznaj; łaty/kontrłaty/gąsiory w kalkulatorze dachu; klej wg typu bloczka.

## Następny krok
- Robert pytał (17:26) o wrzucenie wyceny Archon i porównanie jej z kosztorysem programu (ilości i ceny) – czeka na plik wyceny od Roberta, potem makieta porównania.
- Robert testuje „Rozpoznaj” u siebie. Potem etap 5: planer instalacji (najpierw makieta).
- Etap 5: planer instalacji (gniazdka, obwody, woda, odpływy) na rzucie 2D – najpierw makieta.

## Uwagi
- 28.11 test na PC Roberta (Claude, computer use): kalkulatory, dodawanie do kosztorysu, Excel (okno Zapisz jako, plik otwiera się w Excelu, sumy się zgadzają) i Drukuj/PDF działają. Poprawione w 0.2.1: nagłówek/stopka przeglądarki na wydruku, ciągła linia przy sumie, daty cen w Excelu jako daty. Domyślna drukarka u Roberta to Brother QL-800 (etykiety) – do PDF wybrać „Save as PDF”.
- Klucz podpisu aktualizacji: sekret `TAURI_SIGNING_PRIVATE_KEY` w repo (Settings → Secrets → Actions). Klucz publiczny w `src-tauri/tauri.conf.json`. Utrata klucza = trzeba wygenerować nowy i raz zainstalować program ręcznie.
- Jak wydać nową wersję: podbić `version` w package.json (i w src-tauri/Cargo.toml), commit, push na main. (Sesje Claude nie mogą wypychać tagów – tag tworzy workflow.)
- Ceny startowe z Baukit (paź 2026) – do zastąpienia ofertami hurtowni.
