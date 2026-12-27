# Timefolio • Poradnik i konfiguracja

Polska oś czasu projektów. Produkcja [timefolio-delta.vercel.app](https://timefolio-delta.vercel.app/), repozytorium BadVilgo/timefolio, gałąź main. [Opis aplikacji](../README.md) · [Postęp i testy](../PLAN.md).

## Uruchomienie

Node 24 i npm ci. Ustaw SUPABASE_URL i SUPABASE_PUBLISHABLE_KEY dla lokalnego środowiska lub Vercel Preview. Uruchom npm run build i serwuj dist przez HTTP na localhost. Tylko produkcja ma domyślne wartości publiczne. Vercel używa vercel.json. Nie dodawaj sekretów do kodu ani do katalogu dist.

Po kompilacji uruchom npm test (Chrome, opcjonalnie CHROME_CHANNEL). Playwright przechwytuje ruch przeglądarki, używa fikcyjnych danych i symuluje odpowiedzi API. Bez integracji z zewnętrznym serwisem testowym.

## Supabase

Dla nowej bazy użyj supabase/setup.sql. Produkcja ma już tabelę lifetrack_boards z RLS. Jeden wiersz JSON na konto, zapis warunkowy po revision, odczyt co 15 sekund i po powrocie do karty. Przy konflikcie skopiuj treść formularza przed odświeżeniem.

Włącz rejestrację, Email i potwierdzanie adresu. W Authentication → URL Configuration ustaw Site URL i dopuszczony powrót na https://timefolio-delta.vercel.app/ . Używaj osobnego projektu dla testów. Sprawdź doręczanie potwierdzeń, ponownej wysyłki i resetów. [Domyślna poczta Supabase](https://supabase.com/docs/guides/auth/auth-smtp) obsługuje wyłącznie adresy zespołu. Nie wyłączaj potwierdzeń w celu obejścia tego ograniczenia.

Profil przechowuje imię i wybrany awatar w metadanych. Funkcja Supabase delete-account w supabase/functions wymaga własnego tokena, świeżego logowania (10 minut), adresu konta i potwierdzenia USUŃ. Weryfikuje użytkownika przez Auth w samej funkcji (verify_jwt=false na bramie), wylogowuje wszystkie sesje i usuwa wyłącznie zweryfikowane konto. ON DELETE CASCADE usuwa jego tablicę. Klucz administracyjny pozostaje w funkcji.

## Kopie

Pobierz JSON przed importem. Import zastępuje całą tablicę. Akceptowane są kopie Timefolio i LifeTrack v1. Nie dodawaj eksportów ani prywatnych danych do Git. Oryginał offline pozostaw bez zmian.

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
