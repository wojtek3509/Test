# TanieBoty - bot Discord

Bot dla serwera sprzedającego boty Discord i hosting. Cały interfejs jest zbudowany na **Components V2**: tytuły w ramce `## ```🤖 TanieBoty × TYTUŁ```` , sekcje z miniaturką, separatory, banery i menu. Cały bot to jeden plik `index.js`.

## Funkcje

| Panel / funkcja | Jak włączyć | Co robi |
| --- | --- | --- |
| 🎫 Tickety | `/panel typ:tickety` | Menu kategorii: Bot discord, Hosting, Pytanie, Współpraca. Formularz i prywatny kanał. W zamówieniu bota klient wybiera też **płatność** (BLIK, KOD BLIK, LTC, BTC, ETH, USDT, PayPal, PSC, SOL, USDC albo **✏️ Inna**). Po wybraniu „Inna” przed utworzeniem ticketu bot prosi o wpisanie metody (np. Revolut). Ta płatność jest potem zaznaczona w „Zrealizowane” i trafia do wzoru voucha. Transcript powstaje dopiero po zamknięciu i trafia do logów oraz do klienta w DM. |
| 📜 Regulamin | `/panel typ:regulamin` | Lista §1-§4 i menu, które pokazuje wybraną sekcję. Opcjonalny przycisk „Akceptuję regulamin” nadający rolę. |
| ⭐ Opinie | `/panel typ:opinie` | Panel jest zawsze na dole kanału (po każdej opinii wysyła się od nowa). Przycisk „Wystaw opinię” i formularz: produkt, **jakość bota**, **czas realizacji**, **obsługa klienta** (1-5 ⭐) i treść. Panel pokazuje średnie ocen na żywo. Po zamknięciu ticketu klient dostaje w DM przycisk do opinii. Opinie mogą wystawiać tylko osoby z **rangą Klient** (i admini). Bot nadaje ją sam po „Zrealizowane” i po zakupie hostingu. Rangę ustawiasz w `/setup podstawowe rola-klient:@Klient`. |
| 🤔 Czy legit? | `/panel typ:legit` | ✅ jest liczone (bez reakcji bota) i zapisywane w bazie, a nazwa kanału (`czy-legit→404`) aktualizuje się sama co 10 minut. ❌ jest zawsze usuwane, a autor dostaje przerwę na 7 dni. Admini nie dostają przerwy. |
| ✅ Vouche | `/panel typ:vouch` | Krótki panel „Jak napisać legit checka?” na kanale legit checków: wzór `+rep @sprzedawca nazwa produktu cena PLN płatność` i przykład `+rep @dymiarz Bot pod exch 100.00 PLN BLIK`. Po każdym vouchu przenosi się na dół kanału. Każdy vouch zaczynający się od `+rep` dostaje ✅ i liczy się do licznika. |
| 💰 Cennik | `/panel typ:cennik` | Cennik hostingu (1 miesiąc 5 zł, 3 miesiące 14 zł, 1 rok 50 zł) i przycisk „Kup hosting”, który od razu otwiera ticket z wyborem pakietu. |
| 🎉 Konkursy | `/konkurs start` | Przycisk „Dołącz [ 4 osoby \| 25.00% ]” (procent to szansa na wygraną: zwycięzcy / uczestnicy), lista uczestników, automatyczne losowanie, `/konkurs zakoncz` i `/konkurs reroll`. |
| 🚀 Boosty | `/setup kanaly boosty:#kanał` | Podziękowanie z avatarem, datą, łączną liczbą boostów i poziomem serwera. |
| 🗂️ Osobne kategorie i logi | `/generuj` albo `/setup ticket` | Każdy rodzaj ticketu (bot, hosting, pytanie, współpraca) tworzy się w swojej kategorii, a log po zamknięciu trafia na swój kanał (`logi-boty`, `logi-hosting`, `logi-pytania`, `logi-współpraca`). Bez ustawień dla rodzaju używana jest kategoria i logi z `/setup podstawowe`. |
| 🏗️ Generator serwera | `/generuj` | Po potwierdzeniu **usuwa wszystkie kanały** i tworzy gotowy serwer: role, kategorie `━━ 📢 INFORMACJE ━━`, kanały `🎉┃konkursy` z uprawnieniami. Sam konfiguruje bota i wysyła panele. Podsumowanie trafia w DM i na admin-czat. |
| 👋 Powitania | `/setup kanaly powitania:#kanał` (lub `/generuj`) | „Nowa osoba” z avatarem, numerem członka i tekstem powitalnym. |
| 📩 Zaproszenia | `/setup kanaly zaproszenia:#kanał` (lub `/generuj`) | Wiadomość „@osoba właśnie zawitała do nas z zaproszenia od @x / przez link .gg/…”. Komendy `/zaproszenia sprawdz`, `ranking`, `bonus`, `reset`. Liczy prawdziwe, fałszywe (konto < 7 dni) i te, które wyszły. |
| 🤖 Auto LC | `/autolc` | Za każdego klienta, który po „Zrealizowane” nie napisał repa, bot wysyła voucha przez webhook z nazwą konta klienta i dopiskiem `[AUTO LC]` (z jego avatarem), zamyka ticket i wysyła log. |
| 🗄️ Spójność bazy | automatycznie | Usunięta opinia znika z bazy i ze średnich. Usunięty konkurs zostaje anulowany. Usunięty panel „czy legit” zeruje głosy. Ręcznie usunięty kanał ticketu zamyka ticket w bazie (z informacją w logach). Liczba vouchy (`legit-check→N`) = liczba zrealizowanych zamówień. |
| 📈 Statystyki | `/statystyki`, `/ustaw-licznik` | Tickety, opinie i konkursy. `/ustaw-licznik` poprawia liczniki (zrealizowane, legit checki, czy legit, numer ticketu) bez edycji plików, np. zeruje je po testach. |
| 🔒 Weryfikacja | `/weryfikacja tryb:Włącz` (albo `/generuj`) | Nowa osoba widzi tylko **witamy**, **zaproszenia** i **regulamin**. Reszta kanałów pojawia się po kliknięciu **Akceptuję regulamin** (rola ✅ Zweryfikowany). Kanały prywatne (tickety, administracja) zostają bez zmian. Opcja `nadaj-obecnym:True` daje rolę osobom, które już są na serwerze. |
| 📜 Logi serwera | `/setup logi-utworz` albo `/setup logi rodzaj:… kanal:#…` (lub `/generuj`) | Sześć rodzajów, każdy na swoim kanale: **💬 wiadomości** (usunięte z treścią, edytowane przed/po, masowe usunięcia z plikiem .txt i informacją, kto użył `/clear`), **🚪 wejścia i wyjścia** (wiek konta, zaproszenie, role i czas na serwerze), **👤 członkowie** (nicki, role, avatary), **🔨 moderacja** (bany, odbany, wyrzucenia, mute, wyciszenia na głosowych), **⚙️ serwer** (kanały, role, uprawnienia jako ➕/➖, ustawienia, emoji, zaproszenia, webhooki, nowe boty) i **🔊 głosowe**. Przy zdarzeniach z dziennika zdarzeń jest **kto** to zrobił i **powód**. Zmiany robione przez samego bota (tickety, liczniki w nazwach) i wiadomości usuwane przez antyspam nie trafiają do logów. `/setup logi wylacz:True` wyłącza rodzaj. |
| ⚙️ Konfiguracja | `/setup pokaz` | Wszystkie ustawienia w jednym miejscu: `podstawowe` (kategoria, rola admina, logi ticketów, regulamin, ranga Klient, liczniki, limit), `kanaly` (opinie, legit check, boosty, powitania, zaproszenia, zakupy hostingu), `ticket` (kategoria i logi dla rodzaju ticketu), `logi`, `logi-utworz`. Po każdej zmianie bot pokazuje całą konfigurację. |
| 😀 Własne emoji | `tbEmoji` i `emojiSwap` na początku `index.js` | Bot przed wysłaniem każdej wiadomości zamienia zwykłe emoji (✅ ❌ ⚠️ 🎫 🔒 👋 🎁 📜 …) na własne emoji serwera: w tekście, przyciskach i menu. Bloki kodu, nazwy kanałów, tytuły formularzy i reakcje zostają bez zmian. Emoji płatności są w `payEmoji`. Emotki z folderu `emotki/` bot wgrywa sobie sam. |
| 🛡️ Antyspam | automatycznie (karta na kanale z `/setup podstawowe logi:#kanał`) | Kto wyśle **7 wiadomości w 15 sekund** (liczone razem ze wszystkich kanałów), dostaje mute na **7 dni**, a te wiadomości są usuwane. Admini i kanały ticketów są pomijani. Na kanale logów pojawia się karta z osobą, kanałami i przyciskiem **Zdejmij mute (admin)**. Bot potrzebuje uprawnienia „Wycisz członków” i roli wyżej niż spamer. |
| 🧹 Czyszczenie | `/clear ilosc:1-100` | Usuwa ostatnie wiadomości na kanale (dla osób z uprawnieniem „Zarządzanie wiadomościami”). Discord nie pozwala usuwać hurtem wiadomości starszych niż 14 dni - bot je pomija i o tym informuje. |
| 🤖 Boty Discord | `/panel typ:boty` | Oferta gotowych botów z cenami. Bot w kilku rodzajach (np. Bot Shop: Mc / Nitro) to jeden wpis, a rodzaj wybiera się po kliknięciu. Menu pokazuje cenę, hosting, skrót funkcji i trzy przyciski: „Kliknij, aby zakupić tego bota!” (formularz z wpisanym botem), „Wszystkie funkcje” (strony i skok do modułu) i „Co przygotować” (lista dla klienta z formularzem .txt). W tickecie z zamówieniem bota jest też przycisk „Co przygotować”: kliknięty przez administrację wysyła listę na kanał i woła klienta. „Wyceń swojego bota” to zamówienie od zera. |
| 👤 Panel klienta | `/panel typ:klient` | Statystyki, historia zamówień, topka klientów, sterowanie botem (start, restart, stop, przedłużenie), licencje, vouchery i klucz przenoszenia na nowe konto. |
| 🔐 Boty weryfikacji | `/panel typ:weryfikacje` | Każdy właściciel serwera zakłada tu za darmo własną weryfikację przez Discorda na Twojej domenie: strona, rola, lista osób, Pull na nowy serwer, blacklista, logi. Instalacja w części „Boty weryfikacji”. |
| 🛡️ Panel admina | `/panel typ:admin` | Tylko prywatny kanał i tylko administratorzy. Generowanie bota klientowi, serwery, ceny, vouchery, sprzedaż, pliki paczek, dopisywanie licencji. Szczegóły w części „Paczki botów”. |
| 🖥️ Hosting | `/panel typ:cennik` + `config.json → hosting` | Sprzedaż hostingu botów na Twoim panelu Pterodactyl: zakup automatyczny za krypto (serwer tworzy się sam), zakup ręczny w tickecie, przypomnienia, blokada po terminie i przedłużanie. Szczegóły niżej. |

