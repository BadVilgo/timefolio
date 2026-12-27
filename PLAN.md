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
