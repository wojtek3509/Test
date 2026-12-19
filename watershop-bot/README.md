# Watershop Bot: powitania i zaproszenia

Bot na Discorda dla **Watershop**, cały w **Components V2**, w tym samym stylu co PLN Exchange:

```
## ```👋 WATERSHOP × NOWA OSOBA```
────────
> 👋 × Hejka @osoba! Miło Cię widzieć na WATERSHOP…
-# 🔎 × Zostałeś zaproszony przez @ktoś, który posiada teraz `5` zaproszeń.
> 📜 × Sprawdź nasz regulamin (#regulamin)
────────
[baner]
────────
-# 💧    WATERSHOP ・ 2026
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

## Konfiguracja

```
/powitania ustaw channel:#witamy goodbye:#pożegnania rules:#regulamin autorole:@Użytkownik
/zaproszenia-admin kanal channel:#zaproszenia
/powitania pokaz
```

## Komendy

| Komenda | Kto | Co robi |
| --- | --- | --- |
| `/powitania ustaw / test / pokaz / wylacz` | Zarządzanie serwerem | Kanał powitań, pożegnań, regulamin, autorola. `test` pokazuje podgląd |
| `/zaproszenia sprawdz [user]` | wszyscy | Liczba zaproszeń (prawdziwe, wyszło, za młode konta, bonus) i ostatnio zaproszeni ze statusem |
| `/zaproszenia ranking` | wszyscy | Top 25 zapraszających |
| `/zaproszenia-admin kanal [channel]` | Zarządzanie serwerem | Kanał z info, kto kogo zaprosił, wiekiem konta i tym, czy zaproszenie się liczy |
| `/zaproszenia-admin min-wiek dni` | Zarządzanie serwerem | Od ilu dni konta liczy się zaproszenie (domyślnie 30) |
| `/zaproszenia-admin bonus user amount` | Zarządzanie serwerem | Bonusowe zaproszenia (ujemne odejmują) |
| `/zaproszenia-admin reset [user]` | Zarządzanie serwerem | Zeruje jednej osobie albo wszystkim |

## Banery

Wrzuć obrazki do folderu `banery/` obok `index.js`: `witamy.png` (powitanie), `pozegnania.png` (pożegnanie), `zaproszenia.png` (info o zaproszeniu). Działają też `.jpg`, `.webp` i `.gif`. Bez plików panele są bez obrazka.

## Emoji

Na górze `index.js`, w obiekcie `emojis`, możesz podmienić zwykłe emoji na własne (`'<:nazwa:id>'`).

## Dane

Zapisują się w `data/serwery/<ID serwera>.json`. Zapis idzie najpierw do pliku tymczasowego, więc przerwany zapis nie psuje bazy.