## Powiadomienie klienta

`/powiadom [wiadomosc]` na kanale ticketu wysyła klientowi DM „Jesteś wzywany!” z przyciskiem do ticketu i opcjonalnym dopiskiem. Działa też w ticketach otwartych przed dodaniem komendy. Tylko dla adminów, najwyżej raz na minutę. Gdy klient ma zablokowane DM, bot oznacza go w tickecie.

## Zamykanie ticketu i legit check

1. Admin klika **Zamknij** i wybiera **✅ Zrealizowane** albo **❌ Niezrealizowane**.
2. **Zrealizowane** otwiera formularz: nazwa produktu (np. *Bot do exchange*), cena (np. *50 PLN*) i płatność (BLIK, LTC, BTC, PayPal…).
3. W tickecie pojawia się karta „Zamówienie zrealizowane” z gotowym wzorem repa, np. `+rep @sprzedawca Bot do exchange 50.00 PLN LTC`. Stary wzór z nawiasami (z ticketów sprzed zmiany) dalej przechodzi. Przycisk **📋 Skopiuj wzór** podaje go jako zwykły tekst do skopiowania.
4. Klient wysyła repa na kanale legit checków (`/setup kanaly legitcheck:#kanał`). Na tym kanale przechodzi **tylko dokładny wzór z ticketu** (wielkość liter i spacje nie mają znaczenia). Każda inna wiadomość, także rep osoby bez ticketu, jest usuwana, a autor dostaje na 15 sekund informację (z poprawnym wzorem, jeśli ma ticket). Dotyczy to też adminów i właściciela - bot potrzebuje uprawnienia „Zarządzanie wiadomościami” na tym kanale. Gdy rep jest poprawny, bot:
   - dodaje reakcję ✅,
   - przenosi panel „Jak napisać legit checka?” (wzór i przykład) na dół kanału,
   - podbija licznik w nazwie kanału,
   - **sam zamyka ticket**: transcript i podsumowanie trafiają na kanał logów, a klient dostaje w DM transcript i przycisk do opinii.
