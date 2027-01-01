# Water Shop™ Bot: powitania, zaproszenia, konkursy, Czy legit, cenniki, kalkulator, tickety, legit checki, dzienne LC, regulamin i weryfikacja

Bot na Discorda dla **Water Shop™**, cały w **Components V2**, w stylu Water Shop™ (tytuł `🌊 ・ Water Shop™ × …`, fala przed wierszami, stopka `© 2026 Water Shop™`):

```
## ```🌊 ・ Water Shop™ × Nowa Osoba```
────────
> 👋 × Hejka @osoba! Miło Cię widzieć na Water Shop™…
-# 🔎 × Zostałeś zaproszony przez @ktoś, który posiada teraz `5` zaproszeń.
> 📜 × Sprawdź nasz regulamin (#regulamin)
────────
[baner]
────────
-# 🌊 © 2026 Water Shop™
```

## Zasada zaproszeń

Zaproszenie liczy się **tylko wtedy, gdy konto osoby, która weszła, ma więcej niż miesiąc (30 dni)**. Młodsze konta trafiają do „Za młode konta” i nie dodają nic do licznika. Liczbę dni zmienisz komendą `/zaproszenia-admin min-wiek dni:30`.

- **Wyszło:** gdy zaproszona osoba wyjdzie, zaproszenie przechodzi do „Wyszło” i odejmuje się od wyniku.
- **Powrót:** gdy ta sama osoba wejdzie ponownie, nie nabija licznika drugi raz (wchodzenie i wychodzenie w kółko nic nie daje). Jeśli wejdzie z linku innej osoby, zaproszenie przechodzi na tę osobę.
- **Własny link:** wejście z własnego linku się nie liczy.
- **Wynik:** prawdziwe − wyszło + bonus.

## Uruchomienie

1. `config.example.json` → `config.json`, wpisz `token` i `guildId` (ID serwera, wtedy komendy pojawią się od razu).
2. `npm install`, potem `node index.js`.
3. Developer Portal → Bot: włącz **Server Members Intent**.
4. Bot potrzebuje uprawnienia **Zarządzanie serwerem** (bez niego nie widzi linków zaproszeń). Najprościej dać mu Administratora; link z tym uprawnieniem bot wypisuje w konsoli przy starcie.

`node index.js --check` sprawdza offline logikę zaproszeń i panele (bez tokena).

## Weryfikacja linkiem

`/panel typ:Weryfikacja` na Water Shop wysyła panel z przyciskiem-linkiem do autoryzacji Discorda. Zapis osoby i rolę robi strona backupu (`watershop.tanieboty.xyz`); jej bot musi być na serwerze, a jego rola wyżej niż rola weryfikacji. Link jest w `index.js` w `VERIFY_LINKS`.

## Konfiguracja

```
/powitania ustaw channel:#witamy rules:#regulamin autorole:@Użytkownik
/zaproszenia-admin kanal channel:#zaproszenia
/powitania pokaz
```

## Komendy

