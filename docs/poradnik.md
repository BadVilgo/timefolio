# Timefolio • Poradnik i konfiguracja

Polska oś czasu projektów. Produkcja [timefolio-delta.vercel.app](https://timefolio-delta.vercel.app/), repozytorium BadVilgo/timefolio, gałąź main. [Opis aplikacji](../README.md) · [Postęp i testy](../PLAN.md).

## Uruchomienie

Node 24 i npm ci. Ustaw SUPABASE_URL i SUPABASE_PUBLISHABLE_KEY dla lokalnego środowiska lub Vercel Preview. Uruchom npm run build i serwuj dist przez HTTP na localhost. Tylko produkcja ma domyślne wartości publiczne. Vercel używa vercel.json. Nie dodawaj sekretów do kodu ani do katalogu dist.

Po kompilacji uruchom npm test (Chrome, opcjonalnie CHROME_CHANNEL). Playwright przechwytuje ruch przeglądarki, używa fikcyjnych danych i symuluje odpowiedzi API. Bez integracji z zewnętrznym serwisem testowym.

## Supabase

Dla nowej bazy wykonaj kolejno pliki z katalogu supabase — setup.sql, history.sql, factors.sql, feedback.sql i maps.sql. Wdróż też funkcję delete-account. Produkcja ma już tabelę lifetrack_boards z RLS. Jeden wiersz JSON na konto, zapis warunkowy po revision, odczyt co 15 sekund i po powrocie do karty. Przy konflikcie pobierz lokalny JSON i zdecyduj, czy wczytać stan serwera, czy dodać lokalne wersje zmienionych projektów.

Włącz rejestrację, Email i potwierdzanie adresu. W Authentication → URL Configuration ustaw Site URL i dopuszczony powrót na https://timefolio-delta.vercel.app/ . Używaj osobnego projektu dla testów. Sprawdź doręczanie potwierdzeń, ponownej wysyłki i resetów. [Domyślna poczta Supabase](https://supabase.com/docs/guides/auth/auth-smtp) obsługuje wyłącznie adresy zespołu. Nie wyłączaj potwierdzeń w celu obejścia tego ograniczenia.

Profil przechowuje imię i wybrany awatar w metadanych. Funkcja Supabase delete-account w supabase/functions wymaga własnego tokena, świeżego logowania (10 minut), adresu konta i potwierdzenia USUŃ. Weryfikuje użytkownika przez Auth w samej funkcji (verify_jwt=false na bramie), wylogowuje wszystkie sesje i usuwa wyłącznie zweryfikowane konto. ON DELETE CASCADE usuwa jego tablicę. Klucz administracyjny pozostaje w funkcji.

## Kopie

Pobierz JSON przed importem. Po podglądzie możesz dodać nowe identyfikatory lub zastąpić całą tablicę. Załączniki pobieraj osobno. Akceptowane są kopie Timefolio i LifeTrack v1. Nie dodawaj eksportów ani prywatnych danych do Git. Oryginał offline pozostaw bez zmian.

## Organizowanie projektów

- W szczegółach wpisz nową kategorię lub wybierz istniejącą. Tagi oddziel przecinkami. Ustaw priorytet, procent realizacji, gwiazdkę i ikonę. Przy przyciskach kolorów widać podgląd ikony.
- Na osi i w Projektach przeciągaj uchwyt ⠿ na inny projekt tego samego rodzica. Rodzica zmienisz w edytorze. Nie można wskazać własnego potomka. Przegląd zachowuje kolejność według statusu i aktywności.
- Zakres z podprojektów wylicza daty od najwcześniejszego początku do końca ostatniego podprojektu w tej samej grupie. Otwarty projekt wydłuża się do dziś. Wyłączenie obliczeń przywraca ręczne daty. Zmieniaj paski dzieci, kiedy zakres rodzica jest obliczany.
- Przyszły start oznacza plan. Koniec do dzisiaj włącznie oznacza zakończenie. Wybór zakończenia bez daty wpisuje dziś. Ręczne stany Oczekuje, Wstrzymany, Zablokowany i Anulowany mają pierwszeństwo do przełączenia na status z dat.
- Duplikowanie kopiuje bieżącą gałąź z nowymi identyfikatorami. Archiwum i kosz zachowują dane. Wybierz odpowiednią listę, kliknij nazwę, a potem Przywróć. Operacja dotyczy również podprojektów i wymaganych przodków.
- Filtry i widoki łączą zapytanie, status, listę, kategorię, tag, priorytet, rok zakończenia, sposób kolorowania, zakładkę i skalę. Nazwa zapisuje widok lub zastępuje widok o tej samej nazwie. Preferencje trafiają do metadanych profilu poza kopią projektów. Łączny rozmiar zapisanych widoków ograniczono do 3500 bajtów.
- Przed importem na niepustą tablicę aplikacja dodatkowo inicjuje pobranie kopii. Sprawdź zapis pliku w przeglądarce. Stare kopie JSON v1 są obsługiwane. Starsze aplikacje mogą nie rozumieć nowych ikon i wielopoziomowych danych.

## Aktywności na osi

Data nowej aktywności jest domyślnie ustawiona na dziś. Możesz wybrać wcześniejszą datę od 1 stycznia 2025 r. lub rozwinąć historię i zmienić datę istniejącego wpisu. Zatwierdź przyciskiem Zapisz. Zmiana daty nie przesuwa projektu. Znacznik nad paskiem otwiera historię i wyróżnia wpisy. Licznik grupuje wpisy z jednego dnia i sąsiednich dat przy małym powiększeniu. W skali Dni różne daty są zawsze oddzielne.

## SEO i udostępnianie

Publiczna strona główna zawiera opis aplikacji, adres kanoniczny, WebSite JSON-LD, Open Graph i kartę dużego obrazu. Mapa strony obejmuje wyłącznie publiczny adres główny. Po zmianie domeny zaktualizuj src/index.html, src/robots.txt, src/sitemap.xml, testy i adresy powrotu w Supabase. Grafika timefolio-share.png ma 1200 × 630 px i zawiera wyłącznie przykładowe dane. Odtworzysz ją lokalnie poleceniem `node scripts/share.mjs`, a następnie `npm run build`.

## Oś czasu na telefonie

Do 600 px szerokości ekranu nazwy zajmują około 29% szerokości. Dotknij nagłówka „Projekt ‹”, żeby zostawić tylko ikony i przenieść nazwy na paski. Strzałka „›” przywraca kolumnę z nazwami. W trybie ikon dotknięcie ikony otwiera szczegóły. Aby zmienić kolejność lub rozwinąć podprojekty, przywróć nazwy. Wybór listy i statusu znajdziesz w „Filtry i widoki”. Na najmniejszych ekranach przycisk ma etykietę „Filtry”.

## Szerokość nazw i potwierdzanie terminów

Na ekranach od 801 px przeciągnij pionową linię między nazwami projektów a kalendarzem. Szerokość może wynosić od 168 px do 65% widoku osi. Dwuklik przywraca ustawienie domyślne. Po przejściu do separatora klawiszem Tab użyj strzałek w lewo i prawo, Home, End lub Enter (reset). Esc anuluje przeciąganie. Preferencja jest lokalna dla konta i przeglądarki. Gdy przeglądarka blokuje pamięć lokalną, ustawienie działa do odświeżenia strony.

Na telefonie i komputerze po przeciągnięciu paska lub jego krawędzi porównaj daty w sekcjach „Obecnie” i „Po zmianie”. Dopiero „Zapisz zmianę” wysyła nowy zakres. Anuluj, krzyżyk lub Esc odrzucają zmianę. Zatwierdzoną zmianę możesz cofnąć przyciskiem „Cofnij”. Ten mechanizm nie zmienia dat wpisów aktywności.

## Praca z wersją 1.9

Wybierz Oś ±, aby dopasować skalę. Po przytrzymaniu paska na telefonie możesz przesunąć daty. Kłódka blokuje zmiany przez przeciąganie. Czas aktywny w raporcie oznacza dni poza przerwami, a nie przepracowane godziny. Przypomnienia są dostępne w zakładce Dzisiaj.

Dla starszych rekordów bez pola plan aplikacja traktuje koniec po 27 grudnia 2026 lub koniec przy ręcznie ustawionym stanie jako plan. Pozostałe daty uznaje za faktyczne zakończenie. Zachowuje źródłową datę w legacyEnd i pokazuje ją w edytorze. Sprawdź przypisanie przed zapisem. Nie wykonuje się zbiorczego zapisu przy otwarciu tablicy.

Po pierwszej wizycie przez HTTPS i instalacji zasobów aplikacja korzysta z lokalnej kopii na zaufanym urządzeniu. Potrzebna jest ważna sesja. Nie usuwaj danych przeglądarki przed synchronizacją. Historia do 50 wersji znajduje się w tej samej bazie. Niezależną kopię projektów pobierz jako JSON. PDF tworzy okno drukowania przeglądarki. CSV i XLSX służą do pracy z tabelą.

Strona en.html powstaje przy kompilacji ze słownika scripts/english.mjs. Część komunikatów i szczegółowych ustawień pozostaje po polsku.

[Materiały robocze o prywatności i regulaminie](prywatnosc-i-regulamin.md)

## Mapy

Wybierz **Mapy** po zakładce Dzisiaj lub użyj Alt + 5. Kliknij **+ Mapa**, wpisz nazwę i zapisz. Rozwijana lista przełącza mapy. Ołówek zmienia nazwę, a krzyżyk usuwa całą mapę po potwierdzeniu.

### Kartki, pomysły i procesy

Dodaj kartkę przyciskiem + z paska lub kliknij dwukrotnie puste miejsce. T wstawia tekst, a romb otwiera menu kształtów. Wybierz kartkę i kliknij jeden z czterech plusów na jej brzegach. Nowa kartka przejmie rozmiar i kolor, a strzałka połączy ją z poprzednią. Możesz od razu pisać.

Przeciągnij plus na istniejącą kartkę, by je połączyć. Możesz też wybrać strzałkę z paska i wskazać początek oraz koniec. Kliknij linię, aby przeciągnąć jej końce, wpisać etykietę lub zmienić przebieg, groty, kolor, grubość i kreskowanie.

Kliknij kartkę, by pisać. Esc lub Ctrl + Enter kończy pisanie. Prawy dolny róg zmienia wymiary, a dłuższy tekst zwiększa wysokość. **Aa** ustawia format dla całej kartki lub grupy. W liście punktowanej każdy wiersz jest osobnym punktem. Kolorowe kółko otwiera paletę. Prawy przycisk myszy lub menu ⋯ nad kartką pozwala m.in. zablokować pozycję i zmienić kolejność warstw.

### Przesuwanie i zaznaczanie

Na komputerze przeciągnij kursor po pustym tle lub użyj Shift + kliknięcie. Przesuń grupę, chwytając jedną z wybranych kartek. Odblokuj pozycje przed przesuwaniem grupy. Linie pomocnicze wskazują środki, krawędzie i równe odstępy. Pod przyciskiem ••• na pasku bocznym znajdziesz siatkę, wyrównanie, układ poziomy i pionowy, powrót do środka i dopasowanie zaznaczenia.

Spacja z przeciągnięciem, środkowy przycisk myszy lub narzędzie dłoni przesuwa widok. Kółko przybliża miejsce pod kursorem. Kliknij procent, by wrócić do 100%. Przycisk ⛶ rozszerza widok, a ◫ ukrywa narzędzia. Kłódka w nagłówku blokuje edycję na tym urządzeniu.

| Skrót poza polem tekstowym | Działanie |
| --- | --- |
| Ctrl + C, Ctrl + V | Kopiuj i wklej, również na innej mapie w tej samej karcie przeglądarki |
| Ctrl + D, Alt + przeciągnięcie | Duplikuj kartki z połączeniami wewnątrz grupy |
| Ctrl + A | Zaznacz wszystkie kartki |
| Ctrl + Z, Ctrl + Y | Cofnij, ponów |
| Delete, Esc | Usuń zaznaczone elementy, anuluj zaznaczenie |
| Ctrl + F, Enter, Shift + Enter | Znajdź kartkę, następny lub poprzedni wynik |

### Na telefonie

Przesuwaj widok jednym palcem i zmieniaj skalę dwoma. Stuknij kartkę, aby ją zaznaczyć. Dwa stuknięcia otwierają tekst. Przytrzymaj kartkę do pojawienia się menu, po czym puść palec, aby wybrać działanie, albo przeciągnij kartkę. Na dolnym pasku wybierz **••• → Zaznacz kilka**, żeby wspólnie edytować kartki.

### Zapis

Zalogowany użytkownik ma własne mapy w timefolio_maps. Położenie widoku i powiększenie przeglądarka pamięta dla każdej mapy lokalnie. Podczas pracy offline zmiany oczekują na wysłanie. Przed zamknięciem sprawdź komunikat „Zapisano”. Przy konflikcie edycji lokalna wersja dostaje nowy identyfikator. Dane map nie są częścią eksportu JSON ani historii projektów. Demo nie wysyła map na serwer.