5. Tickety **Pytanie** i **Współpraca** nie mają wyboru zrealizowane/niezrealizowane: „Zamknij” od razu otwiera formularz z powodem, a w logach wynik to „🔒 Zamknięte”.
6. **Niezrealizowane** zamyka ticket od razu (z opcjonalnym powodem). Admin może też użyć przycisku **Zamknij bez repa**.

Ticket zamyka tylko administracja (przycisk **Zamknij (admin)**). Klient nie może zamknąć swojego ticketu - po kliknięciu dostaje informację, żeby napisał, że sprawa jest załatwiona.

„Zrealizowane” działa dopiero po ustawieniu kanału legit checków. Kliknięcie „Skopiuj wzór” nigdy nie zamyka ticketu.

## Instalacja

1. W Developer Portal utwórz bota i zaproś go linkiem, który bot wypisze w konsoli (uprawnienia Administratora).
2. Wgraj `index.js` i `package.json`. Skopiuj `config.example.json` jako `config.json` i wpisz `token` oraz `guildId` (ID serwera, nie bota).
3. Uruchom: `npm install`, a potem `node index.js`.
4. Na serwerze:
   - `/setup podstawowe kategoria:<kategoria> admin:<rola> logi:#logi [rola-regulamin] [liczniki] [limit]`
   - `/setup kanaly opinie:#opinie legitcheck:#legit-check boosty:#boosty powitania:#witamy zaproszenia:#zaproszenia zakupy:#logi-zakupy`
   - `/setup logi-utworz` (kanały logów serwera)
   - `/setup pokaz` sprawdza, czy wszystko jest ustawione
   - `/panel typ:tickety`, `regulamin`, `opinie`, `legit`, `cennik` (każdy z opcjonalnym `baner:<link do obrazka>`)