| Komenda | Kto | Co robi |
| --- | --- | --- |
| `/powitania ustaw / test / pokaz / wylacz` | Zarządzanie serwerem | Kanał powitań, regulamin, autorola. `test` pokazuje podgląd. Pożegnań nie ma |
| `/zaproszenia sprawdz [user]` | wszyscy | Liczba zaproszeń (prawdziwe, wyszło, za młode konta, bonus) i ostatnio zaproszeni ze statusem |
| `/zaproszenia ranking` | wszyscy | Top 25 zapraszających |
| `/zaproszenia-admin kanal [channel]` | Zarządzanie serwerem | Kanał z info, kto kogo zaprosił, wiekiem konta i tym, czy zaproszenie się liczy |
| `/zaproszenia-admin min-wiek dni` | Zarządzanie serwerem | Od ilu dni konta liczy się zaproszenie (domyślnie 30) |
| `/zaproszenia-admin bonus user amount` | Zarządzanie serwerem | Bonusowe zaproszenia (ujemne odejmują) |
| `/zaproszenia-admin reset [user]` | Zarządzanie serwerem | Zeruje jednej osobie albo wszystkim |
| `/konkurs start prize duration [winners] [requirements] [channel]` | Zarządzanie wiadomościami | Panel konkursu z przyciskami **Dołącz** (drugie kliknięcie wypisuje) i **Lista uczestników**. Czas: `30m`, `2h`, `1d`, `1d12h` |
| `/konkurs zakoncz [id]` | Zarządzanie wiadomościami | Kończy od razu (bez ID: ostatni aktywny) |
| `/konkurs reroll [id]` | Zarządzanie wiadomościami | Losuje ponownie, najpierw spośród tych, którzy jeszcze nie wygrali |
| `/konkurs lista` | Zarządzanie wiadomościami | Aktywne konkursy |
| `/czylegit podepnij message` | Zarządzanie serwerem | Podpina istniejącą wiadomość (np. stary panel ze starego bota, z jego reakcjami). Link do wiadomości albo ID, gdy wpisujesz na tym samym kanale |
| `/czylegit pokaz` | Zarządzanie serwerem | Ile jest reakcji TAK |
| `/cennik dodaj nazwa stawka [stawka50] [jednostka] [emoji] [channel]` | ownerzy | Dodaje tryb i wysyła panel cennika. Stawka = ile waluty za 1 PLN (`10500`, `16k`, `3.5`), `stawka50` = ile za 1 PLN od 50 PLN, `jednostka` np. `odłamki` |
| `/cennik panel nazwa [channel]` | ownerzy | Wysyła panel cennika jeszcze raz (np. na inny kanał) |
| `/cennik usun nazwa` | ownerzy | Usuwa tryb |
| `/cennik lista` | Zarządzanie serwerem | Wszystkie cenniki |
| `/panel typ [channel]` | Zarządzanie serwerem | Wysyła panel: **Tickety**, **Regulamin**, **Weryfikacja**, **Kalkulator walut**, **Czy legit** (bot dodaje reakcje), **Cenniki (wszystkie tryby)** |
| `/ustawienia owner rola` | tylko właściciel serwera | Dodaje rolę ownera (drugi raz — zabiera). Ownerzy zmieniają cenniki |
| `/ustawienia weryfikacja rola` | Administrator | Rola nadawana przyciskiem weryfikacji |
| `/ustawienia tickety [kategoria] [realizator]` | Administrator | Kategoria na kanały ticketów i rola realizatorów |
| `/ustawienia lc [kanal] [dzienne] [numer]` | Administrator | Kanał legit checków, kanał dzienne LC i numer ostatniego LC (bez numeru — bot bierze go z nazwy kanału, np. `legit·check→2891`) |
| `/ustawienia pokaz` | Administrator | Wszystkie ustawienia |
| `/limit nadaj osoba kwota` | ownerzy | Nadaje rangę realizatora i limit; nick zmienia się na `[ LIMIT 200 ] nick` (`0` = `[ NO LIMIT ]`) |
| `/limit zabierz osoba` | ownerzy | Zabiera rangę realizatora, limit i tag z nicku |
| `/limit lista` | Zarządzanie serwerem | Wszystkie limity |
| `/zmien kwote kwota` | obsługa ticketów | W tickecie zakupu: nowa kwota — prowizja i „Klient otrzyma” przeliczają się z cennika, karta ticketu się odświeża. Zmienia ten, kto przejął, albo owner; nie ponad limit realizatora |

## Czy legit

Panel `🌊 ・ Water Shop™ × Czy Jesteśmy Legit` z reakcjami <a:watershopCHECKMARK> (TAK) i <a:watershopNIE> (NIE). Reakcja **NIE** = reakcja od razu znika i osoba dostaje **przerwę (timeout) na 3 dni** + wiadomość prywatną z czasem końca. Administracja (Zarządzanie wiadomościami / Administrator) przerwy nie dostaje. Inne reakcje na panelu bot usuwa. Bot potrzebuje uprawnienia **Moderowanie członków** (Administrator je ma), a jego rola musi być **wyżej** niż role osób, którym daje przerwę.

Panel wysyłasz przez `/panel typ:Czy legit`. Stary panel ze 118 reakcjami nie musi znikać: `/czylegit podepnij message:<link do wiadomości>` i bot pilnuje reakcji NIE na nim.

## Tickety

