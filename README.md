# Nastrój — dziennik samopoczucia (PWA)

Aplikacja do oceny samopoczucia 3× dziennie (rano, popołudnie, wieczór) w skali 1–10, z wykresami tygodniowymi i miesięcznymi. Działa offline, instaluje się na Androidzie jak zwykła aplikacja. Bez backendu i bez zależności — czysty HTML/CSS/JS.

## Struktura

| Plik | Rola |
|---|---|
| `index.html` | szkielet, nawigacja dolna |
| `styles.css` | różowy motyw, suwak, karty, wykresy |
| `app.js` | logika: wpisy, wykresy SVG, statystyki, ustawienia, przypomnienia, eksport/import |
| `komplementy.js` | słownik komplementów (emotka + tekst) — tu dopisujesz nowe |
| `energy.js` | moduł „Energia”: konto energii (energy accounting), saldo, plan, rankingi, badania, wyciąg |
| `leki.js` | moduł „Leki”: lista leków, pakiety, odhaczanie, dzienniczek punktualności |
| `waga.js` | moduł „Waga”: jeden pomiar dziennie, wykres w Tygodniu i Miesiącu |
| `sw.js` | service worker: cache offline, powiadomienia (periodic background sync) |
| `manifest.webmanifest` | metadane instalacji (nazwa, kolory, ikony) |
| `icons/` | ikony 192/512, maskable, badge powiadomień |

## Funkcje

- **Dziś** — trzy karty z suwakiem 1–10, emotka i opis nastroju, zapis/aktualizacja/usunięcie; nawigacja po poprzednich dniach (uzupełnianie zaległych wpisów), wspólna z Energią; guzik » wraca do dziś (widoczny od przedwczoraj wstecz). Obok kart pionowa oś doby: kropka rozwija i zwija kartę pory, 💊 oznacza godzinę leków, a dotknięcie przerywanej kreski „teraz” pokazuje obok niej dzień tygodnia, datę i godzinę.
- **Tydzień** — punkty dla każdej pory + linia średniej dnia, średnia tygodnia vs poprzedni, liczba wpisów, najlepszy dzień, średnie wg pory; dotknięcie dnia pokazuje szczegóły.
- **Miesiąc** — słupki średniej dziennej + trend (średnia krocząca 7 dni), te same statystyki.
- **Ustawienia** — godziny trzech pór, powiadomienia, plik `.ics` z codziennymi alarmami do kalendarza, eksport/import kopii JSON, usuwanie danych.