W Developer Portal → **Bot** włącz **Message Content Intent** i **Server Members Intent** (ten drugi jest potrzebny do powitań i zaproszeń). Do ustalania, kto kogo zaprosił, bot potrzebuje uprawnienia **Zarządzanie serwerem**, a do logów (kto zbanował, kto zmienił kanał) - **Wyświetlanie dziennika zdarzeń** (Administrator wystarcza na oba). Dzięki temu bot sprawdza, czy rep zaczyna się od `+rep`. Bez niego bot też wystartuje, ale wtedy rep musi oznaczać sprzedawcę.

Liczniki w nazwach kanałów (czy legit, legit check, opinie) są zapisywane w bazie od razu, a nazwy kanałów aktualizują się co 10 minut. To limit Discorda: nazwę kanału można zmienić tylko 2 razy na 10 minut.

Boosty: bot wykrywa boost na dwa sposoby: gdy członek zaczyna boostować (wymaga **Server Members Intent**) oraz z systemowej wiadomości Discorda „X wzmocnił serwer” (kolejne boosty tej samej osoby). Ten sam boost jest ogłaszany raz. Podgląd podziękowania: `/test-boost`.

## Weryfikacja linkiem

`/panel typ:weryfikacja` wysyła panel z banerem i przyciskiem **Zweryfikuj się**, który otwiera autoryzację Discorda. Zapis osoby i rolę po weryfikacji robi strona backupu (jej bot musi być na serwerze, a jego rola wyżej niż ✅ Zweryfikowany).

- Inny link: `/setup weryfikacja link:https://…`
- Rola tylko po weryfikacji (bez przycisku pod regulaminem): `/setup weryfikacja tylko-link:True`. Najpierw sprawdź na drugim koncie, że strona naprawdę nadaje rolę.
- Ukrycie kanałów przed niezweryfikowanymi: `/weryfikacja tryb:Włącz` (uruchom ponownie po dodaniu kanału z panelem weryfikacji).

## Boty weryfikacji (/panel typ:weryfikacje)

To osobna funkcja od `/panel typ:weryfikacja` (tam jest tylko przycisk z linkiem do Twojej obecnej strony i nic się w nim nie zmienia).

### Instalacja

1. **DNS:** dodaj rekord `A` dla `weryfikacja.tanieboty.xyz` na adres VPS-a. W Cloudflare ustaw szarą chmurkę (DNS only), inaczej wszyscy będą mieć adres Cloudflare i blokady adresów nie zadziałają.
2. **Wspólny bot („nasz bot”):** załóż w Developer Portal **nową** aplikację (nie TanieBoty). Bot → Reset Token, OAuth2 → Reset Secret, a w OAuth2 → Redirects dodaj `https://weryfikacja.tanieboty.xyz/oauth/callback`. W General Information → Privacy Policy URL wpisz `https://weryfikacja.tanieboty.xyz/prywatnosc` (Discord pokaże go w oknie autoryzacji). Włącz **Public Bot**. Bez tego kroku działa tylko opcja „Własny bot”.
3. **Skrypt:** wgraj `narzedzia/weryfikacja-https.sh` na VPS z nginx i uruchom `sudo bash weryfikacja-https.sh weryfikacja.tanieboty.xyz PORT`, gdzie `PORT` to port serwera TanieBoty z zakładki Network. Skrypt wypisze gotową część `weryfikacja` do `config.json`, poczeka na restart bota, założy certyfikat i sprawdzi stronę.
4. **config.json → `weryfikacja`:** wklej to, co wypisał skrypt, i dopisz `token` oraz `clientSecret` wspólnego bota.
5. W konsoli bota powinna być linia `🔐 Weryfikacja: https://…`. Wyślij panel: `/panel typ:weryfikacje`.

| Pole | Co wpisać |
| --- | --- |
| `adres` | Adres strony, tylko `https://` i sama domena |
| `port` | Port serwera TanieBoty z panelu (puste = `SERVER_PORT`) |
| `kluczProxy` | Klucz ze skryptu. Strona odpowiada tylko nginxowi, który go zna |
| `token`, `clientSecret` | Wspólny bot. Puste = tylko opcja „Własny bot” |
| `proxycheckKey` | Klucz z proxycheck.io (kraj i VPN). Bez klucza limit sprawdzeń na dobę jest mniejszy |
| `tylkoKlienci` | `true` = bota założy tylko ktoś, kto coś u Ciebie kupił |

### Link do weryfikacji

Właściciel bota kopiuje z panelu link prosto do autoryzacji Discorda (`https://discord.com/oauth2/authorize?…&state=<ID bota>`) i wstawia go, gdzie chce, także pod przycisk w swoim bocie. Po zgodzie Discord odsyła osobę na `/oauth/callback`, gdzie bot sprawdza zabezpieczenia i nadaje rolę. Wszystko działa na serwerze TanieBoty, klient nie potrzebuje hostingu.

### Zabezpieczenia

