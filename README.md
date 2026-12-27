# Timefolio

Polska oś czasu projektów. Produkcja [timefolio-delta.vercel.app](https://timefolio-delta.vercel.app/), repozytorium BadVilgo/timefolio, gałąź main. [Postęp i testy](PLAN.md).

## Uruchomienie

Node 24 i npm ci. Ustaw SUPABASE_URL i SUPABASE_PUBLISHABLE_KEY dla lokalnego środowiska lub Vercel Preview. Uruchom npm run build i serwuj dist przez HTTP na localhost. Tylko produkcja ma domyślne wartości publiczne. Vercel używa vercel.json. Nie dodawaj sekretów do kodu ani do katalogu dist.

Po kompilacji uruchom npm test (Chrome, opcjonalnie CHROME_CHANNEL). Playwright przechwytuje ruch przeglądarki, używa fikcyjnych danych i symuluje odpowiedzi API. Bez integracji z zewnętrznym serwisem testowym.

## Supabase

Dla nowej bazy użyj supabase/setup.sql. Produkcja ma już tabelę lifetrack_boards z RLS. Jeden wiersz JSON na konto, zapis warunkowy po revision, odczyt co 15 sekund i po powrocie do karty. Przy konflikcie skopiuj treść formularza przed odświeżeniem.

Włącz rejestrację, Email i potwierdzanie adresu. W Authentication → URL Configuration ustaw Site URL i dopuszczony powrót na https://timefolio-delta.vercel.app/ . Używaj osobnego projektu dla testów. Sprawdź doręczanie potwierdzeń, ponownej wysyłki i resetów. [Domyślna poczta Supabase](https://supabase.com/docs/guides/auth/auth-smtp) obsługuje wyłącznie adresy zespołu. Nie wyłączaj potwierdzeń w celu obejścia tego ograniczenia.

Profil przechowuje imię i wybrany awatar w metadanych. Funkcja Supabase delete-account w supabase/functions wymaga własnego tokena, świeżego logowania (10 minut), adresu konta i potwierdzenia USUŃ. Weryfikuje użytkownika przez Auth w samej funkcji (verify_jwt=false na bramie), wylogowuje wszystkie sesje i usuwa wyłącznie zweryfikowane konto. ON DELETE CASCADE usuwa jego tablicę. Klucz administracyjny pozostaje w funkcji.

## Kopie

Pobierz JSON przed importem. Import zastępuje całą tablicę. Akceptowane są kopie Timefolio i LifeTrack v1. Nie dodawaj eksportów ani prywatnych danych do Git. Oryginał offline pozostaw bez zmian.
