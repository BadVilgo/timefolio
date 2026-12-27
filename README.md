# LifeTrack Online

Aplikacja z osią czasu, projektami i podprojektami. GitHub przechowuje kod, Vercel udostępnia stronę, Supabase obsługuje konto i bazę danych. Nie potrzeba terminala. Folder zawiera kod źródłowy, który Vercel zbuduje automatycznie.

## 1. Zachowaj swoje dane

Otwórz dotychczasowy plik LifeTrack.html z Pulpitu w tej samej przeglądarce i profilu co zwykle. Jeśli masz własne wpisy, wybierz **Kopia danych → Pobierz JSON**. Zachowaj plik poza folderem z kodem. Nie wysyłaj go do GitHuba. Jeśli widzisz jedynie przykłady, możesz pominąć import.

## 2. Przygotuj Supabase

1. W [Supabase](https://supabase.com/dashboard) wybierz **New project**. Utwórz osobny projekt lifetrack w wybranej organizacji, najlepiej w regionie UE. Zachowaj wygenerowane hasło do bazy w menedżerze haseł. Aplikacja go nie używa.
2. Otwórz **SQL Editor → New query**. W Notatniku otwórz [supabase/setup.sql](supabase/setup.sql), skopiuj całą treść do edytora SQL i wybierz **Run**. Skrypt tworzy tabelę lifetrack_boards i ogranicza dostęp do własnego wiersza. Możesz wykonać go ponownie. Nie wyłączaj RLS.
3. W **Authentication → Users → Add user → Create new user** wpisz swój adres i osobne silne hasło do LifeTrack. Włącz **Auto Confirm User** dla swojego adresu. Tych danych użyjesz w formularzu LifeTrack.
4. W **Authentication → Sign In / Providers** pozostaw włączone logowanie przez e-mail. W ustawieniach rejestracji wyłącz **Allow new users to sign up** i pozostaw wyłączone konta anonimowe. Zapisz zmiany. Aplikacja jest przeznaczona do prywatnego użytku. Nie ma samodzielnej rejestracji ani formularza odzyskiwania hasła.
5. Otwórz **Connect** lub ustawienia projektu. Przygotuj **Project URL** w formacie https://IDENTYFIKATOR.supabase.co i **Publishable key** z **Settings → API Keys**, zaczynający się od sb_publishable_. Jeśli go brakuje, utwórz klucz typu Publishable. Pozostaw włączone Data API ze schematem public.
6. Tylko te dwie wartości będą w kodzie dostępnym przeglądarce. Nie wpisuj tam klucza secret, service_role, adresu połączenia PostgreSQL ani haseł.

## 3. Wgraj kod do GitHuba

1. Otwórz [nowe repozytorium](https://github.com/new). Nazwij je lifetrack, wybierz **Private** i utwórz puste repozytorium bez dodatkowego README.
2. Wybierz **uploading an existing file** lub **Add file → Upload files**. Przeciągnij zawartość folderu LifeTrack-Online, w tym katalogi src i supabase. Nie przesyłaj pliku ZIP ani folderu nadrzędnego. Upewnij się, że pliki package.json, package-lock.json, build.mjs i vercel.json są widoczne na głównym poziomie.
3. Wybierz **Commit changes**. Przy kolejnych aktualizacjach sprawdzaj, czy nie dodajesz kopii JSON, haseł, .env, node_modules ani dist.

## 4. Opublikuj stronę na Vercelu

1. Otwórz [Vercel New Project](https://vercel.com/new), połącz GitHub i nadaj dostęp do repozytorium lifetrack. Wybierz **Import** przy jego nazwie.
2. Ustaw **Framework Preset → Other**, **Root Directory → ./ **. Plik vercel.json definiuje komendę npm run build i katalog wynikowy dist. Pozostaw domyślne ustawienia instalacji.
3. Na Vercelu dla środowiska Production (VERCEL_ENV=production) aplikacja ma już adres i publiczny klucz projektu LifeTrack. Własne wartości w **Environment Variables** mają pierwszeństwo. Podaj oba ustawienia, jeśli zmieniasz bazę, wyłączasz systemowe zmienne Vercela lub budujesz poza produkcją. Nie dodawaj cudzysłowów. Jeśli używasz podglądów, dla Preview zalecany jest osobny projekt testowy Supabase.

| Nazwa | Wartość |
| --- | --- |
| SUPABASE_URL | Project URL z Supabase |
| SUPABASE_PUBLISHABLE_KEY | Klucz sb_publishable_… |

4. Wybierz **Deploy**. Po zakończeniu otwórz domenę produkcyjną z zakładki Domains. Strona logowania będzie publiczna. Dostęp do danych wymaga zalogowania.
5. W Supabase w **Authentication → URL Configuration → Site URL** wpisz pełny adres produkcyjny z https:// i zapisz. To ustawienie dotyczy linków uwierzytelniających. Zwykłe logowanie hasłem działa bez przekierowania.
6. Jeśli poprawisz zmienne po wdrożeniu, wybierz **Deployments → Redeploy**. Kolejne zmiany na gałęzi produkcyjnej GitHub uruchomią kolejną publikację.

## 5. Przenieś projekty raz i sprawdź zapis

1. Wejdź na stronę Vercela i zaloguj się danymi użytkownika utworzonego w Authentication.
2. Na pustym koncie wybierz **Kopia danych → Wczytaj JSON**. Wskaż lokalną kopię. Sprawdź liczbę pozycji przed zatwierdzeniem. **Import zastępuje całą listę na koncie.** Jeśli masz już dane online, najpierw je wyeksportuj.
3. Odśwież stronę, sprawdź kilka dat i podprojektów. Zaloguj się na telefonie tym samym kontem i adresem. Dodaj próbny wpis i sprawdź, czy pojawi się na komputerze. Zachowaj kopię lokalną.
4. Używaj odtąd strony online na obu urządzeniach. Dotychczasowy plik HTML działa oddzielnie. Możesz dodać stronę do ekranu głównego telefonu jako skrót.

## Jak działa zapis

Aplikacja wymaga internetu. Przechowuje listę użytkownika w jednym wierszu JSONB. Przy każdej zmianie wysyła całą listę i sprawdza poprzedni identyfikator wersji. Odczytuje zmiany po powrocie do karty i co 15 sekund, kiedy karta jest widoczna i nie trwa edycja. Przy konflikcie skopiuj niezapisany tekst, odśwież i ponów edycję. Zmiany nie są scalane automatycznie. Cofanie działa w bieżącej sesji do odświeżenia lub pobrania nowszej wersji. Wyloguj się na współdzielonym urządzeniu. Regularnie pobieraj kopię JSON.

## Diagnostyka

- Błąd kompilacji z nazwą SUPABASE_URL lub SUPABASE_PUBLISHABLE_KEY najczęściej oznacza brak zmiennej w wybranym środowisku albo nieprawidłowy typ klucza.
- Przy błędzie logowania sprawdź, czy użytkownik jest potwierdzony i należy do tego samego projektu co oba ustawienia Vercela.
- Przy błędzie odczytu sprawdź wykonanie setup.sql i dostępność Data API. Nie wyłączaj zabezpieczeń tabeli.
- Do samodzielnego budowania użyj Node 24, npm ci, ustaw obie zmienne w środowisku procesu, wykonaj npm run build i udostępnij dist przez serwer HTTP na localhost. Pliki z src nie są samodzielną aplikacją do otwierania z dysku.

Dokumentacja [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [kluczy API](https://supabase.com/docs/guides/getting-started/api-keys), [rejestracji](https://supabase.com/docs/guides/auth/general-configuration), [GitHub](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) i [Vercel](https://vercel.com/docs/getting-started-with-vercel/import).