`/ustawienia tickety kategoria:#TICKETY realizator:@Realizator`, potem `/panel typ:Tickety`. Panel ma menu **„❌ | Nic jeszcze nie wybrałeś!”**:

| Opcja | Okienko „Tworzenie ticketa” | Przyciski w tickecie |
| --- | --- | --- |
| **× ZAKUP** — Kliknij, aby coś zakupić. | **Za ile?** (Przykład: 150), **Na jakim serwerze?** (lista serwerów z cenników), **Czym płacisz?** (metody z prowizją) | ❌ 🔒 ⚙️ |
| **× SPRZEDAZ** — Kliknij, aby coś sprzedać. | **Co chcesz sprzedać?** (Przykład: 1M), **Na jakim serwerze?** (lista), **Czym chcesz otrzymać pieniądze?** (lista metod — bez prowizji) | ❌ 🔒 ⚙️ |
| **× ODBIÓR NAGRODY** — Kliknij, aby odebrać nagrodę. | **Za co chcesz odebrać nagrode?** (Przykład: za 10 zaproszeń) | ❌ ⚙️ |
| **× PROBLEM/PYTANIE** — Kliknij, aby uzyskać pomoc. | **W jakiej sprawie robisz ticketa?** (Przykład: Chcialbym nawiazac wspolprace) | ❌ ⚙️ |

Metody płatności i prowizje są w `index.js` w `PAYMENT_METHODS`: BLIK 0%, KOD BLIK 10% (min. 3 PLN), PAYSAFECARD Z PARAGONEM 15%, PAYSAFECARD BEZ PARAGONU 20%, PAYPAL 10% (min. 3 PLN), MYPSC 25% (min. 10 PLN), LTC 0%. Przy zakupie bot odejmuje prowizję od kwoty i z cennika liczy, **ile klient otrzyma** (od 50 PLN po stawce 50+). Prowizja pokazuje się na karcie ticketu, gdy metoda ją ma (np. KOD BLIK 30 PLN → prowizja 3 PLN, klient otrzyma 27 × stawka).

Kanał ticketu (`🛒〢zakup-nick`, `💵〢sprzedaz-nick`, `🎁〢nagroda-nick`, `❗〢pomoc-nick`) widzą klient, realizatorzy i ownerzy. Jeden otwarty ticket na osobę. Karta ticketu: **× Informacje o kliencie** (ping, nick, ID) i **× Informacje o tickecie** (dane z formularza), pod spodem przyciski:
- **🔒 kłódka** (zakup, sprzedaż) — przejmij; drugie kliknięcie (🔓) — odprzejmij. Odprzejąć może ten, kto przejął, albo owner. **Limit:** realizator z limitem (np. `[ LIMIT 200 ]`) nie przejmie zakupu za więcej niż jego limit; `NO LIMIT` i osoby bez limitu — bez ograniczeń. Limit jest brany z `/limit nadaj`, a gdy go nie ma — z nicku.
  Po przejęciu bot wysyła kartę **Ticket Przejęty** z avatarem realizatora: kto przejął, ile zrealizował transakcji, na jaką łączną kwotę (PLN). Statystyki liczą się z ticketów zrealizowanych przez tego bota.
