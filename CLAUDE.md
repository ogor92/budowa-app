# Instrukcje dla Claude – budowa-app

Właściciel: Robert (nie jest programistą, ma ADHD – odpowiedzi krótkie, punktami, po polsku).

## Na start każdej sesji
1. Przeczytaj `docs/STAN.md` (gdzie jesteśmy, następny krok) i `docs/DECYZJE.md`.
2. Na koniec sesji zaktualizuj `docs/STAN.md`.

## Zasady kodu
- React + TypeScript (strict) + Vite, PWA. Dane lokalnie: Dexie (IndexedDB), schemat w `src/db/schema.ts`. Zmiana schematu = nowa `db.version(n)`, nigdy edycja starej.
- Kwoty w groszach (liczby całkowite), wymiary w metrach w kalkulatorach. Ceny w bazie: brutto 23%, zawsze ze źródłem i datą.
- Wzory kalkulatorów to czyste funkcje w `src/calculators/`, oddzielone od UI. Każdy kalkulator ma plik `*.test.ts` z przypadkami policzonymi ręcznie i brzegowymi. Zmiana wzoru = podbij `WERSJA_WZORU`.
- Interfejs: tylko zmienne kolorów z `src/ui/theme.css` (motyw „Plan nocny” od 0.12: ciemny domyślny + jasny; kolor = branża: ściany cyjan, elektryka bursztyn, woda błękit/róż, kanalizacja piasek). Siatka 4 px, pola 32 px, jeden główny przycisk na ekranie. Robert oczekuje perfekcyjnej symetrii i równych odstępów – sprawdzaj zrzutem ekranu przed oddaniem.
- Nowy wygląd ekranu: najpierw makieta do akceptacji, potem kod.
- Przed commitem: `npm run typecheck && npm test && npm run build`.
- Jedna zmiana = jeden commit z opisem po polsku. Wersję (`version` w package.json = nowy instalator) podbijaj tylko na koniec sesji albo na „wgraj” Roberta (DECYZJE.md, 05.12).
- Bez scrapingu sklepów. Ceny: oferty hurtowni, wpisane ręcznie, indeksy PSB/GUS.