- Tokeny, Client Secret, webhooki i adresy IP są zaszyfrowane (AES-256-GCM). Klucz leży w `klucz-weryfikacji.json` obok `index.js`, poza bazą i kopiami. **Zrób jego kopię i nikomu go nie wysyłaj.** Bez niego osoby muszą zweryfikować się od nowa.
- Adres IP osoby widzi tylko właściciel bota: na liście i karcie osoby, w historii i na blackliście. W bazie jest zaszyfrowany. Na kanał logów trafia dopiero po włączeniu **IP w logach**. Informacja o tym jest na stronie `/prywatnosc`. Link do niej jest w oknie autoryzacji Discorda (Privacy Policy URL w Developer Portal) i na dole strony po zalogowaniu. Nie usuwaj jej, bo adres IP to dane osobowe.
- Kod z Discorda działa raz i tylko z Client Secret bota. Cofnięcie autoryzacji wymaga podpisanego, jednorazowego linku w tej samej przeglądarce. Strona ma limity zapytań.
- Bota założy i Pull zrobi tylko administrator danego serwera. Najwyżej 3 nowe serwery w tygodniu na bota.
- Rola po weryfikacji nie może mieć uprawnień administracji.
- Każda osoba widzi zgodę w oknie Discorda, a po zalogowaniu linki „Prywatność” i „Cofnij autoryzację”. Cofnięcie kasuje tokeny, a wpis z adresem IP zostaje u właściciela bota.
- Gdy ktoś prosi o usunięcie danych: **Ludzie → osoba → Usuń wpis**. Znika też z historii. Osobę po odmowie znajdziesz, wpisując jej ID w **Szukaj**.
- Panel admina → **Boty weryfikacji**: lista botów z Twojego serwera i wyłącznik. Danych osób tam nie widać.

Dane botów są w `data/weryfikacja/` (jeden plik na bota) i w kopiach zapasowych.

## Banery (grafiki/)

Bot sam dołącza niebieskie banery TanieBoty z folderu `grafiki/` (obok `index.js`): pod panelami (tickety, regulamin, cennik, opinie, czy legit, vouche), pod konkursami, powitaniami, zaproszeniami i podziękowaniami za boosty. Nie trzeba wklejać linków.

- Własny obrazek zamiast wbudowanego: `/panel typ:… baner:<link>`.
- Bez baneru: `/panel typ:… baner:brak`.
- Powrót do banera TanieBoty: `/panel typ:… usun-baner:True`.

Brak folderu `grafiki/` na serwerze bota oznacza wiadomości bez banerów. Po wgraniu folderu wyślij panele ponownie (`/panel`).

## Sklep z ekranem laptopa (/panel typ:sklep)

Panel z przyciskiem **Otwórz sklep**. Każdy klient dostaje własny, ukryty widok: obrazek laptopa z otwartą zakładką (Start, Boty, Hosting, Opinie, Kontakt), pod nim menu zakładek i przyciski zakupu (te same formularze co w ticketach).

- Obrazki rysuje bot (biblioteka `@napi-rs/canvas` z `package.json`, czcionki z `grafiki/czcionki`). Ceny hostingu, opinie i liczniki są zawsze aktualne.
- Lista w zakładce Boty: `shopBots` na górze `index.js` (cena `null` = „Wycena w tickecie”).
- Bez biblioteki albo przy blokadzie plików sklep działa w wersji tekstowej.

## Baza danych (folder data/)

Każdy serwer Discord ma folder `data/<ID serwera>/` z osobnymi plikami:

| Plik | Co zawiera |
| --- | --- |
| `ustawienia.json` | ustawienia z `/setup` i `/generuj`, banery, kanały |
| `tickety.json` | tickety (otwarte i zamknięte) i numer ostatniego ticketu |
| `opinie.json` | opinie i oceny |
| `konkursy.json` | konkursy, uczestnicy, zwycięzcy |
| `zaproszenia.json` | kto kogo zaprosił, fałszywe, wyjścia, bonusy |
| `statystyki.json` | liczniki (zrealizowane, legit checki) i głosy „Czy legit?” |
| `panele.json` | gdzie wiszą panele bota |
| `hosting.json` | serwery klientów, terminy, zamówienia krypto |

Przy pierwszym starcie nowej wersji stary `data/db.json` jest przenoszony do tych plików sam i zostaje jako `data/db.json.stary`. Plików nie edytuj, gdy bot działa (Stop → edycja → Start). Kopia zapasowa: pobierz cały folder `data`.

**Kopie zapasowe:** co 6 godzin bot zapisuje całą bazę w `data/kopie/<data i godzina UTC>/` i trzyma ostatnie 28 kopii (7 dni). Gdy plik bazy jest uszkodzony, bot przy starcie sam przywraca go z najnowszej dobrej kopii, a uszkodzony zostawia obok z dopiskiem `uszkodzony`. Kopie leżą na tym samym serwerze co bot, więc co jakiś czas pobierz folder `data/` na swój komputer.