- **Energia** (v2) — konto energii wg metody *Energy Accounting* (M. Toudal, T. Attwood): własna lista wypłat i wpłat (1–100), zapis jednym dotknięciem, saldo dnia z przeniesieniem (domyślnie 50%), status zielony/żółty/czerwony, budżet na jutro z prognozą, rankingi z 30 dni i „słabnące wpłaty”, własne strategie, tryb regeneracji, cotygodniowa skala CBI (wypalenie osobiste), opcjonalna comiesięczna samoocena wypalenia autystycznego, wyciąg miesięczny (druk/PDF, CSV).
- **Energia — poprzednie dni** — strzałki ‹ › w nagłówku przełączają dzień; › nie wychodzi poza dziś. Dziś i Energia mają **wspólny oglądany dzień** — przewinięcie na jednej karcie zmienia drugą (także chip salda na Dziś). Od przedwczoraj wstecz obok › pojawia się okrągły guzik » „Wróć do dziś” (na obu kartach). Dzień z przeszłości pokazuje tylko saldo tego dnia (bez statusu), „Dodaj jednym dotknięciem” (bez „＋ Moja wypłata / wpłata”) i „Operacje tego dnia” z edycją wartości, godziny i usuwaniem oraz wykres „Saldo z 4 tygodni” kończący się tym dniem (saldo z przeniesieniem liczone do tego dnia). Dotknięcie czynności zapisuje ją pod oglądanym dniem z bieżącą godziną (w dobie tamtego dnia); godzinę zmienia się przeciągnięciem znacznika na osi. Bez badań, podpowiedzi, planu na dziś, budżetu na jutro, rankingów, strategii i listy czynności.
- **Skróty wpłat i wypłat** (karta „Dodaj jednym dotknięciem”) — dwie kolumny obok siebie: po lewej wypłaty, po prawej wpłaty, w każdej 6 najczęstszych kafelków jeden pod drugim. Częstość = liczba zapisów czynności (każde dotknięcie, także kilka razy dziennie, niezależnie od wartości) w ostatnich 30 dniach, bez dzisiejszego dnia, więc układ nie zmienia się w ciągu dnia. Kolejność: przypięte (📌) i nowe (pierwsze 14 dni), potem od najczęstszej; remis rozstrzyga kolejność z „Moich czynności”. „Pokaż wszystkie (N · M)” pod kolumnami — albo dotknięcie tytułu kolumny — rozwija obie kolumny naraz: skróty zostają na swoich miejscach, reszta dochodzi pod nimi (stan zapamiętany). Zwija ten sam przycisk, tytuł kolumny albo „Zwiń” w nagłówku karty. Pod każdą kolumną „＋ Moja wypłata / wpłata” dodaje czynność bez szukania w liście, z opcją „Zapisz i dodaj teraz”. W Ustawieniach: tryb „Stała kolejność” zamiast najczęstszych.
- Suwak **energii 1–10** przy każdej ocenie nastroju; tryb **niskiej stymulacji** w ustawieniach.
- **Leki** — karta „Leki” na ekranie Dziś (pod porami) i widok zarządzania (Ustawienia → Moje leki i pakiety). Lek ma jednostkę, 3 sugerowane dawki (domyślna + 2) lub dawkę wpisaną ręcznie, godziny i dni tygodnia albo tryb *ad hoc* (doraźnie), własne progi punktualności i kolor na wykresie. Odhaczenie jednym dotknięciem zapisuje bieżącą godzinę (z „Cofnij”); drugi znaczek ✓ w kształcie stopera, przy leku i pakiecie, zapisuje „wzięte o czasie”, czyli godzinę z planu (dziś i w poprzednich dniach; dziś aktywny od początku okna „na czas”); godzinę i dawkę można poprawić lub oznaczyć dawkę jako pominiętą świadomie. Pakiety (leki o tej samej porze) odhacza się razem, a edytuje pojedynczo. Zmiany planu są wersjonowane (historia się nie zmienia); lek można zakończyć i wznowić. W widokach Tydzień/Miesiąc: wykres odchylenia od planowej godziny (pasmo „na czas”, wyżej = wcześniej, niżej = później), % wziętych (bez pominiętych świadomie), % na czas, mediana różnicy; wiersze per lek albo per pakiet. W wyciągu i podsumowaniu leki są tylko po zaznaczeniu opcji.
- **Waga** — domyślnie wyłączona (Ustawienia → Waga). Karta na ekranie Dziś nad osią doby albo pod nią (do wyboru), jeden pomiar dziennie z godziną, podpowiedzi wartości (ostatni pomiar −0,2 kg, +0,2 kg i bez zmian) oraz godzin 7:00 i 11:00, wykres liniowy w Tygodniu i Miesiącu. Ostatni wynik na Dziś można ukryć; w wyciągu i CSV waga jest tylko po zaznaczeniu. Bez celu, BMI i ocen.

- **Skrót „Stoper”** — w manifeście (`shortcuts`): przytrzymanie ikony aplikacji na Androidzie albo akcja aplikacji w Samsung „Tryby i procedury” otwiera `./?widok=stoper`, czyli stoper z odliczaniem startującym od razu. Działa w aplikacji zainstalowanej z Chrome (WebAPK); po zmianie manifestu Android może potrzebować nawet doby na aktualizację (szybciej: odinstaluj i zainstaluj ponownie, wcześniej zrób kopię JSON).

