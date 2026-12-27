# Dziennik wdrożeń

## 1.1 • MVP i konta

- [x] Podłączenie main do prywatnego origin od 37417f4, nazwa Timefolio, logo, favicon, eksport, README.
- [x] Naprawa obsługi przewijania odłączonego kalendarza i test regresji.
- [x] Interfejs rejestracji, powrotu z linków, ponownej wysyłki, resetu i zmiany hasła, profilu i usunięcia konta. Funkcja delete-account v1 aktywna.
- [x] Produkcja Supabase. E-mail i potwierdzenia włączone. Anonimowy odczyt i anonimowa próba dostępu do funkcji zwróciły 401. Test odczytu i zapisu dwóch właścicieli przeszedł w transakcji z ROLLBACK. Audyt ostrzega o wyłączonej ochronie haseł z wycieków.
- [x] Build i 6 testów Chrome na symulowanym API, w tym 390/768/1280 px, konflikt dwóch sesji, import v1 i cofanie.
- [ ] Sprawdzenie Site URL, dostarczalności wiadomości i pełnych przejść na rzeczywistych kontach i dwóch urządzeniach. Usunięcia realnego konta nie wykonywano.

Google odłożone decyzją Adama. 1.3 i późniejsze etapy wstrzymane.