**Skasowany folder `data/`:** użyj `/przywroc`. Bot odtworzy kanały i role (po nazwach z `/generuj`), panele, opinie, legit checki, otwarte tickety i hosting klientów (terminy z kanału logów hostingu, dane z panelu). Czego nie znajdzie, wypisze na liście. **Nie używaj wtedy `/generuj` - kasuje wszystkie kanały.**

## Personalizacja

Na początku `index.js`, w sekcji **KONFIGURACJA**:

- `brand`: nazwa, emoji i hasło w stopce.
- `ticketTypes`: kategorie ticketów i pola formularzy.
- `rules`: treść regulaminu.
- `hostingPlans`: pakiety, ceny i liczba dni hostingu.
- `hostingLimits`: RAM, dysk i CPU serwera klienta.
- `hostingLanguages`, `cryptoCoins`, `hostingPayments`, `hostingTimes`: języki, kryptowaluty, metody płatności, czas na wpłatę, liczba potwierdzeń i przypomnienia.
- `reviewCriteria` / `reviewProducts`: oceny w opiniach.
- `vouchExamples`: przykładowe vouche w panelu.
- `payments`: metody płatności w formularzu „Zrealizowane”.
- `legitTimeoutDays`: długość przerwy za ❌ w dniach (`0` wyłącza przerwę).
- `counterNames`: format nazw kanałów z licznikiem.
- `serverLayout`: role, kategorie i kanały tworzone przez `/generuj`.

## Emotki (emotki/)

Bot przy starcie sam wgrywa obrazki z folderu `emotki/` (obok `index.js`) do swojej aplikacji (Developer Portal → Emojis). Nie zajmują miejsc na serwerze, działają na każdym serwerze i nie trzeba kopiować kodów. Po pierwszym wgraniu bot sam odświeża wysłane panele.

- Nazwa pliku = nazwa z listy `botEmotes` w `index.js`, np. `plus.png`. PNG, GIF, WEBP albo JPG do 256 KB.
- Zmiana obrazka: podmień plik, usuń starą emotkę w Developer Portal → Emojis i zrób Restart.
- Brakujący plik = zwykłe emoji w tym miejscu. Konsola pokazuje, czego brakuje.
- Linie w wiadomościach zaczynają się od emotki `rowMark` (dwie strzałki). W kodzie to dalej `» ×`.
- Gdy wiadomość z emotkami przekracza limit Discorda (4000 znaków), bot sam skraca kody emotek.

Możesz też użyć własnej emotki z serwera: kod `<:nazwa:id>` wklejasz zamiast zwykłego emoji.

`node index.js --check` sprawdza wszystkie widoki offline.

## Paczki botów (folder `paczki/`)

Paczka to gotowy bot, którego stawiasz klientowi jednym formularzem. Obok `index.js` ma być folder `paczki/` z dwoma plikami na bota:

- `<id>.zip` - pliki bota od razu w środku (`index.js`, `package.json`), bez dodatkowego folderu, bez `config.json` i bez `data/`,
- `<id>.json` - opis: `nazwa`, `emoji`, `opis`, `funkcje`, `wersja`, `jezyk` (`nodejs`, `python`, `java`), `ram` w MB.

W `.json` pole `funkcje` to skrót na opisie bota (do 15), `grupy` to wszystkie funkcje podzielone na działy, a `przygotuj` to lista rzeczy od klienta (`pola` trafiają do formularza). Nazwy banerów i emotek dopisuje skrypt budujący. Pole `skrot` w grupie to krótkie hasła widoczne na opisie bota.

Rodzaje jednego bota: ten sam `rodzina` (na razie `shop` = Bot Shop, lista w `packageFamilies` w `index.js`) i `rodzaj`, np. `Mc`. Gdy bot ma inną nazwę niż kiedyś, starą wpisz w `dawneNazwy`, żeby stare tickety dalej go rozpoznawały.

Bot robiony dopiero po zamówieniu: sam plik `.json` z `"naZamowienie": true`, bez ZIP-a. Na panelu ma dopisek „na zamówienie” i nie ma go w generatorze ani w plikach paczek. Teraz tak działają `nitro.json` i `community.json`. Nie chcesz ich pokazywać? Panel admina → **Ceny i widoczność botów**.

Nowa paczka pojawia się po wrzuceniu obu plików. Bot odmówi sprzedaży paczki, w której jest czyjś `config.json`, `.env` albo baza.

**Generowanie:** panel admina → **Wygeneruj bota** → klient, bot, okres. Serwer z plikami staje na **Twoim koncie w panelu** (konto, z którego jest `clientApiKey`), a bot tworzy licencję. Klient nie ma wglądu w hosting i nie dostaje wiadomości.

**Pusty serwer** w tym samym menu to zwykły hosting: staje na koncie klienta (e-mail) i dane do panelu idą do niego na DM. Tak samo działa zakup hostingu w tickecie i za krypto.

**Token:** przycisk **Wpisz token** w panelu admina → Serwery klientów. Klient nie może wpisać tokena ani wejść do panelu, może tylko uruchomić, zrestartować i zatrzymać bota. Bot sprawdza token w Discordzie, mówi, których intentów brakuje, zapisuje go prosto do `config.json` na serwerze bota i uruchamia bota. Token nie trafia do bazy ani do logów.

