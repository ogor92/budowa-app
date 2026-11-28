# Budowa – planer budowy domu

Program do planowania i prowadzenia budowy domu systemem gospodarczym: kalkulatory, kosztorys, budżet, zakupy, dziennik budowy i asystent AI. Działa w przeglądarce i instaluje się jak zwykły program na Windows i na telefonie (PWA).

## Uruchomienie

```bash
npm install
npm run dev        # wersja robocza: http://localhost:5173
npm test           # testy kalkulatorów
npm run build      # wersja do publikacji (folder dist/)
```

Po wejściu na stronę w Chrome lub Edge: ikona „Zainstaluj” w pasku adresu – program dostaje własne okno i skrót w menu Start.

## Plan

| Etap | Zakres | Stan |
|---|---|---|
| 1 | Szkielet, motyw, kalkulatory, kosztorys | w toku |
| 2 | (kalkulatory – pozostałe 10) | – |
| 3 | Budżet i harmonogram: rezerwa, VAT 8/23%, transze | – |
| 4 | Rzut 2D (podkład z PDF projektu) | – |
| 5 | Planer instalacji: gniazdka, obwody, woda, odpływy | – |
| 6 | Zakupy: zapytania do hurtowni (Gmail), porównanie ofert | – |
| 7 | Prowadzenie budowy: dziennik ze zdjęciami, odbiory, ekipy, faktury | – |
| 8 | Asystent AI (Claude API) + kompendium wiedzy | – |

Szczegóły: [docs/STAN.md](docs/STAN.md) i [docs/DECYZJE.md](docs/DECYZJE.md).
