# Dziennik wdrożeń

## 1.1 • MVP i konta

- [x] Podłączenie main do prywatnego origin od 37417f4, nazwa Timefolio, logo, favicon, eksport, README.
- [x] Naprawa obsługi przewijania odłączonego kalendarza i test regresji.
- [x] Interfejs rejestracji, powrotu z linków, ponownej wysyłki, resetu i zmiany hasła, profilu i usunięcia konta. Funkcja delete-account v1 aktywna.
- [x] Produkcja Supabase. E-mail i potwierdzenia włączone. Anonimowy odczyt i anonimowa próba dostępu do funkcji zwróciły 401. Test odczytu i zapisu dwóch właścicieli przeszedł w transakcji z ROLLBACK. Audyt ostrzega o wyłączonej ochronie haseł z wycieków.
- [x] Build i 6 testów Chrome na symulowanym API, w tym 390/768/1280 px, konflikt dwóch sesji, import v1 i cofanie.
- [ ] Sprawdzenie Site URL, dostarczalności wiadomości i pełnych przejść na rzeczywistych kontach i dwóch urządzeniach. Usunięcia realnego konta nie wykonywano.

Google odłożone decyzją Adama. 1.3 i późniejsze etapy wstrzymane.

Wersja 1.1 • 6c02130 na main. Osiem zasobów pod domeną produkcyjną zgodnych z kompilacją po normalizacji końców linii.

## 1.2 • Organizacja projektów

- [x] Kategorie, tagi, priorytety i ręczna kolejność rodzeństwa.
- [x] Hierarchia wielopoziomowa, walidacja cykli, niezależne daty lub zakres z dzieci.
- [x] Postęp, duplikowanie, ulubione, archiwizacja, kosz i przywracanie gałęzi.
- [x] Zapisane filtry i widoki, siedem statusów z regułami dat oraz kolory własne, kategorii i statusu.
- [x] Serce, dolar, palma i biegacz z podglądem w edytorze i obsługą JSON.
- [x] Kompilacja i 11/11 testów Chrome na symulowanym API. Zweryfikowano też kolejność po przeładowaniu, trzy poziomy, odrzucanie cykli, archiwum, kosz, daty, kolory, zapis widoku, cztery ikony w eksporcie i imporcie oraz przeciąganie paska.
- [ ] Pozostaje test poczty i synchronizacji na fizycznych urządzeniach jak w 1.1. Bez zmian schematu i bez migracji zawartości tablic.

## 1.2.1 • Aktywności

- [x] Data nowej aktywności, zmiana daty zapisanych wpisów, historia od najnowszych, klikalne znaczniki z grupowaniem według skali. Bez zmiany formatu JSON.
- [x] Build i 13/13 testów Chrome z symulowanym API, w tym odświeżenie, wcześniejsze wpisy, zmiana daty oraz cofanie na ekranie 390 px.
- [ ] Pozostałe prace 1.3 i 1.4 nadal wstrzymane.

Wdrożenie 6ec07f4 zweryfikowane pod domeną produkcyjną. Wszystkie 9 plików zgodne z kompilacją po normalizacji końców linii.

## 1.2.2 • SEO i udostępnianie

- [x] Tytuł, opis, adres kanoniczny, WebSite JSON-LD, robots.txt i mapa publicznej strony.
- [x] Open Graph i karta z obrazem PNG 1200 × 630 bez danych użytkowników.
- [x] Kompilacja i 14/14 testów Chrome, w tym odczyt metadanych bez JavaScriptu. Test nie potwierdza włączenia strony do indeksu Google.

Wdrożenie 22476f7 zweryfikowane pod domeną produkcyjną. Wszystkie 12 plików zgodne z kompilacją, w tym PNG, sitemap.xml i robots.txt. HTTP 200 bez nagłówka blokującego indeksację.

## 1.2.3 • Mobilna oś czasu

- [x] Węższa kolumna z nazwami, opcjonalne zwinięcie do ikon, dwa rzędy narzędzi, mniejsze paski i mobilne skale. Zmiany dotyczą widoku osi do 600 px.
- [x] Build i 15/15 testów Chrome z symulowanym API. Test dotyku w emulacji 320, 360, 390 i 430 px. Przy 390 px szerokość kalendarza wzrosła z 202 do 263 px lub 332 px po zwinięciu nazw.

## 1.2.4 • Szerokość nazw i potwierdzanie zmiany dat