**Emotki i banery:** panel admina → Serwery klientów → bot → **Wgraj grafiki**. Wysyłasz jeden `.zip` albo do 10 obrazków naraz, a bot:

- dopasowuje pliki po nazwie do listy z paczki (bez względu na wielkość liter, polskie znaki, `(1)` i przedrostki typu `baner-`), zna też popularne nazwy, np. `litecoin` → `ltc`,
- przyjmuje nazwy podane po kolei w okienku, gdy pliki z telefonu mają nazwy typu `IMG_1234`,
- zmniejsza za duże obrazki (emotka 256 KB, baner 8 MB). Za dużego GIF-a nie zmniejszy i o tym napisze,
- kasuje starą wersję z innym rozszerzeniem, restartuje bota i pokazuje, czego brakuje (pełna lista w pliku .txt),
- `awatar.png` i `baner bota.png` ustawia od razu na profilu bota (gdy token jest już wpisany).

**Wiadomości do klienta gotowego bota:** tylko przypomnienia przed końcem hostingu i informacja o blokadzie. Wyjątki, które klient uruchamia sam: płatność krypto za przedłużenie, przeniesienie licencji i klucz przenoszenia.

**Aktualizacja:** podmień ZIP, zwiększ `wersja` w pliku JSON i wybierz **Pliki paczek → Zaktualizuj boty klientów**. Token i baza klienta zostają, ręczne zmiany w `index.js` przepadają.

**Licencja:** przenosi się w panelu klienta razem z hostingiem. Nowa osoba musi ją przyjąć w DM w ciągu 24 godzin. Gotowy bot zostaje na Twoim koncie i działa dalej. Zwykły hosting przechodzi na konto nowej osoby, a dodani współużytkownicy tracą dostęp.

Pliki ZIP nie są w repozytorium (jest publiczne). Budowanie: `python3 narzedzia/zbuduj-paczki.py <folder z exchange-bot i watershop-bot>`.

## 🖥️ Hosting (Pterodactyl)

### Jak to działa

Klient klika **Kup hosting** (cennik albo tickety) i w formularzu wybiera język (Node.js, Python, Java albo inny), okres, sposób zakupu (⚡ automatyczny / ⏳ ręczny), płatność i e-mail (login do panelu). Serwer dostaje nazwę „Język • nazwa klienta”, którą klient zmienia przyciskiem **✏️ Zmień nazwę** (w DM z danymi serwera i w `/moj-hosting`).

Konto w panelu: jeśli klient ma już konto połączone ze swoim Discordem, każdy kolejny serwer trafia na nie. Jeśli podany e-mail ma już konto w panelu (np. założone ręcznie albo dla innego Discorda), serwer dopisuje się do tego konta, a klient loguje się swoim dotychczasowym hasłem. Konto bez połączenia łączy się wtedy z Discordem klienta. To samo robi `/hosting dodaj`. Konta administratora nigdy nie są łączone z klientem.

**⚡ Automatyczny (tylko krypto: LTC, ETH, USDC na Ethereum, SOL, USDC na Solanie):**
1. Bot przelicza cenę na krypto po aktualnym kursie i dodaje **unikalną końcówkę kwoty** (np. `0.01250417 LTC`). Po niej rozpoznaje wpłatę na Twój jeden adres. W DM wysyła adres, kwotę, kod QR i przyciski „Skopiuj adres” i „Skopiuj kwotę”.
2. Klient ma 30 minut na wpłatę. Bot co 30 sekund sprawdza blockchain przez darmowe publiczne API (Litecoin: litecoinspace.org, zapasowo BlockCypher; Ethereum: Blockscout; Solana RPC). Kursy PLN pobiera z Coinbase, a gdy nie odpowiada, z CoinGecko (opcjonalnie `coingeckoApiKey`, darmowy klucz „Demo”).
3. Po **2 potwierdzeniach** (LTC, ETH) albo statusie **finalized** (Solana) bot sam zakłada konto w panelu, tworzy serwer (256 MB RAM, 1 GB dysku, 25% CPU) i wysyła klientowi w DM link, login i hasło. Log trafia na `logi-hosting`.
4. Zła albo spóźniona wpłata nie jest zaliczana, ale bot wysyła na kanał logów hostingu alert **Nierozpoznana wpłata krypto** z kwotą, linkiem do transakcji i zamówieniami, do których może należeć (sprawdza też przez 6 h po wygaśnięciu lub anulowaniu zamówienia). Po wyjaśnieniu z klientem użyj `/hosting utworz` albo `/hosting przedluz`. Wpłaty poniżej 0,50 zł są pomijane, a wpłata w innej walucie niż w zamówieniu nie jest wykrywana.