Dane: `localStorage` przeglądarki, tylko na urządzeniu. Format ocen (bez zmian od v1, pole `e` opcjonalne): `{ "YYYY-MM-DD": { "morning": { "v": 7, "t": <timestamp>, "e": 4 }, ... } }`.
Czynność (`nastroj.activities.v1`) może mieć opcjonalne pola `pinned: true` (przypięta do skrótów) i `addedAt: 'YYYY-MM-DD'` (dzień dodania); ustawienia: `energyList: { mode: 'freq'|'fixed', open: { w, d } }`. Częstość nie jest zapisywana — liczy się ją z `nastroj.energy.v1`.
Nowe klucze v2: `nastroj.activities.v1`, `nastroj.energy.v1`, `nastroj.plan.v1`, `nastroj.surveys.v1`, `nastroj.strategies.v1`. Moduł Leki: `nastroj.meds.v1`, `nastroj.medpacks.v1`, `nastroj.medlog.v1` (opis formatu na początku `leki.js`); kopia JSON zawiera je jako `meds`, `medpacks`, `medlog`. Moduł Waga: `nastroj.measurelog.v1` (w kopii `measurelog`): `{ "YYYY-MM-DD": [{ id, p, t, v }] }`, gdzie `p` = rodzaj pomiaru (`"waga"`), `t` = godzina (ms), `v` = kilogramy; ustawienia w `settings.weight` `{ on, last, share, pos }`. Przy pierwszym uruchomieniu v2 aplikacja zapisuje kopię starych ocen w `nastroj.backup.pre-v2` (do pobrania w Ustawieniach). Eksport ma `version: 2`; import przyjmuje pliki z wersji 1 i 2 i tylko dopisuje dane.

## Strona do wysyłania znajomym

`pobierz.html` (https://jab-jab-coder.github.io/nastroj/pobierz.html) — krótki opis aplikacji, przycisk „Otwórz aplikację” i instrukcja instalacji dla Androida i iPhone'a (wykrywa telefon i pokazuje jego instrukcję pierwszą). Wykrywa też przeglądarki komunikatorów (Messenger, Instagram…) i prosi o otwarcie w Chrome/Safari. Na komputerze pokazuje kod QR (`icons/qr-pobierz.svg`). Strona nie należy do powłoki aplikacji w `sw.js`.

## Testy

Testy automatyczne wszystkich operacji na danych (localStorage), bez npm: `node --test`. Uruchamiają się też same przy każdym pushu (GitHub Actions). Szczegóły: [tests/README.md](tests/README.md).

## Uruchomienie lokalne

```bash
python3 -m http.server 8080
# lub: npx serve .
```

Otwórz `http://localhost:8080`. Service worker działa na `localhost` bez HTTPS.

Przykładowe dane do ręcznego testu (61 dni historii z lekami, energią, wagą i badaniami): `node tests/dane-testowe/generuj.mjs`, potem `http://localhost:8080/dane-testowe.html` → „Wczytaj dane”. Szczegóły: [tests/README.md](tests/README.md#dane-testowe-do-ręcznego-testu-ui).

## Instalacja na Androidzie

PWA wymaga HTTPS. Najprościej:

1. **GitHub Pages** — wrzuć pliki do repo → Settings → Pages → branch `main`, folder `/`. Albo **Netlify / Cloudflare Pages** — przeciągnij folder w panelu (drag & drop).
2. Otwórz adres w Chrome na telefonie → menu ⋮ → **Zainstaluj aplikację** (lub „Dodaj do ekranu głównego”).
3. Uruchom aplikację z ikony; w Ustawieniach włącz powiadomienia i/lub dodaj przypomnienia do kalendarza.

Aplikacja działa w całości po stronie klienta — hosting serwuje tylko statyczne pliki, dane nie opuszczają telefonu.

## Przypomnienia — ograniczenia

- **Powiadomienia w aplikacji**: wysyłane, gdy aplikacja działa (także w tle, dopóki Android jej nie uśpi) oraz przez *Periodic Background Sync* w zainstalowanej PWA. Chrome sam decyduje o częstotliwości tego mechanizmu (zależnie od zaangażowania użytkownika), więc godziny nie są gwarantowane.
- **Kalendarz (.ics)** — najbardziej niezawodne: 3 cykliczne wydarzenia z alarmem i linkiem do aplikacji. Po zmianie godzin pobierz plik ponownie (i usuń stare wydarzenia).
- Punktualne powiadomienia push wymagałyby serwera (Web Push + VAPID + harmonogram, np. Cloudflare Worker z cron) — możliwe rozszerzenie.

## Publikacja w Google Play (opcjonalnie)

PWA można opakować w Trusted Web Activity: [PWABuilder](https://www.pwabuilder.com) lub Bubblewrap CLI (`npx @bubblewrap/cli init --manifest https://<twoja-domena>/manifest.webmanifest`). Wymaga pliku `/.well-known/assetlinks.json` na domenie.

## Aktualizacja wersji

Po zmianie plików podbij `VERSION` w `sw.js` (np. `nastroj-v2`), żeby telefony pobrały nową wersję.