- **Kategorie:** każdy typ ticketu ma swoją kategorię, a przejęte tickety lądują w **OCZEKUJĄCE** (po odprzejęciu wracają do swojej kategorii). Ustawiasz to przez `/ustawienia tickety zakup:… sprzedaz:… nagroda:… pomoc:… oczekujace:…`. Typ bez własnej kategorii trafia do `kategoria:` (domyślnej). Kategoria na Discordzie mieści max 50 kanałów — jak jest pełna, ticket zostaje tam, gdzie był.
- **Nazwy kanałów:** `||🛒•zakup-anarchia-lf` (po serwerze), `||💰•sprzedaz-nick`, `||🎁•nagroda-nick`, `||🚨•pomoc-nick`.
- **Logi ticketów:** `/ustawienia tickety logi:#logi-ticketów` — po zamknięciu każdego ticketu bot wysyła panel **TRANSKRYPCJA TICKETA** (kanał, właściciel, kto zamknął, kategoria, kwota, status — np. „Zrealizowany — potwierdzony w legit checku #2892”) z plikiem HTML całej rozmowy (wygląda jak Discord).
- **Płatność PSC** (Paysafecard z paragonem / bez paragonu, MyPSC) — pod kartą zakupu bot od razu wysyła panel **Informacja**: kody PSC wysyła się dopiero po przejęciu ticketa, wysłane wcześniej nie podlegają zwrotowi, „NIGDY NIE PISZEMY DO CIEBIE NA PV”.
- **❌** — zamknij. W **zakupie** wybór **Zrealizowane / Niezrealizowane** (jak w PLN Exchange); w sprzedaży, nagrodzie i pomocy — zamknięcie z **powodem**. Przejęty ticket zamyka ten, kto przejął, albo owner; nieprzejęty — każdy z obsługi.
- **⚙️ ustawienia** — menu: **Dodaj osobę**, **Usuń osobę** (wybór z listy — dostęp do kanału), **Powiadom użytkownika** (DM „Jesteś wzywany!” z linkiem do ticketu, raz na minutę), **Zamknij**.

Obsługa ticketów = rola realizatorów (`/ustawienia tickety`), ownerzy i osoby z „Zarządzanie serwerem”. Klient nie ma dostępu do przycisków.

**Zrealizowane** (zakup) → bez okienka: kwota, prowizja, waluta, serwer i metoda są już policzone w tickecie (kwotę poprawisz wcześniej przez `/zmien kwote`). Bot wysyła kartę **LEGIT CHECK #N** na kanał LC (sprzedawca, klient, kwota, kupiona waluta, serwer, metoda, przycisk „Zakup został potwierdzony”, ikona serwera), podbija licznik w nazwie kanału (`legit·check→2892`), odświeża **DZIENNE LC**, wysyła klientowi podziękowanie w DM i zamyka kanał po 10 s. **Niezrealizowane** / zamknięcie z powodem → kanał znika po 5 s.

## Legit checki i dzienne LC

`/ustawienia lc kanal:#legit-check→2891 dzienne:#dzienne-lc` — numeracja idzie dalej od liczby w nazwie kanału (albo podaj `numer`). Panel **DZIENNE LC** (łączna liczba legitchecków, łączna kwota, data, „Dziękujemy za zaufanie!”) jest jeden na dzień: o północy (czas polski) pojawia się nowy, w ciągu dnia odświeża się po każdym LC, a dzisiejsza liczba trafia do nazwy kanału (`dzienne-lc•8`). Discord pozwala zmienić nazwę kanału 2 razy na 10 minut, więc liczniki w nazwach aktualizują się najpóźniej po 5 minutach.

## Regulamin

`/panel typ:Regulamin` — panel z listą działów (1. Ogólny, 2. Zamówień, 3. Płatności, 4. Zasady korzystania z serwera, 5. Ubezpieczenia) i menu wyboru. Wybrany dział pokazuje się tylko osobie, która go wybrała. Treść zmieniasz w `index.js` w tablicy `REGULAMIN`.

## Weryfikacja

`/ustawienia weryfikacja rola:@Zweryfikowany`, potem `/panel typ:Weryfikacja`. Przycisk **Zweryfikuj się** nadaje rolę (rola bota musi być wyżej niż ta rola).

## Cenniki i kalkulator walut

Bot startuje z cennikami ze screenów (zmienisz je przyciskiem **Zmień cennik** / **Stawka 50+** albo `/cennik dodaj`):

| Tryb | 1 PLN | od 50 PLN |
|---|---|---|
| Anarchia Lifesteal | 10500 | 11000 |
| Anarchia Boxpvp | 16k | 17k |
| Minestar Skypvp | 3.5 odlamki | 4 odlamki |
| Minestar Lifesteal | 4500 | 5000 |
| Strycha Lifesteal | 6000$ | — |

Panele wysyłasz na kanały: `/cennik panel nazwa:Anarchia Lifesteal channel:#anarchia-lifesteal`.

**Cennik** (panel `🌊 ・ Water Shop™ × Cennik Anarchia Lifesteal`): tryb, ile za 1 PLN, ile za 1 PLN od 50 PLN (z bonusem w %, np. **+4,8% więcej**) i data ostatniej aktualizacji.
- Przyciski dla ownerów: **Zmień cennik** (nazwa, stawka, jednostka) i **Stawka 50+**. Discord pokazuje przyciski wszystkim, ale działają tylko dla **ownerów**: właściciela serwera i ról dodanych przez `/ustawienia owner` (sam Administrator nie wystarczy). Po zmianie panel na kanale odświeża się sam; przy starcie bot odświeża wszystkie panele cenników. Stawka wyświetla się tak, jak ją wpiszesz (`10500` albo `16k`).

**Kalkulator** (panel `🌊 ・ Water Shop™ × Kalkulator`): przyciski **Ile otrzymam?** i **Ile muszę dać?** otwierają okienko z listą trybów (z cenników) i polem na kwotę. Wynik widzi tylko klikający.
- *Ile otrzymam?* — podajesz PLN, np. `20` → `210 000 (210k)`. Od 50 PLN liczy stawkę 50+; poniżej 50 PLN podpowiada, ile dostałbyś za 50 PLN.
- *Ile muszę dać?* — podajesz ilość waluty, np. `200k`, `1.5m`, `4` → najmniejsza kwota w PLN (zaokrąglona w górę do grosza). Jeśli taniej wychodzi dobić do 50 PLN i wziąć stawkę 50+, kalkulator to policzy (np. 530k na Lifesteal = 50 PLN zamiast 50,48 PLN).

Przykład z obecnych cenników:
```
/cennik dodaj nazwa:Anarchia Lifesteal stawka:10500 stawka50:11000
/cennik dodaj nazwa:Anarchia BoxPvP stawka:16k stawka50:17k
/cennik dodaj nazwa:Minestar SkyPvP stawka:3.5 stawka50:4 jednostka:odłamki
/cennik dodaj nazwa:Minestar Lifesteal stawka:4500 stawka50:5000
/panel typ:Kalkulator walut channel:#oblicz-ile-otrzymasz
```

## Konkursy

Jak w PLN Exchange: panel `🎁 WATERSHOP × KONKURS` z nagrodą, liczbą zwycięzców, końcem, uczestnikami, **wymaganiami** i organizatorem. Po zakończeniu (samo po czasie albo `/konkurs zakoncz`) panel zmienia się na `KONKURS ZAKOŃCZONY` i **nic nie znika**: zostają wymagania, liczba zwycięzców, organizator i data zakończenia, a dochodzą zwycięzcy. Bot pinguje zwycięzców odpowiedzią pod panelem. Konkurs, który skończył się, gdy bot był wyłączony, kończy się zaraz po starcie.

## Banery

Wrzuć obrazki do folderu `banery/` obok `index.js`: `witamy.png` (powitanie), `zaproszenia.png` (info o zaproszeniu), `konkurs.png` (konkursy), `czy-legit.png` (Czy legit), `cenniki.png` (panele cenników), `kalkulator.png` (kalkulator), `regulamin.png`, `weryfikacja.png`, `tickety.png`. Działają też `.jpg`, `.webp` i `.gif`. Bez plików panele są bez obrazka.

## Emoji

Na górze `index.js`, w obiekcie `emojis`. Są już emotki Water Shop™: `watershopARROWBLUE` (fala przed wierszami), `watershopCHECKMARK` (TAK), `watershopNIE` (NIE). Resztę (zwykłe emoji) podmienisz na własne: `'<:nazwa:id>'`, animowane `'<a:nazwa:id>'`. Bot musi być na serwerze, na którym są te emotki.

## Dane

Zapisują się w `data/serwery/<ID serwera>.json`. Zapis idzie najpierw do pliku tymczasowego, więc przerwany zapis nie psuje bazy.

Kopie są w `data/kopie/<ID serwera>/`: `ostatnia.json` (każdy zapis) oraz godzinowe (24 najnowsze i po jednej z 7 dni). Gdy baza jest uszkodzona, bot sam wczytuje najnowszą dobrą kopię, a zepsuty plik odkłada obok jako `.uszkodzony-…`.

## Sprzedaj itemy (skup) i Metody płatności

- `/panel typ:Sprzedaj itemy` — panel skupu: min. wartość, ile płacicie, „Jak sprzedać?”, **stałe oferty** (pogrupowane po serwerze) i przyciski-linki **Stwórz ticket** / **Metody płatności**, które przenoszą na kanały z tymi panelami.
- `/panel typ:Metody płatności` — lista metod z prowizjami.
- Przyciski-linki działają, gdy panele `Tickety` i `Metody płatności` zostały wysłane przez `/panel` (bot zapamiętuje, gdzie są, i sam odświeża linki).
- `/skup oferta serwer:Anarchia Lifesteal co:100k cena:5.5 - 6 zł` — dodaj / zmień ofertę (ta sama nazwa = zmiana ceny).
- `/skup usun oferta:` — usuń ofertę. `/skup zasady min:20 procent:40-70%` — tekst na górze panelu.
- Panel odświeża się sam po każdej zmianie. Banery: `banery/sprzedaj.png`, `banery/metody.png`.

## Emotki

Folder `emotki/` obok `index.js` zawiera pliki `watershopNAZWA.png` (64 emotki bota). Przy starcie bot sam wgrywa je do **emotek aplikacji** (Developer Portal → Emojis) i używa ich w panelach, przyciskach i listach. Podmienisz plik, a przy następnym starcie bot podmieni emotkę. Brak pliku oznacza, że zostaje zwykłe emoji. W konsoli zobaczysz np. `😀 Emotki: 64/64 własnych`.

**Emotki serwerów:** Anarchia (Lifesteal, Boxpvp) ma `<:gg:…>`, Minestar (Skypvp, Lifesteal) — logo Minestar. To emotki z serwera Water Shop™, więc bot musi na nim być. Pozostałe serwery i opcja **INNE** są bez emotki.

Panele wysłane wcześniej mają stare emotki: wyślij je jeszcze raz przez `/panel` (cenniki odświeżają się same przy starcie).

**Serwer „INNE”:** na liście serwerów w zakupie i sprzedaży jest też opcja **INNE** (bez emotki). Przy zakupie ticket ma wtedy „Klient otrzyma: `Do ustalenia`”, bo nie ma cennika do przeliczenia.

## Koło fortuny, drop i nagrody za zaproszenia

- `/panel typ:Koło fortuny` — przyciski **Zakręć Kołem**, **Sprawdź Nagrody** (procenty), **Sprawdź Zaproszenia**. 1 obrót = 2 zaproszenia osób z kontem min. 90 dni, które nadal są na serwerze (kto wyjdzie — zaproszenie przepada). Nagrody: 25.000$ 75%, 50.000$ 24%, 1% eve (Hydro Klatka, Różga, Piekielny miecz, Marchewka, Róg, Blok Widmo).
- `/panel typ:Drop` — przycisk **Wylosuj nagrodę**, raz na 24 h, tylko z `.gg/watershop` albo `discord.gg/watershop` w statusie. Szanse: 5 zł 2%, 2 zł 3%, 5k 10%, 10k 5%, -10% zniżki 2% (reszta — brak wygranej).
- Wygrana (koło i drop): wynik widzi tylko gracz, bot od razu tworzy mu ticket **ODBIÓR NAGRODY** i wysyła log dla administracji na `/ustawienia nagrody logi:#kanał`.
- `/panel typ:Nagrody za zaproszenia` — Anarchia Lifesteal (5 → 130k, 10 → 300k), Minestar Sky (5 → 1 lb, 10 → 2 lb + 32 odł).
- **Drop wymaga „Presence Intent”** w Developer Portal → Bot (obok „Server Members Intent”). Bez tego bot się nie uruchomi.
- **Antylink wymaga „Message Content Intent”** (to samo miejsce). Bez tego bot działa, ale nie usuwa zaproszeń.
- Banery: `banery/kolo-fortuny.png`, `banery/drop.png`, `banery/nagrody.png`.

## Regulamin sprzedawców, warny i upomnienia

- `/panel typ:Regulamin sprzedawców` — zasady i kary.
- `/warn osoba powod` — warn (licznik `n/3`). Przy **3/3** bot zabiera rolę realizatora i limit (rangi trzeba kupić od nowa).
- `/unwarn osoba [numer]` — usuwa warna (bez numeru — ostatniego). Rangi nie wracają same.
- `/upomnienie osoba powod` — upomnienie z licznikiem.
- Karta (z avatarem) idzie na kanał zmian `/ustawienia zmiany kanal:#zmiany` i do osoby w DM. Komendy: ownerzy i osoby z „Zarządzanie serwerem”.

## Panel cenników dla administracji
- `/panel typ:Cenniki (administracja)` — lista serwerów z kursami (1 zł / od 50 zł) i prowizje metod płatności. Przyciski **Zmień cenniki** / **Zmień prowizje** (tylko ownerzy). Publiczne cenniki nie mają przycisków.

## Procenty i rozliczenia
- `/panel typ:Procenty` — ile % od zakupu oddaje sprzedawca. Lista = te same serwery co do wyboru w tickecie + Inne (Anarchia Lifesteal 5%, Anarchia Boxpvp 20%, Pyk MC 20%, Donut SMP 30%, Minestar Lifesteal 10%, Minestar Skypvp 5%, Inne 30% — wpisane „Rapy” 25%). Strychamc — ustaw przyciskiem ✍️ (wybór serweru + procent).
- Przy **INNE** klient wpisuje, jaki to serwer.
- `/ustawienia rozliczenia kanal: logi: zawieszony:@rola` — kanał listy rozliczeń, logi wpłat i rola **Zawieszony**.
  - Rolę Zawieszony utwórz sama. Odbierz jej wgląd w kategorie ticketów i kanał z panelem ticketów, jeśli nie chcesz, żeby je widziała.
- `/rozliczenia wyslij adres:<adres LTC>` — każdy sprzedawca (bez ownerów) dostaje w DM kwotę w zł i w **LTC** (kurs z CoinGecko/Coinbase).
  - Kurs się zmienia, więc przycisk **Skopiuj kwotę LTC** przelicza kwotę po aktualnym kursie (jeśli ma ponad 5 min). Kwoty podane wcześniej dalej są uznawane.
  - Do czasu zapłaty: rola Zawieszony, zabrana ranga realizatora i limit, nie może tworzyć ticketów.
- Sprzedawca klika **Wysłane** i wpisuje **TXID**. Bot sprawdza transakcję na blockchainie (litecoinspace.org, zapasowo BlockCypher): czy poszła na podany adres, czy jest nowsza niż rozliczenie, czy kwota zgadza się co do końcówki (każdy ma inną) i czy TXID nie był już użyty. Kwota zbliżona (min. 98%), ale niedokładna, czeka na **Akceptuj** ownera.
  - Po potwierdzeniu: ✅ na liście, rola Zawieszony zdjęta, ranga i limit wracają.
  - Niepotwierdzone transakcje bot sprawdza co 2 minuty.
  - Owner może też ręcznie kliknąć **Akceptuj** w logach.
- `/rozliczenia stan` — ile kto ma do oddania.

## Akceptowanie rozliczeń komendą

`/akceptuj rozliczenia osoba:` (ownerzy) zalicza rozliczenie zapłacone poza botem, także wysłane wcześniej. Gdy osoba ma kilka niezapłaconych, bot pyta, które opłacono.

## Test rozliczenia

`/rozliczenia test` (ownerzy) wysyła przykładowe rozliczenie na 5 zł tylko do Ciebie na DM. Przyciski działają jak w prawdziwym, a po wpisaniu TXID bot mówi, czy zaliczyłby wpłatę. Nie daje zawieszenia ani warna i nie trafia na listę. `adres:` jest opcjonalny.

## Naprawa rozliczeń

`/rozliczenia napraw` (ownerzy) pokazuje, ile razy wysłano rozliczenia (wysłania w odstępie do 6 h), komu ile zostaje i co zostanie anulowane. Po kliknięciu bot anuluje podwójne, zdejmuje automatyczne warny za nie, pisze o tym w DM i wysyła listę od nowa. Zapłaconych i zgłoszonych nie anuluje. Działa też, gdy tylko usunięto listę. `/rozliczenia wyslij` nie da się użyć drugi raz przez godzinę.

## Panel o zaproszeniach i ping ownerów

- `/panel typ:Informacje o zaproszeniach` — zasady zaliczania zaproszeń.
- W owner mode nowy ticket zakupu/sprzedaży pinguje role ownerów (`/ustawienia owner`), właściciela serwera i osoby z pełnym dostępem. Ping znika po 5 s.