**⏳ Ręczny (BLIK albo krypto):** otwiera się ticket. Przy BLIK-u numer telefonu podajesz klientowi w tickecie (bot przypomina, żeby nie płacił przed Twoją wiadomością), a przy krypto bot pokazuje adres portfela. Po sprawdzeniu wpłaty admin klika **✅ Potwierdź płatność i utwórz serwer**. Bot tworzy serwer, wysyła klientowi dane w DM i prosi o voucha, jak przy „Zrealizowane”. Inny język: tworzysz serwer sam w panelu i przypisujesz go komendą `/hosting dodaj`.

**Terminy:** 3 dni i 1 dzień przed końcem klient dostaje DM z przyciskiem **Przedłuż**. Po terminie serwer jest **blokowany** (Suspend, pliki zostają). Przedłużenie (automatyczne albo ręczne) **odblokowuje i uruchamia** serwer. Po 7 dniach blokady bot pisze na logach, że serwer można usunąć, ale sam niczego nie usuwa.

### Komendy

| Komenda | Co robi |
| --- | --- |
| `/moj-hosting` | Klient: jego serwery, terminy i przyciski „Przedłuż”. |
| `/hosting lista [uzytkownik]` | Wszystkie serwery klientów i terminy. |
| `/hosting zamowienia` | Zamówienia krypto w toku i z błędami. |
| `/hosting utworz` | Tworzy serwer klientowi (np. po płatności poza botem). |
| `/hosting dodaj` | Przypisuje istniejący serwer z panelu do klienta (terminy, blokada). |
| `/hosting przedluz` | Dolicza dni i odblokowuje serwer. |
| `/hosting limity` | Zmienia RAM, dysk i CPU (np. większa pamięć ustalona w tickecie). |
| `/hosting zablokuj` / `odblokuj` | Ręczna blokada i odblokowanie. |
| `/hosting usun` | Usuwa serwer z panelu (wymaga `potwierdz:True`). |
| `/hosting logi kanal:#…` | Kanał logów zakupów automatycznych. Każde zamówienie to jedna wiadomość aktualizowana na żywo: kwota i kurs, wykryta wpłata (tx), potwierdzenia, utworzony serwer albo wygaśnięcie, anulowanie lub błąd. `/generuj` tworzy kanał `🧾┃logi-zakupy` sam. Bez ustawienia logi idą na `logi-hosting`. |
| `/hosting test` | Sprawdza panel, węzeł i porty, jajka, klucze, kursy, portfele i API blockchainów. |

### Konfiguracja (config.json → `hosting`)

1. **Jajka**: w panelu przejdź do Admin → Nests → Import Egg i zaimportuj `pterodactyl/egg-tanieboty-nodejs.json`, `egg-tanieboty-python.json` i `egg-tanieboty-java.json`. Numer gniazda (`nest`) i jajka (`egg`) widać w adresie strony jajka, np. `/admin/nests/egg/16`. Wpisz je w `hosting.eggs`.
2. **Klucz Application API**: Admin → Application API → Create New. Uprawnienia: *Users*, *Servers* ustaw na **Read & Write**, a *Nodes*, *Allocations*, *Locations*, *Nests* i *Eggs* na **Read**. Klucz (`ptla_…`) wpisz w `apiKey`.
3. **Klucz Client API** (opcjonalny, do automatycznego startu po odblokowaniu): na koncie administratora Account → API Credentials. Klucz (`ptlc_…`) wpisz w `clientApiKey`.
4. **Węzeł**: musi być publiczny (Node Visibility: Public) i mieć wolne porty (Allocation). Każdy klient zajmuje jeden port.
5. **Portfele**: adresy w `wallets.ltc`, `wallets.eth` (ETH i USDC na Ethereum) i `wallets.sol` (SOL i USDC na Solanie). Pusty adres wyłącza daną sieć w zakupie automatycznym.
6. Zrestartuj bota i uruchom `/hosting test`. Wszystko powinno być na zielono.

`panelUrl` to adres panelu, zawsze z `https://` (bez tego klucz API leci niezaszyfrowany i bot ostrzega o tym w konsoli). Jeśli bot działa na tym samym serwerze co panel i `/hosting test` nie łączy się z publicznym IP, wpisz `http://172.18.0.1` (adres hosta widziany z kontenera, ruch nie wychodzi poza serwer). Solana: bot sam przełącza się między `api.mainnet-beta.solana.com`, `solana-rpc.publicnode.com` i `solana.drpc.org`. Możesz podać własny serwer w `solRpc` (np. darmowy klucz z Helius). Ethereum: Blockscout często blokuje serwery w centrach danych (`HTTP 403, blokada Cloudflare`), wtedy wpisz `etherscanApiKey` (darmowy klucz z etherscan.io → API Keys). Gdy bot nie może sprawdzić sieci, nie przyjmuje zamówień w tej kryptowalucie i pisze o tym na logach. Opcjonalnie: `api` (własne adresy API: `ltc`, `ltcBlockcypher`, `eth`, `ethRpc`, `sol`, `coinbase`, `prices`, `qr`).

Klucze API i config.json trzymaj tylko na swoim serwerze bota. Nie dawaj klientom dostępu do tego serwera.