- [x] Regulowany separator na komputerze, obsługa klawiatury, reset i zapamiętywanie lokalnie dla każdego konta.
- [x] Porównanie dat przed zapisem po przeciągnięciu paska lub jego krawędzi. Anulowanie, zamknięcie i Esc bez zapisu. Zmiana szerokości nie wymaga potwierdzenia.
- [x] Kompilacja i 18/18 testów Chrome z symulowanym API. Sprawdzono szerokość po odświeżeniu i przy zmianie rozmiaru okna, granice regulacji, potwierdzanie, anulowanie, cofanie i emulację dotyku. Przy sztucznym, natychmiastowym geście zdarzało się pominięcie kolejnego stuknięcia. Test ciągłego przeciągania przeszedł też w trzech osobnych powtórzeniach.

## 1.2.5
- [x] Blokada przesuwania, ostatni widok, edycja i usuwanie aktywności, ostrzeżenia. Build i dwa testy Chrome na symulacji. W Supabase zweryfikowano odtworzenie i izolację dwóch właścicieli w transakcji z wycofaniem.

## 1.3
- [x] Rozdzielone daty, przerwy, kamienie, zależności, opóźnienie i narzędzia osi. Testy planu, przerw i przeciągania z zatwierdzaniem przeszły.

## 1.4
- [x] Dzisiaj, szybkie wpisy, przypięcia, filtry historii, przypomnienia w aplikacji, wyjątki i powtarzanie. Trzy testy Chrome przeszły.

## 1.5
- [x] Raport, porównania, mapa dni i historia. Test roku przestępnego i szybkich przełączeń w Chrome.

## 1.6
- [x] Manifest, obsługa dotyku po przytrzymaniu, nawigacja, motywy, skróty. Chrome potwierdził dotyk i zmianę wyglądu. Instalacja na fizycznym telefonie do weryfikacji.

## 1.7
- [x] Historia, załączniki, eksport tabel i osi, offline i obsługa konfliktów. Cztery testy Chrome z symulacją przeszły. MFA i sesje wymagają testu na rzeczywistym koncie.

## 1.9

- [x] Strona z przykładową osią, demo bez konta, pierwsze kroki, FAQ, zgłoszenia i aktualizacje. Demo PL i EN zachowuje zmiany wyłącznie w pamięci. Pełny build produkcyjny i 27 testów Playwright w Chrome z symulacją API przeszły. Widok demo sprawdzony przy 390 i 1280 px.
- [ ] Dokończyć tłumaczenia szczegółowych ustawień, pomocy i komunikatów.
- [ ] Przed otwarciem rejestracji zweryfikować adresy powrotu, pocztę i limity, sprawdzanie haseł z wycieków, MFA na rzeczywistym koncie oraz uzupełnić dane operatora i dokumenty. Pozostaje adres Vercel.

## Mapy

- [x] Piąta zakładka, niezależne mapy, kartki, kolory, zmiana rozmiaru, strzałki, cofanie, powiększenie, dopasowanie i gesty dotykowe.
- [x] Oddzielna tabela timefolio_maps, zapis warunkowy po revision, kolejka offline i kopia przy konflikcie. W Supabase zweryfikowano zapis oraz izolację dwóch właścicieli w transakcji z wycofaniem.
- [x] Produkcyjny build i 30 testów w Chrome z symulacją API. Sprawdzono dotyk w emulacji mobilnej i szerokości 320–1280 px. Eksport projektów pozostaje niezależny od map.

## Mapy – wysoki priorytet

- [x] Tworzenie połączonych kartek w czterech kierunkach z zachowaniem koloru i rozmiaru.
- [x] Przeciąganie między kartkami i zmiana obu końców połączenia.
- [x] Trzy przebiegi linii, styl, kolor, grubość, groty i etykieta.
- [x] Formatowanie całych kartek, listy i dopasowanie wysokości.
- [x] Zaznaczanie obszarem, Shift lub trybem wielokrotnego wyboru, edycja grupowa.
- [x] Kopiowanie grup z połączeniami pomiędzy mapami, duplikowanie, skróty i ponawianie.
- [x] Wyrównanie, odstępy, opcjonalna siatka i układ grup.
- [x] Nawigacja, wyszukiwanie, dopasowanie wyboru, pełny ekran i ukrywanie narzędzi.
- [x] Menu kontekstowe, warstwy i blokowanie pozycji.
- [x] Paski narzędzi przy krawędziach i zaznaczeniu, tekst i kształty.
- [x] Obsługa dotyku, gesty, blokada edycji i przesuwanie pola nad klawiaturę.

Build produkcyjny i 36 testów Chrome przeszły, w tym 9 testów Map z symulacją API i dotyku. Klawiatura ekranowa wymaga weryfikacji na fizycznym telefonie. Zachowano dotychczasowe rekordy, opcjonalne właściwości linii są trzecim elementem tablicy połączenia.
