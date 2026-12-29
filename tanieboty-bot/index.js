// TanieBoty - bot Discord dla sklepu z botami, cały w jednym pliku (Components V2).
// Uruchomienie: npm install && node index.js   (sprawdzenie offline: node index.js --check)
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import {
  ActivityType,
  AttachmentBuilder,
  AuditLogEvent,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  ComponentType,
  OverwriteType,
  Client,
  ContainerBuilder,
  Events,
  FileBuilder,
  FileUploadBuilder,
  GatewayIntentBits,
  LabelBuilder,
  MessageFlags,
  MessageType,
  ModalBuilder,
  Partials,
  PermissionFlagsBits,
  REST,
  Routes,
  SeparatorSpacingSize,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
} from 'discord.js';
import { createTranscript } from 'discord-html-transcripts';

// ═══ KONFIGURACJA ══════════════════════════════════════════════════════
// Wszystko, co widać w wiadomościach bota, zmienisz tutaj.
// Emoji może być zwykłe (🤖) albo własne: '<:nazwa:123456789012345678>' (Developer Portal → Emojis).

const brand = {
  name: 'TanieBoty',
  emoji: '🤖',
  tagline: 'Tanie i solidne boty Discord na zamówienie',
  footerEmoji: '💙',
  // Link do serwera (np. 'https://discord.gg/tanieboty'). Gdy ustawiony, nazwa serwera w regulaminie jest klikalna.
  invite: null,
};

// Zdjęcia (miniaturki) pokazujemy tylko przy osobach: w tickecie, opiniach, boostach i powitaniach.
// true = panele i statystyki też dostaną logo serwera / bota.
const panelThumbnails = false;

const style = {
  chevron: '»',
  cross: '×',
  arrow: '➜',
};

const colors = {
  brand: 0x00b0f4,
  success: 0x23a55a,
  warning: 0xf0b232,
  danger: 0xf23f43,
  neutral: 0x2b2d31,
  gold: 0xf5c542,
  boost: 0xf47fff,
};

// Cennik hostingu (/panel typ:cennik) - te same pakiety są do wyboru przy zakupie hostingu.
// [nazwa, cena, id, liczba dni]
const hostingPlans = [
  ['1 miesiąc', '5 zł', '1m', 31],
  ['3 miesiące', '14 zł', '3m', 93],
  ['1 rok', '50 zł', '12m', 365],
];

// Zasoby serwera każdego klienta (MB i % jednego rdzenia). Większe limity: /hosting limity.
const hostingLimits = { memory: 256, disk: 1024, cpu: 25, io: 500, swap: 0, backups: 1, databases: 0 };

// Języki do wyboru przy zakupie. Jajka (nest/egg) ustawiasz w config.json → hosting.eggs.
// manualOnly = tylko zakup ręczny (serwer tworzy właściciel).
const hostingLanguages = {
  nodejs: { label: 'Node.js (discord.js)', emoji: '🟩', files: '`index.js` + `package.json`' },
  python: { label: 'Python (discord.py)', emoji: '🐍', files: '`main.py` + `requirements.txt`' },
  java: { label: 'Java (JDA)', emoji: '☕', files: 'plik `bot.jar` (z zależnościami)' },
  other: { label: 'Inny język (tylko zakup ręczny)', emoji: '🧩', manualOnly: true },
};

// Kryptowaluty do automatycznego zakupu. Bot sam sprawdza blockchain i czeka na potwierdzenia.
// decimals = miejsca po przecinku w sieci, shown = w kwocie dla klienta, step = zaokrąglenie ceny w górę.
// Emoji płatności (własne emoji serwera TanieBoty). Zmień tutaj, a zmienią się wszędzie: w formularzach, ticketach, cenniku i logach.
const payEmoji = {
  usdc: '<:usdc:1572602967943549242>',
  usdt: '<:usdt:1572602933663629322>',
  ltc: '<:litecoin:1572545884976062491>',
  blik: '<:blik:1572559823323791572>',
  kodblik: '<:blik:1572559823323791572>',
  eth: '<:eth:1572559131150123028>',
  sol: '<:sol:1563130849497448511>',
  psc: '<:paysafecard:1563131449484513312>',
  paypal: '<:paypal:1572528895503241246>',
  btc: '<:bitcoin:1572560615963238500>',
};

// Własne emoji serwera TanieBoty zamiast zwykłych. Bot podmienia je sam w każdej wysyłanej wiadomości
// (tekst, przyciski, menu). Nie rusza tytułów, nagłówków, nazw kanałów, formularzy i reakcji.
// Żeby zmienić emoji: podmień kod po prawej. Żeby wyłączyć podmianę jednego emoji: usuń jego linijkę w emojiSwap.
const tbEmoji = {
  // ✅ / ❌ - animowane TAK i NIE (te same co na panelu „czy legit”).
  tak: '<a:TAK:1554504948211785778>',
  nie: '<a:NIE:1554505001492021248>',
  bilet: '<:bilet:1562879421893968062>',
  boost: '<:boost:1563131206248435742>',
  like: '<:like:1572557659691942008>',
  dislike: '<:dislike:1572559366136004670>',
  informacja: '<:informacja:1572558451119226941>',
  kalendarz: '<:kalendarz:1572559454493343754>',
  kalkulator: '<:kalkulator:1572558388099809384>',
  karta: '<:karta:1572561150917345290>',
  klodka: '<:klodka:1572561074778017853>',
  klodkaZKluczem: '<:klodkazkluczem:1572558127042269315>',
  otwartaKlodka: '<:otwartaklodka:1572558181983453276>',
  klucz: '<:klucz:1572558061728440410>',
  banknot: '<:pienidze:1572561115651510272>',
  pieniadze: '<:pienidze:1562879026799054848>',
  lupa: '<:lupa:1572545955696222369>',
  ogloszenie: '<:ogloszenie:1572545834095083680>',
  ostrzezenie: '<:zagroenie:1572529172734148649>',
  wazne: '<:wazne:1563131171217342534>',
  powiadomienie: '<:powiadomienie:1572559238318923855>',
  prezent: '<:prezent:1563131532036669501>',
  konkurs: '<:konkurs:1572557950118002739>',
  wykres: '<:wykres:1562879059036217344>',
  regulamin: '<:regulamin:1563131665964998776>',
  notatki: '<:notatki:1572559285945245746>',
  kartka: '<:kartka:1572528692406779954>',
  zegar: '<:zegar:1562878783583948960>',
  strzalka: '<:strzalkawprawo:1562879594049044510>',
  dwieStrzalki: '<:dwiestrzalkiwprawo:1562879541993672764>',
  ustawienia: '<:ustawienia:1562879266314653847>',
  uzytkownik: '<:uzytkownik:1572560989218406512>',
  paczka: '<:paczka:1572559716842868746>',
  zakaz: '<:zakaz:1572560546102911027>',
  koszyk: '<:koszyk:1562879197406568478>',
  znizka: '<:znizka:1572559676241870849>',
  gwiazda: '<:gwiazda:1572558693306736720>',
  gwiazdki: '<:gwiazdki:1572561177467293756>',
  link: '<:link:1572546112789811271>',
  pinezka: '<:pinezka:1572528760463556688>',
  korona: '<:korona:1572557770622898227>',
  poczta: '<:poczta:1572557858866860083>',
  czat: '<:czat:1572561246014668900>',
  pytanie: '<:pytanie:1563131369645932635>',
  bot: '<:bot:1572559765224300624>',
  administracja: '<:administracja:1562879470027804682>',
  wspolpraca: '<:wspolpracarece:1562879098379042946>',
  serce: '<:serce:1563131028774850610>',
  puchar: '<:puchar:1562879338771390474>',
  piorun: '<:piorun:1572561288683589663>',
  folder: '<:folder:1572558900514000936>',
  komputer: '<:komputer:1572558015553470515>',
  laptop: '<:laptop:1572546160877637713>',
  telefon: '<:telefon:1562879505234919536>',
  diament: '<:diament:1572559406032359455>',
  wymiana: '<:wymiana:1562878955508203660>',
  ogien: '<:ogie:1572545583195881553>',
  kredka: '<:kredka:1572545399573581844>',
  paragon: '<:kartka:1563131255334375495>',
  profil: '<:profil:1572558510464573460>',
  email: '<:pocztav2:1572546048067371068>',
  zamiana: '<:exch:1572558951634043053>',
  otwartyFolder: '<:otwartyfolder:1572558740912209990>',
  miejsce1: '<:1_:1572560843311161415>',
  miejsce2: '<:2_:1572560722431582318>',
  miejsce3: '<:3_:1572560688507920434>',
  powitanie: '<:powitanie:1562879157073874944>',
};
// Które zwykłe emoji zamieniać na które własne.
const emojiSwap = {
  '✅': tbEmoji.tak,
  '✔️': tbEmoji.tak,
  '☑️': tbEmoji.tak,
  '❌': tbEmoji.nie,
  '✖️': tbEmoji.nie,
  '🎫': tbEmoji.bilet,
  '🎟️': tbEmoji.bilet,
  '🚀': tbEmoji.boost,
  '👍': tbEmoji.like,
  '👎': tbEmoji.dislike,
  'ℹ️': tbEmoji.informacja,
  '📅': tbEmoji.kalendarz,
  '📆': tbEmoji.kalendarz,
  '🗓️': tbEmoji.kalendarz,
  '🧮': tbEmoji.kalkulator,
  '💳': tbEmoji.karta,
  '🔒': tbEmoji.klodka,
  '🔐': tbEmoji.klodkaZKluczem,
  '🔓': tbEmoji.otwartaKlodka,
  '🔑': tbEmoji.klucz,
  '💵': tbEmoji.banknot,
  '💰': tbEmoji.pieniadze,
  '💸': tbEmoji.pieniadze,
  '🔍': tbEmoji.lupa,
  '🔎': tbEmoji.lupa,
  '📢': tbEmoji.ogloszenie,
  '📣': tbEmoji.ogloszenie,
  '⚠️': tbEmoji.ostrzezenie,
  '❗': tbEmoji.wazne,
  '🔔': tbEmoji.powiadomienie,
  '🎁': tbEmoji.prezent,
  '🎉': tbEmoji.konkurs,
  '📈': tbEmoji.wykres,
  '📊': tbEmoji.wykres,
  '📜': tbEmoji.regulamin,
  '📋': tbEmoji.regulamin,
  '📝': tbEmoji.notatki,
  '📄': tbEmoji.kartka,
  '⏱️': tbEmoji.zegar,
  '⏳': tbEmoji.zegar,
  '⌛': tbEmoji.zegar,
  '⏰': tbEmoji.zegar,
  '🕒': tbEmoji.zegar,
  '➡️': tbEmoji.strzalka,
  '▶️': tbEmoji.strzalka,
  '⚙️': tbEmoji.ustawienia,
  '👤': tbEmoji.uzytkownik,
  '👥': tbEmoji.uzytkownik,
  '📦': tbEmoji.paczka,
  '🚚': tbEmoji.paczka,
  '🚫': tbEmoji.zakaz,
  '⛔': tbEmoji.zakaz,
  '🛒': tbEmoji.koszyk,
  '🛍️': tbEmoji.koszyk,
  '🏷️': tbEmoji.znizka,
  '⭐': tbEmoji.gwiazda,
  '✨': tbEmoji.gwiazdki,
  '🔗': tbEmoji.link,
  '📌': tbEmoji.pinezka,
  '👑': tbEmoji.korona,
  '📩': tbEmoji.poczta,
  '✉️': tbEmoji.poczta,
  '📨': tbEmoji.poczta,
  '💬': tbEmoji.czat,
  '❓': tbEmoji.pytanie,
  '❔': tbEmoji.pytanie,
  '🤖': tbEmoji.bot,
  '🛡️': tbEmoji.administracja,
  '🤝': tbEmoji.wspolpraca,
  '💙': tbEmoji.serce,
  '🏆': tbEmoji.puchar,
  '⚡': tbEmoji.piorun,
  '📁': tbEmoji.folder,
  '🗂️': tbEmoji.folder,
  '🖥️': tbEmoji.komputer,
  '💻': tbEmoji.laptop,
  '📱': tbEmoji.telefon,
  '💎': tbEmoji.diament,
  '🔄': tbEmoji.wymiana,
  '🔁': tbEmoji.wymiana,
  '🔥': tbEmoji.ogien,
  '✏️': tbEmoji.kredka,
  '🧾': tbEmoji.paragon,
  '🆔': tbEmoji.profil,
  '📧': tbEmoji.email,
  '📬': tbEmoji.poczta,
  '🔀': tbEmoji.zamiana,
  '📂': tbEmoji.otwartyFolder,
  '🌐': tbEmoji.link,
  '🥇': tbEmoji.miejsce1,
  '🥈': tbEmoji.miejsce2,
  '🥉': tbEmoji.miejsce3,
  '👋': tbEmoji.powitanie,
  '⏩': tbEmoji.dwieStrzalki,
};

// Znacznik na początku linii: w kodzie piszemy „» ×”, a w wiadomości widać tę emotkę. Bez dostępu do niej zostaje „» ×”.
const rowMark = tbEmoji.dwieStrzalki;

// Emotki z folderu emotki/ (obok index.js). Bot przy starcie sam wgrywa je do swojej aplikacji (Developer Portal → Emojis),
// więc nie zajmują miejsc na serwerze i nie trzeba kopiować kodów. Nazwa pliku = nazwa z listy, np. plus.png.
// Żeby zmienić obrazek: podmień plik, usuń starą emotkę w Developer Portal → Emojis i zrób Restart.
const botEmotes = {
  plus: ['➕'],
  minus: ['➖'],
  paleta: ['🎨'],
  zarowka: ['💡'],
  kosz: ['🗑️'],
  strzalkawlewo: ['⬅️', '↩️'],
  dom: ['🏠'],
  swiat: ['🌍'],
  antena: ['📡'],
  flaga: ['🏳️'],
  spi: ['💤'],
  aktywny: ['🟢'],
  czeka: ['🟡'],
  wylaczony: ['🔴'],
  nieznany: ['⚪'],
  nodejs: ['🟩'],
  python: ['🐍'],
  java: ['☕'],
  puzzle: ['🧩'],
  obrazek: ['🖼️'],
  mlotek: ['🔨'],
  moneta: ['🪙'],
  glosnik: ['🔊'],
  buzka: ['😀'],
  narzedzia: ['🛠️'],
  kluczfrancuski: ['🔧'],
  budowa: ['🏗️'],
  maski: ['🎭'],
  drzwi: ['🚪'],
  licznik: ['🔢'],
  oczy: ['👀'],
  smutek: ['😢'],
  fioletoweserce: ['💜'],
};

const cryptoCoins = {
  ltc: { label: 'LTC', network: 'Litecoin', emoji: payEmoji.ltc, chain: 'ltc', decimals: 8, shown: 8, step: 0.00001, gecko: 'litecoin', rep: 'ltc' },
  eth: { label: 'ETH', network: 'Ethereum', emoji: payEmoji.eth, chain: 'eth', decimals: 18, shown: 8, step: 0.00001, gecko: 'ethereum', rep: 'eth' },
  usdc_eth: {
    label: 'USDC',
    network: 'Ethereum (ERC-20)',
    emoji: payEmoji.usdc,
    chain: 'eth',
    token: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    decimals: 6,
    shown: 6,
    step: 0.01,
    gecko: 'usd-coin',
    rep: 'usdc',
  },
  sol: { label: 'SOL', network: 'Solana', emoji: payEmoji.sol, chain: 'sol', decimals: 9, shown: 8, step: 0.00001, gecko: 'solana', rep: 'sol' },
  usdc_sol: {
    label: 'USDC',
    network: 'Solana',
    emoji: payEmoji.usdc,
    chain: 'sol',
    token: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    decimals: 6,
    shown: 6,
    step: 0.01,
    gecko: 'usd-coin',
    rep: 'usdc',
  },
};

// Metody płatności przy zakupie hostingu. Krypto działa automatycznie i ręcznie, reszta tylko ręcznie.
// BLIK: numer telefonu podaje właściciel w tickecie (za każdym razem może być inny). Krypto: adres z config.json → hosting.wallets.
const hostingPayments = {
  ltc: { label: 'LTC (Litecoin)', emoji: payEmoji.ltc },
  eth: { label: 'ETH (Ethereum)', emoji: payEmoji.eth },
  usdc_eth: { label: 'USDC (sieć Ethereum)', emoji: payEmoji.usdc },
  sol: { label: 'SOL (Solana)', emoji: payEmoji.sol },
  usdc_sol: { label: 'USDC (sieć Solana)', emoji: payEmoji.usdc },
  blik: { label: 'BLIK', emoji: payEmoji.blik, rep: 'blik' },
};

const hostingTimes = {
  payMinutes: 30, // czas na wpłatę krypto
  confirmations: 2, // potwierdzenia LTC i ETH (Solana: status „finalized”)
  remindDays: [3, 1], // przypomnienia w DM przed końcem
  deleteNoticeDays: 7, // po tylu dniach blokady bot powiadamia admina, że serwer można usunąć
};

// Kategorie ticketów (maks. 25). "fields" to pola formularza (maks. 5).
const ticketTypes = {
  bot: {
    label: 'Bot discord',
    emoji: '💻',
    description: 'Kliknij, aby zamówić bota discord.',
    order: true,
    fields: [
      { id: 'desc', label: 'Opisz bota', style: 'long', placeholder: 'Tickety, weryfikacja, konkursy, ekonomia…' },
      { id: 'budget', label: 'Budżet (PLN)', placeholder: 'np. 50' },
      { id: 'deadline', label: 'Na kiedy?', placeholder: 'np. do piątku / bez pośpiechu', required: false },
      // „Inna” → przed utworzeniem ticketu klient wpisuje swoją metodę w osobnym okienku.
      { id: 'payment', label: 'Płatność', select: 'orderPayments' },
    ],
  },
  hosting: {
    label: 'Hosting bota discord',
    emoji: '🖥️',
    description: 'Kliknij, aby zakupić hosting bota.',
    order: true,
    // Formularz zakupu hostingu: automatyczny (krypto) albo ręczny (ticket, czekasz na właściciela).
    fields: [
      { id: 'lang', label: 'Język bota', select: Object.entries(hostingLanguages).map(([id, l]) => [`${l.emoji} ${l.label}`, id]) },
      { id: 'period', label: 'Okres hostingu', select: hostingPlans.map(([name, price, id]) => [`${name} - ${price}`, id]) },
      {
        id: 'mode',
        label: 'Sposób zakupu',
        select: [
          ['Automatyczny - krypto, serwer od razu', 'auto', tbEmoji.piorun],
          ['Ręczny - czekasz na właściciela', 'manual', tbEmoji.zegar],
        ],
      },
      { id: 'payment', label: 'Płatność', select: Object.entries(hostingPayments).map(([id, p]) => [p.label, id, p.emoji]) },
      // Nazwę serwera klient ustawia po zakupie: „✏️ Zmień nazwę” w DM i w /moj-hosting.
      { id: 'email', label: 'E-mail (login do panelu hostingu)', placeholder: 'np. jan.kowalski@gmail.com' },
    ],
  },
  question: {
    label: 'Pytanie',
    emoji: '❓',
    description: 'Kliknij, aby zadać nam pytanie.',
    fields: [{ id: 'question', label: 'Twoje pytanie', style: 'long' }],
  },
  partner: {
    label: 'Współpraca',
    emoji: '🤝',
    description: 'Kliknij, aby zaproponować współpracę.',
    fields: [
      { id: 'server', label: 'Link do serwera / strony', required: false },
      { id: 'offer', label: 'Twoja propozycja', style: 'long' },
    ],
  },
};

// Regulamin: sekcje wybierane z menu. Zamiast „§” sekcje nazywają się „Rozdział 1”, a punkty „1.1”.
const rulesSectionWord = 'Rozdział';
const rules = [
  {
    title: 'Postanowienia ogólne',
    emoji: tbEmoji.regulamin,
    points: [
      `Dołączenie do ${brand.invite ? `[serwera ${brand.name}](${brand.invite})` : `serwera **${brand.name}**`} i korzystanie z niego oznacza pełną akceptację niniejszego regulaminu.`,
      'Każdy użytkownik ma obowiązek zachowywać kulturę osobistą i szacunek wobec innych - w szczególności wobec klientów i właścicieli serwera.',
      'Handel między użytkownikami w jakiejkolwiek formie jest **zakazany**. Złamanie zakazu grozi wyciszeniem lub stałą blokadą konta.',
      'Reklamowanie i promowanie czegokolwiek bez wcześniejszej zgody administracji jest surowo zabronione.',
      'Zabronione jest używanie botów spamujących, exploitów i innych sposobów automatyzacji lub obchodzenia zabezpieczeń serwera.',
      'Zakazane jest udostępnianie treści naruszających prawa autorskie, patenty lub inną własność intelektualną.',
      'Administracja może moderować treści na serwerze, w szczególności:\n- usuwać wiadomości nieodpowiednie, niezgodne z regulaminem lub naruszające prawa innych,\n- blokować osoby, które zakłócają działanie serwera lub działają wbrew jego celowi.',
      'Korzystając z serwera, zgadzasz się na stosowanie narzędzi moderacji oraz przetwarzanie niezbędnych danych w celu zapewnienia bezpieczeństwa - zgodnie z zasadami Discorda i obowiązującym prawem (w tym RODO).',
      `Błędy techniczne i inne problemy zgłaszaj administracji - dzięki temu ${brand.invite ? `[serwer](${brand.invite})` : 'serwer'} działa sprawnie dla wszystkich.`,
      'W sporach między użytkownikami administracja może pełnić rolę mediatora, ale nie odpowiada za nieporozumienia poza serwerem.',
      'Właściciele serwera wykonują swoje obowiązki neutralnie i profesjonalnie.',
      'Serwer nie odpowiada za straty finansowe wynikające z działań użytkowników, ich błędnych decyzji lub niewłaściwego korzystania z usług.',
      'Po __zrealizowanym zamówieniu__ klient może wystawić rzetelną opinię o realizacji, jej czasie i przebiegu. Opinie niezgodne z prawdą są usuwane.',
      'Zniesławianie, publiczne oczernianie, szerzenie dezinformacji lub inne działania szkodzące dobremu imieniu serwera, jego usług lub twórców (publicznie lub prywatnie) to **rażące naruszenie regulaminu**. Skutkuje natychmiastowym zakończeniem wszystkich usług (w tym usunięciem i zablokowaniem bota) oraz stałą blokadą konta - bez zwrotu wpłaconych środków.',
      'Administracja może zmienić regulamin w każdej chwili. Zmiany obowiązują od momentu publikacji, dlatego warto regularnie do niego zaglądać.',
    ],
  },
  {
    title: 'Polityka zwrotów',
    emoji: '💸',
    sections: [
      {
        title: 'Boty Discord na zamówienie',
        points: [
          'Zwrot przysługuje **tylko wtedy**, gdy nie wykonamy zamówionego bota w ustalonym lub maksymalnym terminie, zgodnie z zaakceptowanymi wymaganiami.',
          'Składając zamówienie, akceptujesz specyfikację projektu oraz niniejszą politykę zwrotów.',
          'W pozostałych sytuacjach zwrot nie przysługuje, m.in. gdy:\n- bot działa zgodnie z zaakceptowaną specyfikacją, ale jego funkcje Ci nie odpowiadają,\n- nie wiesz, jak obsługiwać bota,\n- zmienisz zdanie lub zrezygnujesz po rozpoczęciu prac.',
        ],
      },
      {
        title: 'Hosting',
        points: [
          'Za hosting zwrot przysługuje **wyłącznie**, gdy:\n- opłacona usługa nie ruszyła w ciągu **48 godzin** z naszej winy,\n- usługa była niedostępna dłużej niż **72 godziny** z przyczyn leżących po naszej stronie.',
          'Problemy z winy użytkownika (np. zła konfiguracja, niewłaściwe użytkowanie, blokady IP) nie są podstawą do zwrotu.',
          'Hosting służy **wyłącznie** do utrzymania bota Discord:\n- zakazane jest m.in. kopanie kryptowalut, przechowywanie dużych plików, ataki sieciowe i procesy nadmiernie obciążające serwer,\n- w razie nadużyć założyciele mogą **natychmiast zablokować usługę i zakończyć współpracę bez zwrotu opłat.**',
          'Zwrot nie przysługuje, gdy współpraca zostanie przerwana z winy użytkownika, w tym za złamanie regulaminu (zwłaszcza punktu `1.14`).',
        ],
      },
      {
        title: 'Postanowienia końcowe',
        points: [
          'Płatności za nasze usługi są **bezzwrotne**, poza wyjątkami opisanymi wyżej.',
          'Masz problem z usługą? Zanim poprosisz o zwrot, napisz do nas w tickecie - postaramy się rozwiązać go jak najszybciej.',
          'Prośbę o zwrot zgłaszasz na piśmie (w tickecie) z dokładnym uzasadnieniem, najpóźniej **7 dni** od sytuacji, która ją uzasadnia.',
          'Ostateczną decyzję o zwrocie podejmują założyciele i **nie podlega ona negocjacjom**.',
        ],
      },
    ],
  },
  {
    title: 'Polityka zamówień',
    emoji: '🛒',
    sections: [
      {
        title: 'Składanie zamówień',
        points: [
          'Zamówienie składasz przez ticket, podając opis wymagań (funkcje, integracje) oraz informacje o hostingu (okres, nazwa, forma płatności).',
          'Każde zamówienie wyceniamy indywidualnie - dostajesz plan z listą funkcji, ceną i szacowanym terminem.',
          'Zamówienie trafia do realizacji dopiero po **pełnej płatności z góry**.',
          'Bot działa na jednym, wybranym serwerze. Przeniesienie go na inny serwer kosztuje **5 zł**.',
        ],
      },
      {
        title: 'Realizacja zamówienia',
        points: [
          'Prace zaczynamy od razu po otrzymaniu płatności i potwierdzeniu specyfikacji przez klienta.',
          'Maksymalny czas realizacji to **14 dni kalendarzowych**.',
          'Termin może się wydłużyć:\n- w szczególnych sytuacjach (np. zmiany w API Discorda, problemy techniczne) - poinformujemy Cię o nowej dacie i ewentualnej rekompensacie,\n- w okresie świąt i ogłoszonych przerw,\n- gdy klient opóźnia przekazanie potrzebnych informacji.',
          'Po zakończeniu dostajesz gotowego bota oraz wsparcie techniczne.',
          '**Cena obejmuje przygotowanie i utrzymanie bota.** __Kod źródłowy (src) nie wchodzi w skład zamówienia.__',
          'Kod źródłowy można dokupić za **40% wartości zamówienia**:\n- założyciele mogą odmówić jego sprzedaży, jeśli istnieje ryzyko odsprzedaży, upublicznienia lub przekazania kodu innym,\n- zakup kodu to licencja niewyłączna - prawa autorskie majątkowe zostają przy autorze,\n- bez pisemnej zgody założyciela **nie wolno** kodu odsprzedawać, udostępniać ani sublicencjonować,\n- kod możesz dowolnie modyfikować na własne potrzeby.',
        ],
      },
      {
        title: 'Poprawki i wsparcie techniczne',
        points: [
          'Przez **14 dni** od oddania bota masz prawo do drobnych poprawek zgodnych z pierwotną specyfikacją.',
          'Zmiany wykraczające poza specyfikację traktujemy jako nowe zamówienie.',
          'Zapewniamy pełne wsparcie techniczne, aby bot działał sprawnie.',
        ],
      },
      {
        title: 'Anulowanie zamówienia',
        points: [
          'Opłacone zamówienie jest wiążące i **nie można go anulować**.',
          'Gdy klient nie współpracuje (np. nie dostarcza materiałów na czas, nie nada bota uprawnień na serwerze), możemy wstrzymać realizację do czasu uzupełnienia braków - bez zwrotu płatności.',
          'Brak kontaktu ze strony klienta przez **30 dni** oznacza anulowanie zamówienia.',
          'Możemy odmówić realizacji, jeśli klient łamie regulamin Discorda. Kwestie finansowe rozstrzygamy wtedy indywidualnie.',
        ],
      },
    ],
  },
  {
    title: 'Polityka płatności',
    emoji: '💳',
    sections: [
      {
        title: 'Metody płatności',
        points: [
          'Płatności przyjmujemy **wyłącznie na naszym Discordzie** (w tickecie). Dostępne metody:\n- BLIK,\n- PayPal,\n- kryptowaluty: Litecoin (LTC), Bitcoin (BTC), Ethereum (ETH), USDT,\n- PaySafeCard (kod) - *bez prowizji od kwoty*.',
        ],
      },
      {
        title: 'BLIK',
        points: ['Płatność BLIK wykonujesz opcją **„BLIK - przelew na telefon”**, czyli szybkim przelewem na numer telefonu.'],
      },
      {
        title: 'PayPal',
        points: [
          'Płacisz wyłącznie opcją **Friends & Family (F&F)** i **bez żadnej notatki** w tytule.',
          'Płatność z notatką lub z innym błędem nie zostanie uznana, a zwrot za nią nie przysługuje.',
          'Klient odpowiada za wykonanie płatności zgodnie z instrukcją - błędy mogą opóźnić realizację zamówienia.',
        ],
      },
      {
        title: 'Kryptowaluty',
        points: [
          'Przyjmujemy **Litecoin (LTC), Bitcoin (BTC), Ethereum (ETH) i USDT**. Adres portfela i sieć podajemy w tickecie.',
          'Płatności w kryptowalutach realizujemy zgodnie z zasadami bezpieczeństwa transakcji kryptowalutowych.',
          'Transakcje krypto są **nieodwracalne** - klient w pełni odpowiada za poprawność płatności (adres, kwota, sieć).',
        ],
      },
      {
        title: 'Bezpieczeństwo płatności',
        points: ['Płatności przechodzą przez bezpieczne systemy, które chronią dane osobowe i finansowe użytkowników.'],
      },
    ],
  },
];

// Metody płatności w formularzu „Zrealizowane” (maks. 25). Emoji może być własne: '<:ltc:123…>'.
const payments = {
  blik: { label: 'BLIK', emoji: payEmoji.blik },
  kodblik: { label: 'KOD BLIK', emoji: payEmoji.kodblik },
  ltc: { label: 'LTC', emoji: payEmoji.ltc },
  btc: { label: 'BTC', emoji: payEmoji.btc },
  eth: { label: 'ETH', emoji: payEmoji.eth },
  usdt: { label: 'USDT', emoji: payEmoji.usdt },
  paypal: { label: 'PayPal', emoji: payEmoji.paypal },
  psc: { label: 'PSC', emoji: payEmoji.psc },
  sol: { label: 'SOL', emoji: payEmoji.sol },
  usdc: { label: 'USDC', emoji: payEmoji.usdc },
};
/**
 * Emoji do menu wyboru: Discord nie pokazuje własnych emoji wpisanych w tekst opcji,
 * więc idą osobno jako { id, name } (zwykłe emoji jako { name }).
 */
function selectEmoji(emoji) {
  if (!emoji) return undefined;
  const m = /^<(a?):(\w+):(\d+)>$/.exec(emoji);
  return m ? { id: m[3], name: m[2], animated: Boolean(m[1]) } : { name: emoji };
}
/** Opcja menu z [nazwa, wartość, emoji?]. */
const selectOption = ([label, value, emoji]) => ({ label, value, ...(emoji ? { emoji: selectEmoji(emoji) } : {}) });
const paymentName = (key) => (payments[key] ? `${payments[key].emoji} ${payments[key].label}` : key);
/** Płatność w zamówieniu bota: wszystkie z listy + „Inna” (klient wpisuje ją sam). */
const OTHER_PAYMENT = 'inne';
const orderPaymentOptions = () => [...Object.entries(payments).map(([id, p]) => [p.label, id, p.emoji]), ['Inna - wpiszesz ją za chwilę', OTHER_PAYMENT, tbEmoji.kredka]];
/** Opcje pola wyboru (lista albo nazwa listy liczonej później, np. 'orderPayments'). */
const selectOptions = (f) => (f.select === 'orderPayments' ? orderPaymentOptions() : f.select);
/** Płatność z formularza do pokazania: wybrana z listy albo wpisana przez klienta. */
const formPaymentLabel = (form) => (form.payment === OTHER_PAYMENT ? `✏️ ${form.paymentOther ?? 'inna'}` : paymentName(form.payment));

// Panel „Jak napisać legit checka?” na kanale legit checków: wzór i przykład.
const vouchFormat = '+rep @sprzedawca nazwa produktu cena PLN płatność';
const vouchExample = '+rep @dymiarz Bot pod exch 100.00 PLN BLIK';

// Oceny w opiniach.
const reviewCriteria = [
  { id: 'quality', label: 'Jakość bota', emoji: '🤖' },
  { id: 'time', label: 'Czas realizacji', emoji: '⏱️' },
  { id: 'service', label: 'Obsługa klienta', emoji: '💬' },
];
const reviewProducts = {
  bot: { label: 'Bot discord', emoji: '💻' },
  hosting: { label: 'Hosting bota', emoji: '🖥️' },
  other: { label: 'Inna usługa', emoji: '📦' },
};
// Jak często jedna osoba może dodać opinię (minuty).
const reviewCooldownMinutes = 60;

// Sklep z ekranem laptopa (/panel typ:sklep) - zakładka „Boty na zamówienie” (maks. 6 pozycji).
// [nazwa, cena, opis, emoji, paczka?]. Cena np. 'od 30 zł', a null = „Wycena w tickecie”. Z paczką cena bierze się z panelu admina.
const shopBots = [
  ['Bot pod exchange', null, 'Wymiana walut i krypto: kursy, kalkulator, tickety wymiany i legit checki.', '🔄', 'exchange'],
  ['Bot pod shopa', null, 'Sklep na Discordzie: produkty, cennik, zamówienia w ticketach i płatności.', '🛒', 'mcshop'],
  ['Własny bot', null, 'Masz inny pomysł? Opisz go, a zrobimy bota dokładnie pod Twój serwer.', '🤖'],
]

// „Czy legit?”: emoji reakcji. Własne emoji z serwera, na którym jest bot (animowane: '<a:nazwa:id>').
// Gdy bot nie może ich użyć, dodaje zwykłe ✅ / ❌ - obie wersje są liczone tak samo.
const legitEmojis = {
  yes: '<a:TAK:1554504948211785778>', // zielone TAK
  no: '<a:NIE:1554505001492021248>', // czerwone NIE
};

// „Czy legit?”: reakcja NIE jest zawsze usuwana, a autor dostaje przerwę (dni, 0 = bez przerwy, maks. 28).
// Staff i admini nie dostają przerwy (Discord i tak nie pozwala wyciszyć właściciela ani administratorów).
const legitTimeoutDays = 7;
// Konto młodsze niż tyle dni liczy się jako fałszywe zaproszenie.
const fakeAccountDays = 7;
// Nazwy kanałów z licznikiem ({n} = liczba). Aktualizowane co 10 minut (limit Discorda).
const counterNames = {
  legit: '🤔┃czy-legit→{n}',
  legitCheck: '✅┃legit-check→{n}',
  reviews: '⭐┃opinie→{n}',
};

// Układ serwera tworzony przez /generuj.
// mode: 'readonly' = tylko czytanie (piszą Administracja i Admin), 'reactions' = bez pisania, z reakcjami,
//       'open' = wszyscy piszą, 'voice' = kanał głosowy.
// counter: nazwa z licznikiem z counterNames. panel: panel wysyłany na kanał. setting: pole w /setup.
// gate: widoczne od razu po wejściu. Reszta publicznych kanałów jest widoczna dopiero po akceptacji regulaminu (rola ✅ Zweryfikowany).
const serverLayout = {
  categoryName: (emoji, name) => `━━ ${emoji} ${name} ━━`,
  channelName: (emoji, name) => `${emoji}┃${name}`,
  roles: {
    admin: { name: '👑 Administracja', color: 0xe74c3c, hoist: true, permissions: [PermissionFlagsBits.Administrator] },
    staff: { name: '🛡️ Admin', color: 0x3498db, hoist: true, permissions: [] },
    client: { name: '💎 Klient', color: 0x9b59b6, hoist: true, permissions: [] },
    verified: { name: '✅ Zweryfikowany', color: 0x2ecc71, hoist: false, permissions: [] },
  },
  categories: [
    {
      emoji: '👋',
      name: 'WITAMY',
      gate: true, // widoczne od razu (przed akceptacją regulaminu)
      channels: [
        { emoji: '👋', name: 'witamy', mode: 'readonly', setting: 'welcomeChannelId' },
        { emoji: '📩', name: 'zaproszenia', mode: 'readonly', setting: 'invitesChannelId' },
      ],
    },
    {
      emoji: '📌',
      name: 'WAŻNE',
      channels: [
        { emoji: '📜', name: 'regulamin', mode: 'readonly', panel: 'regulamin', gate: true },
        { emoji: '📢', name: 'ogłoszenia', mode: 'readonly' },
        { emoji: '💰', name: 'cennik', mode: 'readonly', panel: 'cennik' },
        { emoji: '🎉', name: 'konkursy', mode: 'readonly' },
        { emoji: '🚀', name: 'boosty', mode: 'readonly', setting: 'boostChannelId' },
      ],
    },
    {
      emoji: '🤝',
      name: 'ZAUFANIE',
      channels: [
        { counter: 'legitCheck', mode: 'open', setting: 'lcChannelId', panel: 'vouch' },
        { counter: 'reviews', mode: 'readonly', panel: 'opinie', setting: 'reviewChannelId' },
        { counter: 'legit', mode: 'reactions', panel: 'legit' },
      ],
    },
    { emoji: '🎫', name: 'TICKETY', channels: [{ emoji: '🎫', name: 'tickety', mode: 'readonly', panel: 'tickety' }] },
    {
      emoji: '💬',
      name: 'SPOŁECZNOŚĆ',
      channels: [
        { emoji: '💬', name: 'czat', mode: 'open' },
        { emoji: '📸', name: 'media', mode: 'open' },
        { emoji: '🤖', name: 'komendy', mode: 'open' },
      ],
    },
    {
      emoji: '🔊',
      name: 'GŁOSOWE',
      channels: [
        { emoji: '🔊', name: 'rozmowy', mode: 'voice' },
        { emoji: '🎵', name: 'muzyka', mode: 'voice' },
      ],
    },
    // Tu bot tworzy kanały ticketów - każdy rodzaj w swojej kategorii, widoczne tylko dla Administracji i Adminów (+ autora ticketu).
    { emoji: '💻', name: 'ZAMÓWIENIA BOTÓW', private: true, ticketType: 'bot', channels: [] },
    { emoji: '🖥️', name: 'ZAMÓWIENIA HOSTINGU', private: true, ticketType: 'hosting', channels: [] },
    { emoji: '❓', name: 'PYTANIA', private: true, ticketType: 'question', channels: [] },
    { emoji: '🤝', name: 'WSPÓŁPRACA', private: true, ticketType: 'partner', channels: [] },
    {
      emoji: '🛡️',
      name: 'ADMINISTRACJA',
      private: true,
      channels: [
        { emoji: '💻', name: 'logi-boty', mode: 'open', ticketLog: 'bot' },
        { emoji: '🖥️', name: 'logi-hosting', mode: 'open', ticketLog: 'hosting' },
        { emoji: '🧾', name: 'logi-zakupy', mode: 'open', setting: 'purchaseLogChannelId' },
        { emoji: '❓', name: 'logi-pytania', mode: 'open', ticketLog: 'question' },
        { emoji: '🤝', name: 'logi-współpraca', mode: 'open', ticketLog: 'partner' },
        { emoji: '💬', name: 'admin-czat', mode: 'open', report: true },
      ],
    },
    // Logi serwera - każdy rodzaj na swoim kanale (te same, co /setup logi-utworz).
    {
      emoji: '📜',
      name: 'LOGI',
      private: true,
      channels: [
        { emoji: '💬', name: 'logi-wiadomości', mode: 'open', serverLog: 'wiadomosci' },
        { emoji: '🚪', name: 'logi-wejścia', mode: 'open', serverLog: 'wejscia' },
        { emoji: '👤', name: 'logi-członkowie', mode: 'open', serverLog: 'czlonkowie' },
        { emoji: '🔨', name: 'logi-moderacja', mode: 'open', serverLog: 'moderacja' },
        { emoji: '⚙️', name: 'logi-serwer', mode: 'open', serverLog: 'serwer' },
        { emoji: '🔊', name: 'logi-głosowe', mode: 'open', serverLog: 'glosowe' },
      ],
    },
  ],
};

// ═══ BAZA DANYCH (folder data/) ════════════════════════════════════════
// Każdy serwer Discord ma swój folder data/<ID serwera>/, a w nim osobne pliki według tematu:
//   ustawienia.json, tickety.json, opinie.json, konkursy.json, zaproszenia.json,
//   statystyki.json, panele.json, hosting.json.
// Nie edytuj ich, gdy bot działa - przy następnym zapisie bot nadpisze zmiany (najpierw Stop, potem edycja, potem Start).

let dataDir = process.env.TANIEBOTY_DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), 'data');
const dataFiles = {
  'ustawienia.json': ['settings'],
  'tickety.json': ['tickets', 'counter'],
  'opinie.json': ['reviews'],
  'konkursy.json': ['giveaways'],
  'zaproszenia.json': ['invites', 'joins'],
  'statystyki.json': ['stats', 'legitVotes'],
  'panele.json': ['panels'],
  'hosting.json': ['hosting'],
  'klienci.json': ['licenses', 'vouchers', 'moveKeys', 'sales'],
};
const OTHER_FILE = 'inne.json';
const fileOfKey = (key) => Object.keys(dataFiles).find((f) => dataFiles[f].includes(key)) ?? OTHER_FILE;
// ID serwera Discord to same cyfry - inne foldery (np. kopie zapasowe) pomijamy.
const isGuildFolder = (name) => /^\d{5,}$/.test(name);

// Zapis najpierw do pliku .tmp, wymuszony na dysk (fsync), dopiero potem podmiana - nagłe wyłączenie serwera nie zostawi połowy pliku.
function writeText(file, content) {
  const fd = openSync(`${file}.tmp`, 'w');
  try {
    writeFileSync(fd, content);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(`${file}.tmp`, file);
}

/** Czyta plik bazy. Pusty, ucięty albo z inną zawartością niż obiekt = błąd. */
function readJsonObject(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('zła zawartość pliku');
  return data;
}

// Kopie zapasowe: data/kopie/<data i godzina UTC>/<ID serwera>/*.json. Co 6 godzin, ostatnie 28 (7 dni).
const backupRules = { everyHours: 6, keep: 28 };
const backupRoot = () => join(dataDir, 'kopie');
const isBackupFolder = (name) => /^\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d$/.test(name);
/** Nazwy kopii, od najnowszej. */
const listBackups = () => (existsSync(backupRoot()) ? readdirSync(backupRoot()).filter(isBackupFolder).sort().reverse() : []);
const backupTime = (name) => Date.parse(`${name.slice(0, 10)}T${name.slice(11).replace(/-/g, ':')}Z`);

/** Uszkodzone pliki znalezione przy starcie: { guildId, file, from } (from = kopia, z której plik wrócił, albo null). */
let dbProblems = [];

/** Uszkodzony plik odkładamy obok (nic nie ginie) i bierzemy najnowszą dobrą kopię. */
function recoverFile(guildId, file, err) {
  const path = join(dataDir, guildId, file);
  const broken = `${path}.uszkodzony-${Date.now()}`;
  renameSync(path, broken);
  for (const name of listBackups()) {
    const copy = join(backupRoot(), name, guildId, file);
    try {
      const data = readJsonObject(copy);
      copyFileSync(copy, path);
      dbProblems.push({ guildId, file, from: name });
      console.error(`⚠️ Baza: plik ${guildId}/${file} był uszkodzony (${err.message}). Przywrócono kopię z ${name} (UTC). Uszkodzony plik: ${broken}`);
      return data;
    } catch {
      // brak tego pliku w kopii albo kopia też zła - próbujemy starszą
    }
  }
  dbProblems.push({ guildId, file, from: null });
  console.error(`❌ Baza: plik ${guildId}/${file} jest uszkodzony (${err.message}) i nie ma jego kopii. Bot startuje bez tych danych. Uszkodzony plik: ${broken}`);
  return {};
}

/** Kopia całej bazy, jeśli ostatnia jest starsza niż everyHours (restarty nie wypychają starych kopii). Zwraca nazwę albo null. */
function backupStore(now = Date.now()) {
  const guilds = Object.keys(store.guilds).filter(isGuildFolder);
  const [latest] = listBackups();
  if (!guilds.length || (latest && now - backupTime(latest) < backupRules.everyHours * 3600_000)) return null;
  flush();
  const name = new Date(now).toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-');
  // Najpierw folder tymczasowy, na końcu właściwa nazwa - przerwana kopia nie udaje pełnej.
  const tmp = join(backupRoot(), 'w-trakcie');
  rmSync(tmp, { recursive: true, force: true });
  for (const guildId of guilds) {
    mkdirSync(join(tmp, guildId), { recursive: true });
    for (const file of readdirSync(join(dataDir, guildId))) {
      if (file.endsWith('.json')) copyFileSync(join(dataDir, guildId, file), join(tmp, guildId, file));
    }
  }
  // Boty weryfikacji: same zaszyfrowane dane. Klucz (klucz-weryfikacji.json) celowo nie trafia do kopii.
  flushVerify();
  if (existsSync(verifyDir())) {
    mkdirSync(join(tmp, VERIFY_FOLDER), { recursive: true });
    for (const file of readdirSync(verifyDir())) if (file.endsWith('.json')) copyFileSync(join(verifyDir(), file), join(tmp, VERIFY_FOLDER, file));
  }
  renameSync(tmp, join(backupRoot(), name));
  for (const old of listBackups().slice(backupRules.keep)) rmSync(join(backupRoot(), old), { recursive: true, force: true });
  return name;
}

function backupLoop() {
  const run = () => {
    try {
      const name = backupStore();
      if (name) console.log(`🗄️ Kopia zapasowa bazy: data/kopie/${name} (kopii: ${listBackups().length})`);
    } catch (err) {
      console.error(`⚠️ Kopia zapasowa bazy nie powiodła się: ${err.message}`);
    }
  };
  run();
  setInterval(run, 30 * 60_000);
}

/** Wczytuje bazę. Stary plik data/db.json (sprzed podziału) jest przenoszony do nowych plików i zostaje jako db.json.stary. */
function loadStore() {
  const loaded = { guilds: {} };
  if (existsSync(dataDir)) {
    for (const entry of readdirSync(dataDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || !isGuildFolder(entry.name)) continue;
      const g = {};
      for (const file of readdirSync(join(dataDir, entry.name))) {
        if (!file.endsWith('.json')) continue;
        let data;
        try {
          data = readJsonObject(join(dataDir, entry.name, file));
        } catch (err) {
          // Błąd odczytu z dysku (uprawnienia itp.) to nie uszkodzona treść - wtedy nic nie ruszamy.
          if (err.code) throw err;
          data = recoverFile(entry.name, file, err);
        }
        Object.assign(g, data);
      }
      loaded.guilds[entry.name] = g;
    }
  }
  const legacy = join(dataDir, 'db.json');
  if (!Object.keys(loaded.guilds).length && existsSync(legacy)) {
    const old = JSON.parse(readFileSync(legacy, 'utf8'));
    store = { guilds: old.guilds ?? {} };
    flush();
    renameSync(legacy, `${legacy}.stary`);
    console.log('🗄️ Baza przeniesiona z data/db.json do osobnych plików w data/<ID serwera>/ (stary plik: data/db.json.stary)');
    return store;
  }
  return loaded;
}

// saveTimer musi istnieć przed loadStore() - przeniesienie starego db.json od razu zapisuje pliki (flush).
let saveTimer = null;
let store = { guilds: {} };
/** Ostatnio zapisana treść plików - na dysk idą tylko te, które się zmieniły. */
const writtenFiles = new Map();
store = loadStore();
// Tylko do testu startu (node index.js --tylko-baza): wczytaj/przenieś bazę i zakończ.
if (process.argv.includes('--tylko-baza')) {
  console.log(`BAZA OK: ${Object.keys(store.guilds).length} serwer(ów)`);
  process.exit(0);
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}
function flush() {
  clearTimeout(saveTimer);
  for (const [guildId, g] of Object.entries(store.guilds)) {
    if (!isGuildFolder(guildId)) continue;
    const dir = join(dataDir, guildId);
    mkdirSync(dir, { recursive: true });
    const files = {};
    for (const [key, value] of Object.entries(g)) (files[fileOfKey(key)] ??= {})[key] = value;
    for (const [file, data] of Object.entries(files)) {
      const path = join(dir, file);
      const content = JSON.stringify(data, null, 2);
      if (writtenFiles.get(path) === content && existsSync(path)) continue;
      writeText(path, content);
      writtenFiles.set(path, content);
    }
  }
}

function guild(id) {
  const g = (store.guilds[id] ??= {});
  g.settings ??= {};
  g.settings.banners ??= {};
  g.settings.maxOpen ??= 1;
  g.counter ??= 0;
  g.tickets ??= {};
  g.reviews ??= [];
  g.giveaways ??= {};
  g.panels ??= {};
  g.stats ??= { opened: 0, closed: 0 };
  g.stats.done ??= 0;
  g.stats.lc ??= 0;
  g.invites ??= {};
  g.settings.ticketCategories ??= {};
  g.settings.ticketLogs ??= {};
  g.settings.serverLogs ??= {};
  g.joins ??= {};
  g.hosting ??= {};
  g.hosting.orders ??= {};
  g.hosting.servers ??= {};
  g.hosting.usedTx ??= [];
  g.hosting.unknownTx ??= [];
  g.licenses ??= {};
  g.vouchers ??= {};
  g.moveKeys ??= {};
  g.sales ??= {};
  return g;
}

function updateGuild(id, fn) {
  const g = guild(id);
  fn(g);
  save();
  return g;
}

/** Kategoria i kanał logów dla rodzaju ticketu (ustawienie dla rodzaju, a gdy go brak - ogólne z /setup). */
const ticketCategoryFor = (settings, type) => settings.ticketCategories?.[type] ?? settings.categoryId ?? null;
const ticketLogFor = (settings, type) => settings.ticketLogs?.[type] ?? settings.logChannelId ?? null;

const getTicket = (guildId, channelId) => guild(guildId).tickets[channelId] ?? null;
const openTicketsOf = (guildId, userId) => Object.values(guild(guildId).tickets).filter((t) => t.userId === userId && !t.closedAt);

// ═══ STAN BOTA ═════════════════════════════════════════════════════════

// „Message Content Intent” (Developer Portal → Bot) pozwala sprawdzić, czy rep zaczyna się od „+rep”.
// Jeśli nie jest włączony, bot i tak wystartuje - wtedy rep musi tylko oznaczać sprzedawcę.
let messageContentOn = true;
// „Server Members Intent” jest potrzebny do powitań i zaproszeń.
let membersIntentOn = true;
let botClient;
let loopsStarted = false;

// ═══ STYL I POMOCNIKI ══════════════════════════════════════════════════

const V2 = MessageFlags.IsComponentsV2;
const V2_EPHEMERAL = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

const ts = (ms, fmt = 'R') => `<t:${Math.floor(ms / 1000)}:${fmt}>`;
const upper = (s) => s.toLocaleUpperCase('pl-PL');
const isUrl = (v) => /^https?:\/\/\S+$/.test(v);
const c = style.chevron;
const x = style.cross;

/** Tytuł w ramce: ## ```🤖 TanieBoty × TEKST```. Własne emoji stoi przed ramką (w kodzie się nie wyświetla). */
function title(text, emoji = brand.emoji) {
  const body = `${brand.name} ${x} ${upper(text)}`;
  return emoji.startsWith('<') ? `## ${emoji} \`\`\`${body}\`\`\`` : `## \`\`\`${emoji} ${body}\`\`\``;
}
/** Linia „» × Etykieta: wartość”. */
/** Dwukropek tylko wtedy, gdy etykieta nie kończy się już znakiem (np. „Na kiedy?” → bez „?:”). */
const withColon = (label) => (/[?:!]$/.test(String(label)) ? label : `${label}:`);
const row = (label, value) => `${c} ${x} **${withColon(label)}** ${value}`;
/** Punkt „» × tekst”. */
const point = (text) => `${c} ${x} ${text}`;
const stars = (n) => `${'⭐'.repeat(n)}${'✩'.repeat(5 - n)}`;
/** Bezpieczny blok kodu (usuwa ``` z tekstu użytkownika). */
const codeBlock = (text) => `\`\`\`\n${String(text).replace(/```/g, 'ˋˋˋ').slice(0, 1500)}\n\`\`\``;

const sep = (container, large = false) =>
  container.addSeparatorComponents((s) => s.setDivider(true).setSpacing(large ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small));
const text = (container, content) => container.addTextDisplayComponents((t) => t.setContent(content));
const footer = (container) => text(container, `-# ${brand.emoji} ${brand.name} ${brand.footerEmoji} • ${brand.tagline}`);

/** Nagłówek z miniaturką po prawej (jeśli jest obrazek). */
function header(container, content, thumbUrl) {
  if (thumbUrl) {
    container.addSectionComponents((s) => s.addTextDisplayComponents((t) => t.setContent(content)).setThumbnailAccessory((th) => th.setURL(thumbUrl)));
  } else {
    text(container, content);
  }
  return container;
}

function banner(container, url) {
  if (url) container.addMediaGalleryComponents((g) => g.addItems((i) => i.setURL(url)));
  return container;
}

// ─── Banery wbudowane ───────────────────────────────────────────────────
// Pliki z folderu grafiki/ (obok index.js) bot dołącza do wiadomości sam - bez linków, które mogą wygasnąć.
// Własny link z /panel baner:<link> ma pierwszeństwo, a baner:brak wyłącza baner danego panelu.
const bannerDir = join(dirname(fileURLToPath(import.meta.url)), 'grafiki');
const bannerFiles = {
  tickety: 'baner-tickety.jpg',
  regulamin: 'baner-regulamin.jpg',
  weryfikacja: 'baner-weryfikacja.jpg',
  weryfikacje: 'baner-weryfikacja.jpg',
  boty: 'baner-boty.jpg',
  klient: 'baner-panel-klienta.jpg',
  admin: 'baner-panel-admina.jpg',
  opinie: 'baner-opinie.jpg',
  legit: 'baner-czy-legit.jpg',
  cennik: 'baner-cennik.jpg',
  vouch: 'baner-legit-check.jpg',
  konkurs: 'baner-konkursy.jpg',
  witamy: 'baner-witamy.jpg',
  zaproszenia: 'baner-zaproszenia.jpg',
  boost: 'baner-boosty.jpg',
  // Ekran startowy sklepu - bot rysuje go sam przy starcie (sklep z ekranem laptopa).
  sklep: 'baner-sklep.png',
};
// JPG są kilka razy mniejsze od PNG, więc wiadomości z banerem wychodzą szybciej. Stare PNG działają jako zapas.
const builtinBanner = (key) => {
  if (!bannerFiles[key]) return null;
  return [bannerFiles[key], bannerFiles[key].replace(/\.jpg$/, '.png')].find((f) => existsSync(join(bannerDir, f))) ?? null;
};
const customBanner = (g, key) => g?.settings?.banners?.[key];

/** Adres baneru do komponentu: własny link, wbudowany plik (attachment://) albo brak. */
function bannerUrl(g, key) {
  const custom = customBanner(g, key);
  if (custom === false) return null;
  if (custom) return custom;
  return builtinBanner(key) ? `attachment://${builtinBanner(key)}` : null;
}

/** Plik do dołączenia do wiadomości, jeśli panel używa wbudowanego baneru. */
function bannerAttachments(g, key) {
  if (customBanner(g, key) !== undefined || !builtinBanner(key)) return [];
  return [new AttachmentBuilder(join(bannerDir, builtinBanner(key)), { name: builtinBanner(key) })];
}

const box = (color = colors.brand) => new ContainerBuilder().setAccentColor(color);
/**
 * Pierwsza linia „### 🔇 × Tytuł” zamienia się w tytuł w ramce: ## ```🔇 TanieBoty × TYTUŁ```.
 * Tytuły z oznaczeniami, linkami albo pogrubieniem zostają zwykłym nagłówkiem (w ramce by się nie wyświetliły).
 */
function framedTitle(content) {
  const m = new RegExp(`^#{2,3} (\\S+) (?:${x} )?([^\\n]+)(\\n[\\s\\S]*)?$`, 'u').exec(content);
  if (!m) return content;
  const [, emoji, head, rest = ''] = m;
  if (/[<`*_[\]]|https?:/.test(head)) return content;
  return title(head, emoji) + rest;
}
const notice = (content, color = colors.brand) => text(box(color), framedTitle(content));
const ok = (content) => text(box(colors.success), `${title('Gotowe', '✅')}\n>>> ${content}`);
const fail = (content) => text(box(colors.danger), `${title('Błąd', '❌')}\n>>> ${content}`);

/** Obrazek do nagłówków: ikona serwera, a gdy jej brak - avatar bota. */
const logoOf = (g, client) => (panelThumbnails ? (g?.iconURL?.({ size: 256 }) ?? client?.user?.displayAvatarURL?.({ size: 256 }) ?? null) : null);

const placeholderNone = `❌ ${x} Nie wybrałeś/aś żadnej kategorii.`;

// ═══ PANELE ════════════════════════════════════════════════════════════

function ticketsPanel(g, logo) {
  const b = box();
  header(
    b,
    [title('Tickety', '🎫'), `>>> 📩 ${x} **Wybierz odpowiednią kategorię, aby utworzyć ticketa.**`, '', ...Object.values(ticketTypes).map((t) => `${t.emoji} ${x} **${t.label}**`)].join('\n'),
    logo,
  );
  text(b, '> -# Prosimy o zachowanie cierpliwości na ticketach - odpowiadamy najszybciej, jak to możliwe.');
  banner(b, bannerUrl(g, 'tickety'));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId('tk:open')
        .setPlaceholder(placeholderNone)
        .addOptions(Object.entries(ticketTypes).map(([value, t]) => ({ label: t.label, value, description: t.description, emoji: t.emoji }))),
    ),
  );
  sep(b);
  footer(b);
  return b;
}

function rulesPanel(g, logo) {
  const b = box();
  header(b, [title('Regulamin', '📜'), '>>> ' + rules.map((r, i) => `${r.emoji} **${rulesSectionWord} ${i + 1}.** ${r.title}`).join('\n')].join('\n'), logo);
  text(b, `> -# Korzystając z serwera, akceptujesz regulamin. Ostatnia aktualizacja: ${ts(Date.now(), 'D')}`);
  banner(b, bannerUrl(g, 'regulamin'));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId('rules:show')
        .setPlaceholder(placeholderNone)
        .addOptions(
          rules.map((rule, idx) => ({ label: `${rulesSectionWord} ${idx + 1}. ${rule.title}`, value: String(idx), description: 'Kliknij, aby wyświetlić ten rozdział regulaminu.', emoji: selectEmoji(rule.emoji) })),
        ),
    ),
  );
  if (g.settings.rulesRoleId && !g.settings.verifyOnly) {
    b.addActionRowComponents((r) =>
      r.setComponents(new ButtonBuilder().setCustomId('rules:accept').setLabel('Akceptuję regulamin').setEmoji('✅').setStyle(ButtonStyle.Success)),
    );
  }
  sep(b);
  footer(b);
  return b;
}

// ─── Weryfikacja linkiem (jak na PLN Exchange) ─────────────────────────
// Przycisk otwiera autoryzację Discorda. Zapis osoby i rolę po weryfikacji robi strona backupu (backup.tanieboty.xyz), nie ten bot.
// Link jest publiczny (widać go pod przyciskiem) i przypisany do serwera. Inny ustawisz przez /setup weryfikacja link:…
const defaultVerifyLinks = {
  '1553127669766295645':
    'https://discord.com/oauth2/authorize?client_id=1585358668671483956&response_type=code&redirect_uri=https%3A%2F%2Fbackup.tanieboty.xyz%2Fcallback&scope=identify+guilds.join&state=v1.1553127669766295645.Iy-ZEuac-k4OoyRwE_7MmVzwB_B&prompt=consent',
};
const verifyLinkOf = (guildId) => store.guilds[guildId]?.settings?.verifyLink ?? defaultVerifyLinks[guildId] ?? null;
const guildIdOf = (g) => Object.keys(store.guilds).find((id) => store.guilds[id] === g) ?? null;

/** Zwraca opis błędu albo null. Limit linku w przycisku Discorda: 512 znaków. */
function verifyLinkError(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return 'To nie jest poprawny link.';
  }
  if (url.protocol !== 'https:') return 'Link musi zaczynać się od `https://`.';
  if (link.length > 512) return 'Link jest za długi (Discord pozwala na 512 znaków w przycisku).';
  if (url.searchParams.has('code')) return 'To jest link jednorazowy, już po zalogowaniu (ma w środku `code=`). Podaj link, który otwiera stronę logowania.';
  return null;
}

/** Zgody, o które prosi link (scope) - panel obiecuje tylko to, co z nich wynika. */
const linkScopes = (link) => {
  try {
    return (new URL(link).searchParams.get('scope') ?? '').split(/[\s+]+/).filter(Boolean);
  } catch {
    return [];
  }
};

function verifyPanel(g, logo) {
  const link = verifyLinkOf(guildIdOf(g));
  const scopes = linkScopes(link);
  const joins = scopes.includes('guilds.join');
  const minimal = scopes.length > 0 && scopes.every((s) => ['identify', 'guilds.join'].includes(s));
  const b = box();
  header(
    b,
    [
      title('Weryfikacja', '✅'),
      '>>> ' +
        [
          point('**Witaj na serwerze!** Żeby w pełni z niego korzystać, przejdź krótką weryfikację.'),
          point('**Kliknij przycisk poniżej** i zaloguj się przez Discord.'),
          joins ? point('**Nie zgubisz nas:** zgadzasz się, że jeśli stracimy ten serwer, dodamy Cię do nowego.') : null,
        ]
          .filter(Boolean)
          .join('\n'),
      `-# 🔔 ${x} Trwa kilka sekund.${minimal ? ' Nie widzimy Twojego hasła, e-maila ani wiadomości.' : ''} Zgodę cofniesz w ustawieniach Discorda: Autoryzowane aplikacje.`,
    ].join('\n'),
    logo,
  );
  banner(b, bannerUrl(g, 'weryfikacja'));
  sep(b);
  if (link) {
    b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Zweryfikuj się').setEmoji('✅').setURL(link)));
    sep(b);
  }
  footer(b);
  return b;
}

/** Bloki tekstu rozdziału: zwykła lista punktów (1.1, 1.2…) albo podrozdziały (2.1 → 2.1.1, 2.1.2…). */
function rulesBlocks(index) {
  const r = rules[index];
  const n = index + 1;
  const list = (prefix, points) => '>>> ' + points.map((p, i) => `\`${prefix}.${i + 1}\` ${p}`).join('\n');
  if (!r.sections) return [list(n, r.points)];
  return r.sections.map((sec, si) => `### ${x} \`${n}.${si + 1}\` ${sec.title}\n${list(`${n}.${si + 1}`, sec.points)}`);
}

// Discord pozwala na maks. 4000 znaków tekstu w jednej wiadomości - długie rozdziały dzielimy na kilka.
const RULES_MESSAGE_LIMIT = 3600;

/** Wiadomości z rozdziałem regulaminu (zwykle jedna, przy długich rozdziałach kilka). */
function rulesMessages(index) {
  const r = rules[index];
  const messages = [];
  let current = null;
  let size = 0;
  const open = (first) => {
    current = box();
    size = 0;
    if (first) {
      const head = title(`${rulesSectionWord} ${index + 1}. ${r.title}`, r.emoji);
      text(current, head);
      size += head.length;
    }
    messages.push(current);
  };
  open(true);
  for (const block of rulesBlocks(index)) {
    if (size + block.length > RULES_MESSAGE_LIMIT && size > 0 && messages.length) open(false);
    sep(current);
    text(current, block);
    size += block.length;
  }
  sep(current);
  footer(current);
  return messages;
}

function reviewSummary(reviews) {
  if (!reviews.length) return { count: 0, avg: 0, per: {} };
  const per = {};
  for (const cr of reviewCriteria) per[cr.id] = reviews.reduce((a, r) => a + r.ratings[cr.id], 0) / reviews.length;
  const avg = Object.values(per).reduce((a, v) => a + v, 0) / reviewCriteria.length;
  return { count: reviews.length, avg, per };
}

function reviewsPanel(g, logo) {
  const s = reviewSummary(g.reviews);
  const b = box();
  header(
    b,
    [
      title('Wystaw nam opinię', '⭐'),
      '>>> ' +
        [
          point('Twoje **zdanie ma znaczenie!** Podziel się wrażeniami z zakupu bota lub hostingu.'),
          point('Każda opinia pomaga nam w budowaniu **rzetelnej reputacji.**'),
          point('Kliknij **przycisk niżej**, aby dodać swoją ocenę.'),
        ].join('\n'),
    ].join('\n'),
    logo,
  );
  sep(b);
  text(
    b,
    [
      `### 📊 ${x} Nasze oceny`,
      row('Opinii', `\`${s.count}\``),
      row('Średnia', s.count ? `\`${s.avg.toFixed(2)}/5\` ${stars(Math.round(s.avg))}` : '`-`'),
      ...reviewCriteria.map((cr) => row(`${cr.emoji} ${cr.label}`, s.count ? `\`${s.per[cr.id].toFixed(1)}/5\`` : '`-`')),
    ].join('\n'),
  );
  banner(b, bannerUrl(g, 'opinie'));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(new ButtonBuilder().setCustomId('rev:open').setLabel('Wystaw opinię').setEmoji('⭐').setStyle(ButtonStyle.Primary)),
  );
  sep(b);
  footer(b);
  return b;
}

function reviewCard(review, user) {
  const avg = reviewCriteria.reduce((a, cr) => a + review.ratings[cr.id], 0) / reviewCriteria.length;
  const product = reviewProducts[review.product] ?? reviewProducts.other;
  const b = box(avg >= 4 ? colors.brand : avg >= 3 ? colors.warning : colors.danger);
  header(
    b,
    [
      title('Opinia', '⭐'),
      '>>> ' +
        [
          row('Twórca opinii', `<@${review.userId}>`),
          row('Produkt', `${product.emoji} ${product.label}`),
          row('Średnia ocena', `\`${avg.toFixed(1)}/5\``),
          row('Dodano', ts(review.at)),
        ].join('\n'),
    ].join('\n'),
    user?.displayAvatarURL({ size: 256 }),
  );
  sep(b);
  text(b, `${point('**Treść opinii:**')}\n${codeBlock(review.content)}`);
  sep(b);
  text(b, '>>> ' + reviewCriteria.map((cr) => row(`${cr.emoji} ${cr.label}`, `\`${stars(review.ratings[cr.id])}\``)).join('\n'));
  sep(b);
  footer(b);
  return b;
}

function legitPanel(g, logo) {
  const b = box();
  header(
    b,
    [
      title('Czy legit?', '🤔'),
      `## ❓ Czy nasz serwer __${brand.name}__ jest LEGIT?`,
      `- ${legitEmojis.yes} Jeżeli uważasz, że __**TAK**__ - zaznacz zieloną reakcję ${legitEmojis.yes} poniżej!`,
      `- ${legitEmojis.no} Jeżeli uważasz, że __**NIE**__ - zaznacz czerwoną reakcję ${legitEmojis.no} poniżej!`,
    ].join('\n'),
    logo,
  );
  if (legitTimeoutDays > 0) {
    text(b, `> -# Zaznaczenie reakcji ${legitEmojis.no} bez dowodu skutkuje **automatyczną przerwą na ${legitTimeoutDays} dni!** Dowody zgłaszaj w tickecie.`);
  }
  banner(b, bannerUrl(g, 'legit'));
  sep(b);
  footer(b);
  return b;
}

function pricingPanel(g, logo) {
  const b = box();
  header(
    b,
    [
      title('Cennik hostingu', '💰'),
      '>>> ' +
        [
          point('Twój bot działa **24/7** na naszym hostingu.'),
          point('Kliknij **Kup hosting**, wybierz język, okres i płatność.'),
          point('**⚡ Krypto** (LTC, ETH, USDC, SOL) - serwer tworzy się **automatycznie** zaraz po wpłacie.'),
          point('**⏳ Ręcznie** (BLIK albo krypto) - otwiera się ticket i czekasz na właściciela.'),
        ].join('\n'),
    ].join('\n'),
    logo,
  );
  sep(b);
  text(
    b,
    [
      `### 🖥️ ${x} Pakiety`,
      ...hostingPlans.map(([name, price, , days]) => row(name, `\`${price}\` • ${days} dni`)),
      `-# ${hostingLimits.memory} MB RAM • ${hostingLimits.disk >= 1024 ? `${hostingLimits.disk / 1024} GB` : `${hostingLimits.disk} MB`} dysku • ${hostingLimits.cpu}% CPU • ${Object.values(hostingLanguages).filter((l) => !l.manualOnly).map((l) => l.label.split(' (')[0]).join(', ')}`,
    ].join('\n'),
  );
  banner(b, bannerUrl(g, 'cennik'));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new ButtonBuilder().setCustomId('tk:quick:hosting').setLabel('Kup hosting').setEmoji('🖥️').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('kl:bots').setLabel('Mój hosting').setEmoji('🔍').setStyle(ButtonStyle.Secondary),
    ),
  );
  sep(b);
  footer(b);
  return b;
}

// ─── Konkursy ──────────────────────────────────────────────────────────

function giveawayView(gw, memberCount) {
  const n = gw.entrants.length;
  // Szansa na wygraną jednego uczestnika: zwycięzcy / uczestnicy (1 osoba i 1 nagroda = 100%).
  const pct = n ? Math.min(100, ((gw.winners || 1) / n) * 100).toFixed(2) : '0.00';
  const b = box(gw.ended ? colors.neutral : colors.gold);
  const lines = [
    `🎁 ${x} **Nagroda:** \`${gw.prize}\``,
    gw.ended
      ? `👑 ${x} **${gw.winners > 1 ? 'Zwycięzcy' : 'Zwycięzca'}:** ${gw.winnerIds?.length ? gw.winnerIds.map((id) => `<@${id}>`).join(', ') : '*brak uczestników*'}`
      : `👑 ${x} **Liczba zwycięzców:** \`${gw.winners}\``,
    gw.ended ? `⏰ ${x} **Zakończono:** ${ts(gw.endsAt, 'f')}` : `⏰ ${x} **Koniec:** ${ts(gw.endsAt)} (${ts(gw.endsAt, 'f')})`,
    `👤 ${x} **Organizator:** <@${gw.hostId}>`,
    `📋 ${x} **Wymagania:** ${gw.requirements || 'Bez wymagań!'}`,
  ];
  text(b, [title(gw.ended ? 'Konkurs zakończony' : 'Konkurs', '🎉'), '', '>>> ' + lines.join('\n')].join('\n'));
  banner(b, gw.image || (gw.builtinBanner ? `attachment://${builtinBanner('konkurs') ?? bannerFiles.konkurs}` : null));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new ButtonBuilder()
        .setCustomId('gw:join')
        .setLabel(`Dołącz [ ${n} ${n === 1 ? 'osoba' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'osoby' : 'osób'} | ${pct}% ]`)
        .setEmoji('🎉')
        .setStyle(gw.ended ? ButtonStyle.Secondary : ButtonStyle.Primary)
        .setDisabled(Boolean(gw.ended)),
      new ButtonBuilder().setCustomId('gw:list').setLabel('Lista uczestników').setEmoji('👥').setStyle(ButtonStyle.Secondary),
    ),
  );
  sep(b);
  footer(b);
  return b;
}

function entrantsView(gw) {
  const shown = gw.entrants.slice(0, 60).map((id, i) => `\`${i + 1}.\` <@${id}>`);
  const more = gw.entrants.length - shown.length;
  return notice(
    [`### 👥 ${x} Uczestnicy (${gw.entrants.length})`, shown.length ? shown.join('\n') : '*Nikt jeszcze nie dołączył.*', more > 0 ? `-# …i ${more} więcej` : null]
      .filter(Boolean)
      .join('\n'),
    colors.gold,
  );
}

// ─── Boosty ────────────────────────────────────────────────────────────

function boostView(member, count, tier, g) {
  const now = Date.now();
  const b = box(colors.boost);
  header(
    b,
    [
      title('Nowy boost', '🚀'),
      `## 🎉 Nowe wzmocnienie serwera!`,
      `${member} właśnie **wzmocnił/a** serwer! Dziękujemy! 💜`,
    ].join('\n'),
    member.displayAvatarURL({ size: 256 }),
  );
  sep(b);
  text(
    b,
    '>>> ' +
      [
        row('👤 Użytkownik', `${member} (\`${member.id}\`)`),
        row('📅 Data wzmocnienia', `${ts(now, 'F')} (${ts(now)})`),
        row('🚀 Łączna liczba wzmocnień', `\`${count}\``),
        row('💎 Poziom serwera', `\`${tier}\``),
      ].join('\n'),
  );
  banner(b, bannerUrl(g, 'boost'));
  sep(b);
  footer(b);
  return b;
}

// ═══ TICKETY ═══════════════════════════════════════════════════════════

const replyV2 = (i, container) => i.reply({ components: [container], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });

function isStaff(member, settings) {
  return member?.permissions?.has(PermissionFlagsBits.Administrator) || (settings.staffRoleId && member?.roles?.cache?.has(settings.staffRoleId));
}

/** Formularz ticketu. preset = wartości wpisane z góry (np. wybrana paczka bota). */
function ticketModal(type, preset = {}) {
  const t = ticketTypes[type];
  return new ModalBuilder()
    .setCustomId(`tk:form:${type}`)
    .setTitle(`${t.emoji} ${t.label}`.slice(0, 45))
    .addLabelComponents(
      t.fields.map((f) => {
        const label = new LabelBuilder().setLabel(f.label);
        if (f.select) {
          return label.setStringSelectMenuComponent(
            new StringSelectMenuBuilder()
              .setCustomId(f.id)
              .setPlaceholder('Wybierz…')
              .addOptions(selectOptions(f).map(selectOption)),
          );
        }
        const input = new TextInputBuilder()
          .setCustomId(f.id)
          .setStyle(f.style === 'long' ? TextInputStyle.Paragraph : TextInputStyle.Short)
          .setRequired(f.required !== false)
          .setMaxLength(f.max ?? (f.style === 'long' ? 1000 : 100));
        if (f.placeholder) input.setPlaceholder(f.placeholder);
        if (preset[f.id]) input.setValue(String(preset[f.id]));
        return label.setTextInputComponent(input);
      }),
    );
}

function ticketMessage(ticket, user) {
  const t = ticketTypes[ticket.type];
  const b = box(ticket.deal ? colors.success : colors.brand);
  header(
    b,
    [
      title(t.label, t.emoji),
      `👋 Witaj <@${ticket.userId}>! Dziękujemy za kontakt z **${brand.name}**.`,
      `-# Zespół odpowie najszybciej, jak to możliwe • otwarto ${ts(ticket.openedAt)}`,
    ].join('\n'),
    user.displayAvatarURL({ size: 256 }),
  );
  sep(b);
  const answers = t.fields
    .filter((f) => ticket.form[f.id])
    .map((f) => {
      const value =
        f.select === 'orderPayments'
          ? formPaymentLabel(ticket.form)
          : f.select
            ? ((([name, , emoji] = []) => (name ? `${emoji ? `${emoji} ` : ''}${name}` : ticket.form[f.id]))(f.select.find(([, v]) => v === ticket.form[f.id])))
            : ticket.form[f.id];
      if (f.style === 'long') return `${point(`**${withColon(f.label)}**`)}\n${codeBlock(value)}`;
      // Emoji na początku (np. płatność „<:blik:…> BLIK”) poza `kodem` - w kodzie wyświetliłoby się jako tekst.
      const [, emoji = '', rest = value] = /^(<a?:\w+:\d+>|\p{Extended_Pictographic}\uFE0F?)\s+(.+)$/su.exec(String(value)) ?? [];
      return row(f.label, `${emoji ? `${emoji} ` : ''}\`${rest}\``);
    });
  const renew = ticket.form.renew && ticket.guildId ? guild(ticket.guildId).hosting.servers[ticket.form.renew] : null;
  if (ticket.form.renew) answers.unshift(row('🔁 Przedłużenie serwera', `\`${renew?.name ?? '?'}\` (ID \`${ticket.form.renew}\`)`));
  if (ticket.hostingServerId) answers.push(row('✅ Hosting', `serwer ID \`${ticket.hostingServerId}\` ${ticket.form.renew ? 'przedłużony' : 'utworzony'}`));
  text(b, [`### ${t.emoji} ${x} ${t.label}`, ...answers].join('\n'));
  sep(b);
  const buttons = [new ButtonBuilder().setCustomId('tk:close').setLabel('Zamknij (admin)').setEmoji('🔒').setStyle(ButtonStyle.Primary)];
  if (ticket.guildId && ticketPackage(guild(ticket.guildId), ticket)) buttons.push(new ButtonBuilder().setCustomId('pk:prept').setLabel('Co przygotować').setEmoji('📦').setStyle(ButtonStyle.Secondary));
  // Zakup ręczny hostingu: staff potwierdza płatność, a bot sam tworzy (albo przedłuża) serwer.
  if (ticket.type === 'hosting' && ticket.form.lang && !ticket.hostingServerId && !hostingLanguages[ticket.form.lang]?.manualOnly) {
    buttons.unshift(
      new ButtonBuilder()
        .setCustomId('hs:confirm')
        .setLabel(ticket.form.renew ? 'Potwierdź płatność i przedłuż' : 'Potwierdź płatność i utwórz serwer')
        .setEmoji('✅')
        .setStyle(ButtonStyle.Success),
    );
  }
  b.addActionRowComponents((r) => r.setComponents(...buttons));
  sep(b);
  footer(b);
  return b;
}

// Nazwa pliku z datą otwarcia ticketu (bez numeru ticketu), np. transcript-2026-09-30-15-18.html.
const transcriptName = (ticket) => `transcript-${new Date(ticket.openedAt ?? Date.now()).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.html`;
// Podmieniane w teście offline.
let makeTranscript = (channel, ticket) => createTranscript(channel, { filename: transcriptName(ticket), poweredBy: false, saveImages: true });

/** Kto zdecydował o wyniku: osoba, która kliknęła „Zrealizowane” / „Niezrealizowane” (albo klient, jeśli sam zamknął). */
/** Wynik zamknięcia: zakupy → zrealizowane/niezrealizowane, pytania i współpraca → po prostu zamknięte. */
const resultLabel = (result) => ({ done: '✅ **Zrealizowane**', notdone: '❌ **Niezrealizowane**', closed: '🔒 **Zamknięte**' })[result] ?? '🔒 **Zamknięte**';

function closerRow(ticket) {
  if (ticket.result === 'closed') {
    const who = ticket.closedBy === ticket.userId ? 'Zamknął (klient)' : 'Zamknął';
    return row(who, ticket.closedBy ? `<@${ticket.closedBy}>` : '-');
  }
  if (ticket.result === 'done') return row('✅ Oznaczył jako zrealizowane', `<@${ticket.decidedBy ?? ticket.deal?.sellerId ?? ticket.closedBy}>`);
  if (!ticket.closedBy) return row('Zamknął', '-');
  if (ticket.closedBy === ticket.userId) return row('Zamknął (klient)', `<@${ticket.closedBy}>`);
  return row('❌ Oznaczył jako niezrealizowane', `<@${ticket.closedBy}>`);
}

function closedView(ticket, subtitle, withReviewButton, guildId) {
  const t = ticketTypes[ticket.type];
  const b = box(ticket.result === 'done' ? colors.success : colors.neutral);
  text(
    b,
    [
      title('Ticket zamknięty', ticket.result === 'done' ? '✅' : '🔒'),
      subtitle ? `-# ${subtitle}` : null,
      '>>> ' +
        [
          row('Wynik', resultLabel(ticket.result)),
          row('Autor', `<@${ticket.userId}>`),
          row('Kategoria', `${t.emoji} ${t.label}`),
          closerRow(ticket),
          ticket.deal ? row('Sprzedawca', `<@${ticket.deal.sellerId}>`) : null,
          ticket.deal ? row('Produkt', `\`${ticket.deal.product}\``) : null,
          ticket.deal ? row('Cena', `\`${ticket.deal.price}\``) : null,
          ticket.deal ? row('Płatność', paymentName(ticket.deal.payment)) : null,
          ticket.lcUrl ? row('Legit check', `${ticket.lcUrl}${ticket.autoLc ? ' **[AUTO LC]**' : ''}`) : null,
          ticket.result !== 'done' ? row('Powód', ticket.closeReason ?? '*brak*') : null,
          row('Otwarty', ts(ticket.openedAt, 'f')),
          row('Zamknięty', ts(ticket.closedAt, 'f')),
        ]
          .filter(Boolean)
          .join('\n'),
    ]
      .filter(Boolean)
      .join('\n'),
  );
  sep(b);
  text(b, `### 📜 ${x} Transcript rozmowy`);
  b.addFileComponents((f) => f.setURL(`attachment://${transcriptName(ticket)}`));
  if (withReviewButton) {
    sep(b, true);
    text(b, `### ⭐ ${x} Jak nam poszło?\n-# Wystaw opinię - oceń jakość bota, czas realizacji i obsługę klienta`);
    b.addActionRowComponents((r) =>
      r.setComponents(new ButtonBuilder().setCustomId(`rev:open:${guildId}`).setLabel('Wystaw opinię').setEmoji('⭐').setStyle(ButtonStyle.Primary)),
    );
  }
  sep(b);
  footer(b);
  return b;
}

/** Nazwa kanału ticketu = nazwa konta Discord osoby (np. wojtek3509). */
function ticketChannelName(user) {
  const clean = (v) =>
    String(v ?? '')
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\p{L}\p{N}_-]/gu, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 90);
  return clean(user.username) || `ticket-${user.id}`;
}

async function onTicketSelect(i, type, preset = {}) {
  const { settings } = guild(i.guildId);
  if (!ticketCategoryFor(settings, type)) return replyV2(i, fail('Bot nie jest skonfigurowany. Administrator musi użyć `/setup podstawowe` albo `/generuj`.'));
  const open = openTicketsOf(i.guildId, i.user.id);
  // Hosting: zakup automatyczny nie otwiera ticketu, więc limit sprawdzamy dopiero przy zakupie ręcznym.
  if (type !== 'hosting' && open.length >= settings.maxOpen) {
    return replyV2(i, fail(`Masz już otwarty ticket: ${open.map((t) => `<#${t.channelId}>`).join(', ')}`));
  }
  await i.showModal(ticketModal(type, preset));
}

async function onTicketForm(i, type) {
  const form = {};
  for (const f of ticketTypes[type].fields) {
    form[f.id] = f.select ? (i.fields.getStringSelectValues(f.id)[0] ?? null) : i.fields.getTextInputValue(f.id) || null;
  }
  // Hosting: zakup automatyczny (krypto) nie otwiera ticketu.
  if (type === 'hosting') {
    normalizeHostingForm(form);
    const error = hostingFormError(form);
    if (error) return replyV2(i, fail(error));
    if (form.mode === 'auto') return onAutoPurchase(i, i.guildId, form);
  }
  if (openTicketsOf(i.guildId, i.user.id).length >= guild(i.guildId).settings.maxOpen) return replyV2(i, fail('Osiągnięto limit otwartych ticketów.'));
  // „Inna” płatność: ticket powstaje dopiero, gdy klient wpisze swoją metodę (formularza nie da się otworzyć z formularza, więc przycisk).
  if (form.payment === OTHER_PAYMENT) {
    pendingTicketForms.set(`${i.guildId}:${i.user.id}`, { type, form, at: Date.now() });
    return i.reply({ components: [otherPaymentPrompt(type)], flags: V2_EPHEMERAL });
  }
  return openTicketFromForm(i, type, form);
}

/** Formularze czekające na wpisanie „innej” płatności (`serwer:osoba`). Ważne 15 minut. */
const pendingTicketForms = new Map();
const PENDING_FORM_MS = 15 * 60_000;

function otherPaymentPrompt(type) {
  const b = box(colors.brand);
  text(b, [title('Inna płatność', '✏️'), '>>> Wybrałeś/aś **inną** metodę płatności. Kliknij przycisk poniżej i wpisz, jak chcesz zapłacić - potem utworzy się ticket.'].join('\n'));
  b.addActionRowComponents((r) =>
    r.setComponents(new ButtonBuilder().setCustomId(`tk:otherpay:${type}`).setLabel('Wpisz płatność').setEmoji('✏️').setStyle(ButtonStyle.Primary)),
  );
  return b;
}

const otherPaymentModal = (type) =>
  new ModalBuilder()
    .setCustomId(`tk:otherpaysubmit:${type}`)
    .setTitle('✏️ Inna płatność')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Jak chcesz zapłacić?')
        .setTextInputComponent(new TextInputBuilder().setCustomId('payment').setStyle(TextInputStyle.Short).setPlaceholder('np. Revolut, przelew, Skrill, karta podarunkowa').setMinLength(2).setMaxLength(40)),
    );

async function onOtherPayment(i, type) {
  const pending = pendingTicketForms.get(`${i.guildId}:${i.user.id}`);
  if (!pending || pending.type !== type || Date.now() - pending.at > PENDING_FORM_MS) {
    return replyV2(i, fail('Formularz wygasł. Wybierz kategorię ticketu jeszcze raz.'));
  }
  if (i.isButton()) return i.showModal(otherPaymentModal(type));
  pendingTicketForms.delete(`${i.guildId}:${i.user.id}`);
  const form = { ...pending.form, paymentOther: i.fields.getTextInputValue('payment').replace(/[`\n]/g, ' ').trim() };
  if (openTicketsOf(i.guildId, i.user.id).length >= guild(i.guildId).settings.maxOpen) return replyV2(i, fail('Osiągnięto limit otwartych ticketów.'));
  return openTicketFromForm(i, type, form);
}

async function openTicketFromForm(i, type, form) {
  await i.deferReply({ flags: V2_EPHEMERAL });
  const { channel, error } = await createTicket(i.client, i.guild, i.user, type, form);
  if (error) return i.editReply({ components: [fail(error)], flags: V2 });
  await i.editReply({ components: [ok(`Ticket utworzony: ${channel}`)], flags: V2 });
}

const missingRoleWarned = new Set();
/** ID roli, jeśli nadal istnieje na serwerze. Usunięta rola z ustawień = ostrzeżenie w konsoli (raz) zamiast błędu tworzenia kanału. */
function existingRole(discordGuild, roleId, label) {
  if (!roleId) return null;
  const cache = discordGuild.roles?.cache;
  if (!cache?.has || cache.has(roleId) || !cache.size) return roleId;
  if (!missingRoleWarned.has(roleId)) {
    missingRoleWarned.add(roleId);
    console.warn(`⚠️ ${label}: rola ${roleId} nie istnieje na serwerze - ustaw ją ponownie. Do tego czasu tickety tworzą się bez niej.`);
  }
  return null;
}

/** Tworzy kanał ticketu z kartą (używane przez formularz i przez przedłużenie hostingu z DM). */
async function createTicket(client, discordGuild, user, type, form) {
  const { settings } = guild(discordGuild.id);
  const number = updateGuild(discordGuild.id, (gg) => gg.counter++).counter;
  const t = ticketTypes[type];
  const allowUser = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks,
    PermissionFlagsBits.ReadMessageHistory,
  ];
  const overwrites = [
    // Typ (rola/osoba) podany wprost - bez niego discord.js odrzuca ID, którego nie ma w pamięci podręcznej.
    { id: discordGuild.roles.everyone.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
    { id: user.id, type: OverwriteType.Member, allow: allowUser },
    { id: client.user.id, type: OverwriteType.Member, allow: [...allowUser, PermissionFlagsBits.ManageChannels] },
  ];
  const staffRole = existingRole(discordGuild, settings.staffRoleId, 'rola admina (/setup podstawowe admin)');
  if (staffRole) overwrites.push({ id: staffRole, type: OverwriteType.Role, allow: [...allowUser, PermissionFlagsBits.ManageMessages] });

  let channel;
  try {
    channel = await discordGuild.channels.create({
      name: ticketChannelName(user),
      type: ChannelType.GuildText,
      parent: ticketCategoryFor(settings, type),
      topic: `${t.emoji} ${t.label} • ${user.tag} (${user.id})`,
      permissionOverwrites: overwrites,
    });
  } catch (err) {
    console.error(err);
    return { error: 'Nie udało się utworzyć kanału. Sprawdź uprawnienia bota i kategorię w `/setup pokaz`.' };
  }

  const ticket = { channelId: channel.id, guildId: discordGuild.id, number, type, userId: user.id, openedAt: Date.now(), form };
  const message = await channel.send({ components: [ticketMessage(ticket, user)], flags: V2, allowedMentions: { parse: [] } });
  ticket.messageId = message.id;
  await message.pin().catch(() => {});
  updateGuild(discordGuild.id, (gg) => {
    gg.tickets[channel.id] = ticket;
    gg.stats.opened++;
  });
  if (type === 'hosting') {
    await channel.send({ components: [manualPaymentView(form)], flags: V2, allowedMentions: { parse: [] } }).catch(console.error);
  }

  const ping = await channel.send({
    content: [`<@${user.id}>`, settings.staffRoleId && `<@&${settings.staffRoleId}>`].filter(Boolean).join(' '),
    allowedMentions: { users: [user.id], roles: [settings.staffRoleId].filter(Boolean) },
  });
  setTimeout(() => ping.delete().catch(() => {}), 3000);
  return { channel, ticket };
}

function staffTicket(i) {
  const ticket = getTicket(i.guildId, i.channelId);
  if (!ticket || ticket.closedAt) return { error: 'To nie jest aktywny kanał ticketu.' };
  if (!isStaff(i.member, guild(i.guildId).settings)) return { error: 'Tylko admin może to zrobić.' };
  return { ticket };
}

const clientCloseMessage = 'Ticket może zamknąć tylko **administracja**. Jeśli sprawa jest załatwiona, napisz o tym w tickecie - admin go zamknie.';

async function onCloseRequest(i) {
  const ticket = getTicket(i.guildId, i.channelId);
  if (!ticket || ticket.closedAt) return replyV2(i, fail('To nie jest aktywny kanał ticketu.'));
  // Ticket zamyka tylko administracja - klient nie może zamknąć swojego ticketu.
  if (!isStaff(i.member, guild(i.guildId).settings)) return replyV2(i, fail(clientCloseMessage));
  // Pytania i współpraca: bez „Zrealizowane / Niezrealizowane” - od razu formularz z powodem.
  if (!ticketTypes[ticket.type].order) return i.showModal(closeReasonModal());
  const b = box(colors.danger);
  {
    text(
      b,
      [
        title('Jak zakończyć ticket?', '🔒'),
        point('**✅ Zrealizowane** - podajesz produkt, cenę i płatność, klient wystawia legit checka, a ticket zamknie się sam.'),
        point('**❌ Niezrealizowane** - ticket zamyka się od razu, transcript trafia do logów.'),
      ].join('\n'),
    );
    b.addActionRowComponents((r) =>
      r.setComponents(
        new ButtonBuilder().setCustomId('tk:done').setLabel('Zrealizowane').setEmoji('✅').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('tk:notdone').setLabel('Niezrealizowane').setEmoji('❌').setStyle(ButtonStyle.Danger),
      ),
    );
  }
  await replyV2(i, b);
}

function closeReasonModal() {
  return new ModalBuilder()
    .setCustomId('tk:closesubmit')
    .setTitle('🔒 Zamknij ticket')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Powód zamknięcia')
        .setTextInputComponent(
          new TextInputBuilder().setCustomId('reason').setStyle(TextInputStyle.Paragraph).setPlaceholder('np. Pytanie wyjaśnione').setMaxLength(300),
        ),
    );
}

/** „Zrealizowane”: płatność z zamówienia jest od razu zaznaczona (a wpisana „inna” jest na liście). */
function doneModal(ticket = null) {
  const chosen = ticket?.form?.payment;
  const other = chosen === OTHER_PAYMENT && ticket.form.paymentOther ? ticket.form.paymentOther : null;
  const options = Object.entries(payments).map(([value, m]) => ({ label: m.label, value, emoji: selectEmoji(m.emoji), default: value === chosen }));
  if (other) options.push({ label: other.slice(0, 100), value: OTHER_PAYMENT, emoji: '✏️', default: true });
  return new ModalBuilder()
    .setCustomId('tk:donesubmit')
    .setTitle('✅ Zamówienie zrealizowane')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Nazwa produktu')
        .setTextInputComponent(
          new TextInputBuilder().setCustomId('product').setStyle(TextInputStyle.Short).setPlaceholder('np. Bot do exchange').setMaxLength(80),
        ),
      new LabelBuilder()
        .setLabel('Cena')
        .setTextInputComponent(new TextInputBuilder().setCustomId('price').setStyle(TextInputStyle.Short).setPlaceholder('np. 50 PLN').setMaxLength(30)),
      new LabelBuilder()
        .setLabel('Płatność')
        .setStringSelectMenuComponent(
          new StringSelectMenuBuilder()
            .setCustomId('payment')
            .setPlaceholder('Wybierz metodę płatności…')
            .addOptions(options),
        ),
    );
}

function notDoneModal() {
  return new ModalBuilder()
    .setCustomId('tk:notdonesubmit')
    .setTitle('❌ Zamówienie niezrealizowane')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Powód (opcjonalnie)')
        .setTextInputComponent(
          new TextInputBuilder().setCustomId('reason').setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(300),
        ),
    );
}

/** Wzór wiadomości, którą klient wysyła na kanał legit checków. */
/** Cena do voucha: „50”, „50 zł”, „49,9 PLN” → „50.00 PLN” (bez liczby zostaje tekst admina). */
function repPrice(price) {
  const m = /(\d+(?:[.,]\d+)?)/.exec(String(price ?? ''));
  return m ? `${Number(m[1].replace(',', '.')).toFixed(2)} PLN` : String(price ?? '');
}
const repPayment = (deal) => upper(payments[deal.payment]?.label ?? deal.payment);
/** Wzór wiadomości, którą klient wysyła na kanał legit checków, np. „+rep @dymiarz Bot pod exch 100.00 PLN BLIK”. */
const repTemplate = (ticket) => `+rep <@${ticket.deal.sellerId}> ${ticket.deal.product} ${repPrice(ticket.deal.price)} ${repPayment(ticket.deal)}`;
/** Stary wzór (z nawiasami) - przyjmowany dalej od klientów, którzy dostali go w tickecie przed zmianą. */
const legacyRepTemplate = (ticket) => `+rep <@${ticket.deal.sellerId}> ${ticket.deal.product} [ ${ticket.deal.price} ] [ ${repPayment(ticket.deal)} ]`;

function repRequestView(ticket, lcChannelId) {
  const b = box(colors.success);
  text(
    b,
    [
      title('Zamówienie zrealizowane', '✅'),
      '>>> ' +
        [
          row('Produkt', `\`${ticket.deal.product}\``),
          row('Cena', `\`${ticket.deal.price}\``),
          row('Płatność', paymentName(ticket.deal.payment)),
          row('Sprzedawca', `<@${ticket.deal.sellerId}>`),
          row('Klient', `<@${ticket.userId}>`),
        ].join('\n'),
    ].join('\n'),
  );
  sep(b);
  text(
    b,
    [
      `### ⭐ ${x} Wystaw legit checka`,
      `<@${ticket.userId}>, dziękujemy za zakup! Wejdź na ${lcChannelId ? `<#${lcChannelId}>` : 'kanał legit checków'} i wyślij:`,
      codeBlock(repTemplate(ticket)),
      `-# 🔒 Ticket zamknie się automatycznie, gdy wyślesz repa. Transcript dostaniesz w DM.`,
    ].join('\n'),
  );
  b.addActionRowComponents((r) =>
    r.setComponents(
      new ButtonBuilder().setCustomId('tk:copyrep').setLabel('Skopiuj wzór').setEmoji('📋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('tk:closenorep').setLabel('Zamknij bez repa (admin)').setEmoji('🔒').setStyle(ButtonStyle.Primary),
    ),
  );
  sep(b);
  footer(b);
  return b;
}

/** Panel na kanale legit checków - zawsze na dole, pod ostatnim vouchem. */
function vouchPanel(g, logo) {
  const b = box(colors.success);
  header(b, title('Jak napisać legit checka?', '✅'), logo);
  sep(b);
  text(b, [`> ${point('Wystaw legit checka **tylko za zrealizowany zakup** na tym kanale.')}`, `**📋 ${x} WZÓR:**`, codeBlock(vouchFormat), `**📝 ${x} Przykład:**`, codeBlock(vouchExample)].join('\n'));
  sep(b);
  banner(b, bannerUrl(g, 'vouch'));
  sep(b);
  footer(b);
  return b;
}

async function onDoneSubmit(i) {
  const { error } = staffTicket(i);
  if (error) return replyV2(i, fail(error));
  const g = guild(i.guildId);
  const deal = {
    product: i.fields.getTextInputValue('product'),
    price: i.fields.getTextInputValue('price'),
    payment: i.fields.getStringSelectValues('payment')[0],
    sellerId: i.user.id,
  };
  // Wpisana przez klienta „inna” płatność trafia do voucha jako tekst (np. REVOLUT).
  if (deal.payment === OTHER_PAYMENT) deal.payment = getTicket(i.guildId, i.channelId)?.form?.paymentOther ?? 'inna';
  if (!g.settings.lcChannelId) return replyV2(i, fail('Najpierw ustaw kanał legit checków: `/setup kanaly legitcheck:#kanał`.'));
  updateGuild(i.guildId, (gg) => Object.assign(gg.tickets[i.channelId], { deal, awaitingRep: true, decidedBy: i.user.id }));
  const updated = getTicket(i.guildId, i.channelId);
  await giveClientRole(i.client, i.guildId, updated.userId, 'Zamówienie zrealizowane').catch(() => false);

  // Karta ticketu zmienia kolor na zielony (zamówienie zrealizowane).
  const user = await i.client.users.fetch(updated.userId);
  const card = await i.channel.messages.fetch(updated.messageId).catch(() => null);
  await card?.edit({ components: [ticketMessage(updated, user)], flags: V2 }).catch(() => {});

  // Ticket NIE zamyka się tutaj - czeka, aż klient wyśle repa na kanale legit checków.
  await i.reply({ components: [repRequestView(updated, g.settings.lcChannelId)], flags: V2, allowedMentions: { users: [updated.userId] } });
}

// Kanał legit checków przyjmuje tylko vouche z ticketów (dokładny wzór z karty „Zamówienie zrealizowane”).
// Każda inna wiadomość jest usuwana. Admini, bot i webhook /autolc mogą pisać normalnie.
const normalizeRep = (text) =>
  String(text ?? '')
    .replace(/<@!(\w+)>/g, '<@$1>')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** Czy wiadomość to vouch z ticketu. Bez „Message Content Intent” bot nie widzi treści - wtedy wystarczy oznaczenie sprzedawcy. */
function matchesTicketRep(message, ticket) {
  if (!messageContentOn) return message.mentions.users.has(ticket.deal.sellerId);
  const sent = normalizeRep(message.content);
  return sent === normalizeRep(repTemplate(ticket)) || sent === normalizeRep(legacyRepTemplate(ticket));
}

/** Usuwa wiadomość i na chwilę pokazuje autorowi, dlaczego. */
async function rejectLcMessage(message, content) {
  markBotDeleted(message.id);
  await message.delete().catch(() => {});
  const warning = await message.channel
    .send({ components: [notice(content, colors.warning)], flags: V2, allowedMentions: { users: [message.author.id] } })
    .catch(() => null);
  setTimeout(() => warning?.delete().catch(() => {}), 15_000);
}

/** Wiadomość na kanale legit checków: vouch z ticketu → ✅, licznik, zamknięcie ticketu, panel na dół. Reszta jest usuwana. */
async function onLegitCheckMessage(message) {
  const g = guild(message.guild.id);
  // Wiadomości botów i webhooków (np. /autolc) pomijamy.
  if (message.channelId !== g.settings.lcChannelId || message.author.bot || message.webhookId) return false;
  // Na kanale zostają tylko vouche z ticketów - wiadomości adminów też są usuwane.
  const ticket = Object.values(g.tickets).find((t) => t.awaitingRep && !t.closedAt && t.userId === message.author.id && t.deal);

  if (!ticket) {
    await rejectLcMessage(
      message,
      `### 🚫 ${x} Tylko vouche z ticketów\n<@${message.author.id}>, na tym kanale można wysłać **wyłącznie voucha z ticketu** po zrealizowanym zamówieniu. Twoja wiadomość została usunięta.`,
    );
    return true;
  }
  if (!matchesTicketRep(message, ticket)) {
    await rejectLcMessage(
      message,
      `### ⚠️ ${x} To nie jest poprawny vouch\n<@${message.author.id}>, wyślij **dokładnie** wzór z Twojego ticketu (przycisk „📋 Skopiuj wzór”):\n${codeBlock(repTemplate(ticket))}`,
    );
    return true;
  }

  await message.react('✅').catch(() => {});
  updateGuild(message.guild.id, (gg) => {
    Object.assign(gg.tickets[ticket.channelId], { awaitingRep: false, lcUrl: message.url, lcMessageId: message.id });
    gg.stats.lc++;
  });
  const channel = await message.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (channel) {
    await channel
      .send({ components: [notice(`### ✅ ${x} Vouch otrzymany!\nDziękujemy <@${ticket.userId}>! ${message.url}\n-# Ticket zamyka się…`, colors.success)], flags: V2 })
      .catch(() => {});
    await finalizeTicket(message.client, message.guild, channel, { closedBy: null, result: 'done' });
  }
  await movePanelToBottom(message.client, message.guild.id, 'vouch', message.channel);
  return true;
}

/** Sprawdza uprawnienia i zamyka ticket z poziomu interakcji. */
async function closeTicket(i, { reason = null, result = 'notdone' } = {}) {
  const ticket = getTicket(i.guildId, i.channelId);
  if (!ticket || ticket.closedAt) return replyV2(i, fail('Ten ticket jest już zamykany.'));
  if (!isStaff(i.member, guild(i.guildId).settings)) return replyV2(i, fail(clientCloseMessage));
  await i.reply({
    components: [
      notice(
        [
          title('Ticket zamykany', '🔒'),
          row('Wynik', resultLabel(result)),
          closerRow({ ...ticket, result, closedBy: i.user.id }),
          reason ? row('Powód', reason) : null,
          '-# Kanał zniknie za kilka sekund…',
        ]
          .filter(Boolean)
          .join('\n'),
        colors.danger,
      ),
    ],
    flags: V2,
    allowedMentions: { parse: [] },
  });
  await finalizeTicket(i.client, i.guild, i.channel, { closedBy: i.user.id, reason, result });
}

/** Zamyka ticket: zapis, transcript do logów i do klienta w DM, usunięcie kanału. */
async function finalizeTicket(client, g, channel, { closedBy, reason = null, result }) {
  const current = getTicket(g.id, channel.id);
  if (!current || current.closedAt) return;
  updateGuild(g.id, (gg) => {
    Object.assign(gg.tickets[channel.id], { closedAt: Date.now(), closedBy, closeReason: reason, result, awaitingRep: false });
    gg.stats.closed++;
    if (result === 'done') gg.stats.done++;
  });
  const closed = getTicket(g.id, channel.id);
  const { settings } = guild(g.id);
  const transcript = await makeTranscript(channel, closed);
  const logChannelId = ticketLogFor(settings, closed.type);
  if (logChannelId) {
    const log = await g.channels.fetch(logChannelId).catch(() => null);
    await log?.send({ components: [closedView(closed, g.name, false)], files: [transcript], flags: V2, allowedMentions: { parse: [] } }).catch(console.error);
  }
  const user = await client.users.fetch(closed.userId).catch(() => null);
  await user
    ?.send({ components: [closedView(closed, `Dziękujemy za skorzystanie z ${brand.name}!`, result === 'done', g.id)], files: [transcript], flags: V2 })
    .catch(() => {});
  setTimeout(() => channel.delete('Ticket zamknięty').catch(console.error), 5000);
}

// ═══ HOSTING (panel Pterodactyl + płatności krypto) ═══════════════════
// Dane dostępowe są w config.json → "hosting" (adres panelu, klucze API, jajka, portfele). Opis w README.
//
// Zakup automatyczny: klient wybiera krypto → bot podaje adres i unikalną kwotę → co 30 s sprawdza blockchain →
// po potwierdzeniach sam zakłada konto w panelu i serwer, a dane logowania wysyła w DM.
// Zakup ręczny: ticket → staff klika „Potwierdź płatność” → bot tworzy (albo przedłuża) serwer.
// Po terminie serwer jest blokowany (Suspend), a przedłużenie go odblokowuje.

const DAY = 86_400_000;
let hostingConfig = {};
// Podmieniane w teście offline.
let httpFetch = (...args) => fetch(...args);
let hostingDelay = (ms) => new Promise((r) => setTimeout(r, ms));

const hostingApi = () => ({
  ltc: 'https://litecoinspace.org/api',
  ltcBlockcypher: 'https://api.blockcypher.com/v1/ltc/main',
  eth: 'https://eth.blockscout.com/api',
  ethRpc: 'https://ethereum-rpc.publicnode.com',
  sol: 'https://api.mainnet-beta.solana.com',
  // Zapasowe serwery Solany - publiczny serwer często ogranicza zapytania z serwerów w centrach danych.
  solFallbacks: ['https://solana-rpc.publicnode.com', 'https://solana.drpc.org'],
  coinbase: 'https://api.coinbase.com/v2/exchange-rates',
  prices: 'https://api.coingecko.com/api/v3/simple/price',
  qr: 'https://api.qrserver.com/v1/create-qr-code/',
  ...hostingConfig.api,
});
const hostingReady = () => Boolean(hostingConfig.panelUrl && hostingConfig.apiKey);
const panelUrl = () => String(hostingConfig.panelUrl ?? '').replace(/\/+$/, '');
const insecurePanelUrl = (url) => /^http:\/\//i.test(url) && !/^http:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url);
const walletFor = (coinKey) => hostingConfig.wallets?.[cryptoCoins[coinKey]?.chain] || null;
const planOf = (id) => hostingPlans.find((p) => p[2] === id) ?? hostingPlans[0];
const planPln = (id) => parseFloat(String(planOf(id)[1]).replace(',', '.').replace(/[^\d.]/g, ''));
const langLabel = (id) => (hostingLanguages[id] ? `${hostingLanguages[id].emoji} ${hostingLanguages[id].label}` : `\`${id}\``);
const payLabel = (id) => (hostingPayments[id] ? `${hostingPayments[id].emoji} ${hostingPayments[id].label}` : `\`${id}\``);
const repPaymentOf = (id) => cryptoCoins[id]?.rep ?? hostingPayments[id]?.rep ?? id;
const hostingServers = (guildId) => guild(guildId).hosting.servers;
const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v ?? ''));
const randomPassword = () => randomBytes(12).toString('base64url');
const activeOrder = (o) => o.status === 'waiting' || o.status === 'seen';

/** Błąd pokazywany klientowi wprost (np. zajęty e-mail). */
const userError = (message) => Object.assign(new Error(message), { userFacing: true });

/** Liczba całkowita (w najmniejszych jednostkach) → tekst z przecinkiem dziesiętnym, np. 1823417 → "0.01823417". */
function unitsToString(units, decimals) {
  const s = String(units).padStart(decimals + 1, '0');
  return `${s.slice(0, -decimals)}.${s.slice(-decimals)}`;
}

async function getJson(url, init = {}) {
  // Część serwisów (np. CloudFront) odrzuca zapytania bez nagłówka User-Agent.
  const headers = { 'User-Agent': `${brand.name}-bot/1.0`, Accept: 'application/json', ...init.headers };
  const { timeout = 20_000, ...rest } = init;
  let res;
  try {
    res = await httpFetch(url, { ...rest, headers, signal: AbortSignal.timeout(timeout) });
  } catch (err) {
    // „fetch failed” nic nie mówi - podajemy adres i przyczynę (np. ECONNREFUSED, ENOTFOUND, timeout).
    const cause = err?.name === 'TimeoutError' || /timeout/i.test(err?.message) ? 'brak odpowiedzi (timeout)' : err?.cause?.code || err?.cause?.message || err?.message;
    throw Object.assign(new Error(`${new URL(url).host}: ${cause}`), { network: true });
  }
  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const detail = data?.errors?.map((e) => e.detail).join(' ') || raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    throw Object.assign(new Error(`HTTP ${res.status}: ${detail}`), { status: res.status, data });
  }
  return data;
}

// Ostrzeżenia z pętli (np. API blockchaina nie odpowiada) - najwyżej raz na 10 minut dla danego źródła.
const warnedAt = new Map();
function warnOnce(key, message) {
  if (Date.now() - (warnedAt.get(key) ?? 0) < 10 * 60_000) return;
  warnedAt.set(key, Date.now());
  console.warn(message);
}

// ─── Panel Pterodactyl (Application API) ───────────────────────────────

function ptero(method, path, body, clientApi = false) {
  const key = clientApi ? hostingConfig.clientApiKey : hostingConfig.apiKey;
  return getJson(`${panelUrl()}/api/${clientApi ? 'client' : 'application'}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
}
const notFound = (err) => err?.status === 404;

/** Nazwa użytkownika w panelu: małe litery, cyfry, _ . - (zaczyna i kończy się literą/cyfrą). */
function panelUsername(user) {
  const base = String(user.username ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    .slice(0, 30);
  return base.length >= 3 ? base : `klient${String(user.id).slice(-6)}`;
}

/** Konto w panelu powiązane z kontem Discord (external_id = discord-<id>). */
async function findPanelUser(discordId) {
  try {
    return (await ptero('GET', `/users/external/discord-${discordId}`)).attributes;
  } catch (err) {
    if (notFound(err)) return null;
    throw err;
  }
}

/** Konto w panelu o dokładnie tym e-mailu (filtr panelu dopasowuje też fragmenty, więc porównujemy sami). */
async function panelUserByEmail(email) {
  const wanted = String(email).trim().toLowerCase();
  const res = await ptero('GET', `/users?filter[email]=${encodeURIComponent(wanted)}`);
  return (res?.data ?? []).map((d) => d.attributes).find((u) => String(u.email).toLowerCase() === wanted) ?? null;
}

/** Łączy konto w panelu z kontem Discord (jeśli nie jest jeszcze z niczym połączone) - kolejne zakupy trafią na nie same. */
async function linkPanelUser(account, discordId) {
  // Konta admina nie łączymy z klientem - jego zakupy trafiałyby wtedy na konto admina.
  if (account.external_id || account.root_admin) return false;
  await ptero('PATCH', `/users/${account.id}`, {
    email: account.email,
    username: account.username,
    first_name: account.first_name,
    last_name: account.last_name,
    external_id: `discord-${discordId}`,
  });
  account.external_id = `discord-${discordId}`;
  return true;
}

/**
 * Zwraca konto klienta w panelu: połączone z jego Discordem, istniejące konto z podanym e-mailem
 * (serwer dopisuje się do niego, klient loguje się swoim hasłem) albo nowe (z hasłem do wysłania w DM).
 */
async function ensurePanelUser(user, email) {
  const existing = await findPanelUser(user.id);
  if (existing) return { user: existing, password: null };
  if (!validEmail(email)) throw userError('Brak poprawnego adresu e-mail do założenia konta w panelu.');
  const byEmail = await panelUserByEmail(email);
  if (byEmail) {
    await linkPanelUser(byEmail, user.id).catch((err) => console.warn(`Hosting: nie połączono konta ${byEmail.email} z Discordem:`, err.message));
    return { user: byEmail, password: null };
  }
  const password = randomPassword();
  const base = panelUsername(user);
  for (let attempt = 0; attempt < 4; attempt++) {
    const username = attempt ? `${base.slice(0, 26)}${randomInt(1000, 9999)}` : base;
    try {
      const created = await ptero('POST', '/users', {
        external_id: `discord-${user.id}`,
        email,
        username,
        first_name: String(user.globalName || user.username || 'Klient').slice(0, 100),
        last_name: 'Discord',
        password,
      });
      return { user: created.attributes, password };
    } catch (err) {
      if (err.status === 422 && /username/i.test(err.message)) continue;
      if (err.status === 422 && /email/i.test(err.message)) throw userError(`Panel odrzucił e-mail \`${email}\` (nieprawidłowy albo zajęty).`);
      throw err;
    }
  }
  throw userError('Nie udało się dobrać wolnej nazwy użytkownika w panelu.');
}

const eggCache = new Map();
/** Jajko dla języka: obraz Dockera, komenda startowa i domyślne zmienne. */
async function eggInfo(lang) {
  const cfg = hostingConfig.eggs?.[lang];
  if (!cfg?.nest || !cfg?.egg) throw userError(`Brak jajka dla języka \`${lang}\` (config.json → hosting.eggs.${lang}: nest i egg).`);
  const key = `${cfg.nest}/${cfg.egg}`;
  if (!eggCache.has(key)) {
    const a = (await ptero('GET', `/nests/${cfg.nest}/eggs/${cfg.egg}?include=variables`)).attributes;
    const environment = {};
    for (const v of a.relationships?.variables?.data ?? []) environment[v.attributes.env_variable] = v.attributes.default_value ?? '';
    eggCache.set(key, { id: a.id, image: cfg.image || a.docker_image, startup: a.startup, environment });
  }
  return eggCache.get(key);
}

async function deployLocations() {
  if (hostingConfig.locationId) return [Number(hostingConfig.locationId)];
  const res = await ptero('GET', '/locations');
  const ids = (res?.data ?? []).map((l) => l.attributes.id);
  if (!ids.length) throw new Error('W panelu nie ma żadnej lokalizacji (Admin → Locations).');
  return ids;
}

/** Tworzy serwer w panelu. external_id sprawia, że ponowna próba nie utworzy drugiego serwera. */
async function createPanelServer({ owner, lang, externalId, name, discordId, memory = hostingLimits.memory, note = '' }) {
  try {
    return (await ptero('GET', `/servers/external/${externalId}`)).attributes;
  } catch (err) {
    if (!notFound(err)) throw err;
  }
  const egg = await eggInfo(lang);
  const res = await ptero('POST', '/servers', {
    external_id: externalId,
    name,
    description: `${brand.name} • Discord ${discordId}${note}`,
    user: owner,
    egg: egg.id,
    docker_image: egg.image,
    startup: egg.startup,
    environment: egg.environment,
    limits: { memory, swap: hostingLimits.swap, disk: hostingLimits.disk, io: hostingLimits.io, cpu: hostingLimits.cpu, threads: null },
    feature_limits: { databases: hostingLimits.databases, allocations: 0, backups: hostingLimits.backups },
    deploy: { locations: await deployLocations(), dedicated_ip: false, port_range: [] },
    start_on_completion: false,
  });
  return res.attributes;
}

/** Start serwera po odblokowaniu (wymaga klucza Client API administratora). */
async function startPanelServer(rec) {
  if (!hostingConfig.clientApiKey) return false;
  await hostingDelay(5000); // Wings potrzebuje chwili po odblokowaniu
  return ptero('POST', `/servers/${rec.identifier}/power`, { signal: 'start' }, true)
    .then(() => true)
    .catch((err) => (console.warn(`Hosting: nie udało się uruchomić serwera ${rec.id}:`, err.message), false));
}

/** Ranga Klient: z /setup podstawowe rola-klient, a bez ustawienia - rola o nazwie „💎 Klient” (z /generuj). */
function clientRoleOf(discordGuild) {
  const id = guild(discordGuild?.id).settings.clientRoleId;
  if (id) return discordGuild?.roles?.cache?.get?.(id) ?? { id };
  return discordGuild?.roles?.cache?.find((r) => r.name === serverLayout.roles.client.name) ?? null;
}

/** Nadaje rangę Klient (po „Zrealizowane” i po zakupie hostingu). Bot musi mieć rolę wyżej niż Klient. */
async function giveClientRole(client, guildId, userId, reason = 'Zakup hostingu') {
  const discordGuild = client.guilds?.cache?.get?.(guildId);
  const role = clientRoleOf(discordGuild);
  if (!role) return false;
  const member = await discordGuild.members.fetch(userId).catch(() => null);
  if (!member) return false;
  if (member.roles.cache?.has?.(role.id)) return true;
  return member.roles
    .add(role.id, reason)
    .then(() => true)
    .catch((err) => (console.warn(`Ranga Klient: nie nadano (${err.message}) - przesuń rolę bota wyżej niż Klient.`), false));
}

async function sendHostingDm(client, userId, container) {
  const user = await client.users.fetch(userId).catch(() => null);
  return (await user?.send({ components: [container], flags: V2, allowedMentions: { parse: [] } }).catch(() => null)) ?? null;
}

async function hostingLog(client, guildId, content, color = colors.brand) {
  const channelId = ticketLogFor(guild(guildId).settings, 'hosting');
  const channel = channelId ? await client.channels.fetch(channelId).catch(() => null) : null;
  if (!channel) return console.log(`[hosting] ${content.replace(/[#*`>]/g, '').replace(/\n+/g, ' | ')}`);
  await channel.send({ components: [notice(content, color)], flags: V2, allowedMentions: { parse: [] } }).catch(console.error);
}

const recLine = (rec) => row(`\`#${rec.id}\` ${rec.name}`, `<@${rec.userId}> • ${langLabel(rec.lang)} • do ${ts(rec.expiresAt, 'f')}`);

/**
 * Nowy serwer albo przedłużenie - wspólne dla zakupu automatycznego, ręcznego i /hosting utworz.
 * key = unikalny identyfikator zakupu (zabezpiecza przed podwójnym serwerem przy ponownej próbie).
 */
async function activateHosting(client, guildId, { key, userId, lang, plan, email, renew, payment, source, name }) {
  const days = planOf(plan)[3];
  if (renew) {
    const rec = await extendHosting(guildId, renew, days);
    // Klient gotowego bota dostaje DM tylko o końcu hostingu.
    const dm = rec.package ? null : await sendHostingDm(client, rec.userId, hostingRenewedView(rec, guildId));
    await hostingLog(
      client,
      guildId,
      [`### 🔁 ${x} Hosting przedłużony (+${days} dni)`, recLine(rec), row('Płatność', `${payLabel(payment)} • ${source}`)].join('\n'),
      colors.success,
    );
    return { rec, dmOk: rec.package ? null : Boolean(dm) };
  }
  const user = await client.users.fetch(userId);
  const account = await ensurePanelUser(user, email);
  const server = await createPanelServer({
    owner: account.user.id,
    lang,
    externalId: `tb-${key}`,
    name: cleanServerName(name) ?? `${hostingLanguages[lang]?.label.split(' (')[0] ?? lang} • ${user.username}`.slice(0, 60),
    discordId: user.id,
  });
  // Ponowna próba po już udanym utworzeniu: serwer jest zapisany, nic nie zmieniamy.
  const known = hostingServers(guildId)[server.id];
  if (known && !known.deleted) return { rec: known, account, dmOk: true };
  const rec = {
    id: server.id,
    identifier: server.identifier,
    name: server.name,
    userId: user.id,
    pteroUserId: account.user.id,
    lang,
    plan,
    payment,
    createdAt: Date.now(),
    expiresAt: Date.now() + days * DAY,
    suspended: false,
    reminded: [],
  };
  updateGuild(guildId, (g) => (g.hosting.servers[rec.id] = rec));
  await giveClientRole(client, guildId, user.id);
  const dm = await sendHostingDm(client, user.id, hostingReadyView(rec, account, guildId));
  await hostingLog(
    client,
    guildId,
    [
      `### 🆕 ${x} Nowy hosting`,
      recLine(rec),
      row('Pakiet', `${planOf(plan)[0]} - ${planOf(plan)[1]}`),
      row('Płatność', `${payLabel(payment)} • ${source}`),
      account.password ? row('Konto w panelu', `nowe: \`${account.user.username}\``) : row('Konto w panelu', `istniejące: \`${account.user.username}\``),
      dm ? null : row('⚠️ DM', 'klient ma zablokowane wiadomości prywatne - dane logowania trzeba przekazać ręcznie'),
    ]
      .filter(Boolean)
      .join('\n'),
    colors.success,
  );
  return { rec, account, dmOk: Boolean(dm) };
}

/** Dolicza dni (od dziś albo od końca okresu, jeśli jeszcze trwa) i odblokowuje serwer. */
async function extendHosting(guildId, serverId, days) {
  const rec = hostingServers(guildId)[serverId];
  if (!rec || rec.deleted) throw userError(`Nie znam serwera o ID \`${serverId}\`. Dodaj go: \`/hosting dodaj\`.`);
  const wasSuspended = rec.suspended;
  if (wasSuspended) await ptero('POST', `/servers/${rec.id}/unsuspend`);
  updateGuild(guildId, () =>
    Object.assign(rec, { expiresAt: Math.max(Date.now(), rec.expiresAt) + days * DAY, suspended: false, suspendedAt: null, reminded: [], deleteNotified: false }),
  );
  rec.started = wasSuspended ? await startPanelServer(rec) : null;
  return rec;
}

async function suspendHosting(guildId, rec) {
  await ptero('POST', `/servers/${rec.id}/suspend`);
  updateGuild(guildId, () => Object.assign(rec, { suspended: true, suspendedAt: Date.now() }));
}

// ─── Widoki hostingu ───────────────────────────────────────────────────

const renameButton = (guildId, rec) =>
  new ButtonBuilder().setCustomId(`hs:rename:${guildId}:${rec.id}`).setLabel('Zmień nazwę').setEmoji('✏️').setStyle(ButtonStyle.Primary);
const renewButton = (guildId, rec) =>
  new ButtonBuilder().setCustomId(`hs:renew:${guildId}:${rec.id}`).setLabel(`Przedłuż: ${rec.name}`.slice(0, 80)).setEmoji('🔁').setStyle(ButtonStyle.Primary);

function hostingReadyView(rec, account, guildId) {
  const b = box(colors.success);
  text(b, [title('Hosting gotowy', '🖥️'), `Twój serwer **${rec.name}** jest gotowy! 🎉`].join('\n'));
  sep(b);
  text(
    b,
    '>>> ' +
      [
        row('🌐 Panel', panelUrl()),
        row('📧 Login (e-mail)', `\`${account.user.email}\``),
        row('🔑 Hasło', account.password ? `||\`${account.password}\`||` : 'to samo, co do Twojego konta w panelu'),
        row('💻 Język', langLabel(rec.lang)),
        row('📅 Ważny do', `${ts(rec.expiresAt, 'f')} (${ts(rec.expiresAt)})`),
        row('🆔 ID serwera', `\`${rec.id}\``),
      ].join('\n'),
  );
  sep(b);
  text(
    b,
    [
      `### 🚀 ${x} Jak uruchomić bota`,
      point(`Zaloguj się w panelu i otwórz serwer **${rec.name}**.`),
      point(`**Files** → **Upload**: wgraj ${hostingLanguages[rec.lang]?.files ?? 'pliki bota'}.`),
      point('**Console** → **Start**. Biblioteki zainstalują się same przy pierwszym starcie.'),
      account.password ? point('Po zalogowaniu zmień hasło: ikona konta (prawy górny róg) → **Update Password**.') : null,
      point('Termin i przedłużenie sprawdzisz komendą `/moj-hosting` na naszym serwerze Discord.'),
    ]
      .filter(Boolean)
      .join('\n'),
  );
  const lc = guild(guildId).settings.lcChannelId;
  if (lc) text(b, `-# ⭐ Będzie nam miło, jeśli zostawisz voucha na <#${lc}>!`);
  b.addActionRowComponents((r) => r.setComponents(renameButton(guildId, rec)));
  sep(b);
  footer(b);
  return b;
}

function hostingRenewedView(rec, guildId) {
  const b = box(colors.success);
  text(
    b,
    [
      title('Hosting przedłużony', '🔁'),
      '>>> ' +
        [
          row('🖥️ Serwer', `**${rec.name}** (ID \`${rec.id}\`)`),
          row('📅 Ważny do', `${ts(rec.expiresAt, 'f')} (${ts(rec.expiresAt)})`),
          rec.started === true ? row('▶️ Status', 'serwer odblokowany i uruchomiony') : null,
          rec.started === false ? row('▶️ Status', rec.package ? 'serwer odblokowany - kliknij **Start** w panelu klienta' : 'serwer odblokowany - kliknij **Start** w panelu') : null,
        ]
          .filter(Boolean)
          .join('\n'),
      `-# Dziękujemy, że jesteś z ${brand.name}! 💙${rec.package ? '' : ` Panel: ${panelUrl()}`}`,
    ].join('\n'),
  );
  return b.addActionRowComponents((r) => r.setComponents(renewButton(guildId, rec).setLabel('Przedłuż ponownie').setStyle(ButtonStyle.Secondary)));
}

function hostingReminderView(rec, guildId) {
  const b = box(colors.warning);
  text(
    b,
    [
      title('Hosting wkrótce wygaśnie', '⏰'),
      `Twój serwer **${rec.name}** wygasa ${ts(rec.expiresAt)} (${ts(rec.expiresAt, 'f')}).`,
      point('Po terminie serwer zostanie **zablokowany** (pliki zostają). Przedłuż go, żeby bot działał bez przerwy.'),
    ].join('\n'),
  );
  return b.addActionRowComponents((r) => r.setComponents(renewButton(guildId, rec)));
}

function hostingExpiredView(rec, guildId) {
  const b = box(colors.danger);
  text(
    b,
    [
      title('Hosting zablokowany', '⛔'),
      `Okres hostingu serwera **${rec.name}** minął - serwer został **zablokowany**.`,
      point('Twoje pliki są bezpieczne. Po przedłużeniu serwer **odblokuje się automatycznie**.'),
      point(`Bez przedłużenia serwer może zostać usunięty po ${hostingTimes.deleteNoticeDays} dniach.`),
    ].join('\n'),
  );
  return b.addActionRowComponents((r) => r.setComponents(renewButton(guildId, rec)));
}

const qrUrl = (data) => `${hostingApi().qr}?size=240x240&margin=8&data=${encodeURIComponent(data)}`;

function orderStatusLine(o) {
  const need = hostingTimes.confirmations;
  const sol = cryptoCoins[o.coin]?.chain === 'sol';
  return {
    waiting: `⏳ Czekam na płatność - masz czas do ${ts(o.expiresAt, 't')} (${ts(o.expiresAt)})`,
    seen: sol ? '🔄 Płatność wykryta! Czekam na finalizację w sieci Solana (ok. 15 s)…' : `🔄 Płatność wykryta! Potwierdzenia: **${o.confirmations}/${need}**`,
    paid: '✅ Płatność potwierdzona - tworzę serwer…',
    creating: '✅ Płatność potwierdzona - tworzę serwer…',
    error: '⚠️ Płatność potwierdzona, ale panel chwilowo nie odpowiada - ponawiam automatycznie.',
    failed: '⚠️ Płatność potwierdzona - administracja dokończy zamówienie ręcznie (dostała powiadomienie).',
    done: o.renew ? '✅ Gotowe! Hosting przedłużony.' : '✅ Gotowe! Dane do panelu są w osobnej wiadomości.',
    expired: '⌛ Czas na płatność minął. Jeśli wysłałeś/aś środki, otwórz ticket - sprawdzimy to ręcznie.',
    cancelled: '❌ Zamówienie anulowane.',
  }[o.status];
}

function orderView(o, guildId) {
  const c = cryptoCoins[o.coin];
  const waiting = o.status === 'waiting';
  const color = o.status === 'done' ? colors.success : ['expired', 'cancelled'].includes(o.status) ? colors.neutral : colors.gold;
  const b = box(color);
  header(b, [title(o.renew ? 'Przedłużenie hostingu' : 'Płatność za hosting', c.emoji), `### ${orderStatusLine(o)}`].join('\n'), activeOrder(o) ? qrUrl(o.wallet) : null);
  sep(b);
  text(
    b,
    '>>> ' +
      [
        row('💰 Kwota', `\`${o.amount} ${c.label}\` (≈ ${o.pln} zł)`),
        row('🌐 Sieć', `**${c.network}**`),
        row('📬 Adres', `\`${o.wallet}\``),
        row('📦 Pakiet', `${planOf(o.plan)[0]} - ${planOf(o.plan)[1]}`),
        o.renew ? row('🔁 Serwer', `ID \`${o.renew}\``) : row('💻 Język', langLabel(o.lang)),
        o.txid ? row('🔗 Transakcja', `\`${o.txid.split(':')[0]}\``) : null,
        row('🧾 Zamówienie', `\`${o.id}\``),
      ]
        .filter(Boolean)
        .join('\n'),
  );
  if (activeOrder(o)) {
    sep(b);
    text(
      b,
      [
        `### ⚠️ ${x} Ważne`,
        point(`Wyślij **dokładnie \`${o.amount}\` ${c.label}** - co do ostatniej cyfry. Po tej kwocie rozpoznajemy Twoją płatność.`),
        point(`Tylko sieć **${c.network}**${c.token ? ` (token USDC: \`${c.token}\`)` : ''}. Wysłanie inną siecią = utrata środków.`),
        point('Opłatę sieci płacisz osobno. Wysyłasz z giełdy? Upewnij się, że **dojdzie** dokładnie ta kwota.'),
        point(`Serwer utworzy się sam po ${c.chain === 'sol' ? 'finalizacji transakcji (ok. 15 s)' : `**${hostingTimes.confirmations} potwierdzeniach** w sieci`}.`),
      ].join('\n'),
    );
    const buttons = [
      new ButtonBuilder().setCustomId(`hs:copy:${guildId}:${o.id}:addr`).setLabel('Skopiuj adres').setEmoji('📋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`hs:copy:${guildId}:${o.id}:amt`).setLabel('Skopiuj kwotę').setEmoji('💰').setStyle(ButtonStyle.Primary),
    ];
    if (waiting) buttons.push(new ButtonBuilder().setCustomId(`hs:cancel:${guildId}:${o.id}`).setLabel('Anuluj').setEmoji('❌').setStyle(ButtonStyle.Danger));
    b.addActionRowComponents((r) => r.setComponents(...buttons));
  }
  sep(b);
  footer(b);
  return b;
}

/** Dane do płatności w tickecie zakupu ręcznego. */
function manualPaymentView(form) {
  const plan = planOf(form.period);
  const coin = cryptoCoins[form.payment];
  const wallet = coin ? walletFor(form.payment) : null;
  const info = coin
    ? wallet && `Wyślij równowartość **${plan[1]}** w **${coin.label}** (sieć **${coin.network}**) na adres:\n\`${wallet}\``
    : null;
  // BLIK: numer telefonu właściciel podaje w tickecie - klient nie płaci, zanim go dostanie.
  const blik = form.payment === 'blik';
  const b = box(colors.gold);
  text(
    b,
    [
      title('Płatność', '💳'),
      '>>> ' + [row('📦 Pakiet', `${plan[0]} - **${plan[1]}**`), row('💳 Metoda', payLabel(form.payment))].join('\n'),
      '',
      `### 📬 ${x} Dane do płatności`,
      info || (blik ? '📱 **Numer telefonu do BLIK poda właściciel w tym tickecie.**\n⚠️ Nie wysyłaj pieniędzy, zanim go nie dostaniesz od właściciela.' : 'Właściciel poda je w tym tickecie.'),
      '',
      hostingLanguages[form.lang]?.manualOnly ? '-# 🧩 Inny język: właściciel ustali z Tobą szczegóły w tym tickecie.' : null,
      '-# Po wpłacie wyślij tutaj potwierdzenie (zrzut ekranu albo ID transakcji). Właściciel sprawdzi płatność, kliknie „Potwierdź”, a serwer utworzy się automatycznie.',
    ]
      .filter((l) => l !== null)
      .join('\n'),
  );
  return b;
}

function myHostingView(recs, orders, guildId) {
  const b = box();
  const lines = recs.map((rec) =>
    [
      `### ${rec.suspended ? '⛔' : '🟢'} ${x} ${rec.name}`,
      row('🆔 ID', `\`${rec.id}\``),
      row('💻 Język', langLabel(rec.lang)),
      row(rec.suspended ? '⛔ Zablokowany od' : '📅 Ważny do', rec.suspended ? ts(rec.suspendedAt ?? rec.expiresAt, 'f') : `${ts(rec.expiresAt, 'f')} (${ts(rec.expiresAt)})`),
    ].join('\n'),
  );
  const pending = orders.map((o) => row('⏳ Oczekująca płatność', `\`${o.amount} ${cryptoCoins[o.coin].label}\` - szczegóły w DM`));
  text(
    b,
    [title('Mój hosting', '🖥️'), lines.length ? lines.join('\n') : '*Nie masz jeszcze hostingu. Kup go na kanale z cennikiem albo w ticketach.*', ...pending, ...(recs.length && recs.every((r) => r.package) ? [] : ['', `-# 🌐 Panel: ${panelUrl() || '-'}`])].join('\n'),
  );
  // Każdy serwer ma swój rząd: „Przedłuż” i „Zmień nazwę” (limit wiadomości Discorda: 10 serwerów).
  for (const rec of recs.slice(0, 10)) b.addActionRowComponents((r) => r.setComponents(renewButton(guildId, rec), renameButton(guildId, rec)));
  if (recs.length > 10) text(b, `-# …i ${recs.length - 10} więcej - napisz do administracji.`);
  return b;
}

function hostingListView(recs, heading) {
  const now = Date.now();
  const status = (rec) => (rec.suspended ? '⛔' : rec.expiresAt - now < 3 * DAY ? '🟡' : '🟢');
  const lines = recs
    .sort((a, b) => a.expiresAt - b.expiresAt)
    .slice(0, 40)
    .map((rec) => `${status(rec)} \`#${rec.id}\` **${rec.name}** • <@${rec.userId}> • do ${ts(rec.expiresAt, 'd')} (${ts(rec.expiresAt)})`);
  const more = recs.length > 40 ? `\n-# …i ${recs.length - 40} więcej` : '';
  return notice([title(`${heading} (${recs.length})`, '🖥️'), lines.join('\n') || '*Brak serwerów.*'].join('\n') + more);
}

// ─── Formularze i przyciski hostingu ───────────────────────────────────

/** Nazwa serwera od klienta: bez znaków sterujących i podwójnych spacji, maks. 40 znaków. */
function cleanServerName(value) {
  const name = String(value ?? '')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  return name || null;
}

/** Nazwa serwera oczyszczona (pole „pay” = „auto:ltc” zostaje obsługiwane dla starszych formularzy). */
function normalizeHostingForm(form) {
  if (form.pay) [form.mode, form.payment] = form.pay.split(':');
  form.name = cleanServerName(form.name);
  return form;
}

function hostingFormError(form) {
  if (!form.lang || !form.period || !form.mode || !form.payment) return 'Uzupełnij wszystkie pola formularza.';
  if (!hostingPayments[form.payment] || !['auto', 'manual'].includes(form.mode)) return 'Wybierz sposób płatności z listy.';
  if (!form.renew && !validEmail(form.email)) return 'Podaj poprawny adres e-mail - to będzie login do panelu hostingu.';
  if (form.mode === 'auto') {
    if (!form.renew && hostingLanguages[form.lang]?.manualOnly) return 'Ten język obsługujemy tylko przy **zakupie ręcznym** - wybierz „⏳ Ręczny”.';
    if (!cryptoCoins[form.payment]) return 'Zakup automatyczny działa tylko z kryptowalutami (LTC, ETH, USDC, SOL). Wybierz krypto albo „⏳ Ręczny”.';
  }
  return null;
}

/** Kwota z unikalną końcówką (po niej bot rozpoznaje wpłatę na wspólny adres). */
function cryptoAmount(coinKey, pln, rate, taken) {
  const c = cryptoCoins[coinKey];
  const stepUnits = Math.round(c.step * 10 ** c.shown);
  const base = Math.ceil(pln / rate / c.step - 1e-9) * stepUnits;
  const free = [];
  for (let k = 1; k < 1000; k++) if (!taken.has(base + k)) free.push(k);
  if (!free.length) throw userError('Za dużo zamówień naraz - spróbuj za kilka minut.');
  const shownUnits = base + free[randomInt(free.length)];
  return { shownUnits, amount: unitsToString(shownUnits, c.shown), units: (BigInt(shownUnits) * 10n ** BigInt(c.decimals - c.shown)).toString() };
}

let priceCache = { at: 0, data: {} };
/** Kursy w PLN w formacie { litecoin: { pln: 400 }, … }. Najpierw Coinbase, a gdy nie odpowiada - CoinGecko. */
async function cryptoPricesPln() {
  if (Date.now() - priceCache.at < 120_000) return priceCache.data;
  const coins = Object.values(cryptoCoins);
  const errors = [];
  const sources = [
    async () => {
      // Coinbase podaje, ile danej waluty dostaniesz za 1 PLN - kurs to odwrotność.
      const rates = (await getJson(`${hostingApi().coinbase}?currency=PLN`))?.data?.rates ?? {};
      return Object.fromEntries(coins.filter((c) => Number(rates[c.label]) > 0).map((c) => [c.gecko, { pln: 1 / Number(rates[c.label]) }]));
    },
    async () => {
      const ids = [...new Set(coins.map((c) => c.gecko))].join(',');
      const key = hostingConfig.coingeckoApiKey;
      return getJson(`${hostingApi().prices}?ids=${ids}&vs_currencies=pln`, key ? { headers: { 'x-cg-demo-api-key': key } } : {});
    },
  ];
  for (const source of sources) {
    try {
      const data = await source();
      if (coins.every((c) => data?.[c.gecko]?.pln > 0)) {
        priceCache = { at: Date.now(), data };
        return data;
      }
      errors.push('niepełne kursy');
    } catch (err) {
      errors.push(err.message);
    }
  }
  throw new Error(`Brak kursów krypto: ${errors.join(' | ')}`);
}

async function createCryptoOrder(guildId, userId, form) {
  const coin = cryptoCoins[form.payment];
  const rate = (await cryptoPricesPln())?.[coin.gecko]?.pln;
  if (!rate) throw new Error(`Brak kursu ${coin.gecko}/PLN`);
  const g = guild(guildId);
  const taken = new Set(Object.values(g.hosting.orders).filter((o) => o.coin === form.payment && activeOrder(o)).map((o) => o.shownUnits));
  const pln = planPln(form.period);
  const amount = cryptoAmount(form.payment, pln, rate, taken);
  const id = `${Date.now().toString(36)}${randomInt(36 ** 3).toString(36)}`;
  const order = {
    id,
    userId,
    coin: form.payment,
    wallet: walletFor(form.payment),
    ...amount,
    pln,
    rate,
    plan: form.period,
    lang: form.lang,
    name: form.name ?? null,
    email: form.email ?? null,
    renew: form.renew ?? null,
    createdAt: Date.now(),
    expiresAt: Date.now() + hostingTimes.payMinutes * 60_000,
    status: 'waiting',
    confirmations: 0,
    attempts: 0,
  };
  updateGuild(guildId, (gg) => (gg.hosting.orders[id] = order));
  return order;
}

/** Powiadomienie admina o tym samym problemie najwyżej raz na 6 godzin. */
const adminAlertAt = new Map();
async function alertAdminOnce(client, guildId, key, content) {
  const id = `${guildId}:${key}`;
  if (Date.now() - (adminAlertAt.get(id) ?? 0) < 6 * 3600_000) return;
  adminAlertAt.set(id, Date.now());
  await hostingLog(client, guildId, content, colors.danger);
}

const chainDownView = (chain, err, consequence) =>
  [`### ⚠️ ${x} Nie mogę sprawdzić wpłat ${chain.toUpperCase()}`, row('Błąd', `\`${String(err.message).replace(/`/g, '').slice(0, 250)}\``), point(consequence), '-# Sprawdź: /hosting test'].join('\n');

/** Czy bot widzi teraz wpłaty na portfel? Jeśli nie - nie bierzemy zamówienia, bo wpłata klienta przeszłaby niezauważona. */
async function ensurePaymentVisible(client, guildId, coinKey) {
  const { chain } = cryptoCoins[coinKey];
  try {
    await scanChain(chain, walletFor(coinKey), new Set([coinKey]), Date.now());
  } catch (err) {
    console.error(`Hosting: zakup ${coinKey} zatrzymany, sieć ${chain.toUpperCase()} nie odpowiada:`, err.message);
    await alertAdminOnce(client, guildId, `zakup:${chain}`, chainDownView(chain, err, 'Zakup automatyczny tą kryptowalutą jest wstrzymany do czasu naprawy. Klienci mogą wybrać inną albo zakup ręczny.'));
    throw userError(`Płatność ${payLabel(coinKey)} jest chwilowo niedostępna. Wybierz inną kryptowalutę albo zakup ręczny.`);
  }
}

async function onAutoPurchase(i, guildId, form) {
  if (!hostingReady()) return replyV2(i, fail('Automatyczny zakup jest chwilowo wyłączony. Wybierz **⏳ zakup ręczny**.'));
  if (!walletFor(form.payment)) return replyV2(i, fail(`Płatność ${payLabel(form.payment)} jest chwilowo niedostępna. Wybierz inną kryptowalutę albo zakup ręczny.`));
  if (Object.values(guild(guildId).hosting.orders).some((o) => o.userId === i.user.id && activeOrder(o))) {
    return replyV2(i, fail('Masz już zamówienie czekające na płatność - szczegóły są w DM (tam możesz je anulować).'));
  }
  await i.deferReply({ flags: V2_EPHEMERAL });
  try {
    await ensurePaymentVisible(i.client, guildId, form.payment);
    if (!form.renew) {
      // Sprawdzamy wszystko przed płatnością, żeby klient nie zapłacił za coś, czego bot nie utworzy.
      await eggInfo(form.lang).catch((err) => {
        console.error(`Hosting: jajko ${form.lang}:`, err.message);
        throw userError('Ten język jest chwilowo niedostępny w zakupie automatycznym. Wybierz zakup ręczny.');
      });
    }
    const order = await createCryptoOrder(guildId, i.user.id, form);
    const dm = await sendHostingDm(i.client, i.user.id, orderView(order, guildId));
    if (!dm) {
      updateGuild(guildId, () => (order.status = 'cancelled'));
      return i.editReply({ components: [fail('Nie mogę wysłać Ci wiadomości prywatnej. Włącz DM od członków serwera (Ustawienia prywatności serwera) i spróbuj ponownie.')], flags: V2 });
    }
    updateGuild(guildId, () => (order.dm = { channelId: dm.channelId, messageId: dm.id }));
    await syncOrder(i.client, guildId, order);
    await i.editReply({
      components: [ok(`Dane do płatności są w DM: **${order.amount} ${cryptoCoins[order.coin].label}**. Masz ${hostingTimes.payMinutes} minut na wpłatę.`)],
      flags: V2,
    });
  } catch (err) {
    if (!err.userFacing) console.error('Hosting (zakup):', err);
    const message = err.userFacing ? err.message : 'Nie udało się przygotować płatności (kurs lub panel nie odpowiada). Spróbuj za chwilę albo wybierz zakup ręczny.';
    await i.editReply({ components: [fail(message)], flags: V2 });
  }
}

async function updateOrderMessage(client, guildId, o) {
  if (!o.dm) return;
  const channel = await client.channels.fetch(o.dm.channelId).catch(() => null);
  const message = await channel?.messages.fetch(o.dm.messageId).catch(() => null);
  await message?.edit({ components: [orderView(o, guildId)], flags: V2 }).catch(() => {});
}

// ─── Logi zakupów automatycznych: jedna wiadomość na zamówienie, aktualizowana na żywo ───

const purchaseLogChannel = (guildId) => {
  const { settings } = guild(guildId);
  return settings.purchaseLogChannelId ?? ticketLogFor(settings, 'hosting');
};

function orderLogStatus(o) {
  const c = cryptoCoins[o.coin];
  return {
    waiting: `⏳ Czeka na wpłatę (do ${ts(o.expiresAt, 't')})`,
    seen: c.chain === 'sol' ? '🔄 Wpłata wykryta - czeka na finalizację' : `🔄 Wpłata wykryta - potwierdzenia ${o.confirmations}/${hostingTimes.confirmations}`,
    paid: '✅ Opłacone - tworzenie serwera',
    creating: '✅ Opłacone - tworzenie serwera',
    error: '⚠️ Opłacone, błąd panelu - bot ponawia',
    failed: '❌ Opłacone, ale serwer NIE powstał - dokończ ręcznie',
    done: o.renew ? '🖥️ Zrealizowane - hosting przedłużony' : '🖥️ Zrealizowane - serwer utworzony',
    expired: '⌛ Wygasło - brak wpłaty',
    cancelled: '❌ Anulowane przez klienta',
  }[o.status];
}

function orderLogView(o) {
  const c = cryptoCoins[o.coin];
  const plan = planOf(o.plan);
  const color =
    o.status === 'done' ? colors.success : ['failed', 'error'].includes(o.status) ? colors.danger : ['expired', 'cancelled'].includes(o.status) ? colors.neutral : colors.gold;
  const tx = o.txid ? `\`${String(o.txid).split(':')[0]}\`` : null;
  return notice(
    [
      `### 🧾 ${x} Zamówienie \`${o.id}\`${o.renew ? ' • przedłużenie' : ''}`,
      row('Status', `**${orderLogStatus(o)}**`),
      row('Klient', `<@${o.userId}> (\`${o.userId}\`)`),
      row('Pakiet', `${plan[0]} - ${plan[1]}`),
      o.renew ? row('Serwer', `ID \`${o.renew}\``) : row('Język', langLabel(o.lang)),
      o.renew ? null : row('Nazwa serwera', o.name ? `\`${o.name}\`` : '*domyślna*'),
      row('Kwota', `\`${o.amount} ${c.label}\` (${c.network}) ≈ ${o.pln} zł • kurs ${Number(o.rate).toFixed(2)} zł`),
      row('Adres', `\`${o.wallet}\``),
      '',
      point(`🧾 Utworzone ${ts(o.createdAt, 'T')}`),
      o.seenAt ? point(`🔄 Wpłata wykryta ${ts(o.seenAt, 'T')} • tx ${tx}`) : null,
      o.paidAt ? point(`✅ Potwierdzona ${ts(o.paidAt, 'T')}`) : null,
      o.doneAt ? point(`🖥️ Serwer \`#${o.serverId}\` ${o.renew ? 'przedłużony' : 'utworzony'} ${ts(o.doneAt, 'T')}`) : null,
      o.endedAt ? point(`${o.status === 'expired' ? '⌛ Wygasło' : '❌ Anulowane'} ${ts(o.endedAt, 'T')}`) : null,
      o.lastError && o.status !== 'done' ? point(`⚠️ Błąd (próba ${o.attempts}): \`${String(o.lastError).slice(0, 150)}\``) : null,
      o.status === 'failed' ? point(o.renew ? `Przedłuż ręcznie: \`/hosting przedluz serwer:${o.renew}\`` : 'Utwórz ręcznie: `/hosting utworz` (klient zapłacił).') : null,
    ]
      .filter((l) => l !== null)
      .join('\n'),
    color,
  );
}

async function updateOrderLog(client, guildId, o) {
  if (o.log) {
    const channel = await client.channels.fetch(o.log.channelId).catch(() => null);
    const message = await channel?.messages.fetch(o.log.messageId).catch(() => null);
    if (message) return message.edit({ components: [orderLogView(o)], flags: V2, allowedMentions: { parse: [] } }).catch(() => {});
  }
  const channelId = purchaseLogChannel(guildId);
  const channel = channelId ? await client.channels.fetch(channelId).catch(() => null) : null;
  const message = await channel?.send({ components: [orderLogView(o)], flags: V2, allowedMentions: { parse: [] } }).catch(() => null);
  if (message) updateGuild(guildId, () => (o.log = { channelId: message.channelId ?? channelId, messageId: message.id }));
}

/** Aktualizuje wiadomość klienta (DM) i log zamówienia. */
async function syncOrder(client, guildId, o) {
  await updateOrderMessage(client, guildId, o);
  await updateOrderLog(client, guildId, o);
}

function renewModal(guildId, serverId) {
  return new ModalBuilder()
    .setCustomId(`hs:renewsubmit:${guildId}:${serverId}`)
    .setTitle('🔁 Przedłuż hosting')
    .addLabelComponents(
      ['period', 'mode', 'payment'].map((id) => {
        const f = ticketTypes.hosting.fields.find((field) => field.id === id);
        return new LabelBuilder()
          .setLabel(f.label)
          .setStringSelectMenuComponent(
            new StringSelectMenuBuilder()
              .setCustomId(id)
              .setPlaceholder('Wybierz…')
              .addOptions(f.select.map(selectOption)),
          );
      }),
    );
}

async function onRenewSubmit(i, guildId, serverId) {
  const rec = hostingServers(guildId)[serverId];
  if (!rec || rec.deleted) return replyV2(i, fail('Ten serwer już nie istnieje.'));
  if (rec.userId !== i.user.id) return replyV2(i, fail('To nie jest Twój serwer.'));
  const form = normalizeHostingForm({
    lang: rec.lang,
    period: i.fields.getStringSelectValues('period')[0],
    mode: i.fields.getStringSelectValues('mode')[0],
    payment: i.fields.getStringSelectValues('payment')[0],
    renew: String(serverId),
  });
  const error = hostingFormError(form);
  if (error) return replyV2(i, fail(error));
  if (form.mode === 'auto') return onAutoPurchase(i, guildId, form);
  const discordGuild = i.client.guilds.cache.get(guildId);
  if (!discordGuild) return replyV2(i, fail('Nie widzę serwera Discord sklepu.'));
  const open = openTicketsOf(guildId, i.user.id);
  if (open.length >= guild(guildId).settings.maxOpen) return replyV2(i, fail(`Masz już otwarty ticket: ${open.map((t) => `<#${t.channelId}>`).join(', ')}`));
  await i.deferReply({ flags: V2_EPHEMERAL });
  const { channel, error: ticketError } = await createTicket(i.client, discordGuild, i.user, 'hosting', form);
  await i.editReply({ components: [ticketError ? fail(ticketError) : ok(`Ticket przedłużenia utworzony: ${channel}`)], flags: V2 });
}

const confirmingTickets = new Set();

/** Staff potwierdza płatność w tickecie → bot tworzy albo przedłuża serwer i prosi klienta o voucha. */
async function onHostingConfirm(i) {
  const { ticket, error } = staffTicket(i);
  if (error) return replyV2(i, fail(error));
  if (ticket.type !== 'hosting' || !ticket.form?.lang) return replyV2(i, fail('To nie jest ticket zakupu hostingu.'));
  if (ticket.hostingServerId) return replyV2(i, fail('Hosting z tego ticketu jest już aktywny.'));
  if (hostingLanguages[ticket.form.lang]?.manualOnly) return replyV2(i, fail('Inny język: utwórz serwer ręcznie w panelu, a potem przypisz go komendą `/hosting dodaj`.'));
  if (!hostingReady()) return replyV2(i, fail('Brak konfiguracji panelu (config.json → hosting). Uzupełnij ją i zrestartuj bota.'));
  if (confirmingTickets.has(ticket.channelId)) return replyV2(i, fail('Serwer już się tworzy…'));
  confirmingTickets.add(ticket.channelId);
  await i.deferReply();
  try {
    const res = await activateHosting(i.client, i.guildId, {
      key: `t-${ticket.channelId}`,
      userId: ticket.userId,
      lang: ticket.form.lang,
      name: ticket.form.name,
      plan: ticket.form.period,
      email: ticket.form.email,
      renew: ticket.form.renew,
      payment: ticket.form.payment,
      source: `ręcznie, potwierdził <@${i.user.id}>`,
    });
    const plan = planOf(ticket.form.period);
    const lc = guild(i.guildId).settings.lcChannelId;
    const deal = { product: `${ticket.form.renew ? 'Przedłużenie hostingu' : 'Hosting'} ${plan[0]}`, price: plan[1], payment: repPaymentOf(ticket.form.payment), sellerId: i.user.id };
    updateGuild(i.guildId, (gg) => Object.assign(gg.tickets[ticket.channelId], { hostingServerId: res.rec.id, deal, decidedBy: i.user.id, awaitingRep: Boolean(lc) }));
    const updated = getTicket(i.guildId, ticket.channelId);
    const user = await i.client.users.fetch(updated.userId);
    const card = await i.channel.messages.fetch(updated.messageId).catch(() => null);
    await card?.edit({ components: [ticketMessage(updated, user)], flags: V2 }).catch(() => {});
    await i.editReply({
      components: [
        notice(
          [
            `### ✅ ${x} ${ticket.form.renew ? 'Hosting przedłużony' : 'Serwer utworzony'}`,
            row('🖥️ Serwer', `\`${res.rec.name}\` (ID \`${res.rec.id}\`)`),
            row('📅 Ważny do', ts(res.rec.expiresAt, 'f')),
            row('📩 Klient', res.dmOk === null ? 'nowy termin widzi w panelu klienta' : res.dmOk ? 'dostał szczegóły w DM' : 'ma zablokowane DM - szczegóły poniżej'),
          ].join('\n'),
          colors.success,
        ),
      ],
      flags: V2,
    });
    if (!res.dmOk && res.account) await i.channel.send({ components: [hostingReadyView(res.rec, res.account, i.guildId)], flags: V2 });
    if (lc) await i.channel.send({ components: [repRequestView(updated, lc)], flags: V2, allowedMentions: { users: [updated.userId] } });
  } catch (err) {
    if (!err.userFacing) console.error('Hosting (potwierdzenie):', err);
    await i.editReply({ components: [fail(err.userFacing ? err.message : describeError(err))], flags: V2 });
  } finally {
    confirmingTickets.delete(ticket.channelId);
  }
}

function renameModal(guildId, rec) {
  return new ModalBuilder()
    .setCustomId(`hs:renamesubmit:${guildId}:${rec.id}`)
    .setTitle('✏️ Nazwa serwera')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Nowa nazwa serwera')
        .setTextInputComponent(new TextInputBuilder().setCustomId('name').setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(40).setValue(rec.name.slice(0, 40))),
    );
}

/** Właściciel serwera (albo staff na serwerze Discord) może zmienić jego nazwę w panelu. */
function canManageHosting(i, rec) {
  return rec.userId === i.user.id || (i.inGuild?.() && isStaff(i.member, guild(i.guildId).settings));
}

async function onRenameSubmit(i, guildId, rec) {
  const name = cleanServerName(i.fields.getTextInputValue('name'));
  if (!name) return replyV2(i, fail('Nazwa nie może być pusta.'));
  if (!hostingReady()) return replyV2(i, fail('Panel jest chwilowo niedostępny. Spróbuj później.'));
  await i.deferReply({ flags: V2_EPHEMERAL });
  try {
    // PATCH /details wymaga też właściciela i external_id - przepisujemy obecne wartości.
    const a = (await ptero('GET', `/servers/${rec.id}`)).attributes;
    await ptero('PATCH', `/servers/${rec.id}/details`, { name, user: a.user, external_id: a.external_id ?? null, description: a.description ?? null });
    const old = rec.name;
    updateGuild(guildId, () => (rec.name = name));
    await hostingLog(i.client, guildId, `### ✏️ ${x} Zmiana nazwy serwera\n${row('Serwer', `\`#${rec.id}\` ${old} → **${name}**`)}\n${row('Przez', `<@${i.user.id}>`)}`);
    await i.editReply({ components: [ok(`Nowa nazwa serwera: **${name}**`)], flags: V2 });
  } catch (err) {
    if (!err.userFacing) console.error('Hosting (nazwa):', err);
    await i.editReply({ components: [fail(notFound(err) ? 'Ten serwer już nie istnieje w panelu.' : 'Nie udało się zmienić nazwy - spróbuj za chwilę.')], flags: V2 });
  }
}

/** Przyciski i formularze hostingu (działają też w DM, więc guildId jest w customId). */
async function routeHosting(i) {
  const [, action, guildId, id, extra] = i.customId.split(':');
  if (action === 'confirm' && i.isButton()) return onHostingConfirm(i);
  if (action === 'renew' && i.isButton()) {
    const rec = hostingServers(guildId)[id];
    if (!rec || rec.deleted) return replyV2(i, fail('Ten serwer już nie istnieje.'));
    if (rec.userId !== i.user.id) return replyV2(i, fail('To nie jest Twój serwer.'));
    return i.showModal(renewModal(guildId, id));
  }
  if (action === 'renewsubmit' && i.isModalSubmit()) return onRenewSubmit(i, guildId, id);
  if (action === 'rename' || action === 'renamesubmit') {
    const rec = hostingServers(guildId)[id];
    if (!rec || rec.deleted) return replyV2(i, fail('Ten serwer już nie istnieje.'));
    if (!canManageHosting(i, rec)) return replyV2(i, fail('To nie jest Twój serwer.'));
    if (action === 'rename' && i.isButton()) return i.showModal(renameModal(guildId, rec));
    if (action === 'renamesubmit' && i.isModalSubmit()) return onRenameSubmit(i, guildId, rec);
  }
  const order = guild(guildId).hosting.orders[id];
  if (!order || order.userId !== i.user.id) return replyV2(i, fail('Nie znaleziono zamówienia.'));
  if (action === 'copy' && i.isButton()) {
    // Zwykły tekst (bez Components V2) - na telefonie łatwo go skopiować przytrzymaniem.
    return i.reply({ content: extra === 'addr' ? order.wallet : order.amount, flags: MessageFlags.Ephemeral });
  }
  if (action === 'cancel' && i.isButton()) {
    if (order.status !== 'waiting') return replyV2(i, fail('Tego zamówienia nie można już anulować (płatność została wykryta albo zamówienie się zakończyło).'));
    updateGuild(guildId, () => Object.assign(order, { status: 'cancelled', endedAt: Date.now() }));
    await i.update({ components: [orderView(order, guildId)] });
    return updateOrderLog(i.client, guildId, order);
  }
}

// ─── Sprawdzanie blockchainu ───────────────────────────────────────────
// Każdy skaner zwraca wpłaty na adres: { txid, coin, units (BigInt), confirmations, time }.

// Litecoin: dwa niezależne źródła. Bot zaczyna od tego, które ostatnio działało.
const ltcSources = [
  { name: 'litecoinspace.org', scan: scanLtcEsplora },
  { name: 'BlockCypher', scan: scanLtcBlockcypher },
];
let ltcSource = 0;

async function scanLtc(wallet, since) {
  const errors = [];
  for (let n = 0; n < ltcSources.length; n++) {
    const idx = (ltcSource + n) % ltcSources.length;
    try {
      const txs = await ltcSources[idx].scan(wallet, since);
      ltcSource = idx;
      return txs;
    } catch (err) {
      errors.push(`${ltcSources[idx].name}: ${err.message}`);
    }
  }
  throw new Error(errors.join(' | '));
}

async function scanLtcBlockcypher(wallet, since) {
  const data = await getJson(`${hostingApi().ltcBlockcypher}/addrs/${wallet}?limit=50`, { timeout: 12_000 });
  // Wyjścia na nasz adres mają tx_input_n = -1. Jedna transakcja może mieć kilka wyjść - sumujemy.
  const byTx = new Map();
  for (const ref of [...(data?.unconfirmed_txrefs ?? []), ...(data?.txrefs ?? [])]) {
    if (ref.tx_input_n !== -1) continue;
    const time = Date.parse(ref.confirmed ?? ref.received ?? '') || Date.now();
    const prev = byTx.get(ref.tx_hash);
    byTx.set(ref.tx_hash, {
      txid: ref.tx_hash,
      coin: 'ltc',
      units: (prev?.units ?? 0n) + BigInt(ref.value),
      confirmations: Math.max(prev?.confirmations ?? 0, ref.confirmations ?? 0),
      time,
    });
  }
  return [...byTx.values()].filter((t) => t.units > 0n && t.time >= since);
}

async function scanLtcEsplora(wallet, since) {
  const api = hostingApi().ltc;
  const [tip, txs] = await Promise.all([getJson(`${api}/blocks/tip/height`, { timeout: 12_000 }), getJson(`${api}/address/${wallet}/txs`, { timeout: 12_000 })]);
  const out = [];
  for (const tx of txs ?? []) {
    const units = (tx.vout ?? []).filter((v) => v.scriptpubkey_address === wallet).reduce((sum, v) => sum + BigInt(v.value), 0n);
    const time = tx.status?.block_time ? tx.status.block_time * 1000 : Date.now();
    if (units <= 0n || time < since) continue;
    const confirmations = tx.status?.confirmed ? Number(tip) - tx.status.block_height + 1 : 0;
    out.push({ txid: tx.txid, coin: 'ltc', units, confirmations, time });
  }
  return out;
}

// Ethereum: Etherscan (gdy jest etherscanApiKey), a potem Blockscout. Blockscout bywa zablokowany przez Cloudflare na serwerach w centrach danych.
// Darmowy klucz Etherscan: 3 zapytania na sekundę. Ustawiamy je w kolejce co 0,4 s (razem dla wszystkich zakupów i sprawdzeń).
const ETHERSCAN_GAP_MS = 400;
let etherscanQueue = Promise.resolve();
function etherscanTurn() {
  const turn = etherscanQueue;
  etherscanQueue = turn.then(() => hostingDelay(ETHERSCAN_GAP_MS));
  return turn;
}

async function etherscanGet(url) {
  for (let attempt = 0; ; attempt++) {
    await etherscanTurn();
    const data = await getJson(url, { timeout: 12_000 });
    // Limit mógł zostać przekroczony (np. ten sam klucz w innym bocie) - czekamy i próbujemy ponownie.
    if (attempt < 2 && /rate limit/i.test(`${data?.message} ${typeof data?.result === 'string' ? data.result : ''}`)) {
      await hostingDelay(1100);
      continue;
    }
    return data;
  }
}

async function ethApi(params) {
  const key = hostingConfig.etherscanApiKey;
  const sources = [
    ...(key ? [['Etherscan', `https://api.etherscan.io/v2/api?chainid=1&apikey=${encodeURIComponent(key)}&`]] : []),
    ['Blockscout', `${hostingApi().eth}?`],
  ];
  const errors = [];
  for (const [name, base] of sources) {
    try {
      const url = base + new URLSearchParams(params);
      const data = name === 'Etherscan' ? await etherscanGet(url) : await getJson(url, { timeout: 12_000 });
      if (Array.isArray(data?.result)) return data.result;
      if (/no .*(transactions|records|transfers)/i.test(`${data?.message} ${data?.result}`)) return [];
      throw new Error(`${data?.message ?? 'zła odpowiedź'} ${typeof data?.result === 'string' ? data.result : ''}`.trim());
    } catch (err) {
      errors.push(`${name}: ${/just a moment|cloudflare/i.test(err.message) ? `HTTP ${err.status ?? 403}, blokada Cloudflare` : err.message.slice(0, 100)}`);
    }
  }
  throw new Error(`${errors.join(' | ')}${key ? '' : ' • wpisz darmowy klucz `etherscanApiKey` w config.json → hosting'}`);
}

let ethTip = { at: 0, n: 0 };
async function ethBlockNumber() {
  if (Date.now() - ethTip.at < 10_000) return ethTip.n;
  const d = await getJson(hostingApi().ethRpc, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
  });
  ethTip = { at: Date.now(), n: parseInt(d.result, 16) };
  return ethTip.n;
}

async function scanEth(wallet, coins, since) {
  const base = { module: 'account', address: wallet, sort: 'desc', page: 1, offset: 50 };
  const found = [];
  if (coins.has('eth')) {
    for (const tx of await ethApi({ ...base, action: 'txlist' })) {
      if (tx.isError !== '1' && tx.txreceipt_status !== '0') found.push({ tx, coin: 'eth', txid: tx.hash });
    }
    // Wypłaty z giełd i portfeli-kontraktów przychodzą jako transakcje wewnętrzne.
    for (const tx of await ethApi({ ...base, action: 'txlistinternal' })) {
      if (tx.isError !== '1') found.push({ tx, coin: 'eth', txid: `${tx.hash}:internal` });
    }
  }
  if (coins.has('usdc_eth')) {
    const token = cryptoCoins.usdc_eth.token;
    for (const tx of await ethApi({ ...base, action: 'tokentx', contractaddress: token })) {
      if (String(tx.contractAddress).toLowerCase() === token) found.push({ tx, coin: 'usdc_eth', txid: `${tx.hash}:${tx.logIndex ?? 0}` });
    }
  }
  const out = [];
  let tip = null;
  for (const { tx, coin, txid } of found) {
    const time = Number(tx.timeStamp) * 1000;
    if (String(tx.to).toLowerCase() !== wallet.toLowerCase() || time < since) continue;
    let confirmations = tx.confirmations === undefined || tx.confirmations === '' ? NaN : Number(tx.confirmations);
    if (Number.isNaN(confirmations)) {
      tip ??= await ethBlockNumber();
      confirmations = tip - Number(tx.blockNumber) + 1;
    }
    out.push({ txid, coin, units: BigInt(tx.value), confirmations, time });
  }
  return out;
}

// Serwer Solany, który ostatnio odpowiadał (bot zaczyna od niego).
let solEndpoint = null;
const solEndpoints = () => [...new Set([hostingConfig.solRpc, solEndpoint, hostingApi().sol, ...(hostingApi().solFallbacks ?? [])].filter(Boolean))];

async function solRpc(method, params) {
  const errors = [];
  for (const url of solEndpoints()) {
    try {
      const d = await getJson(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        timeout: 12_000,
      });
      if (d?.error) throw new Error(`${new URL(url).host}: ${d.error.message}`);
      solEndpoint = url;
      return d?.result;
    } catch (err) {
      errors.push(err.message);
    }
  }
  throw new Error(`Solana: ${errors.join(' | ')}`);
}

/** Ile SOL i USDC (w najmniejszych jednostkach) dostał portfel w transakcji. */
function parseSolTx(tx, wallet, mint) {
  if (!tx?.meta || tx.meta.err) return { sol: 0n, usdc: 0n };
  const keys = (tx.transaction?.message?.accountKeys ?? []).map((k) => (typeof k === 'string' ? k : k.pubkey));
  const idx = keys.indexOf(wallet);
  const sol = idx >= 0 ? BigInt(tx.meta.postBalances[idx]) - BigInt(tx.meta.preBalances[idx]) : 0n;
  const tokens = (list) => (list ?? []).filter((t) => t.mint === mint && t.owner === wallet).reduce((sum, t) => sum + BigInt(t.uiTokenAmount.amount), 0n);
  return { sol, usdc: tokens(tx.meta.postTokenBalances) - tokens(tx.meta.preTokenBalances) };
}

const solTxCache = new Map();
let solTokenAccounts = { at: 0, wallet: '', list: [] };

async function scanSol(wallet, coins, since) {
  const mint = cryptoCoins.usdc_sol.token;
  // Portfel łapie SOL i pierwszą wpłatę USDC (gdy tworzy się konto tokenu); kolejne USDC trafiają na konto tokenu.
  const addresses = [wallet];
  if (coins.has('usdc_sol')) {
    const stale = solTokenAccounts.wallet !== wallet || !solTokenAccounts.list.length || Date.now() - solTokenAccounts.at > 10 * 60_000;
    if (stale) {
      const res = await solRpc('getTokenAccountsByOwner', [wallet, { mint }, { encoding: 'jsonParsed', commitment: 'confirmed' }]);
      solTokenAccounts = { at: Date.now(), wallet, list: (res?.value ?? []).map((v) => v.pubkey) };
    }
    addresses.push(...solTokenAccounts.list);
  }
  const sigs = new Map();
  for (const address of addresses) {
    for (const s of (await solRpc('getSignaturesForAddress', [address, { limit: 25, commitment: 'confirmed' }])) ?? []) {
      if (s.err || (s.blockTime && s.blockTime * 1000 < since)) continue;
      if (sigs.get(s.signature)?.confirmationStatus !== 'finalized') sigs.set(s.signature, s);
    }
  }
  const out = [];
  for (const s of sigs.values()) {
    let parsed = solTxCache.get(s.signature);
    if (!parsed) {
      const tx = await solRpc('getTransaction', [s.signature, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]);
      if (!tx) continue;
      parsed = parseSolTx(tx, wallet, mint);
      solTxCache.set(s.signature, parsed);
      if (solTxCache.size > 1000) solTxCache.delete(solTxCache.keys().next().value);
    }
    const confirmations = s.confirmationStatus === 'finalized' ? hostingTimes.confirmations : s.confirmationStatus === 'confirmed' ? 1 : 0;
    const time = (s.blockTime ?? Math.floor(Date.now() / 1000)) * 1000;
    if (parsed.sol > 0n && coins.has('sol')) out.push({ txid: s.signature, coin: 'sol', units: parsed.sol, confirmations, time });
    if (parsed.usdc > 0n && coins.has('usdc_sol')) out.push({ txid: `${s.signature}:usdc`, coin: 'usdc_sol', units: parsed.usdc, confirmations, time });
  }
  return out;
}

function scanChain(chain, wallet, coins, since) {
  if (chain === 'ltc') return scanLtc(wallet, since);
  if (chain === 'eth') return scanEth(wallet, coins, since);
  if (chain === 'sol') return scanSol(wallet, coins, since);
  return Promise.resolve([]);
}

// ─── Pętla hostingu: płatności co 30 s, terminy co 5 minut ─────────────

async function fulfilOrder(client, guildId, o) {
  updateGuild(guildId, () => Object.assign(o, { status: 'creating', attempts: (o.attempts ?? 0) + 1 }));
  await syncOrder(client, guildId, o);
  try {
    const res = await activateHosting(client, guildId, {
      key: o.id,
      userId: o.userId,
      lang: o.lang,
      name: o.name,
      plan: o.plan,
      email: o.email,
      renew: o.renew,
      payment: o.coin,
      source: `automatycznie, ${o.amount} ${cryptoCoins[o.coin].label}, tx \`${String(o.txid).split(':')[0]}\``,
    });
    updateGuild(guildId, () => Object.assign(o, { status: 'done', serverId: res.rec.id, doneAt: Date.now() }));
  } catch (err) {
    const final = err.userFacing || o.attempts >= 10;
    updateGuild(guildId, () => Object.assign(o, { status: final ? 'failed' : 'error', lastError: String(err.message).slice(0, 300) }));
    if (!o.errorNotified || final) {
      updateGuild(guildId, () => (o.errorNotified = true));
      await hostingLog(
        client,
        guildId,
        [
          `### ⚠️ ${x} Opłacone zamówienie nie zostało zrealizowane${final ? '' : ' (ponawiam)'}`,
          row('Klient', `<@${o.userId}>`),
          row('Zamówienie', `\`${o.id}\` • ${o.amount} ${cryptoCoins[o.coin].label} • tx \`${String(o.txid).split(':')[0]}\``),
          row('Błąd', `\`${String(err.message).slice(0, 200)}\``),
          final ? point(o.renew ? `Przedłuż ręcznie: \`/hosting przedluz serwer:${o.renew}\`` : 'Utwórz ręcznie: `/hosting utworz` (klient już zapłacił).') : null,
        ]
          .filter(Boolean)
          .join('\n'),
        colors.danger,
      );
    }
  }
  await syncOrder(client, guildId, o);
}

const dbProblemView = (list) =>
  [
    `### ⚠️ ${x} Uszkodzony plik bazy`,
    ...list.map((p) => point(p.from ? `\`${p.file}\` - przywrócony z kopii z ${ts(backupTime(p.from), 'f')}. Zmiany po tej godzinie przepadły.` : `\`${p.file}\` - **nie ma kopii**, bot działa bez tych danych.`)),
    '-# Uszkodzone pliki zostały w folderze data/<ID serwera>/ z dopiskiem „uszkodzony”.',
  ].join('\n');

// Po wygaśnięciu albo anulowaniu bot jeszcze przez 6 h (co 5 minut) patrzy, czy wpłata nie przyszła spóźniona.
// Wpłaty poniżej minPln (spam na Solanie, resztki) są pomijane.
const strayRules = { watchHours: 6, everyMinutes: 5, minPln: 0.5 };
const lastStrayScan = new Map();
const watchedOrder = (o, now) => ['expired', 'cancelled'].includes(o.status) && !o.txid && now - o.endedAt < strayRules.watchHours * 3600_000;

const txExplorer = {
  ltc: (tx) => `https://litecoinspace.org/tx/${tx}`,
  eth: (tx) => `https://etherscan.io/tx/${tx}`,
  sol: (tx) => `https://solscan.io/tx/${tx}`,
};

/** Kwota bez zbędnych zer na końcu: 0.012000 → 0.012. */
const shortUnits = (units, decimals) => unitsToString(units, decimals).replace(/\.?0+$/, '');

function strayPaymentView(tx, candidates) {
  const coin = cryptoCoins[tx.coin];
  const hash = String(tx.txid).split(':')[0];
  const pln = (Number(tx.units) / 10 ** coin.decimals) * candidates[0].rate;
  const lines = candidates.slice(0, 5).map((o) => {
    const diff = tx.units - BigInt(o.units);
    const amount =
      diff === 0n ? (tx.time > o.expiresAt ? '**kwota się zgadza**, ale wpłata przyszła po czasie' : '**kwota się zgadza**, ale bot nie zauważył jej na czas') : `miało być \`${o.amount}\` (${diff > 0n ? 'za dużo' : 'za mało'} o \`${shortUnits(diff > 0n ? diff : -diff, coin.decimals)}\`)`;
    const status = { expired: ' • wygasło', cancelled: ' • anulowane' }[o.status] ?? '';
    const what = o.renew ? `przedłużenie serwera \`#${o.renew}\`` : `${langLabel(o.lang)}, ${planOf(o.plan)[0]}`;
    return point(`<@${o.userId}> • \`${o.id}\`${status} • ${what}${o.email ? ` • \`${o.email}\`` : ''}\n${amount}`);
  });
  return [
    `### ⚠️ ${x} Nierozpoznana wpłata krypto`,
    row('Kwota', `\`${shortUnits(tx.units, coin.decimals)} ${coin.label}\` (${coin.network}) ≈ ${pln.toFixed(2)} zł`),
    row('Transakcja', `[\`${hash.slice(0, 12)}…\`](${txExplorer[coin.chain](hash)}) • ${ts(tx.time, 'f')}`),
    '',
    `**${candidates.length === 1 ? 'Możliwe zamówienie' : 'Możliwe zamówienia'}:**`,
    ...lines,
    candidates.length > 5 ? `-# i ${candidates.length - 5} innych (/hosting zamowienia)` : null,
    '',
    point('Bot **nie zrealizował** tej wpłaty. Dopytaj klienta, a potem użyj `/hosting utworz` albo `/hosting przedluz`.'),
    '-# Jeśli to Twoja inna wpłata na ten portfel (np. za bota), zignoruj tę wiadomość.',
  ]
    .filter((l) => l !== null)
    .join('\n');
}

/** Wpłaty na portfel, które nie pasują do żadnego zamówienia → jeden alert na transakcję. */
async function reportStrayPayments(client, guildId, txs, orders, used) {
  const g = guild(guildId);
  for (const tx of txs) {
    if (used.has(tx.txid) || g.hosting.unknownTx.includes(tx.txid)) continue;
    const candidates = orders
      .filter((o) => o.coin === tx.coin && !o.txid && tx.time >= o.createdAt - 2 * 60_000)
      .filter((o) => (Number(tx.units) / 10 ** cryptoCoins[tx.coin].decimals) * o.rate >= strayRules.minPln)
      // Najpierw zamówienie z najbliższą kwotą.
      .sort((a, b) => Math.abs(Number(tx.units - BigInt(a.units))) - Math.abs(Number(tx.units - BigInt(b.units))));
    if (!candidates.length) continue;
    updateGuild(guildId, (gg) => (gg.hosting.unknownTx = [...gg.hosting.unknownTx, tx.txid].slice(-500)));
    console.warn(`⚠️ Hosting: nierozpoznana wpłata ${shortUnits(tx.units, cryptoCoins[tx.coin].decimals)} ${cryptoCoins[tx.coin].label}, tx ${tx.txid}, możliwe zamówienia: ${candidates.map((o) => o.id).join(', ')}`);
    await hostingLog(client, guildId, strayPaymentView(tx, candidates), colors.warning);
  }
}

async function processOrders(client, guildId) {
  const g = guild(guildId);
  const now = Date.now();
  const grace = 5 * 60_000;
  const orders = Object.values(g.hosting.orders);
  const need = hostingTimes.confirmations;

  for (const o of orders.filter((o) => o.status === 'waiting' && now > o.expiresAt + grace)) {
    updateGuild(guildId, () => Object.assign(o, { status: 'expired', endedAt: now }));
    await syncOrder(client, guildId, o);
  }

  // Jedno zapytanie na sieć i portfel, niezależnie od liczby zamówień.
  const groups = new Map();
  for (const o of orders.filter(activeOrder)) {
    const key = `${cryptoCoins[o.coin].chain}|${o.wallet}`;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  // Niedawno zakończone bez wpłaty: rzadsze sprawdzanie, tylko pod kątem spóźnionych wpłat.
  const watched = new Map();
  for (const o of orders.filter((o) => watchedOrder(o, now))) {
    const key = `${cryptoCoins[o.coin].chain}|${o.wallet}`;
    if (now - (lastStrayScan.get(`${guildId}|${key}`) ?? 0) < strayRules.everyMinutes * 60_000) continue;
    watched.set(key, [...(watched.get(key) ?? []), o]);
    if (!groups.has(key)) groups.set(key, []);
  }
  const used = new Set(g.hosting.usedTx);
  for (const [key, list] of groups) {
    const [chain, wallet] = key.split('|');
    const late = watched.get(key) ?? [];
    const all = [...list, ...late];
    if (late.length) lastStrayScan.set(`${guildId}|${key}`, now);
    let txs;
    try {
      txs = await scanChain(chain, wallet, new Set(all.map((o) => o.coin)), Math.min(...all.map((o) => o.createdAt)) - 10 * 60_000);
    } catch (err) {
      warnOnce(`scan:${chain}`, `⚠️ Hosting: nie mogę sprawdzić sieci ${chain.toUpperCase()} (${err.message}). Ponowię za 30 s.`);
      // Ktoś może właśnie płacić, a bot tego nie widzi - admin musi o tym wiedzieć.
      if (list.length) {
        await alertAdminOnce(client, guildId, `skan:${chain}`, chainDownView(chain, err, `Klienci z zamówieniem w toku: ${list.map((o) => `<@${o.userId}>`).join(', ')}. Sprawdź wpłaty w portfelu ręcznie.`));
      }
      continue;
    }
    for (const o of list) {
      const before = `${o.status}|${o.confirmations}`;
      if (o.status === 'waiting') {
        const tx = txs.find(
          (t) => t.coin === o.coin && t.units === BigInt(o.units) && t.time >= o.createdAt - 2 * 60_000 && t.time <= o.expiresAt + grace && !used.has(t.txid),
        );
        if (tx) {
          used.add(tx.txid);
          updateGuild(guildId, (gg) => {
            Object.assign(o, { status: 'seen', txid: tx.txid, seenAt: now });
            gg.hosting.usedTx = [...gg.hosting.usedTx, tx.txid].slice(-2000);
          });
        }
      }
      if (o.status === 'seen') {
        const tx = txs.find((t) => t.txid === o.txid);
        if (tx) o.confirmations = Math.max(0, Math.min(tx.confirmations, need));
        if (o.confirmations >= need) Object.assign(o, { status: 'paid', paidAt: now });
        else if (now - o.seenAt > 6 * 3600_000 && !o.stuckNotified) {
          o.stuckNotified = true;
          await hostingLog(client, guildId, `### ⚠️ ${x} Płatność bez potwierdzeń od 6 h\n${row('Klient', `<@${o.userId}>`)}\n${row('Transakcja', `\`${o.txid}\``)}`, colors.warning);
        }
      }
      if (`${o.status}|${o.confirmations}` !== before) {
        save();
        await syncOrder(client, guildId, o);
      }
    }
    await reportStrayPayments(client, guildId, txs, all, used);
  }

  // 'creating' zostaje tylko po restarcie bota w trakcie tworzenia - external_id chroni przed duplikatem.
  for (const o of orders.filter((o) => o.status === 'paid' || o.status === 'creating' || (o.status === 'error' && o.attempts < 10))) {
    await fulfilOrder(client, guildId, o);
  }
}

async function checkExpirations(client, guildId) {
  const now = Date.now();
  for (const rec of Object.values(hostingServers(guildId))) {
    if (rec.deleted) continue;
    if (!rec.suspended && now >= rec.expiresAt) {
      try {
        await suspendHosting(guildId, rec);
      } catch (err) {
        if (notFound(err)) updateGuild(guildId, () => (rec.deleted = true));
        else warnOnce(`suspend:${rec.id}`, `⚠️ Hosting: nie mogę zablokować serwera ${rec.id}: ${err.message}`);
        continue;
      }
      await sendHostingDm(client, rec.userId, hostingExpiredView(rec, guildId));
      await hostingLog(client, guildId, `### ⛔ ${x} Hosting zablokowany (koniec okresu)\n${recLine(rec)}`, colors.warning);
      continue;
    }
    if (!rec.suspended) {
      const left = rec.expiresAt - now;
      const due = hostingTimes.remindDays.filter((d) => left <= d * DAY && !(rec.reminded ?? []).includes(d));
      if (due.length) {
        const smallest = Math.min(...due);
        updateGuild(guildId, () => (rec.reminded = [...new Set([...(rec.reminded ?? []), ...hostingTimes.remindDays.filter((d) => d >= smallest)])]));
        await sendHostingDm(client, rec.userId, hostingReminderView(rec, guildId));
      }
    }
    if (rec.suspended && !rec.deleteNotified && now >= (rec.suspendedAt ?? rec.expiresAt) + hostingTimes.deleteNoticeDays * DAY) {
      updateGuild(guildId, () => (rec.deleteNotified = true));
      await hostingLog(
        client,
        guildId,
        [
          `### 🗑️ ${x} Serwer można usunąć`,
          recLine(rec),
          point(`Zablokowany od ${ts(rec.suspendedAt ?? rec.expiresAt, 'f')} i nieprzedłużony.`),
          point(`Usuń: \`/hosting usun serwer:${rec.id} potwierdz:True\` (albo zostaw - pliki czekają).`),
        ].join('\n'),
        colors.danger,
      );
    }
  }
}

let hostingBusy = false;
let lastExpiryCheck = 0;

async function hostingTick(client) {
  if (hostingBusy) return;
  hostingBusy = true;
  try {
    const checkTerms = Date.now() - lastExpiryCheck >= 5 * 60_000;
    if (checkTerms) lastExpiryCheck = Date.now();
    for (const [guildId, g] of Object.entries(store.guilds)) {
      if (!g.hosting) continue;
      if (Object.values(g.hosting.orders ?? {}).length) await processOrders(client, guildId).catch((err) => console.error('Hosting (płatności):', err));
      // Pliki paczek przerwane restartem bota wgrywają się dalej w tle.
      if (hostingReady()) resumeDeploys(client, guildId).catch((err) => console.error('Paczki:', err.message));
      if (checkTerms && hostingReady()) await checkExpirations(client, guildId).catch((err) => console.error('Hosting (terminy):', err));
    }
  } finally {
    hostingBusy = false;
  }
}

function hostingLoop(client) {
  hostingTick(client).catch(console.error);
  setInterval(() => hostingTick(client).catch(console.error), 30_000);
}

/** /hosting test - sprawdza po kolei wszystko, czego potrzebuje hosting. */
async function hostingDiagnostics() {
  const out = [];
  const check = async (label, fn) => {
    try {
      out.push(`✅ **${label}:** ${(await fn()) ?? 'OK'}`);
    } catch (err) {
      out.push(`❌ **${label}:** ${String(err.message).slice(0, 180)}`);
    }
  };
  await check('Panel (klucz Application API)', async () => {
    if (!hostingReady()) throw new Error('brak `panelUrl` albo `apiKey` w config.json → hosting');
    return `${panelUrl()} • lokalizacje: ${(await deployLocations()).join(', ')}`;
  });
  await check('Węzeł i wolne porty', async () => {
    const nodes = (await ptero('GET', '/nodes?per_page=100')).data.map((n) => n.attributes);
    const pub = nodes.filter((n) => n.public);
    if (!pub.length) throw new Error('żaden węzeł nie jest publiczny (Admin → Nodes → węzeł → Settings → Node Visibility: Public)');
    let free = 0;
    for (const node of pub) {
      const allocs = (await ptero('GET', `/nodes/${node.id}/allocations?per_page=500`)).data ?? [];
      free += allocs.filter((a) => !a.attributes.assigned).length;
    }
    if (!free) throw new Error('brak wolnych portów - dodaj porty: Admin → Nodes → węzeł → Allocation');
    return `publiczne węzły: ${pub.map((n) => n.name).join(', ')} • wolne porty: ${free}`;
  });
  eggCache.clear();
  for (const lang of Object.keys(hostingLanguages).filter((l) => !hostingLanguages[l].manualOnly)) {
    await check(`Jajko ${hostingLanguages[lang].label}`, async () => {
      const egg = await eggInfo(lang);
      return `egg ${egg.id} • ${egg.image}`;
    });
  }
  await check('Klucz Client API (auto-start)', async () => {
    if (!hostingConfig.clientApiKey) return 'nie ustawiony - po odblokowaniu klient sam kliknie Start';
    await ptero('GET', '', null, true);
    return 'działa';
  });
  priceCache.at = 0;
  await check('Kursy PLN', async () =>
    Object.entries(await cryptoPricesPln())
      .map(([id, v]) => `${id} ${Number(v.pln).toFixed(2)} zł`)
      .join(' • '),
  );
  const formats = { ltc: /^(ltc1[a-z0-9]{20,90}|[LM3][a-km-zA-HJ-NP-Z1-9]{25,34})$/, eth: /^0x[0-9a-fA-F]{40}$/, sol: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ };
  for (const chain of ['ltc', 'eth', 'sol']) {
    await check(`Portfel i API ${chain.toUpperCase()}`, async () => {
      const wallet = hostingConfig.wallets?.[chain];
      if (!wallet) throw new Error(`brak adresu w config.json → hosting.wallets.${chain} (ta sieć jest wyłączona)`);
      if (!formats[chain].test(wallet)) throw new Error(`adres \`${wallet}\` nie wygląda na adres ${chain.toUpperCase()}`);
      const coins = new Set(Object.keys(cryptoCoins).filter((k) => cryptoCoins[k].chain === chain));
      const txs = await scanChain(chain, wallet, coins, Date.now() - 30 * DAY);
      return `\`${wallet}\` • wpłat z 30 dni: ${txs.length}${chain === 'ltc' ? ` • źródło: ${ltcSources[ltcSource].name}` : ''}${chain === 'sol' && solEndpoint ? ` • źródło: ${new URL(solEndpoint).host}` : ''}`;
    });
  }
  return out;
}

// ═══ OPINIE ════════════════════════════════════════════════════════════

function reviewModal(guildId) {
  // Własne emoji w menu formularza działa tylko jako ikona opcji (nie w tekście), więc ocena jest słownie: „Rewelacja - 5/5”.
  const starOptions = [5, 4, 3, 2, 1].map((n) => ({
    label: `${['', 'Słabo', 'Może być', 'Dobrze', 'Bardzo dobrze', 'Rewelacja'][n]} - ${n}/5`,
    value: String(n),
    emoji: selectEmoji('⭐'),
  }));
  return new ModalBuilder()
    .setCustomId(`rev:submit:${guildId}`)
    .setTitle(`⭐ Opinia o ${brand.name}`.slice(0, 45))
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Co kupiłeś/aś?')
        .setStringSelectMenuComponent(
          new StringSelectMenuBuilder()
            .setCustomId('product')
            .setPlaceholder('Wybierz produkt…')
            .addOptions(Object.entries(reviewProducts).map(([value, p]) => ({ label: p.label, value, emoji: selectEmoji(p.emoji) }))),
        ),
      ...reviewCriteria.map((cr) =>
        new LabelBuilder()
          .setLabel(`${cr.emoji} ${cr.label}`)
          .setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId(cr.id).setPlaceholder('Twoja ocena…').addOptions(starOptions)),
      ),
      new LabelBuilder()
        .setLabel('Treść opinii')
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId('content')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Jak przebiegła współpraca? Czy bot działa tak, jak chciałeś/aś?')
            .setMaxLength(800),
        ),
    );
}

/** Opinie wystawiają tylko klienci (ranga Klient) i admini. Działa też z przycisku w DM po zamknięciu ticketu. */
async function canReview(i, guildId) {
  const discordGuild = i.client.guilds?.cache?.get?.(guildId) ?? i.guild;
  const role = clientRoleOf(discordGuild);
  if (!role) return { ok: true };
  const member = i.member?.roles?.cache ? i.member : await discordGuild?.members?.fetch(i.user.id).catch(() => null);
  if (member?.roles?.cache?.has(role.id) || isStaff(member, guild(guildId).settings)) return { ok: true };
  return { ok: false, roleId: role.id };
}

async function onReviewOpen(i, guildId) {
  const g = guild(guildId);
  if (!g.settings.reviewChannelId) return replyV2(i, fail('Kanał opinii nie jest ustawiony. Administrator musi użyć `/setup kanaly opinie:#kanał`.'));
  const access = await canReview(i, guildId);
  if (!access.ok) return replyV2(i, fail(`Opinie mogą wystawiać tylko **klienci** (<@&${access.roleId}>). Rangę dostajesz automatycznie po zrealizowanym zamówieniu.`));
  const last = [...g.reviews].reverse().find((r) => r.userId === i.user.id);
  if (last && Date.now() - last.at < reviewCooldownMinutes * 60_000) {
    return replyV2(i, fail(`Możesz dodać kolejną opinię ${ts(last.at + reviewCooldownMinutes * 60_000)}.`));
  }
  await i.showModal(reviewModal(guildId));
}

async function onReviewSubmit(i, guildId) {
  const g = guild(guildId);
  const ratings = Object.fromEntries(reviewCriteria.map((cr) => [cr.id, Number(i.fields.getStringSelectValues(cr.id)[0])]));
  const review = {
    number: g.reviews.length + 1,
    userId: i.user.id,
    product: i.fields.getStringSelectValues('product')[0],
    content: i.fields.getTextInputValue('content'),
    ratings,
    at: Date.now(),
  };
  const channel = await i.client.channels.fetch(g.settings.reviewChannelId).catch(() => null);
  if (!channel) return replyV2(i, fail('Nie znaleziono kanału opinii.'));
  await i.deferReply({ flags: V2_EPHEMERAL });
  const msg = await channel.send({ components: [reviewCard(review, i.user)], flags: V2, allowedMentions: { parse: [] } });
  review.messageId = msg.id;
  updateGuild(guildId, (gg) => gg.reviews.push(review));
  await i.editReply({ components: [ok(`Dziękujemy za opinię! ${msg.url}`)], flags: V2 });
  await movePanelToBottom(i.client, guildId, 'opinie', channel);
}

// Kolejka na serwer, żeby dwie opinie naraz nie zostawiły dwóch paneli.
const panelQueues = new Map();

/**
 * Panel ma być zawsze pod ostatnią wiadomością: usuwamy stary i wysyłamy nowy na dole kanału.
 * Jeśli panel stoi na innym kanale niż opinie, tylko go odświeżamy.
 */
function movePanelToBottom(client, guildId, type, channel, createIfMissing = type === 'vouch') {
  const previous = panelQueues.get(guildId) ?? Promise.resolve();
  const next = previous.then(async () => {
    const ref = guild(guildId).panels[type];
    if (ref && ref.channelId !== channel.id) return refreshPanel(client, guildId, type);
    if (ref) {
      const old = await channel.messages.fetch(ref.messageId).catch(() => null);
      await old?.delete().catch(() => {});
    }
    if (ref || createIfMissing) await postPanel(client, channel.guild, channel, type);
  });
  const settled = next.catch((err) => console.error(`Panel ${type}:`, err.message));
  panelQueues.set(guildId, settled);
  return settled;
}

// ═══ SKLEP Z EKRANEM LAPTOPA ══════════════════════════════════════════
// /panel typ:sklep wysyła panel z przyciskiem „Otwórz sklep”. Każdy klient dostaje własny (ukryty) widok:
// obrazek laptopa z zakładką sklepu + menu zakładek i przyciski zakupu pod spodem.
// Obrazek rysuje bot (@napi-rs/canvas, czcionki z grafiki/czcionki). Bez biblioteki sklep działa w wersji tekstowej.

const shopTabs = {
  start: { label: 'Start', emoji: '👋', heading: ['Witaj w', 'TanieBoty'], description: 'Wszystko, co oferujemy, w jednym miejscu.' },
  boty: { label: 'Boty na zamówienie', short: 'Boty', emoji: '🤖', heading: ['Boty na', 'zamówienie'], description: 'Bot pod Twój serwer, zrobiony od zera.' },
  hosting: { label: 'Hosting botów', short: 'Hosting', emoji: '🖥️', heading: ['Hosting', 'botów'], description: 'Twój bot online 24/7, pakiety i ceny.' },
  opinie: { label: 'Opinie i statystyki', short: 'Opinie', emoji: '⭐', heading: ['Opinie', 'klientów'], description: 'Oceny klientów i liczba legit checków.' },
  kontakt: { label: 'Kontakt i pomoc', short: 'Kontakt', emoji: '💬', heading: ['Kontakt i', 'pomoc'], description: 'Pytanie albo współpraca? Otwórz ticket.' },
};
const shopFontDir = join(bannerDir, 'czcionki');
const shopFont = { regular: 'TB Regular', medium: 'TB Medium', semibold: 'TB SemiBold', bold: 'TB Bold' };

let canvasLib;
/** Ładuje bibliotekę do rysowania i czcionki. null = brak (sklep tekstowy). */
async function loadCanvas() {
  if (canvasLib !== undefined) return canvasLib;
  try {
    const lib = await import('@napi-rs/canvas');
    const files = { regular: 'Poppins-Regular.ttf', medium: 'Poppins-Medium.ttf', semibold: 'Poppins-SemiBold.ttf', bold: 'Poppins-Bold.ttf' };
    for (const [key, file] of Object.entries(files)) {
      if (!existsSync(join(shopFontDir, file))) throw new Error(`brak czcionki grafiki/czcionki/${file}`);
      lib.GlobalFonts.registerFromPath(join(shopFontDir, file), shopFont[key]);
    }
    canvasLib = lib;
  } catch (err) {
    console.warn(`⚠️ Sklep: obrazki wyłączone (${err.message}). Wgraj package.json i folder grafiki/czcionki, potem Restart - sklep działa na razie w wersji tekstowej.`);
    canvasLib = null;
  }
  return canvasLib;
}

/** Obrazki własnych emoji (z CDN Discorda) do rysowania ikon. Pamiętane, żeby nie pobierać za każdym razem. */
const shopIconCache = new Map();
async function shopIcon(lib, emoji) {
  const custom = emojiSwap[emoji] ?? (String(emoji).startsWith('<') ? emoji : null);
  const id = customIdOf(custom);
  if (!id || !emojiUsable(id)) return null;
  if (!shopIconCache.has(id)) {
    shopIconCache.set(
      id,
      httpFetch(`https://cdn.discordapp.com/emojis/${id}.png?size=96`, { signal: AbortSignal.timeout(5000) })
        .then(async (res) => (res.ok ? lib.loadImage(Buffer.from(await res.arrayBuffer())) : null))
        .catch(() => null),
    );
  }
  const img = await shopIconCache.get(id);
  if (!img) shopIconCache.delete(id);
  return img;
}

const shopColors = {
  bgTop: '#071521',
  bgBottom: '#03070b',
  brand: '#00b0f4',
  brandSoft: 'rgba(0, 176, 244, 0.14)',
  window: '#12161d',
  panel: '#181d26',
  panelLine: '#252c38',
  text: '#f2f5f9',
  muted: '#8a94a6',
  dim: '#5b6475',
  gold: '#f5c542',
};

const plnValue = (price) => parseFloat(String(price).replace(',', '.').replace(/[^\d.]/g, '')) || 0;
const plnText = (n) => `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')} zł`;

/** Dane zakładek liczone z bota (ceny, opinie, liczniki) - te same w obrazku i w wersji tekstowej. */
function shopData(g) {
  const s = reviewSummary(g.reviews);
  const plans = hostingPlans.map(([name, price, id, days]) => {
    const pln = plnValue(price);
    const months = Math.max(1, Math.round(days / 31));
    return { name, price, id, days, pln, monthly: months > 1 ? plnText(Math.ceil((pln / months) * 100) / 100) : null };
  });
  const cheapestDaily = Math.min(...plans.map((p) => p.pln / p.days));
  for (const p of plans) p.best = plans.length > 1 && p.pln / p.days === cheapestDaily;
  const bots = shopBots.map(([name, price, desc, emoji, pkg]) => [name, (pkg && packageOf(g, pkg)?.price) || price, desc, emoji]);
  return {
    bots,
    reviews: s,
    legitChecks: g.stats.done ?? 0,
    legitYes: g.legitVotes?.yes ?? 0,
    plans,
    from: plans.length ? plans.reduce((a, p) => (p.pln < a.pln ? p : a)).price : null,
    langs: Object.values(hostingLanguages).filter((l) => !l.manualOnly).map((l) => l.label.split(' (')[0]),
    disk: hostingLimits.disk >= 1024 ? `${hostingLimits.disk / 1024} GB` : `${hostingLimits.disk} MB`,
  };
}

// ─── Rysowanie ─────────────────────────────────────────────────────────

function roundRect(ctx, x0, y0, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, h, r);
}
function font(ctx, weight, size) {
  ctx.font = `${size}px "${shopFont[weight]}"`;
}
/** Zawija tekst do szerokości; zwraca linie (maks. maxLines, ostatnia z „...”). */
function wrapLines(ctx, content, width, maxLines = 2) {
  const words = String(content).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}...`).width > width) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}...`;
  }
  return lines;
}
function drawText(ctx, content, x0, y0, { weight = 'regular', size = 20, color = shopColors.text, align = 'left' } = {}) {
  font(ctx, weight, size);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(content, x0, y0);
  ctx.textAlign = 'left';
  return ctx.measureText(content).width;
}
/** Ikona emoji albo kółko z pierwszą literą, gdy obrazka nie ma. */
function drawIcon(ctx, img, x0, y0, size, fallback = '') {
  if (img) return ctx.drawImage(img, x0, y0, size, size);
  ctx.fillStyle = shopColors.brandSoft;
  roundRect(ctx, x0, y0, size, size, size * 0.3);
  ctx.fill();
  if (fallback) drawText(ctx, fallback.slice(0, 1).toUpperCase(), x0 + size / 2, y0 + size * 0.68, { weight: 'bold', size: size * 0.5, color: shopColors.brand, align: 'center' });
}
function card(ctx, x0, y0, w, h, { active = false } = {}) {
  ctx.fillStyle = shopColors.panel;
  roundRect(ctx, x0, y0, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = active ? shopColors.brand : shopColors.panelLine;
  ctx.lineWidth = active ? 2 : 1.5;
  ctx.stroke();
}
function pill(ctx, content, x0, y0, { color = shopColors.brand, bg = shopColors.brandSoft, size = 16, align = 'left' } = {}) {
  font(ctx, 'semibold', size);
  const w = ctx.measureText(content).width + size * 1.4;
  const h = size * 1.9;
  const left = align === 'right' ? x0 - w : x0;
  ctx.fillStyle = bg;
  roundRect(ctx, left, y0, w, h, h / 2);
  ctx.fill();
  drawText(ctx, content, left + w / 2, y0 + h * 0.67, { weight: 'semibold', size, color, align: 'center' });
  return w;
}
function star(ctx, cx, cy, r, fill) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    ctx[k ? 'lineTo' : 'moveTo'](cx + rad * Math.cos(a), cy + rad * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function starsRow(ctx, x0, cy, r, value) {
  for (let k = 0; k < 5; k++) {
    const cx = x0 + r + k * r * 2.5;
    star(ctx, cx, cy, r, shopColors.panelLine);
    const part = Math.max(0, Math.min(1, value - k));
    if (part > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - r, cy - r, r * 2 * part, r * 2);
      ctx.clip();
      star(ctx, cx, cy, r, shopColors.gold);
      ctx.restore();
    }
  }
}
/** Kropkowany łuk w tle (ozdoba). */
function dotArc(ctx, cx, cy, radius, from, to, count, color) {
  for (let k = 0; k <= count; k++) {
    const a = from + ((to - from) * k) / count;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.15 + 0.6 * Math.sin((Math.PI * k) / count);
    ctx.beginPath();
    ctx.arc(cx + radius * Math.cos(a), cy + radius * Math.sin(a), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ─── Zawartość zakładek (obszar treści okna) ───────────────────────────

async function drawStart(ctx, lib, box, data) {
  const tiles = ['boty', 'hosting', 'opinie', 'kontakt'];
  const subtitle = {
    boty: 'Bot pod exchange, shop albo Twój własny pomysł.',
    hosting: data.from ? `Twój bot online 24/7 już od ${data.from}.` : 'Twój bot online 24/7.',
    opinie: 'Oceny klientów i liczba legit checków.',
    kontakt: 'Pytanie albo współpraca? Otwórz ticket.',
  };
  const gap = 22;
  const w = (box.w - gap) / 2;
  const h = (box.h - gap) / 2;
  for (const [k, tab] of tiles.entries()) {
    const x0 = box.x + (k % 2) * (w + gap);
    const y0 = box.y + Math.floor(k / 2) * (h + gap);
    card(ctx, x0, y0, w, h);
    drawIcon(ctx, await shopIcon(lib, shopTabs[tab].emoji), x0 + 24, y0 + 24, 46, shopTabs[tab].short);
    drawText(ctx, shopTabs[tab].label, x0 + 24, y0 + 108, { weight: 'semibold', size: 24 });
    font(ctx, 'regular', 17);
    wrapLines(ctx, subtitle[tab], w - 48, 2).forEach((l, n) => drawText(ctx, l, x0 + 24, y0 + 140 + n * 25, { size: 17, color: shopColors.muted }));
  }
}

async function drawBots(ctx, lib, box, data) {
  const list = data.bots.slice(0, 6);
  const cols = Math.min(3, Math.max(1, list.length));
  const rows = Math.max(1, Math.ceil(list.length / cols));
  const gap = 18;
  const w = (box.w - gap * (cols - 1)) / cols;
  const h = (box.h - gap * (rows - 1)) / rows;
  for (const [k, [name, price, desc, emoji]] of list.entries()) {
    const x0 = box.x + (k % cols) * (w + gap);
    const y0 = box.y + Math.floor(k / cols) * (h + gap);
    card(ctx, x0, y0, w, h);
    // Jeden rząd: większe karty (duża ikona, dłuższy opis).
    const big = rows === 1;
    const icon = big ? 64 : 40;
    drawIcon(ctx, await shopIcon(lib, emoji), x0 + 24, y0 + 24, icon, name);
    const ny = y0 + 24 + icon + (big ? 52 : 28);
    // Nazwa zawsze mieści się w karcie (dłuższa = mniejsza czcionka).
    let nameSize = big ? 26 : 21;
    font(ctx, 'semibold', nameSize);
    while (nameSize > 14 && ctx.measureText(name).width > w - 48) font(ctx, 'semibold', --nameSize);
    drawText(ctx, name, x0 + 24, ny, { weight: 'semibold', size: nameSize });
    font(ctx, 'regular', big ? 17 : 15);
    wrapLines(ctx, desc, w - 48, big ? 5 : 2).forEach((l, n) => drawText(ctx, l, x0 + 24, ny + (big ? 38 : 28) + n * (big ? 26 : 22), { size: big ? 17 : 15, color: shopColors.muted }));
    pill(ctx, price ?? 'Wycena w tickecie', x0 + 24, y0 + h - (big ? 64 : 50), { size: big ? 18 : 16, ...(price ? {} : { color: shopColors.muted, bg: 'rgba(255,255,255,0.06)' }) });
  }
}

async function drawHosting(ctx, lib, box, data) {
  const gap = 20;
  const n = data.plans.length || 1;
  const w = (box.w - gap * (n - 1)) / n;
  const h = 210;
  for (const [k, p] of data.plans.entries()) {
    const x0 = box.x + k * (w + gap);
    card(ctx, x0, box.y, w, h, { active: p.best });
    drawText(ctx, p.name, x0 + 22, box.y + 42, { weight: 'medium', size: 20, color: shopColors.muted });
    if (p.best) pill(ctx, 'Najtaniej', x0 + w - 18, box.y + 18, { size: 14, align: 'right' });
    drawText(ctx, p.price, x0 + 22, box.y + 112, { weight: 'bold', size: 50, color: shopColors.brand });
    drawText(ctx, `${p.days} dni`, x0 + 22, box.y + 152, { weight: 'medium', size: 18 });
    if (p.monthly) drawText(ctx, `czyli ok. ${p.monthly} / miesiąc`, x0 + 22, box.y + 182, { size: 15, color: shopColors.muted });
  }
  const specs = [
    ['RAM', `${hostingLimits.memory} MB`],
    ['Dysk', data.disk],
    ['CPU', `${hostingLimits.cpu}%`],
    ['Działa', '24/7'],
  ];
  const sy = box.y + h + 24;
  const sw = (box.w - gap * 3) / 4;
  for (const [k, [label, value]] of specs.entries()) {
    const x0 = box.x + k * (sw + gap);
    card(ctx, x0, sy, sw, 92);
    drawText(ctx, label, x0 + 20, sy + 36, { size: 16, color: shopColors.muted });
    drawText(ctx, value, x0 + 20, sy + 70, { weight: 'semibold', size: 24 });
  }
  const ly = sy + 92 + 24;
  card(ctx, box.x, ly, box.w, box.y + box.h - ly);
  drawText(ctx, 'Języki', box.x + 22, ly + 38, { size: 16, color: shopColors.muted });
  let lx = box.x + 22;
  for (const lang of data.langs) lx += pill(ctx, lang, lx, ly + 54, { size: 15 }) + 10;
  const px = box.x + box.w / 2 + 10;
  drawText(ctx, 'Płatność', px, ly + 38, { size: 16, color: shopColors.muted });
  let ix = px;
  const seen = new Set();
  for (const pay of Object.values(hostingPayments)) {
    if (seen.has(pay.emoji)) continue;
    seen.add(pay.emoji);
    drawIcon(ctx, await shopIcon(lib, pay.emoji), ix, ly + 54, 32, pay.label);
    ix += 44;
  }
}

async function drawReviews(ctx, lib, box, data) {
  const s = data.reviews;
  const gap = 20;
  const lw = box.w * 0.38;
  const th = box.h - 132 - gap;
  card(ctx, box.x, box.y, lw, th);
  drawText(ctx, s.count ? s.avg.toFixed(2) : '-', box.x + lw / 2, box.y + 130, { weight: 'bold', size: 88, align: 'center' });
  starsRow(ctx, box.x + lw / 2 - 73, box.y + 178, 15, s.count ? s.avg : 0);
  drawText(ctx, s.count ? `średnia z ${s.count} opinii` : 'Brak opinii - bądź pierwszy!', box.x + lw / 2, box.y + 235, { size: 18, color: shopColors.muted, align: 'center' });
  const rx = box.x + lw + gap;
  const rw = box.w - lw - gap;
  card(ctx, rx, box.y, rw, th);
  const step = (th - 40) / reviewCriteria.length;
  for (const [k, cr] of reviewCriteria.entries()) {
    const y0 = box.y + 30 + k * step;
    const value = s.count ? s.per[cr.id] : 0;
    drawIcon(ctx, await shopIcon(lib, cr.emoji), rx + 24, y0, 30, cr.label);
    drawText(ctx, cr.label, rx + 66, y0 + 23, { weight: 'medium', size: 19 });
    drawText(ctx, s.count ? `${value.toFixed(1)}/5` : '-', rx + rw - 24, y0 + 23, { weight: 'semibold', size: 19, color: shopColors.brand, align: 'right' });
    ctx.fillStyle = shopColors.panelLine;
    roundRect(ctx, rx + 24, y0 + 44, rw - 48, 10, 5);
    ctx.fill();
    if (value > 0) {
      ctx.fillStyle = shopColors.brand;
      roundRect(ctx, rx + 24, y0 + 44, Math.max(10, ((rw - 48) * value) / 5), 10, 5);
      ctx.fill();
    }
  }
  const stats = [
    ['⭐', 'Opinie', s.count],
    ['✅', 'Legit checki', data.legitChecks],
    ['👍', 'Czy legit - TAK', data.legitYes],
  ];
  const sy = box.y + th + gap;
  const sw = (box.w - gap * 2) / 3;
  for (const [k, [emoji, label, value]] of stats.entries()) {
    const x0 = box.x + k * (sw + gap);
    card(ctx, x0, sy, sw, 132);
    drawIcon(ctx, await shopIcon(lib, emoji === '✅' ? legitEmojis.yes : emoji), x0 + 22, sy + 24, 34, label);
    drawText(ctx, String(value), x0 + 22, sy + 104, { weight: 'bold', size: 36 });
    drawText(ctx, label, x0 + 70, sy + 48, { size: 17, color: shopColors.muted });
  }
}

async function drawContact(ctx, lib, box) {
  const gap = 20;
  const w = (box.w - gap) / 2;
  const h = 190;
  const items = [
    [ticketTypes.question?.emoji ?? '❓', 'Pytanie', 'Masz pytanie przed zakupem? Otwórz ticket, odpowiemy najszybciej jak się da.'],
    [ticketTypes.partner?.emoji ?? '🤝', 'Współpraca', 'Partnerstwo, reklama albo wspólny projekt. Napisz do nas.'],
  ];
  for (const [k, [emoji, name, desc]] of items.entries()) {
    const x0 = box.x + k * (w + gap);
    card(ctx, x0, box.y, w, h);
    drawIcon(ctx, await shopIcon(lib, emoji), x0 + 24, box.y + 24, 44, name);
    drawText(ctx, name, x0 + 84, box.y + 56, { weight: 'semibold', size: 24 });
    font(ctx, 'regular', 17);
    wrapLines(ctx, desc, w - 48, 3).forEach((l, n) => drawText(ctx, l, x0 + 24, box.y + 108 + n * 25, { size: 17, color: shopColors.muted }));
  }
  const sy = box.y + h + gap;
  card(ctx, box.x, sy, box.w, box.y + box.h - sy);
  drawText(ctx, 'Jak wygląda zamówienie bota?', box.x + 24, sy + 44, { weight: 'semibold', size: 22 });
  const steps = ['Opisujesz bota w formularzu', 'Ustalamy cenę i termin', 'Płacisz wygodną metodą', 'Odbierasz gotowego bota'];
  const stw = (box.w - 48 - gap * 3) / 4;
  for (const [k, label] of steps.entries()) {
    const x0 = box.x + 24 + k * (stw + gap);
    const y0 = sy + 78;
    ctx.fillStyle = shopColors.brandSoft;
    ctx.beginPath();
    ctx.arc(x0 + 22, y0 + 22, 22, 0, Math.PI * 2);
    ctx.fill();
    drawText(ctx, String(k + 1), x0 + 22, y0 + 31, { weight: 'bold', size: 22, color: shopColors.brand, align: 'center' });
    font(ctx, 'medium', 17);
    wrapLines(ctx, label, stw, 2).forEach((l, n) => drawText(ctx, l, x0, y0 + 78 + n * 24, { weight: 'medium', size: 17 }));
  }
}

const shopDrawers = { start: drawStart, boty: drawBots, hosting: drawHosting, opinie: drawReviews, kontakt: drawContact };

/** Rysuje laptopa z otwartą zakładką. Zwraca PNG (Buffer) albo null, gdy biblioteki brak. */
async function renderShop(g, tab = 'start') {
  const lib = await loadCanvas();
  if (!lib) return null;
  const W = 1600;
  const H = 960;
  const canvas = lib.createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const data = shopData(g);

  // Tło
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, shopColors.bgTop);
  bg.addColorStop(1, shopColors.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.45, 50, W / 2, H * 0.45, W * 0.6);
  glow.addColorStop(0, 'rgba(0, 176, 244, 0.20)');
  glow.addColorStop(1, 'rgba(0, 176, 244, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Laptop: ekran i podstawa
  const lx = 150;
  const ly = 36;
  const lw = W - 300;
  const lh = 820;
  ctx.fillStyle = '#0a0c10';
  roundRect(ctx, lx, ly, lw, lh, 34);
  ctx.fill();
  ctx.strokeStyle = '#2b313c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#1d222b';
  ctx.beginPath();
  ctx.arc(W / 2, ly + 15, 4, 0, Math.PI * 2);
  ctx.fill();
  const base = ctx.createLinearGradient(0, ly + lh, 0, ly + lh + 44);
  base.addColorStop(0, '#3a414d');
  base.addColorStop(1, '#161a20');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.moveTo(lx - 30, ly + lh + 4);
  ctx.lineTo(lx + lw + 30, ly + lh + 4);
  ctx.lineTo(lx + lw + 70, ly + lh + 34);
  ctx.quadraticCurveTo(lx + lw + 70, ly + lh + 46, lx + lw + 50, ly + lh + 46);
  ctx.lineTo(lx - 50, ly + lh + 46);
  ctx.quadraticCurveTo(lx - 70, ly + lh + 46, lx - 70, ly + lh + 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0d1014';
  roundRect(ctx, W / 2 - 90, ly + lh + 4, 180, 12, 6);
  ctx.fill();

  // Wyświetlacz
  const sx = lx + 26;
  const sy = ly + 30;
  const sw = lw - 52;
  const sh = lh - 56;
  ctx.save();
  roundRect(ctx, sx, sy, sw, sh, 12);
  ctx.clip();
  const screen = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
  screen.addColorStop(0, '#0b2233');
  screen.addColorStop(0.55, '#081522');
  screen.addColorStop(1, '#0a1d2c');
  ctx.fillStyle = screen;
  ctx.fillRect(sx, sy, sw, sh);
  dotArc(ctx, sx + sw * 0.55, sy - 120, 520, Math.PI * 0.05, Math.PI * 0.62, 46, shopColors.brand);

  // Pasek zadań z zegarem
  const tb = 48;
  ctx.fillStyle = 'rgba(6, 10, 15, 0.92)';
  ctx.fillRect(sx, sy + sh - tb, sw, tb);
  const now = new Date();
  const clock = now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Warsaw' });
  const date = now.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Warsaw' });
  drawText(ctx, clock, sx + sw - 24, sy + sh - tb + 21, { weight: 'medium', size: 14, align: 'right' });
  drawText(ctx, date, sx + sw - 24, sy + sh - tb + 39, { size: 13, color: shopColors.muted, align: 'right' });
  const logo = existsSync(join(bannerDir, 'logo.png')) ? await lib.loadImage(join(bannerDir, 'logo.png')).catch(() => null) : null;
  const taskIcons = ['start', 'boty', 'hosting', 'opinie', 'kontakt'];
  const tix = sx + sw / 2 - (taskIcons.length * 44) / 2;
  for (const [k, t] of taskIcons.entries()) {
    const ix = tix + k * 44;
    if (t === tab) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, ix, sy + sh - tb + 6, 36, 36, 8);
      ctx.fill();
      ctx.fillStyle = shopColors.brand;
      roundRect(ctx, ix + 12, sy + sh - 6, 12, 3, 1.5);
      ctx.fill();
    }
    if (t === 'start' && logo) ctx.drawImage(logo, ix + 6, sy + sh - tb + 12, 24, 24);
    else drawIcon(ctx, await shopIcon(lib, shopTabs[t].emoji), ix + 6, sy + sh - tb + 12, 24, shopTabs[t].label);
  }

  // Okno aplikacji
  const wx = sx + 56;
  const wy = sy + 40;
  const ww = sw - 112;
  const wh = sh - tb - 74;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = shopColors.window;
  roundRect(ctx, wx, wy, ww, wh, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = shopColors.panelLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, wx, wy, ww, wh, 14);
  ctx.clip();
  // Pasek tytułu
  if (logo) ctx.drawImage(logo, wx + 16, wy + 11, 22, 22);
  drawText(ctx, upper(brand.name), wx + (logo ? 46 : 18), wy + 29, { weight: 'bold', size: 15 });
  ctx.strokeStyle = shopColors.dim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wx + ww - 70, wy + 23);
  ctx.lineTo(wx + ww - 56, wy + 23);
  ctx.moveTo(wx + ww - 30, wy + 16);
  ctx.lineTo(wx + ww - 16, wy + 30);
  ctx.moveTo(wx + ww - 16, wy + 16);
  ctx.lineTo(wx + ww - 30, wy + 30);
  ctx.stroke();
  // Menu boczne
  const side = 250;
  const top = wy + 44;
  ctx.fillStyle = 'rgba(255,255,255,0.015)';
  ctx.fillRect(wx, top, side, wh - 44);
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(wx + side / 2, top + 70, 46, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logo, wx + side / 2 - 46, top + 24, 92, 92);
    ctx.restore();
  }
  ctx.strokeStyle = shopColors.panelLine;
  ctx.beginPath();
  ctx.moveTo(wx + 24, top + 140);
  ctx.lineTo(wx + side - 24, top + 140);
  ctx.stroke();
  for (const [k, t] of Object.keys(shopTabs).entries()) {
    const ty = top + 162 + k * 62;
    const active = t === tab;
    if (active) {
      ctx.fillStyle = shopColors.brandSoft;
      roundRect(ctx, wx + 14, ty, side - 28, 50, 10);
      ctx.fill();
      ctx.fillStyle = shopColors.brand;
      roundRect(ctx, wx + 14, ty + 12, 4, 26, 2);
      ctx.fill();
    }
    ctx.globalAlpha = active ? 1 : 0.45;
    drawIcon(ctx, await shopIcon(lib, shopTabs[t].emoji), wx + 32, ty + 11, 28, shopTabs[t].label);
    ctx.globalAlpha = 1;
    drawText(ctx, shopTabs[t].short ?? shopTabs[t].label, wx + 74, ty + 33, { weight: active ? 'semibold' : 'regular', size: 19, color: active ? shopColors.text : shopColors.dim });
  }
  ctx.strokeStyle = shopColors.brand;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(wx + side, top + 150);
  ctx.lineTo(wx + side, top + 150 + Object.keys(shopTabs).length * 62);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Nagłówek i treść zakładki
  const cx = wx + side + 36;
  const cw = ww - side - 72;
  const [light, bold] = shopTabs[tab].heading;
  const lightW = drawText(ctx, `${light} `, cx, top + 52, { weight: 'regular', size: 30, color: shopColors.muted });
  drawText(ctx, bold, cx + lightW, top + 52, { weight: 'bold', size: 30 });
  drawText(ctx, shopTabs[tab].description, cx, top + 84, { size: 17, color: shopColors.dim });
  await shopDrawers[tab](ctx, lib, { x: cx, y: top + 112, w: cw, h: wh - 44 - 112 - 32 }, data);
  ctx.restore();
  ctx.restore();
  return canvas.encode('png');
}

// ─── Widok w Discordzie ────────────────────────────────────────────────

/** Tekst zakładki - gdy obrazka nie da się narysować albo wysłać. */
function shopTabText(g, tab) {
  const d = shopData(g);
  const lines = {
    start: [point(`**${brand.tagline}.**`), ...['boty', 'hosting', 'opinie', 'kontakt'].map((t) => point(`${shopTabs[t].emoji} **${shopTabs[t].label}** - ${shopTabs[t].description}`))],
    boty: d.bots.map(([name, price, desc, emoji]) => row(`${emoji} ${name}`, `${desc} \`${price ?? 'wycena w tickecie'}\``)),
    hosting: [
      ...d.plans.map((p) => row(p.name, `\`${p.price}\` • ${p.days} dni${p.best ? ' • najtaniej' : ''}`)),
      `-# ${hostingLimits.memory} MB RAM • ${d.disk} dysku • ${hostingLimits.cpu}% CPU • ${d.langs.join(', ')}`,
    ],
    opinie: [
      row('Średnia', d.reviews.count ? `\`${d.reviews.avg.toFixed(2)}/5\` ${stars(Math.round(d.reviews.avg))}` : '`-`'),
      row('Opinii', `\`${d.reviews.count}\``),
      row('Legit checki', `\`${d.legitChecks}\``),
      row('Czy legit - TAK', `\`${d.legitYes}\``),
    ],
    kontakt: [point('**Pytanie** - masz pytanie przed zakupem? Otwórz ticket.'), point('**Współpraca** - partnerstwo, reklama albo wspólny projekt.')],
  };
  return [`### ${shopTabs[tab].emoji} ${x} ${shopTabs[tab].label}`, ...lines[tab]].join('\n');
}

const shopButton = (id, label, emoji, styleOf = ButtonStyle.Primary) => new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(styleOf);
const shopActions = {
  start: () => [],
  boty: () => [shopButton('tk:quick:bot', 'Zamów bota', ticketTypes.bot?.emoji ?? '🤖', ButtonStyle.Success)],
  hosting: () => [shopButton('tk:quick:hosting', 'Kup hosting', ticketTypes.hosting?.emoji ?? '🖥️', ButtonStyle.Success)],
  opinie: () => [shopButton('rev:open', 'Wystaw opinię', '⭐')],
  kontakt: () => [shopButton('tk:quick:question', 'Zadaj pytanie', ticketTypes.question?.emoji ?? '❓'), shopButton('tk:quick:partner', 'Współpraca', ticketTypes.partner?.emoji ?? '🤝')],
};

/** Ostatni czas, kiedy Discord zablokował pliki (wtedy sklep od razu pokazuje wersję tekstową). */
let uploadsBlockedAt = 0;
const SHOP_TEXT_AFTER_BLOCK_MS = 30 * 60_000;

/** Ukryty widok sklepu dla klienta: { components, files }. */
async function shopView(g, tab = 'start') {
  if (!shopTabs[tab]) tab = 'start';
  const image = Date.now() - uploadsBlockedAt > SHOP_TEXT_AFTER_BLOCK_MS ? await renderShop(g, tab).catch((err) => (console.error('Sklep: obrazek', err.message), null)) : null;
  const name = `sklep-${tab}.png`;
  const b = box();
  text(b, title('Sklep', '🛒'));
  if (image) b.addMediaGalleryComponents((m) => m.addItems((it) => it.setURL(`attachment://${name}`)));
  else text(b, shopTabText(g, tab));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId('sh:tab')
        .setPlaceholder('Wybierz zakładkę')
        .addOptions(Object.entries(shopTabs).map(([value, t]) => ({ label: t.label, value, description: t.description.slice(0, 100), emoji: selectEmoji(t.emoji), default: value === tab }))),
    ),
  );
  const actions = shopActions[tab]().filter((btn) => btn.data.custom_id !== 'tk:quick:hosting' || ticketTypes.hosting);
  if (actions.length) b.addActionRowComponents((r) => r.setComponents(...actions));
  sep(b);
  footer(b);
  return { components: [b], files: image ? [new AttachmentBuilder(image, { name })] : [] };
}

/** Panel na kanale: opis, podgląd ekranu (baner) i przycisk „Otwórz sklep”. */
function shopPanel(g, logo) {
  const b = box();
  header(
    b,
    [
      title('Sklep', '🛒'),
      '>>> ' +
        [
          point('Kliknij **Otwórz sklep** - zobaczysz go **tylko Ty**.'),
          point('W menu wybierasz zakładkę: **boty**, **hosting**, **opinie** albo **kontakt**.'),
          point('Zamówienie składasz od razu z poziomu sklepu.'),
        ].join('\n'),
    ].join('\n'),
    logo,
  );
  banner(b, bannerUrl(g, 'sklep'));
  sep(b);
  b.addActionRowComponents((r) => r.setComponents(shopButton('sh:open', 'Otwórz sklep', '🛒')));
  sep(b);
  footer(b);
  return b;
}

/** Dane do ekranu startowego (nie zależy od opinii ani liczników). */
const shopBannerData = { reviews: [], stats: { done: 0 }, legitVotes: {}, settings: { banners: {} } };

/** Odświeża wbudowany baner panelu sklepu (ekran startowy) w grafiki/. Zwraca true, gdy plik jest gotowy. */
async function writeShopBanner(g) {
  const image = await renderShop(g, 'start').catch((err) => (console.error('Sklep: baner', err.message), null));
  if (!image) return existsSync(join(bannerDir, bannerFiles.sklep));
  try {
    writeFileSync(join(bannerDir, bannerFiles.sklep), image);
    return true;
  } catch (err) {
    console.error('Sklep: nie mogę zapisać baneru', err.message);
    return false;
  }
}

async function routeShop(i, action) {
  if (action === 'open' && i.isButton()) {
    await i.deferReply({ flags: V2_EPHEMERAL });
    const view = await shopView(guild(i.guildId), 'start');
    return i.editReply({ ...view, flags: V2, allowedMentions: { parse: [] } });
  }
  if (action === 'tab' && i.isStringSelectMenu()) {
    await i.deferUpdate();
    const view = await shopView(guild(i.guildId), i.values[0]);
    return i.editReply({ ...view, attachments: [], flags: V2, allowedMentions: { parse: [] } });
  }
}

// ═══ PANELE: WYSYŁANIE I ODŚWIEŻANIE ══════════════════════════════════

const panelBuilders = {
  tickety: (g, logo) => ticketsPanel(g, logo),
  regulamin: (g, logo) => rulesPanel(g, logo),
  opinie: (g, logo) => reviewsPanel(g, logo),
  legit: (g, logo) => legitPanel(g, logo),
  cennik: (g, logo) => pricingPanel(g, logo),
  vouch: (g, logo) => vouchPanel(g, logo),
  sklep: (g, logo) => shopPanel(g, logo),
  weryfikacja: (g, logo) => verifyPanel(g, logo),
  boty: (g, logo) => botsPanel(g, logo),
  weryfikacje: (g, logo) => verifyOwnersPanel(g, logo),
  klient: (g, logo) => clientPanel(g, logo),
  admin: (g, logo) => adminPanel(g, logo),
};

/** Wysyła panel na kanał i zapamiętuje go. Zły link do baneru → wysyła bez baneru. */
async function postPanel(client, discordGuild, channel, type) {
  const logo = logoOf(discordGuild, client);
  let message;
  let warning = '';
  try {
    message = await channel.send({ components: [panelBuilders[type](guild(discordGuild.id), logo)], files: bannerAttachments(guild(discordGuild.id), type), flags: V2 });
  } catch (err) {
    // 50035 = Discord odrzucił treść - zwykle zły link do baneru. Próbujemy bez niego.
    if (err.code !== 50035 || !guild(discordGuild.id).settings.banners[type]) throw err;
    updateGuild(discordGuild.id, (gg) => delete gg.settings.banners[type]);
    message = await channel.send({ components: [panelBuilders[type](guild(discordGuild.id), logo)], files: bannerAttachments(guild(discordGuild.id), type), flags: V2 });
    warning = '\n⚠️ Link do baneru był nieprawidłowy - panel wysłano bez niego.';
  }
  updateGuild(discordGuild.id, (gg) => (gg.panels[type] = { channelId: channel.id, messageId: message.id }));
  if (type === 'legit') {
    updateGuild(discordGuild.id, (gg) => (gg.legitVotes = { yes: 0, no: 0 }));
    for (const [custom, fallback] of [
      [legitEmojis.yes, '✅'],
      [legitEmojis.no, '❌'],
    ]) {
      await message.react(custom).catch(async (err) => {
        console.warn(`Czy legit: nie mogę użyć emoji ${custom} (${err.message}) - dodaję ${fallback}. Bot musi być na serwerze, z którego jest to emoji.`);
        await message.react(fallback).catch(() => {});
      });
    }
  }
  return { message, warning };
}

/** Przebudowuje zapisany panel (np. po nowej opinii albo zmianie baneru). */
async function refreshPanel(client, guildId, type) {
  const g = guild(guildId);
  const ref = g.panels[type];
  if (!ref) return;
  const channel = await client.channels.fetch(ref.channelId).catch(() => null);
  const message = await channel?.messages.fetch(ref.messageId).catch(() => null);
  if (!message) return;
  const logo = logoOf(channel.guild, client);
  // Załączniki podajemy od nowa: stary panel mógł nie mieć pliku baneru, a zmiana baneru go podmienia.
  await message
    .edit({ components: [panelBuilders[type](g, logo)], files: bannerAttachments(g, type), attachments: [], flags: V2 })
    .catch((err) => console.error(`Panel ${type}:`, err.message));
}

// Rozpoznawanie paneli po tytule - dla paneli, których nie ma w bazie (np. wysłanych przed przeniesieniem bota).
const panelTitleMarkers = {
  tickety: ['× TICKETY```'],
  regulamin: ['× REGULAMIN```'],
  opinie: ['× WYSTAW NAM OPINIĘ```'],
  legit: ['× CZY LEGIT?```'],
  cennik: ['× CENNIK HOSTINGU```'],
  vouch: ['× JAK NAPISAĆ LEGIT CHECKA?```', '× JAK NAPISAĆ VOUCHA?```'],
  sklep: ['× SKLEP```'],
  weryfikacja: ['× WERYFIKACJA```'],
  boty: ['× BOTY DISCORD```'],
  klient: ['× PANEL KLIENTA```'],
  admin: ['× PANEL ADMINA```'],
};

/** Szuka na kanałach (ostatnie 50 wiadomości) paneli bota spoza bazy i zapisuje najnowszy panel każdego rodzaju. */
async function adoptPanels(client, discordGuild) {
  const g = guild(discordGuild.id);
  const missing = Object.keys(panelTitleMarkers).filter((type) => !g.panels[type]);
  if (!missing.length) return [];
  const found = {};
  const channels = [...(await discordGuild.channels.fetch().catch(() => new Map())).values()].filter((c) => c?.isTextBased?.() && c.messages);
  for (const channel of channels) {
    const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    for (const m of recent?.values() ?? []) {
      if (m.author?.id !== client.user.id) continue;
      const json = JSON.stringify(m.components ?? []);
      for (const type of missing) {
        if (!panelTitleMarkers[type].some((t) => json.includes(t))) continue;
        if (!found[type] || m.createdTimestamp > found[type].at) found[type] = { channelId: channel.id, messageId: m.id, at: m.createdTimestamp };
      }
    }
  }
  updateGuild(discordGuild.id, (gg) => {
    for (const [type, f] of Object.entries(found)) gg.panels[type] = { channelId: f.channelId, messageId: f.messageId };
  });
  return Object.keys(found);
}

/** Ostatnie wiadomości kanału (do `max`, po 100 na zapytanie), od najnowszej. */
async function fetchHistory(channel, max = 1000) {
  const all = [];
  let before;
  while (all.length < max) {
    const batch = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) }).catch(() => null);
    if (!batch?.size) break;
    all.push(...batch.values());
    before = [...batch.keys()].pop();
    if (batch.size < 100) break;
  }
  return all;
}

/** Odczytuje opinię z karty „TanieBoty × OPINIA” (gdy bazy nie ma, np. po przeniesieniu bota). */
function parseReviewCard(message) {
  const texts = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    const data = typeof n.toJSON === 'function' ? n.toJSON() : n;
    if (typeof data.content === 'string') texts.push(data.content);
    walk(data.components);
  };
  walk(message.components ?? []);
  const all = texts.join('\n');
  if (!all.includes('× OPINIA```')) return null;
  const userId = /Twórca opinii:\*\*\s*<@!?(\d+)>/.exec(all)?.[1] ?? null;
  const productLine = /Produkt:\*\*\s*([^\n]+)/.exec(all)?.[1] ?? '';
  const product = Object.entries(reviewProducts).find(([, p]) => productLine.includes(p.label))?.[0] ?? 'other';
  const content = /Treść opinii:\*\*\s*\n```\n?([\s\S]*?)\n?```/.exec(all)?.[1] ?? '';
  const ratings = {};
  for (const cr of reviewCriteria) {
    const line = all.split('\n').find((l) => l.includes(`${cr.label}:**`)) ?? '';
    ratings[cr.id] = Math.max(1, Math.min(5, (line.match(/⭐|<a?:gwiazda:\d+>/g) ?? []).length || 5));
  }
  return { userId, product, content, ratings, at: message.createdTimestamp, messageId: message.id };
}

/**
 * Odbudowuje bazę z wiadomości na kanałach: opinie z kanału opinii i liczbę vouchy (+rep) z kanału legit checków.
 * Liczniki tylko rosną - nic, co już jest w bazie, nie jest zmniejszane. Zwraca, ile dodano.
 */
async function rebuildFromChannels(client, guildId, { refresh = true } = {}) {
  const g = guild(guildId);
  const result = { opinie: 0, vouche: null };
  const reviewChannel = g.settings.reviewChannelId ? await client.channels.fetch(g.settings.reviewChannelId).catch(() => null) : null;
  if (reviewChannel?.messages) {
    const known = new Set(g.reviews.map((r) => r.messageId));
    const found = (await fetchHistory(reviewChannel))
      .filter((m) => m.author?.id === client.user.id && !known.has(m.id))
      .map(parseReviewCard)
      .filter(Boolean)
      .sort((a, b) => a.at - b.at);
    if (found.length) {
      updateGuild(guildId, (gg) => {
        gg.reviews.push(...found);
        gg.reviews.sort((a, b) => a.at - b.at).forEach((r, idx) => (r.number = idx + 1));
      });
      result.opinie = found.length;
      if (refresh) await refreshPanel(client, guildId, 'opinie');
    }
  }
  const lcChannel = g.settings.lcChannelId ? await client.channels.fetch(g.settings.lcChannelId).catch(() => null) : null;
  if (lcChannel?.messages) {
    const reps = (await fetchHistory(lcChannel)).filter((m) => /^\s*\+rep\b/i.test(m.content ?? ''));
    const vouches = reps.length;
    result.vouche = vouches;
    updateGuild(guildId, (gg) => {
      // Zakupy klientów (statystyki i topka) z treści legit checków.
      for (const m of reps) {
        const sale = gg.sales[m.id] ? null : parseVouch(m);
        if (sale) gg.sales[m.id] = sale;
      }
      gg.stats.done = Math.max(gg.stats.done, vouches);
      gg.stats.lc = Math.max(gg.stats.lc, vouches);
    });
  }
  return result;
}

/**
 * Odświeża wszystkie wiadomości bota zapisane w bazie: panele, trwające konkursy i karty otwartych ticketów.
 * Dzięki temu zmiany wyglądu (np. nowe emoji) trafiają też do starych wiadomości. Zwraca liczby odświeżonych.
 */
// ─── Odtwarzanie bazy z Discorda i panelu (/przywroc) ──────────────────
// Po utracie folderu data/: kanały i role po nazwach z serverLayout, opinie i legit checki z kanałów,
// otwarte tickety z opisu kanału, a serwery klientów z logów hostingu i panelu. Uzupełnia tylko braki - niczego nie nadpisuje.

/** „✅┃legit-check→3” → „legit-check”, „━━ 💻 ZAMÓWIENIA BOTÓW ━━” → „zamowienia-botow”. */
const plainName = (name) =>
  String(name)
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/→\s*\d+/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const ticketTopic = (topic) => {
  const userId = /\((\d{5,})\)\s*$/.exec(topic ?? '')?.[1];
  const type = Object.keys(ticketTypes).find((k) => String(topic ?? '').includes(` ${ticketTypes[k].label} • `));
  return userId && type ? { userId, type } : null;
};

/** Ustawienia, kanały, role i otwarte tickety. Zwraca { found, missing, tickets }. */
async function restoreSettings(discordGuild) {
  const channels = [...(await discordGuild.channels.fetch()).values()].filter(Boolean);
  const roles = [...(await discordGuild.roles.fetch()).values()];
  const isText = (ch) => ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement;
  const isCategory = (ch) => ch.type === ChannelType.GuildCategory;
  const g = guild(discordGuild.id);
  const st = g.settings;
  const found = [];
  const missing = [];
  const pick = (current, list, name, label) => {
    if (current) return current;
    const hits = list.filter((item) => plainName(item.name) === plainName(name));
    if (hits.length !== 1) return missing.push(hits.length ? `${label} (kilka o tej samej nazwie)` : label), undefined;
    found.push(label);
    return hits[0].id;
  };
  const put = (obj, key, value) => value && (obj[key] = value);
  const text = channels.filter(isText);
  const categories = channels.filter(isCategory);
  for (const cat of serverLayout.categories) {
    if (cat.ticketType) put(st.ticketCategories, cat.ticketType, pick(st.ticketCategories[cat.ticketType], categories, cat.name, `kategoria ${cat.name.toLowerCase()}`));
    for (const ch of cat.channels) {
      const name = ch.name ?? counterNames[ch.counter].replace('{n}', '0');
      if (ch.setting) put(st, ch.setting, pick(st[ch.setting], text, name, plainName(name)));
      if (ch.ticketLog) put(st.ticketLogs, ch.ticketLog, pick(st.ticketLogs[ch.ticketLog], text, name, name));
      if (ch.serverLog) put(st.serverLogs, ch.serverLog, pick(st.serverLogs[ch.serverLog], text, name, name));
    }
  }
  st.categoryId ??= st.ticketCategories.bot;
  st.logChannelId ??= st.ticketLogs.bot;
  st.counters ??= true;

  // Otwarte tickety: bot zapisuje w opisie kanału rodzaj ticketu i ID klienta.
  const tickets = [];
  const staffVotes = new Map();
  for (const ch of text) {
    const info = ticketTopic(ch.topic);
    if (!info) continue;
    for (const ow of ch.permissionOverwrites?.cache?.values?.() ?? []) {
      if (ow.type === OverwriteType.Role && ow.allow?.has?.(PermissionFlagsBits.ManageMessages)) staffVotes.set(ow.id, (staffVotes.get(ow.id) ?? 0) + 1);
    }
    if (g.tickets[ch.id]) continue;
    // Karty ticketu bot nie odświeża (messageId „0”) - odpowiedzi klienta z formularza zostają na niej, a w bazie ich nie ma.
    g.tickets[ch.id] = { channelId: ch.id, guildId: discordGuild.id, number: ++g.counter, type: info.type, userId: info.userId, openedAt: ch.createdTimestamp ?? Date.now(), form: {}, messageId: '0', restored: true };
    tickets.push(ch.id);
  }
  // Rola obsługi: ta, która ma dostęp do otwartych ticketów, a bez ticketów - „Admin”, potem „Administracja”.
  if (!st.staffRoleId) {
    const byTickets = [...staffVotes].sort((a, b) => b[1] - a[1]).map(([id]) => id).find((id) => roles.some((r) => r.id === id));
    const byName = [serverLayout.roles.staff.name, serverLayout.roles.admin.name].map((n) => roles.find((r) => plainName(r.name) === plainName(n))?.id).find(Boolean);
    if (byTickets ?? byName) (st.staffRoleId = byTickets ?? byName), found.push('rola admina');
    else missing.push('rola admina');
  }
  put(st, 'rulesRoleId', pick(st.rulesRoleId, roles, serverLayout.roles.verified.name, 'rola za regulamin'));
  put(st, 'clientRoleId', pick(st.clientRoleId, roles, serverLayout.roles.client.name, 'ranga Klient'));
  save();
  return { found, missing, tickets };
}

/** Teksty z komponentów wiadomości bota. */
function messageTexts(message) {
  const texts = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    const data = typeof n.toJSON === 'function' ? n.toJSON() : n;
    if (typeof data.content === 'string') texts.push(data.content);
    walk(data.components);
  };
  walk(message.components ?? []);
  return texts.join('\n');
}

/** Wpis o serwerze z logów hostingu (recLine): ID, klient, język i termin. */
function parseHostingLog(content) {
  const m = /`#(\d+)` [^\n]*?\*\* <@!?(\d+)> • ([^\n]*?) • do <t:(\d+):f>/.exec(content);
  if (!m) return null;
  const lang = Object.keys(hostingLanguages).find((k) => m[3].includes(hostingLanguages[k].label)) ?? 'nodejs';
  const plan = hostingPlans.find(([name, price]) => content.includes(`${name} - ${price}`))?.[2] ?? null;
  return { id: Number(m[1]), userId: m[2], lang, plan, expiresAt: Number(m[4]) * 1000 };
}

/** Paczka i licencja zapisane w opisie serwera w panelu. */
function restoredPackage(guildId, a, userId) {
  const m = /paczka ([a-z0-9_-]+) • licencja (TB-[A-Z0-9-]+)/.exec(a.description ?? '');
  if (!m) return {};
  const [, pkg, license] = m;
  updateGuild(guildId, (g) => (g.licenses[license] ??= { id: license, userId, package: pkg, name: packageCatalog()[pkg]?.name ?? pkg, serverId: a.id, createdAt: Date.parse(a.created_at) || Date.now(), history: [] }));
  return { package: pkg, license, deploy: { status: 'done', at: Date.now(), version: packageCatalog()[pkg]?.version ?? null } };
}

/** Serwery klientów: najnowszy termin z logów + dane z panelu. unknown = serwery klientów w panelu bez terminu w logach. */
async function restoreHosting(client, discordGuild) {
  const { settings } = guild(discordGuild.id);
  const result = { restored: [], unknown: [], error: null };
  if (!hostingReady()) return { ...result, error: 'brak konfiguracji panelu w config.json' };
  const latest = new Map();
  for (const channelId of new Set([settings.ticketLogs.hosting, settings.logChannelId, settings.purchaseLogChannelId].filter(Boolean))) {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel?.messages) continue;
    for (const m of await fetchHistory(channel, 3000)) {
      if (m.author?.id !== client.user.id) continue;
      const entry = parseHostingLog(messageTexts(m));
      if (entry && m.createdTimestamp > (latest.get(entry.id)?.at ?? 0)) latest.set(entry.id, { ...entry, at: m.createdTimestamp });
    }
  }
  const servers = [];
  try {
    for (let page = 1, pages = 1; page <= pages; page++) {
      const res = await ptero('GET', `/servers?per_page=100&page=${page}&include=user`);
      servers.push(...(res?.data ?? []).map((d) => d.attributes));
      pages = res?.meta?.pagination?.total_pages ?? 1;
    }
  } catch (err) {
    return { ...result, error: String(err.message).slice(0, 150) };
  }
  const known = hostingServers(discordGuild.id);
  for (const a of servers) {
    if (known[a.id] && !known[a.id].deleted) continue;
    const entry = latest.get(a.id);
    const owner = /^discord-(\d+)$/.exec(a.relationships?.user?.attributes?.external_id ?? '')?.[1] ?? null;
    if (!entry) {
      if (owner || String(a.external_id ?? '').startsWith('tb-')) result.unknown.push({ id: a.id, name: a.name, userId: owner });
      continue;
    }
    const rec = {
      id: a.id,
      identifier: a.identifier,
      name: a.name,
      userId: entry.userId,
      pteroUserId: a.user,
      lang: entry.lang,
      plan: entry.plan,
      payment: null,
      ...restoredPackage(discordGuild.id, a, entry.userId),
      createdAt: Date.parse(a.created_at) || Date.now(),
      expiresAt: entry.expiresAt,
      suspended: Boolean(a.suspended),
      suspendedAt: a.suspended ? Math.min(entry.expiresAt, Date.now()) : null,
      reminded: [],
    };
    updateGuild(discordGuild.id, (gg) => (gg.hosting.servers[a.id] = rec));
    result.restored.push(rec);
  }
  return result;
}

function restoreView(r) {
  const b = box(r.settings.missing.length || r.hosting.error || r.hosting.unknown.length ? colors.warning : colors.success);
  const list = (items, max = 15) => items.slice(0, max).join('\n') + (items.length > max ? `\n-# i ${items.length - max} więcej` : '');
  text(
    b,
    [
      title('Przywracanie bazy', '🔄'),
      row('Kanały i role', r.settings.found.length ? `odnalezione: **${r.settings.found.length}**` : 'nic nowego'),
      row('Panele', r.panels.length ? r.panels.map((p) => `\`${p}\``).join(', ') : 'nic nowego'),
      row('Opinie', `**${r.reviews}** w bazie`),
      row('Legit checki', `**${r.legitChecks}**`),
      row('Czy legit - TAK', `**${r.legitYes}**`),
      row('Otwarte tickety', r.settings.tickets.length ? r.settings.tickets.map((id) => `<#${id}>`).join(', ') : 'nic nowego'),
    ].join('\n'),
  );
  sep(b);
  text(
    b,
    [
      `### 🖥️ ${x} Hosting klientów`,
      r.hosting.error ? `⚠️ Nie udało się odczytać panelu: \`${r.hosting.error}\`` : r.hosting.restored.length ? list(r.hosting.restored.map(recLine)) : 'Nic nowego do przywrócenia.',
      r.hosting.unknown.length
        ? `\n**Bez terminu w logach** - dodaj ręcznie: \`/hosting dodaj\`\n${list(r.hosting.unknown.map((u) => point(`ID \`${u.id}\` • ${u.name}${u.userId ? ` • <@${u.userId}>` : ''}`)))}`
        : null,
    ]
      .filter(Boolean)
      .join('\n'),
  );
  if (r.settings.missing.length) {
    sep(b);
    text(b, `### ⚠️ ${x} Nie znalazłem\n${r.settings.missing.join(', ')}\n-# Ustaw to ręcznie przez \`/setup\` (jeśli tego używasz).`);
  }
  sep(b);
  text(b, `-# Sprawdź wynik: /setup pokaz i /hosting lista. Nie da się odtworzyć: liczby zaproszeń, zamkniętych ticketów i zakończonych konkursów.${r.noBanners ? '\n-# Brakuje folderu grafiki - wgraj go, zrestartuj bota i użyj /odswiez.' : ''}`);
  return b;
}

async function restoreDatabase(client, discordGuild) {
  const guildId = discordGuild.id;
  const settings = await restoreSettings(discordGuild);
  const panels = await adoptPanels(client, discordGuild);
  await syncLegitVotes(client).catch(() => {});
  // Bez banerów nie odświeżamy paneli - straciłyby zdjęcia.
  const noBanners = !builtinBanner('tickety');
  await rebuildFromChannels(client, guildId, { refresh: !noBanners }).catch((err) => console.warn('Odbudowa z kanałów:', err.message));
  const hosting = await restoreHosting(client, discordGuild);
  if (!noBanners) await refreshAllMessages(client, guildId);
  updateCounters(client).catch(() => {});
  const g = guild(guildId);
  flush();
  console.log(`🔄 /przywroc: kanały i role ${settings.found.length}, panele ${panels.length}, opinie ${g.reviews.length}, legit checki ${g.stats.done}, tickety ${settings.tickets.length}, serwery klientów ${hosting.restored.length} (bez terminu: ${hosting.unknown.length})`);
  return { settings, panels, hosting, reviews: g.reviews.length, legitChecks: g.stats.done, legitYes: g.legitVotes?.yes ?? 0, noBanners };
}

async function refreshAllMessages(client, guildId) {
  const g = guild(guildId);
  const done = { panele: 0, konkursy: 0, tickety: 0 };
  for (const type of Object.keys(g.panels)) {
    if (!panelBuilders[type]) continue;
    await refreshPanel(client, guildId, type);
    done.panele++;
  }
  for (const [messageId, gw] of Object.entries(g.giveaways)) {
    if (gw.ended || gw.cancelled) continue;
    const channel = await client.channels.fetch(gw.channelId).catch(() => null);
    const message = await channel?.messages.fetch(messageId).catch(() => null);
    if (await message?.edit({ components: [giveawayView(gw, channel.guild.memberCount)], flags: V2, allowedMentions: { parse: [] } }).then(() => true, () => false)) done.konkursy++;
  }
  for (const ticket of Object.values(g.tickets)) {
    if (ticket.closedAt || !ticket.messageId) continue;
    const channel = await client.channels.fetch(ticket.channelId).catch(() => null);
    const message = await channel?.messages.fetch(ticket.messageId).catch(() => null);
    const user = await client.users.fetch(ticket.userId).catch(() => null);
    if (message && user && (await message.edit({ components: [ticketMessage(ticket, user)], flags: V2 }).then(() => true, () => false))) done.tickety++;
  }
  return done;
}

// ─── Liczniki w nazwach kanałów (np. ⭐┃opinie→9) ───────────────────────
// Liczby są od razu zapisywane w bazie. Discord pozwala zmienić nazwę kanału tylko 2 razy na 10 minut,
// więc nazwy kanałów aktualizujemy co 10 minut (i raz przy starcie bota) - tylko gdy liczba się zmieniła.

/** [id kanału, wzór nazwy, liczba] dla wszystkich liczników serwera. */
function counterTargets(g) {
  return [
    [g.panels.legit?.channelId, counterNames.legit, g.legitVotes?.yes ?? 0],
    [g.settings.lcChannelId, counterNames.legitCheck, g.stats.done],
    [g.settings.reviewChannelId, counterNames.reviews, g.reviews.length],
  ].filter(([id, pattern]) => id && pattern);
}

async function updateCounters(client) {
  for (const [guildId] of Object.entries(store.guilds)) {
    const g = guild(guildId);
    if (g.settings.counters === false || !client.guilds.cache.has(guildId)) continue;
    for (const [channelId, pattern, n] of counterTargets(g)) {
      const name = pattern.replace('{n}', n);
      const channel = await client.channels.fetch(channelId).catch(() => null);
      if (!channel || channel.name === name) continue;
      // Nie czekamy w nieskończoność na limit Discorda - spróbujemy ponownie za 10 minut.
      await Promise.race([channel.setName(name, 'Licznik'), new Promise((r) => setTimeout(r, 15_000))]).catch((err) =>
        console.warn(`Licznik ${name}:`, err.message),
      );
    }
  }
}

function counterLoop(client) {
  syncLegitVotes(client)
    .catch(console.error)
    .then(() => updateCounters(client))
    .catch(console.error);
  setInterval(() => updateCounters(client).catch(console.error), 10 * 60_000);
}

// ═══ CZY LEGIT ═════════════════════════════════════════════════════════

const emojiId = (e) => /:(\d+)>$/.exec(e)?.[1] ?? null;
/** Czy reakcja to TAK / NIE (własne emoji z legitEmojis albo zapasowe ✅ / ❌). */
const isLegitEmoji = (emoji, kind) => {
  const custom = legitEmojis[kind];
  const fallback = kind === 'yes' ? '✅' : '❌';
  return (emoji.id && emoji.id === emojiId(custom)) || emoji.name === fallback;
};

/** Liczba głosów danego rodzaju bez reakcji samego bota. */
function votesOf(message, kind) {
  let total = 0;
  for (const r of message.reactions.cache.values()) {
    if (isLegitEmoji(r.emoji, kind)) total += Math.max(0, r.count - (r.me ? 1 : 0));
  }
  return total;
}

async function onLegitReaction(reaction, user, added) {
  if (user.bot) return;
  if (reaction.partial) await reaction.fetch().catch(() => null);
  if (reaction.message.partial) await reaction.message.fetch().catch(() => null);
  const message = reaction.message;
  if (!message.guildId) return;
  const g = guild(message.guildId);
  if (g.panels.legit?.messageId !== message.id) return;
  if (isLegitEmoji(reaction.emoji, 'no') && added) {
    // NIE zawsze znika, a autor (poza staffem) dostaje przerwę.
    await reaction.users.remove(user.id).catch((err) => console.warn('Usuwanie reakcji NIE:', err.message));
    const member = await message.guild.members.fetch(user.id).catch(() => null);
    if (legitTimeoutDays > 0 && member && !isStaff(member, g.settings) && member.moderatable) {
      const timedOut = await member
        .timeout(legitTimeoutDays * 86_400_000, 'Czy legit: reakcja NIE bez dowodu')
        .then(() => true)
        .catch((err) => (console.warn('Przerwa:', err.message), false));
      if (timedOut) {
        await user
          .send({
            components: [
              notice(
                `### 🔇 ${x} Otrzymałeś/aś przerwę na ${legitTimeoutDays} dni\nReakcja ${legitEmojis.no} na **czy legit** wymaga dowodu. Jeśli go masz - napisz do administracji.`,
                colors.warning,
              ),
            ],
            flags: V2,
          })
          .catch(() => {});
      }
    }
    return;
  }

  // ✅ - zapisujemy liczbę od razu; nazwa kanału aktualizuje się automatycznie co 10 minut.
  if (isLegitEmoji(reaction.emoji, 'yes')) updateGuild(message.guildId, (gg) => (gg.legitVotes = { yes: votesOf(message, 'yes'), no: 0 }));
}

/** Przy starcie: przelicza ✅ na panelu (reakcje dodane, gdy bot był wyłączony). */
async function syncLegitVotes(client) {
  for (const [guildId, g] of Object.entries(store.guilds)) {
    const ref = g.panels?.legit;
    if (!ref || !client.guilds.cache.has(guildId)) continue;
    const channel = await client.channels.fetch(ref.channelId).catch(() => null);
    const message = await channel?.messages.fetch(ref.messageId).catch(() => null);
    if (message) updateGuild(guildId, (gg) => (gg.legitVotes = { yes: votesOf(message, 'yes'), no: 0 }));
  }
}

// ═══ KONKURSY ══════════════════════════════════════════════════════════

/** "1d 2h 30m", "2h", "90m", "45s" → milisekundy. */
function parseDuration(input) {
  const units = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1000 };
  let total = 0;
  const re = /(\d+)\s*([dhms])/gi;
  let match;
  while ((match = re.exec(input))) total += Number(match[1]) * units[match[2].toLowerCase()];
  return total;
}

const giveawayEditTimers = new Map();
/** Odświeża wiadomość konkursu z opóźnieniem, żeby wiele kliknięć = jedna edycja. */
function scheduleGiveawayEdit(client, guildId, messageId) {
  if (giveawayEditTimers.has(messageId)) return;
  giveawayEditTimers.set(
    messageId,
    setTimeout(async () => {
      giveawayEditTimers.delete(messageId);
      const gw = guild(guildId).giveaways[messageId];
      const channel = await client.channels.fetch(gw.channelId).catch(() => null);
      const message = await channel?.messages.fetch(messageId).catch(() => null);
      await message?.edit({ components: [giveawayView(gw, channel.guild.memberCount)], flags: V2, allowedMentions: { parse: [] } }).catch(() => {});
    }, 2000),
  );
}

function pickWinners(entrants, count, exclude = []) {
  const pool = entrants.filter((id) => !exclude.includes(id));
  const winners = [];
  while (pool.length && winners.length < count) winners.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return winners;
}

async function endGiveaway(client, guildId, messageId, reroll = false) {
  const g = guild(guildId);
  const gw = g.giveaways[messageId];
  if (!gw) return null;
  const winnerIds = pickWinners(gw.entrants, gw.winners, reroll ? (gw.winnerIds ?? []) : []);
  // Losowanie po restarcie bota: zostaje planowana data końca (nie godzina restartu). „Zakończ teraz” - obecna.
  updateGuild(guildId, () => Object.assign(gw, { ended: true, winnerIds, endsAt: reroll ? gw.endsAt : Math.min(Date.now(), gw.endsAt) }));
  const channel = await client.channels.fetch(gw.channelId).catch(() => null);
  const message = await channel?.messages.fetch(messageId).catch(() => null);
  await message?.edit({ components: [giveawayView(gw, channel.guild.memberCount)], flags: V2, allowedMentions: { parse: [] } }).catch(() => {});
  if (channel) {
    await channel
      .send({
        content: winnerIds.length
          ? `🎉 ${x} Gratulacje ${winnerIds.map((id) => `<@${id}>`).join(', ')}! Wygrałeś/aś: **${gw.prize}**${reroll ? ' *(ponowne losowanie)*' : ''}`
          : `😢 ${x} Konkurs o **${gw.prize}** zakończył się bez uczestników.`,
        reply: message ? { messageReference: message.id, failIfNotExists: false } : undefined,
        allowedMentions: { users: winnerIds },
      })
      .catch(() => {});
  }
  return winnerIds;
}

function giveawayTicker(client) {
  setInterval(() => {
    for (const [guildId, g] of Object.entries(store.guilds)) {
      for (const [messageId, gw] of Object.entries(g.giveaways ?? {})) {
        if (!gw.ended && gw.endsAt <= Date.now()) endGiveaway(client, guildId, messageId).catch(console.error);
      }
    }
  }, 10_000);
}

async function onGiveawayJoin(i) {
  const g = guild(i.guildId);
  const gw = g.giveaways[i.message.id];
  if (!gw || gw.ended) return replyV2(i, fail('Ten konkurs już się zakończył.'));
  const joined = gw.entrants.includes(i.user.id);
  updateGuild(i.guildId, () => {
    if (joined) gw.entrants = gw.entrants.filter((id) => id !== i.user.id);
    else gw.entrants.push(i.user.id);
  });
  scheduleGiveawayEdit(i.client, i.guildId, i.message.id);
  await replyV2(
    i,
    joined
      ? notice(`### 👋 ${x} Opuściłeś/aś konkurs\nKliknij **Dołącz** ponownie, jeśli zmienisz zdanie.`, colors.neutral)
      : notice(`### 🎉 ${x} Dołączyłeś/aś do konkursu!\nNagroda: **${gw.prize}** • losowanie ${ts(gw.endsAt)}\n-# Kliknij ponownie, aby się wypisać.`, colors.gold),
  );
}

// ═══ BOOSTY ════════════════════════════════════════════════════════════

const boostTypes = [MessageType.GuildBoost, MessageType.GuildBoostTier1, MessageType.GuildBoostTier2, MessageType.GuildBoostTier3];

// Boost wykrywamy na dwa sposoby: systemowa wiadomość Discorda („X wzmocnił serwer”) oraz zmiana statusu
// członka (premiumSince). Drugi sposób działa też bez kanału wiadomości systemowych. Ten sam boost ogłaszamy raz.
const recentBoosts = new Map(); // `${guildId}:${userId}` → czas ogłoszenia
const BOOST_DEDUPE_MS = 2 * 60_000;

async function announceBoost(discordGuild, user) {
  const { settings } = guild(discordGuild.id);
  if (!settings.boostChannelId) {
    console.warn(`Boost od ${user.tag ?? user.id}: brak kanału boostów - ustaw go: /setup kanaly boosty:#kanał`);
    return false;
  }
  const key = `${discordGuild.id}:${user.id}`;
  if (Date.now() - (recentBoosts.get(key) ?? 0) < BOOST_DEDUPE_MS) return false;
  recentBoosts.set(key, Date.now());
  const channel = await discordGuild.channels.fetch(settings.boostChannelId).catch(() => null);
  if (!channel) {
    console.warn('Boost: kanał boostów nie istnieje albo bot go nie widzi - ustaw go ponownie: /setup kanaly boosty:#kanał');
    return false;
  }
  const fresh = await discordGuild.fetch().catch(() => discordGuild);
  const sent = await channel
    .send({
      components: [boostView(user, fresh.premiumSubscriptionCount ?? 0, fresh.premiumTier ?? 0, guild(discordGuild.id))],
      files: bannerAttachments(guild(discordGuild.id), 'boost'),
      flags: V2,
      allowedMentions: { users: [user.id] },
    })
    .catch((err) => console.error('Boost:', err.message));
  return Boolean(sent);
}

// ═══ ANTYSPAM ══════════════════════════════════════════════════════════
// 7 wiadomości w 15 s (razem ze wszystkich kanałów) = przerwa na 7 dni i usunięcie tych wiadomości.
// Admini i kanały ticketów są pomijani. Informacja trafia na kanał logów z przyciskiem „Zdejmij mute”.
const spamRule = { messages: 7, windowMs: 15_000, muteDays: 7 };
/** `${guildId}:${userId}` → ostatnie wiadomości { id, channel, at }. */
const spamTracker = new Map();
/** `${guildId}:${userId}` → kiedy ukarany (wiadomości wysłane tuż po karze też znikają). */
const spamPunished = new Map();
const SPAM_AFTERMATH_MS = 60_000;
const countedTypes = [MessageType.Default, MessageType.Reply];

setInterval(() => {
  const now = Date.now();
  for (const [key, list] of spamTracker) if (!list.some((m) => now - m.at < spamRule.windowMs)) spamTracker.delete(key);
  for (const [key, at] of spamPunished) if (now - at > SPAM_AFTERMATH_MS) spamPunished.delete(key);
}, 60_000).unref();

/** Usuwa wiadomości z listy - kanał po kanale, hurtem (Discord pozwala do 100 naraz). */
async function deleteTracked(list) {
  for (const m of list) markBotDeleted(m.id);
  const byChannel = new Map();
  for (const m of list) {
    if (!byChannel.has(m.channel.id)) byChannel.set(m.channel.id, { channel: m.channel, ids: [] });
    byChannel.get(m.channel.id).ids.push(m.id);
  }
  let deleted = 0;
  for (const { channel, ids } of byChannel.values()) {
    if (ids.length === 1) {
      deleted += await channel.messages
        .delete(ids[0])
        .then(() => 1)
        .catch(() => 0);
    } else {
      deleted += await channel
        .bulkDelete(ids, true)
        .then((res) => res?.size ?? ids.length)
        .catch((err) => (console.warn(`Antyspam: usuwanie w #${channel.name}:`, err.message), 0));
    }
  }
  return deleted;
}

function spamLogView(user, info, unmutedBy = null) {
  const b = box(unmutedBy ? colors.success : colors.danger);
  text(
    b,
    [
      title('Antyspam', '🛡️'),
      row('Osoba', `${user} (\`${user.id}\`)`),
      row('Wiadomości', `**${info.count}** w ${spamRule.windowMs / 1000} s, usunięto **${info.deleted}**`),
      row('Kanały', info.channelIds.map((id) => `<#${id}>`).join(', ')),
      info.muted ? row('Mute', `${spamRule.muteDays} dni, do <t:${Math.floor(info.until / 1000)}:f>`) : row('Mute', `❌ nie udało się - ${info.muteError}`),
      unmutedBy ? row('Zdjęty przez', `${unmutedBy}`) : null,
    ]
      .filter(Boolean)
      .join('\n'),
  );
  if (info.muted && !unmutedBy) {
    b.addActionRowComponents((r) =>
      r.addComponents(new ButtonBuilder().setCustomId(`as:unmute:${user.id}`).setLabel('Zdejmij mute (admin)').setEmoji('🔊').setStyle(ButtonStyle.Secondary)),
    );
  }
  return b;
}

/** Zwraca true, jeśli wiadomość była spamem (i została obsłużona). */
async function onSpamCheck(message) {
  if (message.author?.bot || message.webhookId || !countedTypes.includes(message.type)) return false;
  const g = guild(message.guild.id);
  if (g.tickets[message.channelId]) return false;
  if (isStaff(message.member, g.settings) || message.author.id === message.guild.ownerId) return false;

  const key = `${message.guild.id}:${message.author.id}`;
  const entry = { id: message.id, channel: message.channel, at: message.createdTimestamp ?? Date.now() };
  // Wiadomości wysłane, zanim mute zadziałał, też znikają.
  if (spamPunished.has(key)) {
    await deleteTracked([entry]);
    return true;
  }
  const list = (spamTracker.get(key) ?? []).filter((m) => entry.at - m.at < spamRule.windowMs);
  list.push(entry);
  spamTracker.set(key, list);
  if (list.length < spamRule.messages) return false;

  spamPunished.set(key, Date.now());
  spamTracker.delete(key);
  const member = message.member ?? (await message.guild.members.fetch(message.author.id).catch(() => null));
  const until = Date.now() + spamRule.muteDays * 86_400_000;
  let muteError = null;
  if (!member) muteError = 'osoby nie ma już na serwerze';
  else if (!member.moderatable) muteError = 'bot ma niższą rolę niż ta osoba albo brak uprawnienia „Wycisz członków”';
  else {
    muteError = await member
      .timeout(spamRule.muteDays * 86_400_000, `Antyspam: ${list.length} wiadomości w ${spamRule.windowMs / 1000} s`)
      .then(() => null)
      .catch((err) => err.message);
  }
  const deleted = await deleteTracked(list);
  const info = { count: list.length, deleted, channelIds: [...new Set(list.map((m) => m.channel.id))], muted: !muteError, muteError, until };
  console.log(`🛡️ Antyspam: ${message.author.tag ?? message.author.id} - ${list.length} wiadomości, usunięto ${deleted}, mute: ${muteError ? `nie (${muteError})` : `${spamRule.muteDays} dni`}`);
  const logError = await sendTo(message.guild, g.settings.logChannelId, { components: [spamLogView(message.author, info)], flags: V2, allowedMentions: { parse: [] } });
  if (logError) console.warn('Antyspam: brak logu -', logError);
  return true;
}

async function onSpamUnmute(i, userId) {
  const g = guild(i.guildId);
  if (!isStaff(i.member, g.settings)) return replyFail(i, 'Tylko admin może to zrobić.');
  const member = await i.guild.members.fetch(userId).catch(() => null);
  if (!member) return replyFail(i, 'Tej osoby nie ma już na serwerze.');
  const error = await member
    .timeout(null, `Antyspam: mute zdjęty przez ${i.user.tag}`)
    .then(() => null)
    .catch((err) => err.message);
  if (error) return replyFail(i, `Nie udało się zdjąć mute: ${error}`);
  spamPunished.delete(`${i.guildId}:${userId}`);
  // Karta w logach: zielona, z informacją kto zdjął, bez przycisku.
  const card = i.message.components[0];
  const lines = card?.components?.find((c) => c.type === ComponentType.TextDisplay)?.content ?? '';
  const b = text(box(colors.success), `${lines}\n${row('Zdjęty przez', `${i.user}`)}`);
  return i.update({ components: [b], flags: V2, allowedMentions: { parse: [] } });
}

async function onMessage(message) {
  if (!message.guild) return;
  if (await onSpamCheck(message)) return;
  if (await onLegitCheckMessage(message)) return;
  if (!boostTypes.includes(message.type)) return;
  await announceBoost(message.guild, message.author);
}

/** Członek właśnie zaczął boostować (premiumSince: brak → data). Wymaga „Server Members Intent”. */
async function onMemberUpdate(oldMember, newMember) {
  if (oldMember.partial || newMember.user?.bot) return;
  if (oldMember.premiumSinceTimestamp || !newMember.premiumSinceTimestamp) return;
  await announceBoost(newMember.guild, newMember.user);
}

// ─── Blokada wysyłania plików przez Discorda ───────────────────────────
// Discord może czasowo zablokować serwerowi wysyłanie plików (błąd 400001). Wtedy każda wiadomość z banerem albo transcriptem
// jest wysyłana jeszcze raz - bez plików i bez obrazków z załączników (attachment://). Reszta wiadomości wychodzi normalnie.
const UPLOADS_BLOCKED = 400001;
/** Kanał → do kiedy od razu wysyłamy bez plików (żeby nie robić dwóch zapytań na każdą wiadomość). */
const uploadBlocked = new Map();
let uploadWarned = 0;

const usesAttachment = (c) => JSON.stringify(c).includes('attachment://');
/** Usuwa z komponentów galerie, miniaturki i pliki wskazujące na załączniki (attachment://). */
function stripAttachmentMedia(node) {
  if (Array.isArray(node)) return node.map(stripAttachmentMedia);
  if (!node || typeof node !== 'object') return node;
  const out = { ...node };
  if (Array.isArray(out.components)) {
    out.components = out.components.filter((c) => !([12, 13].includes(c?.type) && usesAttachment(c))).map(stripAttachmentMedia);
  }
  // Sekcja z miniaturką z załącznika → sam tekst.
  if (out.type === 9 && usesAttachment(out.accessory ?? {})) return { type: 10, content: out.components.map((c) => c.content).filter(Boolean).join('\n') };
  if (out.data) out.data = stripAttachmentMedia(out.data);
  if ('attachments' in out) delete out.attachments;
  return out;
}

const withoutUploads = (options) => ({ ...options, files: undefined, body: stripAttachmentMedia(options.body) });

/** Nakładka na zapytania do Discorda: przy blokadzie plików ponawia wiadomość bez nich. */
function guardUploads(rest) {
  const original = rest.request.bind(rest);
  rest.request = async (options) => {
    if (!options?.files?.length) return original(options);
    const channelId = /\/channels\/(\d+)\//.exec(options.fullRoute ?? '')?.[1];
    if (!channelId || (uploadBlocked.get(channelId) ?? 0) < Date.now()) {
      try {
        return await original(options);
      } catch (err) {
        if (err?.code !== UPLOADS_BLOCKED) throw err;
        uploadsBlockedAt = Date.now();
        if (channelId) uploadBlocked.set(channelId, Date.now() + 30 * 60_000);
        if (Date.now() - uploadWarned > 60 * 60_000) {
          uploadWarned = Date.now();
          console.warn('⚠️ Discord zablokował serwerowi wysyłanie plików - wiadomości idą bez banerów i transcriptów, dopóki blokada trwa.');
        }
      }
    }
    return original(withoutUploads(options));
  };
  return rest;
}

// ─── Własne emoji w wysyłanych wiadomościach ───────────────────────────
// Podmiana dzieje się tuż przed wysłaniem do Discorda: w tekście (poza blokami kodu), w przyciskach i w opcjach menu.
// Tytuły w ramce (## ```🎫 TanieBoty × X```) zostają ze zwykłymi emoji, nagłówki ### dostają własne.
const swapKeys = [...Object.keys(emojiSwap), ...Object.values(botEmotes).flat()].sort((a, b) => b.length - a.length);
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const swapRe = swapKeys.length ? new RegExp(swapKeys.map((k) => `${escapeRe(k.replace(/️/g, ''))}\\uFE0F?(?!\\uFE0F?\\u200D)`).join('|'), 'gu') : null;
const swapLookup = Object.fromEntries(swapKeys.map((k) => [k.replace(/️/g, ''), emojiSwap[k]]));
const swapOne = (m) => {
  const custom = swapLookup[m.replace(/️/g, '')];
  return custom && emojiUsable(customIdOf(custom)) ? custom : m;
};

// Emoji, do których bot ma dostęp (z serwerów, na których jest). Puste = jeszcze nie wiadomo (przed startem, w testach).
// Emoji spoza listy (usunięte albo z innego serwera) bot pomija, zamiast wysyłać je jako tekst <:nazwa:id>.
let availableEmojiIds = new Set();
const emojiUsable = (id) => !availableEmojiIds.size || availableEmojiIds.has(id);
const customIdOf = (text) => /^<a?:\w+:(\d+)>$/.exec(text ?? '')?.[1] ?? null;

// Emotki aplikacji bota: nazwa → kod. Dopóki bot ich nie wgra, w wiadomościach są zwykłe emoji.
const appEmoteIds = new Set();
const refreshEmojiIds = (client) => (availableEmojiIds = new Set([...client.emojis.cache.keys(), ...appEmoteIds]));
function useBotEmote(name, id, animated = false) {
  appEmoteIds.add(id);
  for (const e of botEmotes[name] ?? []) swapLookup[e.replace(/️/g, '')] = `<${animated ? 'a' : ''}:${name}:${id}>`;
}

const emoteDir = join(dirname(fileURLToPath(import.meta.url)), 'emotki');
const emoteFile = (name, dir = emoteDir) => ['png', 'gif', 'webp', 'jpg'].map((ext) => join(dir, `${name}.${ext}`)).find((f) => existsSync(f)) ?? null;

/** Podłącza emotki aplikacji i wgrywa z folderu emotki/ te, których jeszcze tam nie ma. Zwraca { added, missing, failed }. */
async function syncBotEmotes(client, dir = emoteDir) {
  const out = { added: [], missing: [], failed: [] };
  const manager = client.application.emojis;
  const have = new Map();
  for (const e of (await manager.fetch()).values()) {
    have.set(e.name, e);
    appEmoteIds.add(e.id);
  }
  for (const name of Object.keys(botEmotes)) {
    let emote = have.get(name);
    if (!emote) {
      const file = emoteFile(name, dir);
      if (!file) {
        out.missing.push(name);
        continue;
      }
      try {
        emote = await manager.create({ attachment: readFileSync(file), name });
        out.added.push(name);
      } catch (err) {
        out.failed.push(`${name} (${err.message.split('\n').pop()})`);
        continue;
      }
    }
    useBotEmote(name, emote.id, emote.animated);
  }
  refreshEmojiIds(client);
  return out;
}

/** Start: emotki w tle. Po wgraniu nowych odświeża wysłane panele, a gdy Discord odmówi, próbuje jeszcze raz za 10 minut. */
async function startBotEmotes(client, tries = 6) {
  const total = Object.keys(botEmotes).length;
  const r = await syncBotEmotes(client).catch((err) => ({ added: [], missing: [], failed: [err.message] }));
  if (r.missing.length) console.warn(`⚠️ Brakuje plików w folderze emotki (${emoteDir}): ${r.missing.join(', ')} - w tych miejscach są zwykłe emoji.`);
  if (r.failed.length) {
    console.warn(`⚠️ Nie wgrałem emotek: ${r.failed.join(', ')}${tries > 1 ? ' - spróbuję jeszcze raz za 10 minut.' : ''}`);
    if (tries > 1) setTimeout(() => startBotEmotes(client, tries - 1).catch(console.error), 10 * 60_000).unref();
  } else if (!r.missing.length) console.log(`😀 Emotki bota: wszystkie ${total} działają${r.added.length ? ` (wgrane teraz: ${r.added.length})` : ''}`);
  if (!r.added.length) return r;
  for (const discordGuild of client.guilds.cache.values()) {
    for (const type of Object.keys(guild(discordGuild.id).panels)) {
      if (panelBuilders[type]) await refreshPanel(client, discordGuild.id, type).catch((err) => console.error(`Panel ${type}:`, err.message));
    }
  }
  return r;
}

function swapEmojiText(text) {
  if (!swapRe || typeof text !== 'string') return text;
  // Bez zmian zostają: tytuły w ramce (## ```…```), bloki kodu i `kod`. Nagłówki ### dostają własne emoji.
  return text
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) => (i % 2 ? part : part.replace(swapRe, swapOne).replaceAll(`${c} ${x}`, emojiUsable(customIdOf(rowMark)) ? rowMark : `${c} ${x}`)))
    .join('')
    .replace(/<a?:\w+:(\d+)> ?/g, (all, id) => (emojiUsable(id) ? all : ''));
}

function swapEmojiObject(emoji) {
  if (emoji?.id) return emojiUsable(emoji.id) ? emoji : undefined;
  if (!emoji?.name) return emoji;
  const custom = swapOne(emoji.name);
  const m = /^<(a?):(\w+):(\d+)>$/.exec(custom);
  return m ? { id: m[3], name: m[2], animated: Boolean(m[1]) } : emoji;
}

const buttonSwap = { '✅': legitEmojis.yes, '❌': legitEmojis.no };
function buttonEmoji(emoji) {
  const custom = emoji?.name && !emoji.id ? buttonSwap[emoji.name.replace(/\uFE0F/g, '')] : null;
  const m = custom && /^<(a?):(\w+):(\d+)>$/.exec(custom);
  if (m && emojiUsable(m[3])) return { id: m[3], name: m[2], animated: Boolean(m[1]) };
  // Pozostałe przyciski (Dołącz 🎉, Lista uczestników 👥, Zamknij 🔒…) - te same własne emoji co w tekście.
  return swapEmojiObject(emoji);
}

function dropUnusableEmoji(node) {
  if (Array.isArray(node)) return node.map(dropUnusableEmoji);
  if (!node || typeof node !== 'object') return node;
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    // Emoji w opcjach menu: zwykłe → własne (jak w wiadomościach), niedostępne własne znikają.
    if (key === 'emoji') {
      const emoji = swapEmojiObject(value);
      if (emoji) out[key] = emoji;
      continue;
    }
    out[key] = dropUnusableEmoji(value);
  }
  return out;
}

function stripCustomEmoji(node) {
  if (Array.isArray(node)) return node.map(stripCustomEmoji);
  if (!node || typeof node !== 'object') return node;
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === 'emoji' && value?.id) continue;
    out[key] = stripCustomEmoji(value);
  }
  return out;
}

/** Przechodzi po treści wiadomości (content, komponenty, dane odpowiedzi na interakcję) i podmienia emoji. */
function swapEmojiPayload(node) {
  if (Array.isArray(node)) return node.map(swapEmojiPayload);
  if (!node || typeof node !== 'object') return node;
  // Formularz (modal): tytuły i etykiety bez zmian; w menu zostają tylko emoji, do których bot ma dostęp.
  // Gdyby Discord i tak je odrzucił, customEmojiRequests wyśle formularz jeszcze raz bez własnych emoji.
  if (typeof node.custom_id === 'string' && typeof node.title === 'string' && Array.isArray(node.components)) return dropUnusableEmoji(node);
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === 'content' && typeof value === 'string') out[key] = swapEmojiText(value);
    // Przyciski: ✅ / ❌ (Zrealizowane, Niezrealizowane…) dostają zielone TAK i czerwone NIE jak na panelu „czy legit”, reszta własne emoji.
    else if (key === 'emoji') out[key] = node.type === 2 ? buttonEmoji(value) : swapEmojiObject(value);
    else if (key === 'components' || key === 'data' || key === 'options' || key === 'accessory') out[key] = swapEmojiPayload(value);
    else out[key] = value;
  }
  return out;
}

// Discord liczy własne emoji jako cały kod (<:nazwa:id>), więc długa wiadomość mogłaby przez nie przekroczyć limit znaków.
const textLimits = { components: 4000, content: 2000 };
function textSize(node, inside = false) {
  if (Array.isArray(node)) return node.reduce((n, v) => n + textSize(v, inside), 0);
  if (!node || typeof node !== 'object') return 0;
  return Object.entries(node).reduce((n, [key, v]) => n + (typeof v === 'string' ? (inside && key === 'content' ? v.length : 0) : textSize(v, inside || key === 'components')), 0);
}
const fitsDiscord = (body) => textSize(body) <= textLimits.components && String((body.data ?? body).content ?? '').length <= textLimits.content;
/** Skraca nazwy w kodach emoji (liczy się tylko id), np. <:dwiestrzalkiwprawo:1> → <:tb:1>. */
function shortEmojiNames(node, key = '') {
  if (typeof node === 'string') return key === 'content' ? node.replace(/<(a?):\w+:(\d+)>/g, '<$1:tb:$2>') : node;
  if (Array.isArray(node)) return node.map((v) => shortEmojiNames(v));
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, shortEmojiNames(v, k)]));
}
/** Wiadomość z własnymi emoji, która na pewno mieści się w limicie: pełna, ze skróconymi kodami albo (ostatecznie) ze zwykłymi emoji. */
function swapToFit(body) {
  const full = swapEmojiPayload(body);
  if (fitsDiscord(full)) return full;
  const short = shortEmojiNames(full);
  return fitsDiscord(short) ? short : body;
}

/** Nakładka na zapytania do Discorda: wiadomości (nowe i edytowane) dostają własne emoji serwera. */
function customEmojiRequests(rest) {
  const original = rest.request.bind(rest);
  rest.request = (options) => {
    const route = options?.fullRoute ?? '';
    const isMessage = /\/messages(\/\d+)?$|\/interactions\/\d+\/[^/]+\/callback$|\/webhooks\/\d+\/[^/]+(\/messages\/[^/]+)?$/.test(route);
    if (!isMessage || !options.body || options.method === 'GET') return original(options);
    const body = swapToFit(options.body);
    return original({ ...options, body }).catch((err) => {
      // Discord nie przyjął któregoś własnego emoji (np. usuniętego) - ta sama wiadomość jeszcze raz, bez własnych emoji w menu i przyciskach.
      if (err?.code !== 50035 || !/EMOJI/i.test(String(err?.message))) throw err;
      console.warn('⚠️ Discord odrzucił własne emoji w wiadomości - wysyłam bez nich:', String(err.message).split('\n')[1] ?? '');
      return original({ ...options, body: stripCustomEmoji(body) });
    });
  };
  return rest;
}

// ═══ LOGI SERWERA ══════════════════════════════════════════════════════
// Każdy rodzaj zdarzeń trafia na swój kanał (/setup logi albo /setup logi-utworz, /setup pokaz).
// Kto coś zrobił i z jakim powodem - z dziennika zdarzeń serwera (bot potrzebuje uprawnienia „Wyświetlanie dziennika zdarzeń”).
const serverLogTypes = {
  wiadomosci: { emoji: '💬', label: 'Wiadomości', channel: 'logi-wiadomości', about: 'usunięte, edytowane i masowo usunięte wiadomości' },
  wejscia: { emoji: '🚪', label: 'Wejścia i wyjścia', channel: 'logi-wejścia', about: 'kto wszedł (wiek konta, zaproszenie) i kto wyszedł (role, czas na serwerze)' },
  czlonkowie: { emoji: '👤', label: 'Członkowie', channel: 'logi-członkowie', about: 'zmiany nicków, ról i avatarów' },
  moderacja: { emoji: '🔨', label: 'Moderacja', channel: 'logi-moderacja', about: 'bany, odbany, wyrzucenia, mute, wyciszenia i rozłączenia na głosowych' },
  serwer: { emoji: '⚙️', label: 'Serwer', channel: 'logi-serwer', about: 'kanały, role, uprawnienia, ustawienia serwera, emoji, zaproszenia, webhooki, boty' },
  glosowe: { emoji: '🔊', label: 'Kanały głosowe', channel: 'logi-głosowe', about: 'wejścia, wyjścia i przejścia między kanałami głosowymi' },
};
const logColors = { add: colors.success, remove: colors.danger, change: colors.warning, info: colors.brand };
/** Wiadomości usunięte przez samego bota (antyspam, legit check) - nie zaśmiecają logów. */
const botDeletedMessages = new Set();
const markBotDeleted = (id) => {
  botDeletedMessages.add(id);
  setTimeout(() => botDeletedMessages.delete(id), 60_000).unref?.();
};
/** Kanał → kto ostatnio użył /clear (do opisu masowego usunięcia). */
const clearedBy = new Map();
const logWarned = new Set();

const serverLogChannelId = (g, type) => g.settings.serverLogs?.[type] ?? null;
const isLogChannel = (g, channelId) => Object.values(g.settings.serverLogs ?? {}).includes(channelId);
const shortText = (value, max = 900) => {
  const s = String(value ?? '');
  return s.length > max ? `${s.slice(0, max)}…` : s;
};
const duration = (ms) => {
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${Math.max(1, m)} min`;
};

/** Karta logu: tytuł w ramce, linie „» × Etykieta: wartość”, avatar po prawej i stopka z czasem. */
function logCard({ emoji, heading, color = logColors.info, lines, thumb, quote = null, id = null }) {
  const b = box(color);
  header(b, [title(heading, emoji), ...lines.filter(Boolean)].join('\n'), thumb);
  if (quote) text(b, quote);
  text(b, `-# 🕒 ${ts(Date.now(), 'f')}${id ? ` • ID: ${id}` : ''}`);
  return b;
}

async function sendServerLog(discordGuild, type, card, files = []) {
  const channelId = serverLogChannelId(guild(discordGuild.id), type);
  if (!channelId) return false;
  const channel = await discordGuild.channels.fetch(channelId).catch(() => null);
  const payload = { components: [card], flags: V2, allowedMentions: { parse: [] } };
  let error = channel ? null : 'kanał nie istnieje albo bot go nie widzi';
  if (channel) {
    error = await channel
      .send({ ...payload, files })
      .then(() => null)
      .catch((err) => err.message);
    // Gdy Discord blokuje pliki (np. ograniczenie serwera), wysyłamy log bez załącznika.
    if (error && files.length) error = await channel.send(payload).then(() => null, (err) => err.message);
  }
  if (error && !logWarned.has(`${discordGuild.id}:${type}`)) {
    logWarned.add(`${discordGuild.id}:${type}`);
    console.warn(`⚠️ Logi (${serverLogTypes[type].label}): ${error} - sprawdź /setup pokaz`);
  }
  return !error;
}

const userLine = (user, label = 'Osoba') => (user ? row(label, `<@${user.id}> (\`${user.tag ?? user.username ?? user.id}\`)`) : null);
const avatarOf = (user) => user?.displayAvatarURL?.({ size: 128 }) ?? null;
const attachmentLine = (message) => {
  const files = [...(message.attachments?.values?.() ?? [])].map((a) => `\`${a.name}\``);
  return files.length ? row('Załączniki', files.join(', ').slice(0, 900)) : null;
};

// ─── Wiadomości ────────────────────────────────────────────────────────

async function logMessageDelete(message) {
  if (!message.guild || message.author?.bot || message.webhookId || botDeletedMessages.has(message.id)) return;
  const g = guild(message.guild.id);
  if (isLogChannel(g, message.channelId)) return;
  const known = !message.partial && (message.content || message.attachments?.size);
  await sendServerLog(
    message.guild,
    'wiadomosci',
    logCard({
      emoji: '🗑️',
      heading: 'Usunięta wiadomość',
      color: logColors.remove,
      thumb: avatarOf(message.author),
      lines: [
        message.author ? userLine(message.author, 'Autor') : row('Autor', '`nieznany` (wiadomość sprzed startu bota)'),
        row('Kanał', `<#${message.channelId}>`),
        message.createdTimestamp ? row('Wysłana', ts(message.createdTimestamp, 'f')) : null,
        known ? attachmentLine(message) : null,
      ],
      quote: known ? (message.content ? `**Treść:**\n${codeBlock(shortText(message.content))}` : null) : '-# Treść nieznana - wiadomość wysłana, zanim bot się uruchomił.',
      id: message.id,
    }),
  );
}

async function logMessageUpdate(oldMessage, newMessage) {
  if (!newMessage.guild || newMessage.author?.bot || newMessage.webhookId) return;
  if (newMessage.partial) await newMessage.fetch().catch(() => null);
  if (!oldMessage.partial && oldMessage.content === newMessage.content) return; // np. podgląd linku
  const g = guild(newMessage.guild.id);
  if (isLogChannel(g, newMessage.channelId)) return;
  await sendServerLog(
    newMessage.guild,
    'wiadomosci',
    logCard({
      emoji: '✏️',
      heading: 'Edytowana wiadomość',
      color: logColors.change,
      thumb: avatarOf(newMessage.author),
      lines: [userLine(newMessage.author, 'Autor'), row('Kanał', `<#${newMessage.channelId}>`), row('Wiadomość', `[przejdź](${newMessage.url})`)],
      quote: [
        `**Przed:**\n${oldMessage.partial || oldMessage.content == null ? '-# nieznana - wiadomość sprzed startu bota' : codeBlock(shortText(oldMessage.content || '(pusta)', 700))}`,
        `**Po:**\n${codeBlock(shortText(newMessage.content || '(pusta)', 700))}`,
      ].join('\n'),
      id: newMessage.id,
    }),
  );
}

async function logBulkDelete(messages, channel) {
  const list = [...messages.values()].filter((m) => !botDeletedMessages.has(m.id));
  if (!list.length || !channel?.guild) return;
  const g = guild(channel.guild.id);
  if (isLogChannel(g, channel.id)) return;
  const by = clearedBy.get(channel.id);
  clearedBy.delete(channel.id);
  list.sort((a, b) => (a.createdTimestamp ?? 0) - (b.createdTimestamp ?? 0));
  const lineOf = (m) =>
    m.partial
      ? `[?] (nieznana wiadomość ${m.id})`
      : `[${new Date(m.createdTimestamp).toLocaleString('pl-PL')}] ${m.author?.tag ?? m.author?.id}: ${m.content}${m.attachments?.size ? ` [${m.attachments.size} zał.]` : ''}`;
  const txt = list.map(lineOf).join('\n');
  const preview = list.slice(-10).map(lineOf).join('\n');
  await sendServerLog(
    channel.guild,
    'wiadomosci',
    logCard({
      emoji: '🧹',
      heading: 'Masowe usunięcie',
      color: logColors.remove,
      lines: [row('Kanał', `<#${channel.id}>`), row('Wiadomości', `**${list.length}**`), by ? row('Przez', `<@${by}> (\`/clear\`)`) : null],
      quote: `**Ostatnie ${Math.min(10, list.length)}:**\n${codeBlock(shortText(preview, 1400))}${list.length > 10 ? '\n-# Pełna lista w załączniku.' : ''}`,
    }),
    [new AttachmentBuilder(Buffer.from(txt, 'utf8'), { name: `usuniete-${channel.name ?? channel.id}.txt` })],
  );
}

// ─── Wejścia i wyjścia ─────────────────────────────────────────────────

function logMemberJoin(member, found) {
  const age = Date.now() - member.user.createdTimestamp;
  const via = found?.inviterId ? `zaproszenie od <@${found.inviterId}>${found.code ? ` (\`${found.code}\`)` : ''}` : found?.vanity ? 'link własny serwera' : found?.code ? `link \`${found.code}\`` : 'nieznane';
  return sendServerLog(
    member.guild,
    'wejscia',
    logCard({
      emoji: '📥',
      heading: 'Nowa osoba',
      color: logColors.add,
      thumb: avatarOf(member.user),
      lines: [
        userLine(member.user),
        row('Konto założone', `${ts(member.user.createdTimestamp, 'D')} (${ts(member.user.createdTimestamp)})`),
        age < fakeAccountDays * 86_400_000 ? row('⚠️ Uwaga', `nowe konto (młodsze niż ${fakeAccountDays} dni)`) : null,
        member.user.bot ? row('🤖 Bot', 'tak') : null,
        row('Wejście przez', via),
        member.guild.memberCount ? row('Członków', `\`${member.guild.memberCount}\``) : null,
      ],
      id: member.id,
    }),
  );
}

async function logMemberLeave(member) {
  const roles = member.partial ? [] : [...member.roles.cache.values()].filter((r) => r.id !== member.guild.id).map((r) => `<@&${r.id}>`);
  await sendServerLog(
    member.guild,
    'wejscia',
    logCard({
      emoji: '📤',
      heading: 'Osoba wyszła',
      color: logColors.remove,
      thumb: avatarOf(member.user),
      lines: [
        userLine(member.user),
        member.joinedTimestamp ? row('Na serwerze', `${duration(Date.now() - member.joinedTimestamp)} (od ${ts(member.joinedTimestamp, 'D')})`) : null,
        roles.length ? row('Role', roles.join(' ').slice(0, 900)) : null,
        member.guild.memberCount ? row('Członków', `\`${member.guild.memberCount}\``) : null,
      ],
      id: member.id,
    }),
  );
}

// ─── Członkowie (avatar) i kanały głosowe ──────────────────────────────

async function logMemberAvatar(oldMember, newMember) {
  if (oldMember.partial || newMember.user?.bot || oldMember.avatar === newMember.avatar) return;
  await sendServerLog(
    newMember.guild,
    'czlonkowie',
    logCard({
      emoji: '🖼️',
      heading: 'Nowy avatar na serwerze',
      color: logColors.change,
      thumb: newMember.displayAvatarURL?.({ size: 128 }),
      lines: [userLine(newMember.user)],
      id: newMember.id,
    }),
  );
}

async function logVoice(oldState, newState) {
  const member = newState.member ?? oldState.member;
  if (!member || member.user?.bot || oldState.channelId === newState.channelId) return;
  const [emoji, heading, color, detail] = !oldState.channelId
    ? ['🔊', 'Wejście na głosowy', logColors.add, row('Kanał', `<#${newState.channelId}>`)]
    : !newState.channelId
      ? ['🔇', 'Wyjście z głosowego', logColors.remove, row('Kanał', `<#${oldState.channelId}>`)]
      : ['🔀', 'Zmiana kanału głosowego', logColors.change, row('Kanał', `<#${oldState.channelId}> → <#${newState.channelId}>`)];
  await sendServerLog(newState.guild, 'glosowe', logCard({ emoji, heading, color, thumb: avatarOf(member.user), lines: [userLine(member.user), detail], id: member.id }));
}

// ─── Dziennik zdarzeń: moderacja, role, nicki, zmiany na serwerze ──────

function permissionDiff(oldBits, newBits) {
  const a = BigInt(oldBits ?? 0);
  const b = BigInt(newBits ?? 0);
  const names = (bits) => Object.entries(PermissionFlagsBits).filter(([, bit]) => (bits & bit) === bit).map(([n]) => n);
  const added = names(b & ~a);
  const removed = names(a & ~b);
  return [added.length ? `➕ ${added.join(', ')}` : null, removed.length ? `➖ ${removed.join(', ')}` : null].filter(Boolean).join(' ') || 'bez zmian';
}

const changeLabels = {
  name: 'Nazwa',
  topic: 'Temat',
  nsfw: 'NSFW',
  rate_limit_per_user: 'Tryb powolny (s)',
  bitrate: 'Bitrate',
  user_limit: 'Limit osób',
  parent_id: 'Kategoria',
  position: 'Pozycja',
  color: 'Kolor',
  hoist: 'Osobno na liście',
  mentionable: 'Można oznaczać',
  icon_hash: 'Ikona',
  permissions: 'Uprawnienia',
  allow: 'Zezwolone',
  deny: 'Zabronione',
  max_uses: 'Maks. użyć',
  max_age: 'Ważność (s)',
  code: 'Kod',
  channel_id: 'Kanał',
  verification_level: 'Poziom weryfikacji',
  explicit_content_filter: 'Filtr treści',
  default_message_notifications: 'Powiadomienia',
  afk_channel_id: 'Kanał AFK',
  afk_timeout: 'AFK po (s)',
  system_channel_id: 'Kanał systemowy',
  rules_channel_id: 'Kanał zasad',
  vanity_url_code: 'Własny link',
  banner_hash: 'Baner',
  splash_hash: 'Tło zaproszenia',
  owner_id: 'Właściciel',
  type: 'Typ',
};

/** Wartość z dziennika zdarzeń do pokazania (kanały i osoby jako oznaczenia, kolory jako #hex). */
function auditValue(key, v) {
  if (v === undefined || v === null || v === '') return '`-`';
  if (/_id$/.test(key) && /^\d{17,20}$/.test(String(v))) return key === 'owner_id' ? `<@${v}>` : `<#${v}>`;
  if (key === 'color' && typeof v === 'number') return `\`#${v.toString(16).padStart(6, '0')}\``;
  if (typeof v === 'object') return `\`${shortText(JSON.stringify(v), 120)}\``;
  return `\`${shortText(String(v).replace(/`/g, "'"), 200)}\``;
}

/** Linia zmiany: „Nazwa: stara → nowa”, przy tworzeniu sama nowa wartość, uprawnienia jako ➕/➖. */
function formatChange(change, created = false) {
  const { key } = change;
  const label = changeLabels[key] ?? key;
  if (key === 'permissions' || key === 'allow' || key === 'deny') return row(label, permissionDiff(created ? 0 : change.old, change.new));
  return row(label, created ? auditValue(key, change.new) : `${auditValue(key, change.old)} → ${auditValue(key, change.new)}`);
}

const A = AuditLogEvent;
/** Zdarzenia z dziennika: [rodzaj logu, emoji, tytuł, kolor]. */
const auditEvents = {
  [A.MemberBanAdd]: ['moderacja', '🔨', 'Ban', logColors.remove],
  [A.MemberBanRemove]: ['moderacja', '🕊️', 'Odbanowanie', logColors.add],
  [A.MemberKick]: ['moderacja', '👢', 'Wyrzucenie', logColors.remove],
  [A.MemberPrune]: ['moderacja', '🧹', 'Czystka nieaktywnych', logColors.remove],
  [A.MemberMove]: ['moderacja', '🔀', 'Przeniesienie z głosowego', logColors.change],
  [A.MemberDisconnect]: ['moderacja', '📴', 'Rozłączenie z głosowego', logColors.change],
  [A.MemberRoleUpdate]: ['czlonkowie', '🎭', 'Zmiana ról', logColors.change],
  [A.BotAdd]: ['serwer', '🤖', 'Dodano bota', logColors.warning],
  [A.GuildUpdate]: ['serwer', '⚙️', 'Zmiana ustawień serwera', logColors.change],
  [A.ChannelCreate]: ['serwer', '📁', 'Nowy kanał', logColors.add],
  [A.ChannelUpdate]: ['serwer', '📝', 'Zmiana kanału', logColors.change],
  [A.ChannelDelete]: ['serwer', '🗑️', 'Usunięty kanał', logColors.remove],
  [A.ChannelOverwriteCreate]: ['serwer', '🔐', 'Nowe uprawnienia kanału', logColors.change],
  [A.ChannelOverwriteUpdate]: ['serwer', '🔐', 'Zmiana uprawnień kanału', logColors.change],
  [A.ChannelOverwriteDelete]: ['serwer', '🔐', 'Usunięte uprawnienia kanału', logColors.change],
  [A.RoleCreate]: ['serwer', '🏷️', 'Nowa rola', logColors.add],
  [A.RoleUpdate]: ['serwer', '🏷️', 'Zmiana roli', logColors.change],
  [A.RoleDelete]: ['serwer', '🏷️', 'Usunięta rola', logColors.remove],
  [A.InviteCreate]: ['serwer', '📨', 'Nowe zaproszenie', logColors.add],
  [A.InviteDelete]: ['serwer', '📨', 'Usunięte zaproszenie', logColors.remove],
  [A.WebhookCreate]: ['serwer', '🪝', 'Nowy webhook', logColors.warning],
  [A.WebhookUpdate]: ['serwer', '🪝', 'Zmiana webhooka', logColors.change],
  [A.WebhookDelete]: ['serwer', '🪝', 'Usunięty webhook', logColors.remove],
  [A.EmojiCreate]: ['serwer', '😀', 'Nowe emoji', logColors.add],
  [A.EmojiUpdate]: ['serwer', '😀', 'Zmiana emoji', logColors.change],
  [A.EmojiDelete]: ['serwer', '😀', 'Usunięte emoji', logColors.remove],
  [A.StickerCreate]: ['serwer', '🏷️', 'Nowa naklejka', logColors.add],
  [A.StickerDelete]: ['serwer', '🏷️', 'Usunięta naklejka', logColors.remove],
};

/** Cel wpisu: osoba, kanał albo rola - z nazwą, nawet gdy już nie istnieje. */
function auditTarget(entry) {
  const id = entry.targetId;
  const oldName = entry.changes?.find((c) => c.key === 'name')?.old ?? entry.changes?.find((c) => c.key === 'name')?.new;
  switch (entry.targetType) {
    case 'User':
      return id ? row('Osoba', `<@${id}> (\`${entry.target?.tag ?? entry.target?.username ?? id}\`)`) : null;
    case 'Channel':
      return row('Kanał', entry.action === A.ChannelDelete ? `\`#${oldName ?? id}\`` : `<#${id}>${oldName ? ` (\`${oldName}\`)` : ''}`);
    case 'Role':
      return row('Rola', entry.action === A.RoleDelete ? `\`@${oldName ?? id}\`` : `<@&${id}>${oldName ? ` (\`${oldName}\`)` : ''}`);
    case 'Invite':
      return row('Kod', `\`${entry.changes?.find((c) => c.key === 'code')?.old ?? entry.changes?.find((c) => c.key === 'code')?.new ?? '?'}\``);
    case 'Guild':
      return null;
    default:
      return oldName ? row('Nazwa', `\`${oldName}\``) : id ? row('ID', `\`${id}\``) : null;
  }
}

function overwriteTarget(entry, guildId) {
  const o = entry.extra;
  if (!o?.id) return null;
  if (o.user || o.type === '1' || o.type === 1) return row('Dla', `<@${o.id}>`);
  return row('Dla', o.id === guildId ? '`@everyone`' : `<@&${o.id}>`);
}

async function onAuditLogEntry(entry, discordGuild) {
  const executorId = entry.executorId;
  const botId = discordGuild.client?.user?.id;
  const reasonLine = entry.reason ? row('Powód', shortText(entry.reason.replace(/`/g, "'"), 300)) : null;
  const byLine = executorId ? row('Przez', `<@${executorId}>${executorId === botId ? ' (bot)' : ''}`) : null;
  const target = entry.targetId && entry.targetType === 'User' ? await discordGuild.client.users.fetch(entry.targetId).catch(() => null) : null;
  const targetLine = target ? userLine(target) : entry.targetId ? row('Osoba', `<@${entry.targetId}>`) : null;

  // Mute (przerwa), wyciszenie na głosowym i nick - wszystkie przychodzą jako „zmiana członka”.
  if (entry.action === A.MemberUpdate) {
    const timeout = entry.changes.find((c) => c.key === 'communication_disabled_until');
    const nick = entry.changes.find((c) => c.key === 'nick');
    const voice = entry.changes.filter((c) => c.key === 'mute' || c.key === 'deaf');
    if (timeout) {
      const until = timeout.new ? Date.parse(timeout.new) : null;
      await sendServerLog(
        discordGuild,
        'moderacja',
        logCard({
          emoji: until ? '🔇' : '🔊',
          heading: until ? 'Mute' : 'Zdjęty mute',
          color: until ? logColors.remove : logColors.add,
          thumb: avatarOf(target),
          lines: [targetLine, until ? row('Do', `${ts(until, 'f')} (${ts(until)})`) : null, byLine, reasonLine],
          id: entry.targetId,
        }),
      );
    }
    if (voice.length) {
      await sendServerLog(
        discordGuild,
        'moderacja',
        logCard({
          emoji: '🎙️',
          heading: 'Wyciszenie na głosowym',
          color: logColors.change,
          thumb: avatarOf(target),
          lines: [targetLine, ...voice.map((c) => row(c.key === 'mute' ? 'Mikrofon' : 'Słuchawki', c.new ? 'wyciszone' : 'włączone')), byLine, reasonLine],
          id: entry.targetId,
        }),
      );
    }
    if (nick) {
      await sendServerLog(
        discordGuild,
        'czlonkowie',
        logCard({
          emoji: '🏷️',
          heading: 'Zmiana nicku',
          color: logColors.change,
          thumb: avatarOf(target),
          lines: [targetLine, row('Nick', `\`${nick.old ?? '-'}\` → \`${nick.new ?? '-'}\``), executorId !== entry.targetId ? byLine : null],
          id: entry.targetId,
        }),
      );
    }
    return;
  }

  const def = auditEvents[entry.action];
  if (!def) return;
  const [type, emoji, heading, color] = def;
  // Zmiany robione przez samego bota (tickety, liczniki w nazwach, weryfikacja, /generuj) zaśmiecałyby logi serwera.
  if (type === 'serwer' && executorId === botId) return;

  const lines = [auditTarget(entry)];
  if (entry.action === A.MemberRoleUpdate) {
    const added = entry.changes.find((c) => c.key === '$add')?.new ?? [];
    const removed = entry.changes.find((c) => c.key === '$remove')?.new ?? [];
    if (added.length) lines.push(row('Dodane', added.map((r) => `<@&${r.id}>`).join(' ')));
    if (removed.length) lines.push(row('Zabrane', removed.map((r) => `<@&${r.id}>`).join(' ')));
  } else if (entry.action === A.MemberPrune) {
    lines.push(row('Usunięto', `\`${entry.extra?.removed ?? '?'}\` osób nieaktywnych od \`${entry.extra?.days ?? '?'}\` dni`));
  } else if (entry.action === A.MemberMove || entry.action === A.MemberDisconnect) {
    if (entry.extra?.channel) lines.push(row('Kanał', `<#${entry.extra.channel.id}>`));
    if (entry.extra?.count) lines.push(row('Osób', `\`${entry.extra.count}\``));
  } else if ([A.ChannelOverwriteCreate, A.ChannelOverwriteUpdate, A.ChannelOverwriteDelete].includes(entry.action)) {
    lines.push(overwriteTarget(entry, discordGuild.id));
    lines.push(...entry.changes.filter((c) => c.key === 'allow' || c.key === 'deny').map((c) => formatChange(c)));
  } else if (entry.action !== A.ChannelDelete && entry.action !== A.RoleDelete) {
    const shown = entry.changes.filter((c) => !['id', 'type', 'flags', 'available', 'tags', 'permission_overwrites', 'inviter_id', 'uses', 'temporary'].includes(c.key));
    const isCreate = [A.ChannelCreate, A.RoleCreate, A.InviteCreate, A.EmojiCreate, A.StickerCreate, A.WebhookCreate].includes(entry.action);
    for (const c of shown.slice(0, 10)) if (!(isCreate && c.key === 'name')) lines.push(formatChange(c, isCreate));
    if (shown.length > 10) lines.push(`-# …i ${shown.length - 10} innych zmian`);
  }
  lines.push(byLine, reasonLine);
  await sendServerLog(discordGuild, type, logCard({ emoji, heading, color, thumb: avatarOf(target), lines, id: entry.targetId }));
}

/** Tworzy kanały logów (prywatne: widzą je admini) i zapisuje je w ustawieniach. */
async function createServerLogChannels(discordGuild, categoryId) {
  const g = guild(discordGuild.id);
  const botId = discordGuild.client.user.id;
  const overwrites = [
    { id: discordGuild.id, type: OverwriteType.Role, deny: [F.ViewChannel] },
    { id: botId, type: OverwriteType.Member, allow: [F.ViewChannel, F.SendMessages, F.EmbedLinks, F.AttachFiles, F.ReadMessageHistory] },
    ...(existingRole(discordGuild, g.settings.staffRoleId, 'rola admina (/setup podstawowe admin)')
      ? [{ id: g.settings.staffRoleId, type: OverwriteType.Role, allow: [F.ViewChannel, F.ReadMessageHistory], deny: [F.SendMessages] }]
      : []),
  ];
  let parent = categoryId;
  if (!parent) {
    const category = await discordGuild.channels.create({ name: serverLayout.categoryName('📜', 'LOGI'), type: ChannelType.GuildCategory, permissionOverwrites: overwrites, reason: '/setup logi-utworz' });
    parent = category.id;
  }
  const created = {};
  for (const [key, t] of Object.entries(serverLogTypes)) {
    const channel = await discordGuild.channels.create({ name: serverLayout.channelName(t.emoji, t.channel), type: ChannelType.GuildText, parent, permissionOverwrites: overwrites, reason: '/setup logi-utworz' });
    created[key] = channel.id;
  }
  updateGuild(discordGuild.id, (gg) => (gg.settings.serverLogs = { ...gg.settings.serverLogs, ...created }));
  return created;
}

// ═══ GENERATOR SERWERA (/generuj) ══════════════════════════════════════

const F = PermissionFlagsBits;
const botAllow = [F.ViewChannel, F.SendMessages, F.ReadMessageHistory, F.EmbedLinks, F.AttachFiles, F.AddReactions, F.ManageChannels, F.ManageMessages];
const writeFlags = [F.SendMessages, F.SendMessagesInThreads, F.CreatePublicThreads, F.CreatePrivateThreads];

/**
 * Uprawnienia kanału: prywatna kategoria + tryb kanału.
 * Publiczne kanały (poza „gate”: witamy, zaproszenia, regulamin) widzi tylko rola po akceptacji regulaminu.
 */
function layoutOverwrites(discordGuild, roles, botId, { isPrivate, mode, gate }) {
  const everyone = { id: discordGuild.roles.everyone.id, allow: [], deny: [] };
  const team = [roles.admin.id, roles.staff.id].map((id) => ({ id, allow: [F.ViewChannel, F.SendMessages, F.ReadMessageHistory, F.AddReactions] }));
  const extra = [];
  if (isPrivate) everyone.deny.push(F.ViewChannel);
  else if (!gate) {
    everyone.deny.push(F.ViewChannel);
    extra.push({ id: roles.verified.id, allow: [F.ViewChannel] });
  }
  if (mode === 'readonly') everyone.deny.push(...writeFlags);
  if (mode === 'reactions') {
    everyone.deny.push(...writeFlags);
    everyone.allow.push(F.AddReactions);
  }
  return [everyone, ...team, ...extra, { id: botId, allow: botAllow }];
}

function layoutChannelName(ch, g) {
  if (!ch.counter) return serverLayout.channelName(ch.emoji, ch.name);
  const values = { reviews: g.reviews.length, legitCheck: g.stats.done, legit: 0 };
  return counterNames[ch.counter].replace('{n}', values[ch.counter]);
}

function generateConfirmView(userId) {
  const b = box(colors.danger);
  text(
    b,
    [
      title('Generuj serwer', '🏗️'),
      title('Uwaga - tego nie da się cofnąć!', '⚠️'),
      '>>> ' +
        [
          point('**Usunę wszystkie** obecne kanały i kategorie (razem z wiadomościami).'),
          point(`Utworzę role: ${Object.values(serverLayout.roles).map((r) => `**${r.name}**`).join(', ')}.`),
          point(`Utworzę **${serverLayout.categories.length}** kategorii i **${serverLayout.categories.reduce((a, cat) => a + cat.channels.length, 0)}** kanałów z uprawnieniami.`),
          point('Skonfiguruję bota i wyślę panele: tickety, regulamin, opinie, czy legit, cennik i „jak napisać voucha”.'),
          point('Podsumowanie wyślę Ci w **DM** i na kanał admin-czat.'),
        ].join('\n'),
    ].join('\n'),
  );
  b.addActionRowComponents((r) =>
    r.setComponents(
      new ButtonBuilder().setCustomId(`gen:confirm:${userId}`).setLabel('Tak, usuń wszystko i wygeneruj').setEmoji('🏗️').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`gen:cancel:${userId}`).setLabel('Anuluj').setStyle(ButtonStyle.Secondary),
    ),
  );
  return b;
}

function generateReportView(report) {
  const b = box(report.errors.length ? colors.warning : colors.success);
  text(
    b,
    [
      title('Serwer wygenerowany', '🏗️'),
      '>>> ' +
        [
          row('🗑️ Usunięte kanały', `\`${report.deleted}\``),
          row('🎭 Role', report.roles.map((id) => `<@&${id}>`).join(', ')),
          row('📁 Kategorie', `\`${report.categories}\``),
          row('💬 Kanały', `\`${report.channels}\``),
          row('🧩 Panele', report.panels.length ? report.panels.map((id) => `<#${id}>`).join(', ') : '`-`'),
          row('⚙️ Bot', 'skonfigurowany (jak `/setup`)'),
        ].join('\n'),
    ].join('\n'),
  );
  if (report.errors.length) {
    sep(b);
    text(b, `### ⚠️ ${x} Nie wszystko się udało\n${report.errors.slice(0, 15).map((e) => `- ${e}`).join('\n')}`);
  }
  sep(b);
  footer(b);
  return b;
}

/** Usuwa kanały, tworzy role, kategorie i kanały, konfiguruje bota i wysyła panele. */
async function generateServer(client, discordGuild, invokerId) {
  const report = { deleted: 0, roles: [], categories: 0, channels: 0, panels: [], errors: [] };
  const botId = client.user.id;

  // 1. Usuwanie: najpierw kanały, potem kategorie.
  const existing = [...(await discordGuild.channels.fetch()).values()].filter(Boolean);
  const ordered = [...existing.filter((ch) => ch.type !== ChannelType.GuildCategory), ...existing.filter((ch) => ch.type === ChannelType.GuildCategory)];
  for (const ch of ordered) {
    try {
      await ch.delete('/generuj');
      report.deleted++;
    } catch (err) {
      // Np. kanał zasad/aktualizacji na serwerze społeczności (50074) - Discord nie pozwala go usunąć.
      report.errors.push(`Nie usunięto #${ch.name}: ${err.message}`);
    }
  }

  // Stare tickety i konkursy z usuniętych kanałów nie mogą blokować nowych.
  updateGuild(discordGuild.id, (g) => {
    for (const t of Object.values(g.tickets)) {
      if (!t.closedAt) Object.assign(t, { closedAt: Date.now(), result: 'notdone', closeReason: 'Kanał usunięty przez /generuj', awaitingRep: false });
    }
    for (const gw of Object.values(g.giveaways)) gw.ended = true;
    g.panels = {};
  });

  // 2. Role (istniejące o tej samej nazwie są używane ponownie).
  const allRoles = [...(await discordGuild.roles.fetch()).values()];
  const roles = {};
  for (const [key, def] of Object.entries(serverLayout.roles)) {
    roles[key] =
      allRoles.find((r) => r.name === def.name) ??
      (await discordGuild.roles.create({ name: def.name, color: def.color, hoist: def.hoist, permissions: def.permissions, reason: '/generuj' }));
    report.roles.push(roles[key].id);
  }
  await discordGuild.members
    .fetch(invokerId)
    .then((m) => m.roles.add(roles.admin.id, '/generuj'))
    .catch((err) => report.errors.push(`Nie nadano roli Administracja: ${err.message}`));

  // 3. Kategorie i kanały.
  const settings = { staffRoleId: roles.staff.id, rulesRoleId: roles.verified.id, clientRoleId: roles.client.id, counters: true, ticketCategories: {}, ticketLogs: {}, serverLogs: {} };
  const panels = [];
  let reportChannel = null;
  for (const cat of serverLayout.categories) {
    const category = await discordGuild.channels.create({
      name: serverLayout.categoryName(cat.emoji, cat.name),
      type: ChannelType.GuildCategory,
      permissionOverwrites: layoutOverwrites(discordGuild, roles, botId, { isPrivate: cat.private, mode: 'open', gate: cat.gate || cat.channels.some((c) => c.gate) }),
      reason: '/generuj',
    });
    report.categories++;
    if (cat.setting) settings[cat.setting] = category.id;
    if (cat.ticketType) settings.ticketCategories[cat.ticketType] = category.id;
    for (const ch of cat.channels) {
      const channel = await discordGuild.channels.create({
        name: layoutChannelName(ch, guild(discordGuild.id)),
        type: ch.mode === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites: layoutOverwrites(discordGuild, roles, botId, { isPrivate: cat.private, mode: ch.mode, gate: cat.gate || ch.gate }),
        reason: '/generuj',
      });
      report.channels++;
      if (ch.setting) settings[ch.setting] = channel.id;
      if (ch.ticketLog) settings.ticketLogs[ch.ticketLog] = channel.id;
      if (ch.serverLog) settings.serverLogs[ch.serverLog] = channel.id;
      if (ch.panel) panels.push([ch.panel, channel]);
      if (ch.report) reportChannel = channel;
    }
  }

  // 4. Konfiguracja bota (to samo, co /setup). Ogólna kategoria i logi = te od zamówień botów.
  settings.categoryId = settings.ticketCategories.bot;
  settings.logChannelId = settings.ticketLogs.bot;
  updateGuild(discordGuild.id, (g) => Object.assign(g.settings, settings));

  // 5. Panele.
  for (const [type, channel] of panels) {
    try {
      await postPanel(client, discordGuild, channel, type);
      report.panels.push(channel.id);
    } catch (err) {
      report.errors.push(`Panel ${type}: ${err.message}`);
    }
  }

  // 6. Podsumowanie: kanał staffu + DM.
  const view = generateReportView(report);
  await reportChannel?.send({ components: [view], flags: V2, allowedMentions: { parse: [] } }).catch(() => {});
  const invoker = await client.users.fetch(invokerId).catch(() => null);
  await invoker?.send({ components: [generateReportView(report)], flags: V2 }).catch(() => {});
  return report;
}

async function onGenerateButton(i, action, ownerId) {
  if (i.user.id !== ownerId) return replyFail(i, 'Tylko osoba, która wpisała `/generuj`, może to potwierdzić.');
  if (action === 'cancel') return i.update({ components: [notice(`### ❎ ${x} Anulowano - nic nie zostało zmienione.`, colors.neutral)], flags: V2 });
  if (!i.memberPermissions?.has(F.Administrator)) return replyFail(i, 'Potrzebujesz uprawnień administratora.');
  await i.update({
    components: [notice(`### 🏗️ ${x} Generuję serwer…\nTen kanał za chwilę zniknie. Podsumowanie dostaniesz w **DM** i na kanale admin-czat.`, colors.brand)],
    flags: V2,
  });
  try {
    await generateServer(i.client, i.guild, i.user.id);
  } catch (err) {
    // Kanał z komendą już nie istnieje, więc błąd wysyłamy w DM.
    console.error('Generowanie serwera:', err);
    await i.user.send({ components: [fail(`Generowanie przerwane.\n${describeError(err)}`)], flags: V2 }).catch(() => {});
  }
}

// ═══ POWITANIA I ZAPROSZENIA ═══════════════════════════════════════════

const inviteTotal = (st) => (st ? st.regular - st.left + st.bonus : 0);
const emptyInvites = () => ({ regular: 0, left: 0, fake: 0, bonus: 0 });

function welcomeView(member, g) {
  const b = box();
  text(b, title('Nowa osoba', '👋'));
  sep(b);
  header(
    b,
    '>>> ' +
      [
        point(`Hej ${member}! Super, że wpadłeś/aś na **${brand.name}.**`),
        point(`Właśnie stałeś/aś się naszym **${member.guild.memberCount}. członkiem.**`),
        point('Mamy nadzieję, że **zostaniesz u nas** na stałe!'),
      ].join('\n'),
    member.user.displayAvatarURL({ size: 256 }),
  );
  banner(b, bannerUrl(g, 'witamy'));
  sep(b);
  footer(b);
  return b;
}

/** Skąd przyszła nowa osoba: link własny serwera, zaproszenie od kogoś albo nie wiadomo. */
function joinSource(member, g, found) {
  if (found.vanity) return `przez link **.gg/${member.guild.vanityURLCode}**`;
  if (found.inviterId) return `z zaproszenia od <@${found.inviterId}> - ma teraz **${inviteTotal(g.invites[found.inviterId])}** zaproszeń`;
  if (found.code) return `przez link **.gg/${found.code}**`;
  return '*(nie udało się ustalić, przez który link)*';
}

function inviteLogView(member, g, found) {
  const b = box();
  text(b, title('Zaproszenia', '📩'));
  sep(b);
  const lines = [point(`${member} właśnie **zawitał/a** do nas ${joinSource(member, g, found)}`)];
  if (g.joins[member.id]?.fake) lines.push(point(`⚠️ Nowe konto (młodsze niż ${fakeAccountDays} dni) - nie liczy się do zaproszeń.`));
  text(b, '>>> ' + lines.join('\n'));
  banner(b, bannerUrl(g, 'zaproszenia'));
  sep(b);
  footer(b);
  return b;
}

function invitesView(user, st) {
  const stats = st ?? emptyInvites();
  const b = box();
  text(b, title('Zaproszenia', '📩'));
  sep(b);
  header(
    b,
    '>>> ' +
      [
        point(`${user} ma **${inviteTotal(stats)}** zaproszeń`),
        row('✅ Prawdziwe', `\`${stats.regular}\``),
        row('🚪 Wyszło', `\`${stats.left}\``),
        row('⚠️ Fałszywe', `\`${stats.fake}\``),
        row('🎁 Bonus', `\`${stats.bonus}\``),
      ].join('\n'),
    user.displayAvatarURL({ size: 256 }),
  );
  sep(b);
  footer(b);
  return b;
}

function invitesRanking(g) {
  const top = Object.entries(g.invites)
    .map(([id, st]) => [id, inviteTotal(st)])
    .filter(([, n]) => n > 0)
    .sort((a, b2) => b2[1] - a[1])
    .slice(0, 10);
  const medals = ['🥇', '🥈', '🥉'];
  const b = box(colors.gold);
  text(b, title('Ranking zaproszeń', '🏆'));
  sep(b);
  text(
    b,
    top.length
      ? '>>> ' + top.map(([id, n], idx) => `${medals[idx] ?? `\`${idx + 1}.\``} ${x} <@${id}> ${style.arrow} **${n}** zaproszeń`).join('\n')
      : '*Nikt jeszcze nikogo nie zaprosił.*',
  );
  sep(b);
  footer(b);
  return b;
}

// Pamięć użyć linków - po wejściu nowej osoby porównujemy, który link zyskał użycie.
const inviteCache = new Map(); // guildId → Map(code → uses)
const vanityCache = new Map(); // guildId → uses

async function cacheInvites(discordGuild) {
  const invites = await discordGuild.invites.fetch().catch(() => null);
  if (!invites) return null;
  inviteCache.set(discordGuild.id, new Map([...invites.values()].map((inv) => [inv.code, inv.uses ?? 0])));
  if (discordGuild.vanityURLCode) {
    const vanity = await discordGuild.fetchVanityData().catch(() => null);
    if (vanity) vanityCache.set(discordGuild.id, vanity.uses);
  }
  return invites;
}

async function findUsedInvite(discordGuild) {
  // Zaproszenia jeszcze się wczytują po starcie - bez stanu „przed” nie da się uczciwie ustalić, kto zaprosił.
  if (!inviteCache.has(discordGuild.id)) {
    await cacheInvites(discordGuild);
    return { unknown: true };
  }
  const before = inviteCache.get(discordGuild.id);
  const vanityBefore = vanityCache.get(discordGuild.id);
  const invites = await cacheInvites(discordGuild);
  if (!invites) return { unknown: true };
  const used = [...invites.values()].find((inv) => (inv.uses ?? 0) > (before.get(inv.code) ?? 0));
  if (used) return { inviterId: used.inviter?.id ?? null, code: used.code };
  // Jednorazowy link znika po użyciu - jeśli zniknął dokładnie jeden, to on.
  const gone = [...before.keys()].filter((code) => !invites.has(code));
  if (gone.length === 1) return { code: gone[0] };
  if (vanityBefore != null && (vanityCache.get(discordGuild.id) ?? 0) > vanityBefore) return { vanity: true };
  return { unknown: true };
}

/** Wysyła wiadomość na kanał. Zwraca null albo opis problemu (brak kanału, brak uprawnień…). */
async function sendTo(discordGuild, channelId, payload, onSent = null) {
  if (!channelId) return 'kanał nie jest ustawiony';
  const channel = await discordGuild.channels.fetch(channelId).catch(() => null);
  if (!channel) return 'kanał nie istnieje albo bot go nie widzi';
  const error = await channel
    .send(payload)
    .then((message) => (onSent?.(channel, message), null))
    .catch((err) => err.message);
  if (error) console.error(`Powitania/zaproszenia (#${channel.name}):`, error);
  return error;
}

// ─── Podwójne powitania ────────────────────────────────────────────────
// 1. Discord czasem wysyła to samo wejście dwa razy - drugie w ciągu 2 minut jest pomijane.
// 2. Gdy ten sam bot (ten sam token) działa w dwóch miejscach naraz, każde wysyła swoje powitanie.
//    Po kilku sekundach bot sprawdza kanał: jeśli jest starsza wiadomość bota o tej samej osobie, usuwa swoją
//    (zostaje zawsze najstarsza, więc nawet dwie kopie bota zostawią dokładnie jedną) i ostrzega w konsoli.
const recentJoins = new Map();
const JOIN_DEDUPE_MS = 120_000;
let joinDedupeDelay = 4000;
let duplicateWarned = false;

function isRepeatedJoin(member) {
  const key = `${member.guild.id}:${member.id}`;
  const last = recentJoins.get(key);
  recentJoins.set(key, Date.now());
  for (const [k, at] of recentJoins) if (Date.now() - at > JOIN_DEDUPE_MS) recentJoins.delete(k);
  return last !== undefined && Date.now() - last < JOIN_DEDUPE_MS;
}

/**
 * Zostawia jedną wiadomość bota o wejściu tej osoby (najstarszą), a nowsze kopie usuwa - także te wysłane przez
 * drugą kopię bota (to to samo konto bota, więc może je usunąć), nawet jeśli tamta kopia ma stary kod bez tej ochrony.
 */
async function removeDuplicateJoinMessage(channel, own, memberId, delays = [joinDedupeDelay, joinDedupeDelay * 4]) {
  const mention = `<@${memberId}>`;
  let removed = 0;
  for (const delay of delays) {
    await new Promise((r) => setTimeout(r, delay));
    const recent = await channel.messages.fetch({ limit: 25 }).catch(() => null);
    if (!recent) continue;
    const kind = joinMessageKind(own);
    const copies = [...recent.values()]
      .filter(
        (m) =>
          m.author?.id === own.author?.id &&
          joinMessageKind(m) === kind &&
          Math.abs(own.createdTimestamp - m.createdTimestamp) < JOIN_DEDUPE_MS &&
          JSON.stringify(m.components ?? []).includes(mention),
      )
      .sort((x, y) => (BigInt(x.id) < BigInt(y.id) ? -1 : 1));
    for (const extra of copies.slice(1)) {
      if (await extra.delete().then(() => true, () => false)) removed++;
    }
  }
  if (removed && !duplicateWarned) {
    duplicateWarned = true;
    console.warn('⚠️ Powitanie wysłane dwa razy - bot z tym samym tokenem działa w DWÓCH miejscach (np. drugi serwer w panelu, komputer albo inny hosting). Wyłącz drugą kopię. Duplikaty są usuwane automatycznie.');
  }
  return removed > 0;
}
/** Rodzaj wiadomości (tytuł, np. „NOWA OSOBA” albo „ZAPROSZENIA”) - powitanie i zaproszenie na tym samym kanale to nie duplikaty. */
function joinMessageKind(message) {
  return /TanieBoty × ([^`\n]+)/.exec(JSON.stringify(message.components ?? []))?.[1] ?? '';
}
const dedupeAfterSend = (memberId) => (channel, message) => removeDuplicateJoinMessage(channel, message, memberId).catch(() => {});

async function onMemberAdd(member) {
  if (isRepeatedJoin(member)) return { welcome: 'pominięte (to samo wejście drugi raz)', invites: 'pominięte' };
  // Powitanie wychodzi od razu - ustalanie zaproszenia (pobieranie linków z Discorda) idzie równolegle i go nie wstrzymuje.
  const welcome = sendWelcome(member, guild(member.guild.id));
  // Błąd przy ustalaniu zaproszenia nie może zablokować powitania.
  const t0 = Date.now();
  const found = await findUsedInvite(member.guild).catch((err) => (console.warn('Zaproszenia:', err.message), {}));
  const inviteFetchSecs = ((Date.now() - t0) / 1000).toFixed(1);
  const fake = Date.now() - member.user.createdTimestamp < fakeAccountDays * 86_400_000;
  const g = updateGuild(member.guild.id, (gg) => {
    gg.joins[member.id] = { inviterId: found.inviterId ?? null, fake, at: Date.now() };
    // Boty i własne linki się nie liczą.
    if (!member.user.bot && found.inviterId && found.inviterId !== member.id) {
      const st = (gg.invites[found.inviterId] ??= emptyInvites());
      if (fake) st.fake++;
      else st.regular++;
    }
  });
  const invites = sendInviteLog(member, g, found);
  logMemberJoin(member, found).catch(console.error);
  // Czas liczony osobno: powitanie (od razu) i zaproszenie (czeka na listę zaproszeń z Discorda).
  const joined = member.joinedTimestamp ?? Date.now();
  const since = () => ((Date.now() - joined) / 1000).toFixed(1);
  let welcomeAt = null;
  const welcomeResult = await welcome.then((r) => ((welcomeAt = since()), r));
  const res = { welcome: welcomeResult, invites: await invites };
  console.log(`👋 ${member.user.tag ?? member.id}: powitanie ${welcomeAt} s, zaproszenie ${since()} s po wejściu (zaproszenia z Discorda: ${inviteFetchSecs} s)`);
  return res;
}

function sendWelcome(member, g, dedupe = true) {
  return sendTo(
    member.guild,
    g.settings.welcomeChannelId,
    { components: [welcomeView(member, g)], files: bannerAttachments(g, 'witamy'), flags: V2, allowedMentions: { users: [member.id] } },
    dedupe ? dedupeAfterSend(member.id) : null,
  );
}

function sendInviteLog(member, g, found, dedupe = true) {
  return sendTo(
    member.guild,
    g.settings.invitesChannelId,
    { components: [inviteLogView(member, g, found)], files: bannerAttachments(g, 'zaproszenia'), flags: V2, allowedMentions: { parse: [] } },
    dedupe ? dedupeAfterSend(member.id) : null,
  );
}

/** Powitanie i informacja o zaproszeniu. Zwraca { welcome, invites } - null = wysłane, tekst = problem. */
async function sendJoinMessages(member, g, found) {
  // Próbne powitanie (/test-powitanie) można wysyłać wiele razy - bez usuwania duplikatów.
  const [welcome, invites] = await Promise.all([sendWelcome(member, g, false), sendInviteLog(member, g, found, false)]);
  return { welcome, invites };
}

function onMemberRemove(member) {
  updateGuild(member.guild.id, (gg) => {
    const entry = gg.joins[member.id];
    if (entry?.inviterId && !entry.left && !entry.fake && gg.invites[entry.inviterId]) gg.invites[entry.inviterId].left++;
    if (entry) entry.left = true;
  });
}

// ═══ AUTO LC ═══════════════════════════════════════════════════════════

/** Webhook bota na kanale legit checków (tworzony raz i używany ponownie). */
async function lcWebhook(channel, client) {
  const hooks = await channel.fetchWebhooks();
  const own = [...hooks.values()].find((h) => h.owner?.id === client.user.id && h.name === `${brand.name} Auto LC`);
  return own ?? channel.createWebhook({ name: `${brand.name} Auto LC`, reason: '/autolc' });
}

/**
 * Wystawia vouche za klientów, którzy nie napisali repa po „Zrealizowane”:
 * webhook z nazwą konta klienta + [AUTO LC] i jego avatarem, potem zamyka ticket i wysyła log.
 */
async function autoLegitCheck(client, discordGuild, invokerId) {
  const g = guild(discordGuild.id);
  const pending = Object.values(g.tickets).filter((t) => t.awaitingRep && !t.closedAt && t.deal);
  const result = { done: [], failed: [] };
  if (!pending.length) return result;
  const lcChannel = await discordGuild.channels.fetch(g.settings.lcChannelId).catch(() => null);
  if (!lcChannel) throw new Error('Nie znaleziono kanału legit checków. Ustaw go w /setup kanaly legitcheck.');
  const hook = await lcWebhook(lcChannel, client);

  for (const t of pending) {
    try {
      const user = await client.users.fetch(t.userId).catch(() => null);
      const username = `${user?.username ?? 'klient'} [AUTO LC]`.slice(0, 80);
      const msg = await hook.send({ content: repTemplate(t), username, avatarURL: user?.displayAvatarURL({ size: 256 }), allowedMentions: { parse: [] } });
      await msg.react?.('✅').catch(() => {});
      updateGuild(discordGuild.id, (gg) => {
        Object.assign(gg.tickets[t.channelId], { awaitingRep: false, autoLc: true, lcUrl: msg.url, lcMessageId: msg.id });
        gg.stats.lc++;
      });
      const channel = await discordGuild.channels.fetch(t.channelId).catch(() => null);
      if (channel) {
        await channel
          .send({ components: [notice(`### ✅ ${x} Auto LC wystawiony\nKlient nie wystawił voucha, więc zrobił to bot: ${msg.url}\n-# Ticket zamyka się…`, colors.success)], flags: V2 })
          .catch(() => {});
        await finalizeTicket(client, discordGuild, channel, { closedBy: invokerId, result: 'done' });
      } else {
        // Kanał ticketu już nie istnieje - zamykamy tylko w bazie.
        updateGuild(discordGuild.id, (gg) => {
          Object.assign(gg.tickets[t.channelId], { closedAt: Date.now(), closedBy: invokerId, result: 'done' });
          gg.stats.closed++;
          gg.stats.done++;
        });
      }
      result.done.push({ ticket: getTicket(discordGuild.id, t.channelId), url: msg.url, username });
    } catch (err) {
      result.failed.push({ ticket: t, error: err.message });
    }
  }
  await movePanelToBottom(client, discordGuild.id, 'vouch', lcChannel);
  return result;
}

// ═══ SPÓJNOŚĆ BAZY (usunięte wiadomości i kanały) ══════════════════════

/** Usunięta wiadomość: panel, opinia albo konkurs znika też z bazy. */
async function onMessageDeleted(message) {
  const guildId = message.guildId;
  if (!guildId || !store.guilds[guildId]) return;
  const g = guild(guildId);
  let changed = false;

  for (const [type, ref] of Object.entries(g.panels)) {
    if (ref?.messageId !== message.id) continue;
    updateGuild(guildId, (gg) => {
      delete gg.panels[type];
      // Usunięty panel „czy legit” = głosy od zera (nowy panel liczy od początku).
      if (type === 'legit') gg.legitVotes = { yes: 0, no: 0 };
    });
    changed = true;
  }

  const review = g.reviews.find((r) => r.messageId === message.id);
  if (review) {
    updateGuild(guildId, (gg) => (gg.reviews = gg.reviews.filter((r) => r !== review)));
    await refreshPanel(message.client, guildId, 'opinie');
    changed = true;
  }

  const gw = g.giveaways[message.id];
  if (gw && !gw.ended) {
    updateGuild(guildId, () => Object.assign(gw, { ended: true, cancelled: true, winnerIds: [] }));
    changed = true;
  }
  return changed;
}

/** Usunięty kanał: otwarty ticket zamykamy w bazie (nie blokuje klienta), zapominamy panele z tego kanału. */
async function onChannelDeleted(channel) {
  const guildId = channel.guildId ?? channel.guild?.id;
  if (!guildId || !store.guilds[guildId]) return;
  const g = guild(guildId);
  const ticket = g.tickets[channel.id];
  if (ticket && !ticket.closedAt) {
    updateGuild(guildId, (gg) => {
      Object.assign(gg.tickets[channel.id], { closedAt: Date.now(), closedBy: null, result: 'notdone', closeReason: 'Kanał ticketu usunięty ręcznie', awaitingRep: false });
      gg.stats.closed++;
    });
    const logId = ticketLogFor(g.settings, ticket.type);
    const log = logId ? await channel.client.channels.fetch(logId).catch(() => null) : null;
    await log
      ?.send({
        components: [notice(`### 🗑️ ${x} Ticket usunięty ręcznie\n${row('Autor', `<@${ticket.userId}>`)}\n-# Kanał usunięto bez zamknięcia - brak transcriptu.`, colors.warning)],
        flags: V2,
        allowedMentions: { parse: [] },
      })
      .catch(() => {});
  }
  for (const [type, ref] of Object.entries(g.panels)) {
    if (ref?.channelId === channel.id) updateGuild(guildId, (gg) => delete gg.panels[type]);
  }
  for (const gw of Object.values(g.giveaways)) {
    if (gw.channelId === channel.id && !gw.ended) updateGuild(guildId, () => Object.assign(gw, { ended: true, cancelled: true }));
  }
}

/** Ktoś usunął wszystkie reakcje (lub jedno emoji) z panelu „czy legit” - przeliczamy. */
async function onLegitReactionsCleared(message) {
  if (!message.guildId || !store.guilds[message.guildId]) return;
  const g = guild(message.guildId);
  if (g.panels.legit?.messageId !== message.id) return;
  const fresh = await message.fetch().catch(() => message);
  updateGuild(message.guildId, (gg) => (gg.legitVotes = { yes: votesOf(fresh, 'yes'), no: 0 }));
}

// ═══ KOMENDY SLASH ═════════════════════════════════════════════════════

const replyOk = (i, content, flags = V2_EPHEMERAL) => i.reply({ components: [ok(content)], flags, allowedMentions: { parse: [] } });
const replyFail = (i, content) => replyV2(i, fail(content));
const commands = new Map();
const command = (data, execute) => commands.set(data.name, { data, execute });

command(
  new SlashCommandBuilder()
    .setName('generuj')
    .setDescription('Usuwa wszystkie kanały i tworzy gotowy serwer TanieBoty')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  (i) => {
    if (!i.guild.members.me?.permissions.has(PermissionFlagsBits.Administrator)) {
      return replyFail(i, 'Bot potrzebuje uprawnień **Administratora**, żeby usuwać kanały i tworzyć role. Zaproś go linkiem z konsoli.');
    }
    return i.reply({ components: [generateConfirmView(i.user.id)], flags: V2_EPHEMERAL });
  },
);

// /setup - wszystkie ustawienia w jednym miejscu: pokaz, podstawowe, kanaly, ticket, logi, logi-utworz.
const textChannel = (name, desc) => (o) => o.setName(name).setDescription(desc).addChannelTypes(ChannelType.GuildText);
const logTypeChoices = Object.entries(serverLogTypes).map(([value, t]) => ({ name: `${t.emoji} ${t.label}`, value }));

/** Podsumowanie całej konfiguracji (/setup pokaz i odpowiedź po każdej zmianie). */
function setupView(g, heading = 'Konfiguracja') {
  const s = g.settings;
  const ch = (id) => (id ? `<#${id}>` : '`-`');
  const role = (id) => (id ? `<@&${id}>` : '`-`');
  const b = box(colors.brand);
  text(
    b,
    [
      title(heading, '⚙️'),
      '**Podstawowe** - `/setup podstawowe`',
      row('📁 Kategoria ticketów', ch(s.categoryId)),
      row('🛡️ Rola admina', role(s.staffRoleId)),
      row('📜 Logi ticketów (ogólne)', ch(s.logChannelId)),
      row('✅ Rola za regulamin', role(s.rulesRoleId)),
      row('🔐 Weryfikacja linkiem', verifyLinkOf(guildIdOf(g)) ? `\`ustawiona\`${s.verifyOnly ? ' • rola tylko po niej' : ' • regulamin też daje rolę'}` : '`-`'),
      row('💎 Ranga Klient', s.clientRoleId ? role(s.clientRoleId) : '`💎 Klient` (po nazwie)'),
      row('🔢 Liczniki w nazwach', s.counters ? '`włączone`' : '`wyłączone`'),
      row('🎫 Limit ticketów na osobę', `\`${s.maxOpen}\``),
    ].join('\n'),
  );
  sep(b);
  text(
    b,
    [
      '**Kanały** - `/setup kanaly`',
      row('⭐ Opinie', ch(s.reviewChannelId)),
      row('✅ Legit check', ch(s.lcChannelId)),
      row('🚀 Boosty', ch(s.boostChannelId)),
      row('👋 Powitania', ch(s.welcomeChannelId)),
      row('📩 Zaproszenia', ch(s.invitesChannelId)),
      row('🧾 Zakupy hostingu', ch(s.purchaseLogChannelId)),
    ].join('\n'),
  );
  sep(b);
  text(
    b,
    [
      '**Tickety według rodzaju** - `/setup ticket`',
      ...Object.entries(ticketTypes).map(([type, t]) => row(`${t.emoji} ${t.label}`, `kategoria ${ch(ticketCategoryFor(s, type))} • logi ${ch(ticketLogFor(s, type))}`)),
    ].join('\n'),
  );
  sep(b);
  text(
    b,
    [
      '**Logi serwera** - `/setup logi` albo `/setup logi-utworz`',
      ...Object.entries(serverLogTypes).map(([key, t]) => row(`${t.emoji} ${t.label}`, s.serverLogs?.[key] ? ch(s.serverLogs[key]) : '`wyłączone`')),
      '-# 🛡️ Antyspam wysyła karty na kanał „Logi ticketów (ogólne)”.',
    ].join('\n'),
  );
  return b;
}

const replySetup = (i, g, heading) => i.reply({ components: [setupView(g, heading)], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });

command(
  new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Konfiguracja bota TanieBoty')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addSubcommand((sc) => sc.setName('pokaz').setDescription('Pokaż całą konfigurację: kanały, role, logi'))
    .addSubcommand((sc) =>
      sc
        .setName('podstawowe')
        .setDescription('Kategoria ticketów, rola admina, logi ticketów, regulamin, liczniki, limit')
        .addChannelOption((o) => o.setName('kategoria').setDescription('Kategoria ticketów').addChannelTypes(ChannelType.GuildCategory))
        .addRoleOption((o) => o.setName('admin').setDescription('Rola adminów obsługujących tickety'))
        .addChannelOption(textChannel('logi', 'Kanał logów ticketów, transcriptów i antyspamu'))
        .addRoleOption((o) => o.setName('rola-regulamin').setDescription('Rola nadawana po akceptacji regulaminu'))
        .addRoleOption((o) => o.setName('rola-klient').setDescription('Ranga Klient: nadawana po zakupie, tylko ona może wystawiać opinie'))
        .addBooleanOption((o) => o.setName('liczniki').setDescription('Liczniki w nazwach kanałów (opinie→9, czy-legit→404)'))
        .addIntegerOption((o) => o.setName('limit').setDescription('Maks. otwartych ticketów na osobę').setMinValue(1).setMaxValue(10)),
    )
    .addSubcommand((s) =>
      s
        .setName('weryfikacja')
        .setDescription('Link pod przyciskiem weryfikacji i to, czy regulamin nadal daje rolę')
        .addStringOption((o) => o.setName('link').setDescription('Link do weryfikacji (https://…)').setMaxLength(512))
        .addBooleanOption((o) => o.setName('tylko-link').setDescription('Tak = rola tylko po weryfikacji linkiem (bez przycisku pod regulaminem)')),
    )
    .addSubcommand((sc) =>
      sc
        .setName('kanaly')
        .setDescription('Kanały: opinie, legit check, boosty, powitania, zaproszenia, zakupy hostingu')
        .addChannelOption(textChannel('opinie', 'Kanał, na który trafiają opinie'))
        .addChannelOption(textChannel('legitcheck', 'Kanał legit checków (rep po zrealizowanym zamówieniu)'))
        .addChannelOption(textChannel('boosty', 'Kanał podziękowań za boosty'))
        .addChannelOption(textChannel('powitania', 'Kanał powitań nowych osób'))
        .addChannelOption(textChannel('zaproszenia', 'Kanał z informacją, kto kogo zaprosił'))
        .addChannelOption(textChannel('zakupy', 'Kanał logów zakupów hostingu')),
    )
    .addSubcommand((sc) =>
      sc
        .setName('ticket')
        .setDescription('Osobna kategoria i kanał logów dla jednego rodzaju ticketu')
        .addStringOption((o) =>
          o
            .setName('rodzaj')
            .setDescription('Rodzaj ticketu')
            .setRequired(true)
            .addChoices(...Object.entries(ticketTypes).map(([value, t]) => ({ name: `${t.emoji} ${t.label}`, value }))),
        )
        .addChannelOption((o) => o.setName('kategoria').setDescription('Kategoria, w której tworzą się te tickety').addChannelTypes(ChannelType.GuildCategory))
        .addChannelOption(textChannel('logi', 'Kanał logów dla tych ticketów')),
    )
    .addSubcommand((sc) =>
      sc
        .setName('logi')
        .setDescription('Ustaw albo wyłącz kanał jednego rodzaju logów serwera')
        .addStringOption((o) => o.setName('rodzaj').setDescription('Rodzaj logów').setRequired(true).addChoices(...logTypeChoices))
        .addChannelOption(textChannel('kanal', 'Kanał tych logów'))
        .addBooleanOption((o) => o.setName('wylacz').setDescription('Wyłącz ten rodzaj logów')),
    )
    .addSubcommand((sc) =>
      sc
        .setName('logi-utworz')
        .setDescription('Utwórz wszystkie kanały logów serwera (prywatne, widzą je admini)')
        .addChannelOption((o) => o.setName('kategoria').setDescription('Kategoria na kanały logów (domyślnie nowa „📜 LOGI”)').addChannelTypes(ChannelType.GuildCategory)),
    ),
  async (i) => {
    const sub = i.options.getSubcommand();
    const opt = (name) => i.options.getChannel(name)?.id;
    if (sub === 'pokaz') return replySetup(i, guild(i.guildId));

    if (sub === 'weryfikacja') {
      const link = i.options.getString('link')?.trim();
      const only = i.options.getBoolean('tylko-link');
      const error = link ? verifyLinkError(link) : null;
      if (error) return replyFail(i, error);
      if (only && !guild(i.guildId).panels.weryfikacja) return replyFail(i, 'Najpierw wyślij `/panel typ:weryfikacja` i sprawdź na drugim koncie, czy po kliknięciu dostaje się rolę. Inaczej nowi nie wejdą na serwer.');
      const g = updateGuild(i.guildId, (gg) => {
        if (link) gg.settings.verifyLink = link;
        if (only !== null) gg.settings.verifyOnly = only;
      });
      await replySetup(i, g, 'Weryfikacja zapisana');
      for (const type of ['weryfikacja', 'regulamin']) await refreshPanel(i.client, i.guildId, type);
      return;
    }
    if (sub === 'podstawowe') {
      const g = updateGuild(i.guildId, (gg) => {
        const st = gg.settings;
        st.categoryId = opt('kategoria') ?? st.categoryId ?? null;
        st.staffRoleId = i.options.getRole('admin')?.id ?? st.staffRoleId ?? null;
        st.logChannelId = opt('logi') ?? st.logChannelId ?? null;
        st.rulesRoleId = i.options.getRole('rola-regulamin')?.id ?? st.rulesRoleId ?? null;
        st.clientRoleId = i.options.getRole('rola-klient')?.id ?? st.clientRoleId ?? null;
        st.counters = i.options.getBoolean('liczniki') ?? st.counters ?? true;
        st.maxOpen = i.options.getInteger('limit') ?? st.maxOpen;
      });
      return replySetup(i, g, 'Zapisano');
    }

    if (sub === 'kanaly') {
      const map = { opinie: 'reviewChannelId', legitcheck: 'lcChannelId', boosty: 'boostChannelId', powitania: 'welcomeChannelId', zaproszenia: 'invitesChannelId', zakupy: 'purchaseLogChannelId' };
      if (!Object.keys(map).some(opt)) return replyFail(i, 'Wybierz co najmniej jeden kanał do ustawienia.');
      const g = updateGuild(i.guildId, (gg) => {
        for (const [name, key] of Object.entries(map)) if (opt(name)) gg.settings[key] = opt(name);
      });
      return replySetup(i, g, 'Zapisano');
    }

    if (sub === 'ticket') {
      const type = i.options.getString('rodzaj');
      if (!opt('kategoria') && !opt('logi')) return replyFail(i, 'Podaj kategorię, kanał logów albo oba.');
      const g = updateGuild(i.guildId, (gg) => {
        if (opt('kategoria')) gg.settings.ticketCategories[type] = opt('kategoria');
        if (opt('logi')) gg.settings.ticketLogs[type] = opt('logi');
      });
      return replySetup(i, g, 'Zapisano');
    }

    if (sub === 'logi') {
      const type = i.options.getString('rodzaj');
      const off = i.options.getBoolean('wylacz');
      if (!off && !opt('kanal')) return replyFail(i, 'Podaj kanał (`kanal:#kanał`) albo wyłącz logi (`wylacz:True`).');
      const g = updateGuild(i.guildId, (gg) => {
        if (off) delete gg.settings.serverLogs[type];
        else gg.settings.serverLogs[type] = opt('kanal');
      });
      logWarned.delete(`${i.guildId}:${type}`);
      return replySetup(i, g, 'Zapisano');
    }

    if (sub === 'logi-utworz') {
      await i.deferReply({ flags: V2_EPHEMERAL });
      const created = await createServerLogChannels(i.guild, opt('kategoria')).catch((err) => err);
      if (created instanceof Error) return i.editReply({ components: [fail(describeError(created))], flags: V2 });
      for (const key of Object.keys(created)) logWarned.delete(`${i.guildId}:${key}`);
      return i.editReply({ components: [setupView(guild(i.guildId), 'Kanały logów utworzone')], flags: V2, allowedMentions: { parse: [] } });
    }
  },
);

command(
  new SlashCommandBuilder()
    .setName('panel')
    .setDescription('Wyślij panel na kanał')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((o) =>
      o
        .setName('typ')
        .setDescription('Który panel')
        .setRequired(true)
        .addChoices(
          { name: '🎫 Tickety', value: 'tickety' },
          { name: '📜 Regulamin', value: 'regulamin' },
          { name: '⭐ Opinie', value: 'opinie' },
          { name: '🤔 Czy legit?', value: 'legit' },
          { name: '💰 Cennik', value: 'cennik' },
          { name: '✅ Jak napisać legit checka (kanał legit checków)', value: 'vouch' },
          { name: '🛒 Sklep (ekran laptopa)', value: 'sklep' },
          { name: '🔐 Weryfikacja na tym serwerze (przycisk z linkiem)', value: 'weryfikacja' },
          { name: '🤖 Boty Discord (oferta i ceny)', value: 'boty' },
          { name: '🔐 Boty weryfikacji (tu klienci biorą swój link)', value: 'weryfikacje' },
          { name: '👤 Panel klienta (boty, hosting, licencje, vouchery)', value: 'klient' },
          { name: '🛡️ Panel admina (generowanie botów, tylko na prywatny kanał)', value: 'admin' },
        ),
    )
    .addChannelOption((o) => o.setName('kanal').setDescription('Kanał docelowy (domyślnie bieżący)').addChannelTypes(ChannelType.GuildText))
    .addStringOption((o) => o.setName('baner').setDescription('Własny link do obrazka pod panelem albo „brak” (domyślnie baner TanieBoty)'))
    .addBooleanOption((o) => o.setName('usun-baner').setDescription('Wróć do wbudowanego baneru TanieBoty')),
  async (i) => {
    const type = i.options.getString('typ');
    const customUrl = i.options.getString('baner')?.trim();
    const noBanner = customUrl?.toLowerCase() === 'brak';
    if (i.options.getBoolean('usun-baner')) updateGuild(i.guildId, (g) => delete g.settings.banners[type]);
    if (customUrl && !noBanner && !isUrl(customUrl)) return replyFail(i, 'Baner musi być bezpośrednim linkiem do obrazka (http/https) albo słowem `brak`.');
    const st = guild(i.guildId).settings;
    if (type === 'tickety' && !Object.keys(ticketTypes).some((t) => ticketCategoryFor(st, t))) return replyFail(i, 'Najpierw użyj `/setup podstawowe` albo `/generuj`.');
    if (type === 'weryfikacja' && !verifyLinkOf(i.guildId)) return replyFail(i, 'Najpierw podaj link: `/setup weryfikacja link:https://…`');
    if (customUrl) updateGuild(i.guildId, (g) => (g.settings.banners[type] = noBanner ? false : customUrl));

    const channelId = i.options.getChannel('kanal')?.id ?? i.channelId;
    const channel = await i.guild.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) return replyFail(i, 'Bot nie widzi tego kanału.');
    const perms = channel.permissionsFor(i.client.user);
    const needed = { ViewChannel: 'Wyświetlanie kanału', SendMessages: 'Wysyłanie wiadomości', AddReactions: 'Dodawanie reakcji', AttachFiles: 'Załączanie plików (baner)' };
    const missing = Object.entries(needed).filter(([flag]) => !perms?.has(PermissionFlagsBits[flag]));
    if (missing.length) return replyFail(i, `Bot nie ma uprawnień na ${channel}:\n${missing.map(([, n]) => `> • ${n}`).join('\n')}`);

    if (type === 'admin' && channel.permissionsFor(i.guild.roles.everyone)?.has(PermissionFlagsBits.ViewChannel)) return replyFail(i, 'Ten kanał widzą wszyscy. Panel admina wyślij na kanał widoczny tylko dla administracji.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    if (type === 'sklep') await writeShopBanner(shopBannerData);
    const { warning } = await postPanel(i.client, i.guild, channel, type);
    await i.editReply({ components: [ok(`Panel wysłany na ${channel}${warning}`)], flags: V2 });
  },
);

command(
  new SlashCommandBuilder()
    .setName('konkurs')
    .setDescription('Konkursy (giveaway)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((s) =>
      s
        .setName('start')
        .setDescription('Rozpocznij konkurs')
        .addStringOption((o) => o.setName('nagroda').setDescription('np. 20% zniżki na zamówienie za min. 50 PLN').setMaxLength(150).setRequired(true))
        .addStringOption((o) => o.setName('czas').setDescription('np. 1d, 12h, 2d 6h, 30m').setRequired(true))
        .addIntegerOption((o) => o.setName('zwyciezcy').setDescription('Liczba zwycięzców (domyślnie 1)').setMinValue(1).setMaxValue(20))
        .addStringOption((o) => o.setName('wymagania').setDescription('np. Bez wymagań! / Zaproś 2 osoby').setMaxLength(200))
        .addStringOption((o) => o.setName('obrazek').setDescription('Link do obrazka konkursu'))
        .addChannelOption((o) => o.setName('kanal').setDescription('Kanał konkursu (domyślnie bieżący)').addChannelTypes(ChannelType.GuildText))
        .addBooleanOption((o) => o.setName('ping').setDescription('Oznaczyć @everyone?')),
    )
    .addSubcommand((s) =>
      s
        .setName('zakoncz')
        .setDescription('Zakończ konkurs teraz')
        .addStringOption((o) => o.setName('id').setDescription('ID wiadomości konkursu').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('reroll')
        .setDescription('Wylosuj ponownie zwycięzców')
        .addStringOption((o) => o.setName('id').setDescription('ID wiadomości konkursu').setRequired(true)),
    ),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub !== 'start') {
      const id = i.options.getString('id').trim();
      const gw = guild(i.guildId).giveaways[id];
      if (!gw) return replyFail(i, 'Nie znaleziono konkursu o takim ID (kliknij PPM na wiadomość konkursu → Kopiuj ID).');
      if (gw.cancelled) return replyFail(i, 'Ten konkurs został anulowany (jego wiadomość usunięto).');
      if (sub === 'zakoncz' && gw.ended) return replyFail(i, 'Ten konkurs już się zakończył.');
      if (sub === 'reroll' && !gw.ended) return replyFail(i, 'Najpierw zakończ konkurs.');
      await i.deferReply({ flags: V2_EPHEMERAL });
      const winners = await endGiveaway(i.client, i.guildId, id, sub === 'reroll');
      return i.editReply({ components: [ok(winners.length ? `Zwycięzcy: ${winners.map((w) => `<@${w}>`).join(', ')}` : 'Brak uczestników.')], flags: V2 });
    }

    const duration = parseDuration(i.options.getString('czas'));
    if (duration < 10_000) return replyFail(i, 'Podaj czas, np. `1d`, `12h`, `2d 6h` albo `30m`.');
    const image = i.options.getString('obrazek');
    if (image && !isUrl(image)) return replyFail(i, 'Obrazek musi być linkiem http(s).');
    const channel = i.options.getChannel('kanal') ? await i.guild.channels.fetch(i.options.getChannel('kanal').id) : i.channel;
    const gw = {
      channelId: channel.id,
      prize: i.options.getString('nagroda'),
      winners: i.options.getInteger('zwyciezcy') ?? 1,
      requirements: i.options.getString('wymagania'),
      image,
      builtinBanner: !image && Boolean(builtinBanner('konkurs')),
      hostId: i.user.id,
      endsAt: Date.now() + duration,
      entrants: [],
      ended: false,
    };
    const message = await channel.send({
      components: [giveawayView(gw, i.guild.memberCount)],
      files: gw.builtinBanner ? bannerAttachments(null, 'konkurs') : [],
      flags: V2,
      allowedMentions: { parse: [] },
    });
    updateGuild(i.guildId, (g) => (g.giveaways[message.id] = gw));
    if (i.options.getBoolean('ping')) await channel.send({ content: '@everyone', allowedMentions: { parse: ['everyone'] } }).catch(() => {});
    await replyOk(i, `Konkurs wystartował: ${message.url}\n-# ID: \`${message.id}\``);
  },
);

command(
  new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Zarządzanie bieżącym ticketem')
    .setDMPermission(false)
    .addSubcommand((s) =>
      s
        .setName('dodaj')
        .setDescription('Dodaj osobę do ticketu')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Kogo dodać').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('usun')
        .setDescription('Usuń osobę z ticketu')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Kogo usunąć').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('nazwa')
        .setDescription('Zmień nazwę kanału ticketu')
        .addStringOption((o) => o.setName('nazwa').setDescription('Nowa nazwa').setMaxLength(90).setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('zamknij')
        .setDescription('Zamknij ticket')
        .addStringOption((o) => o.setName('powod').setDescription('Powód zamknięcia').setMaxLength(300)),
    ),
  async (i) => {
    const ticket = getTicket(i.guildId, i.channelId);
    if (!ticket || ticket.closedAt) return replyFail(i, 'Tej komendy używa się w kanale ticketu.');
    const sub = i.options.getSubcommand();
    if (sub === 'zamknij') return closeTicket(i, { reason: i.options.getString('powod') });
    if (!isStaff(i.member, guild(i.guildId).settings)) return replyFail(i, 'Tylko admin może to zrobić.');
    if (sub === 'nazwa') {
      await i.channel.setName(i.options.getString('nazwa'));
      return replyOk(i, `Zmieniono nazwę na **${i.channel.name}**`, V2);
    }
    const user = i.options.getUser('uzytkownik');
    if (sub === 'dodaj') {
      await i.channel.permissionOverwrites.edit(user.id, { ViewChannel: true, SendMessages: true, AttachFiles: true, ReadMessageHistory: true });
      return replyOk(i, `Dodano ${user} do ticketu`, V2);
    }
    if (user.id === ticket.userId) return replyFail(i, 'Nie można usunąć autora ticketu.');
    await i.channel.permissionOverwrites.delete(user.id);
    return replyOk(i, `Usunięto ${user} z ticketu`, V2);
  },
);

command(
  new SlashCommandBuilder()
    .setName('opinie')
    .setDescription('Zarządzanie opiniami')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((s) =>
      s
        .setName('usun')
        .setDescription('Usuń opinię (np. spam)')
        .addStringOption((o) => o.setName('id').setDescription('ID wiadomości z opinią (PPM na opinię → Kopiuj ID)').setRequired(true)),
    ),
  async (i) => {
    const id = i.options.getString('id').trim();
    const g = guild(i.guildId);
    const review = g.reviews.find((r) => r.messageId === id);
    if (!review) return replyFail(i, 'Nie znaleziono opinii o takim ID wiadomości.');
    updateGuild(i.guildId, (gg) => (gg.reviews = gg.reviews.filter((r) => r !== review)));
    const channel = await i.client.channels.fetch(g.settings.reviewChannelId).catch(() => null);
    await (await channel?.messages.fetch(review.messageId).catch(() => null))?.delete().catch(() => {});
    await refreshPanel(i.client, i.guildId, 'opinie');
    return replyOk(i, `Usunięto opinię od <@${review.userId}>.`);
  },
);

command(
  new SlashCommandBuilder()
    .setName('zaproszenia')
    .setDescription('Licznik zaproszeń')
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('sprawdz')
        .setDescription('Ile osób zaprosił użytkownik')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Kogo sprawdzić (domyślnie Ty)')),
    )
    .addSubcommand((sub) => sub.setName('ranking').setDescription('Top 10 zapraszających'))
    .addSubcommand((sub) =>
      sub
        .setName('bonus')
        .setDescription('Dodaj lub odejmij zaproszenia (admin)')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Komu').setRequired(true))
        .addIntegerOption((o) => o.setName('ilosc').setDescription('Ile (ujemna liczba odejmuje)').setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('reset')
        .setDescription('Wyzeruj zaproszenia użytkownika (admin)')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Komu').setRequired(true)),
    ),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'ranking') return i.reply({ components: [invitesRanking(guild(i.guildId))], flags: V2, allowedMentions: { parse: [] } });
    const user = i.options.getUser('uzytkownik') ?? i.user;
    if (sub === 'sprawdz') return i.reply({ components: [invitesView(user, guild(i.guildId).invites[user.id])], flags: V2, allowedMentions: { parse: [] } });
    if (!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return replyFail(i, 'Potrzebujesz uprawnienia **Zarządzanie serwerem**.');
    updateGuild(i.guildId, (g) => {
      if (sub === 'reset') g.invites[user.id] = emptyInvites();
      else (g.invites[user.id] ??= emptyInvites()).bonus += i.options.getInteger('ilosc');
    });
    return i.reply({ components: [invitesView(user, guild(i.guildId).invites[user.id])], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });
  },
);

command(
  new SlashCommandBuilder()
    .setName('autolc')
    .setDescription('Wystaw auto LC za klientów, którzy nie napisali repa, i zamknij ich tickety')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false),
  async (i) => {
    const g = guild(i.guildId);
    if (!g.settings.lcChannelId) return replyFail(i, 'Najpierw ustaw kanał legit checków: `/setup kanaly legitcheck:#kanał`.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const { done, failed } = await autoLegitCheck(i.client, i.guild, i.user.id);
    if (!done.length && !failed.length) return i.editReply({ components: [notice(`### ✅ ${x} Brak ticketów czekających na repa.`, colors.success)], flags: V2 });
    const lines = [
      title(`Auto LC: ${done.length}`, '✅'),
      ...done.map((d) => row(`<@${d.ticket.userId}>`, `\`${d.username}\` → ${d.url}`)),
      ...failed.map((f) => row(`❌ <@${f.ticket.userId}>`, f.error)),
    ];
    return i.editReply({ components: [notice(lines.join('\n'), failed.length ? colors.warning : colors.success)], flags: V2, allowedMentions: { parse: [] } });
  },
);

// Liczniki, które admin może poprawić ręcznie (np. po testach). [etykieta, odczyt, zapis]
const editableCounters = {
  zrealizowane: ['✅ Zrealizowane zamówienia (legit-check→N, „Zrealizowaliśmy już N”)', (g) => g.stats.done, (g, v) => (g.stats.done = v)],
  legitchecki: ['📝 Legit checki (vouche klientów)', (g) => g.stats.lc, (g, v) => (g.stats.lc = v)],
  czylegit: ['🤔 Głosy TAK w „Czy legit?” (czy-legit→N)', (g) => g.legitVotes?.yes ?? 0, (g, v) => (g.legitVotes = { ...(g.legitVotes ?? { no: 0 }), yes: v })],
  tickety: ['🎫 Numer ostatniego ticketu (następny będzie o 1 większy)', (g) => g.counter, (g, v) => (g.counter = v)],
  otwarte: ['📂 Wszystkie tickety (statystyka)', (g) => g.stats.opened, (g, v) => (g.stats.opened = v)],
  zamkniete: ['🔒 Zamknięte tickety (statystyka)', (g) => g.stats.closed, (g, v) => (g.stats.closed = v)],
};

command(
  new SlashCommandBuilder()
    .setName('ustaw-licznik')
    .setDescription('Popraw licznik (np. wyzeruj po testach) - działa od razu, bez edycji plików')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((o) =>
      o
        .setName('licznik')
        .setDescription('Który licznik')
        .setRequired(true)
        .addChoices(...Object.entries(editableCounters).map(([value, [name]]) => ({ name: name.slice(0, 100), value }))),
    )
    .addIntegerOption((o) => o.setName('wartosc').setDescription('Nowa wartość (np. 0)').setMinValue(0).setMaxValue(1_000_000).setRequired(true)),
  async (i) => {
    const key = i.options.getString('licznik');
    const value = i.options.getInteger('wartosc');
    const [label, read, write] = editableCounters[key];
    const before = read(guild(i.guildId)) ?? 0;
    updateGuild(i.guildId, (g) => write(g, value));
    await i.deferReply({ flags: V2_EPHEMERAL });
    // Panel „Jak napisać voucha” pokazuje liczbę zrealizowanych - odświeżamy go od razu.
    if (key === 'zrealizowane') await refreshPanel(i.client, i.guildId, 'vouch');
    // Nazwy kanałów z licznikiem: Discord pozwala je zmienić 2 razy na 10 minut, więc może to chwilę potrwać.
    updateCounters(i.client).catch(() => {});
    return i.editReply({
      components: [ok(`${label}\n\`${before}\` → **\`${value}\`**\n-# Nazwy kanałów z licznikiem zmienią się w ciągu kilku minut (limit Discorda).`)],
      flags: V2,
    });
  },
);

command(
  new SlashCommandBuilder()
    .setName('odswiez')
    .setDescription('Odśwież wygląd wszystkich paneli, konkursów i kart ticketów (np. po zmianie emoji)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  async (i) => {
    await i.deferReply({ flags: V2_EPHEMERAL });
    const adopted = await adoptPanels(i.client, i.guild);
    await syncLegitVotes(i.client).catch(() => {});
    const rebuilt = await rebuildFromChannels(i.client, i.guildId).catch((err) => (console.warn('Odbudowa z kanałów:', err.message), { opinie: 0, vouche: null }));
    const done = await refreshAllMessages(i.client, i.guildId);
    updateCounters(i.client).catch(() => {});
    const gNow = guild(i.guildId);
    return i.editReply({
      components: [
        ok(
          `Odświeżono: panele **${done.panele}**, konkursy **${done.konkursy}**, karty ticketów **${done.tickety}**.` +
            (adopted.length ? `\nZnalezione na kanałach i dodane do bazy: ${adopted.map((t) => `\`${t}\``).join(', ')}.` : '') +
            (rebuilt.opinie ? `\nOdczytane opinie z kanału: **${rebuilt.opinie}** (razem w bazie: **${gNow.reviews.length}**).` : '') +
            (rebuilt.vouche !== null ? `\nLegit checki na kanale: **${rebuilt.vouche}** (licznik: **${gNow.stats.done}**).` : '') +
            (gNow.panels.legit ? `\nCzy legit: **${gNow.legitVotes?.yes ?? 0}** × TAK.` : `\nPanel „czy legit” nie znaleziony - wyślij go przez \`/panel typ:legit\`, żeby licznik działał.`) +
            `\n-# Nazwy kanałów z licznikiem zmienią się w ciągu kilku minut (limit Discorda).` +
            `\n-# Panel, którego bot nie znalazł (starszy niż 50 ostatnich wiadomości na kanale), wyślij od nowa przez \`/panel\`.`,
        ),
      ],
      flags: V2,
    });
  },
);

command(
  new SlashCommandBuilder()
    .setName('przywroc')
    .setDescription('Odtwórz bazę po utracie plików: kanały, role, panele, opinie, tickety i hosting klientów')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  async (i) => {
    await i.deferReply({ flags: V2_EPHEMERAL });
    const result = await restoreDatabase(i.client, i.guild);
    return i.editReply({ components: [restoreView(result)], flags: V2, allowedMentions: { parse: [] } });
  },
);

command(
  new SlashCommandBuilder()
    .setName('statystyki')
    .setDescription('Statystyki serwera TanieBoty')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false),
  (i) => {
    const g = guild(i.guildId);
    const s = reviewSummary(g.reviews);
    const open = Object.values(g.tickets).filter((t) => !t.closedAt).length;
    const gws = Object.values(g.giveaways);
    const b = box(colors.gold);
    header(
      b,
      [
        title('Statystyki', '📈'),
        '>>> ' +
          [
            row('🎫 Otwarte tickety', `\`${open}\``),
            row('📂 Wszystkie tickety', `\`${g.stats.opened}\``),
            row('🔒 Zamknięte', `\`${g.stats.closed}\``),
            row('✅ Zrealizowane', `\`${g.stats.done}\``),
            row('📝 Legit checki', `\`${g.stats.lc}\``),
            row('⭐ Opinie', `\`${s.count}\`${s.count ? ` · średnia \`${s.avg.toFixed(2)}/5\`` : ''}`),
            row('🎉 Konkursy', `\`${gws.length}\` · aktywne \`${gws.filter((gw) => !gw.ended).length}\``),
          ].join('\n'),
      ].join('\n'),
      logoOf(i.guild, i.client),
    );
    return i.reply({ components: [b], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });
  },
);

/**
 * Kanały widoczne dopiero po akceptacji regulaminu. Zawsze widać: powitania, zaproszenia i regulamin.
 * Kanały prywatne (tickety, administracja) zostają bez zmian. Zwraca raport.
 */
async function applyVerificationGate(discordGuild, enable, { giveExisting = false } = {}) {
  const g = guild(discordGuild.id);
  const { settings } = g;
  const roleId = settings.rulesRoleId;
  const everyoneId = discordGuild.roles.everyone.id;
  const gateIds = new Set([settings.welcomeChannelId, settings.invitesChannelId, g.panels.regulamin?.channelId, g.panels.weryfikacja?.channelId].filter(Boolean));
  const report = { hidden: 0, gate: 0, shown: 0, skipped: 0, members: 0, errors: [] };
  const channels = [...(await discordGuild.channels.fetch()).values()].filter((ch) => ch && !ch.isThread?.());
  // Kategoria z kanałem „gate” (np. WITAMY) zostaje widoczna.
  const gateParents = new Set(channels.filter((ch) => gateIds.has(ch.id)).map((ch) => ch.parentId));
  const team = [settings.staffRoleId, discordGuild.members.me?.id].filter(Boolean);

  for (const ch of channels) {
    const everyoneOw = ch.permissionOverwrites.cache.get(everyoneId);
    const roleOw = ch.permissionOverwrites.cache.get(roleId);
    const hiddenForAll = everyoneOw?.deny.has(F.ViewChannel);
    const gatedByUs = hiddenForAll && roleOw?.allow.has(F.ViewChannel);
    const isGate = gateIds.has(ch.id) || (ch.type === ChannelType.GuildCategory && gateParents.has(ch.id));
    try {
      if (!enable) {
        if (!gatedByUs) continue;
        await ch.permissionOverwrites.edit(everyoneId, { ViewChannel: null }, { reason: 'Weryfikacja wyłączona' });
        report.shown++;
        continue;
      }
      // Prywatne (tickety, administracja) - ukryte przed wszystkimi i bez roli po regulaminie.
      if (hiddenForAll && !gatedByUs) {
        report.skipped++;
        continue;
      }
      if (isGate) {
        await ch.permissionOverwrites.edit(everyoneId, { ViewChannel: true }, { reason: 'Weryfikacja: widoczne przed regulaminem' });
        report.gate++;
        continue;
      }
      await ch.permissionOverwrites.edit(roleId, { ViewChannel: true }, { reason: 'Weryfikacja: widoczne po regulaminie' });
      for (const id of team) await ch.permissionOverwrites.edit(id, { ViewChannel: true }, { reason: 'Weryfikacja' });
      await ch.permissionOverwrites.edit(everyoneId, { ViewChannel: false }, { reason: 'Weryfikacja: ukryte przed regulaminem' });
      report.hidden++;
    } catch (err) {
      report.errors.push(`${ch.name}: ${err.message}`);
    }
  }

  if (enable && giveExisting) {
    const members = await discordGuild.members.fetch();
    for (const member of members.values()) {
      if (member.user.bot || member.roles.cache.has(roleId)) continue;
      await member.roles
        .add(roleId, 'Weryfikacja: obecni członkowie')
        .then(() => report.members++)
        .catch((err) => report.errors.push(`${member.user.tag}: ${err.message}`));
    }
  }
  updateGuild(discordGuild.id, (gg) => (gg.settings.verificationGate = enable));
  return report;
}

command(
  new SlashCommandBuilder()
    .setName('weryfikacja')
    .setDescription('Kanały widoczne dopiero po akceptacji regulaminu (od razu widać: witamy, zaproszenia, regulamin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption((o) =>
      o
        .setName('tryb')
        .setDescription('Włącz albo wyłącz')
        .setRequired(true)
        .addChoices({ name: '🔒 Włącz - reszta kanałów po akceptacji regulaminu', value: 'on' }, { name: '🔓 Wyłącz - wszystkie kanały widoczne od razu', value: 'off' }),
    )
    .addBooleanOption((o) => o.setName('nadaj-obecnym').setDescription('Daj rolę po regulaminie wszystkim obecnym członkom (żeby nic nie stracili)')),
  async (i) => {
    const { settings } = guild(i.guildId);
    const enable = i.options.getString('tryb') === 'on';
    if (!settings.rulesRoleId) return replyFail(i, 'Najpierw ustaw rolę za regulamin: `/setup podstawowe rola-regulamin:@✅ Zweryfikowany`.');
    if (enable && !guild(i.guildId).panels.regulamin && !guild(i.guildId).panels.weryfikacja) return replyFail(i, 'Najpierw wyślij panel regulaminu (`/panel typ:regulamin`) albo weryfikacji (`/panel typ:weryfikacja`) - bez niego nikt nie dostanie roli.');
    if (enable && settings.verifyOnly && !guild(i.guildId).panels.weryfikacja) return replyFail(i, 'Akceptacja regulaminu jest wyłączona, więc najpierw wyślij `/panel typ:weryfikacja` - bez niego nikt nie dostanie roli.');
    if (!i.guild.members.me?.permissions.has(PermissionFlagsBits.Administrator)) return replyFail(i, 'Bot potrzebuje uprawnień **Administratora**, żeby zmieniać uprawnienia kanałów i nadawać role.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const r = await applyVerificationGate(i.guild, enable, { giveExisting: i.options.getBoolean('nadaj-obecnym') ?? false });
    const lines = enable
      ? [
          row('👀 Widoczne od razu', `\`${r.gate}\` (witamy, zaproszenia, regulamin, weryfikacja)`),
          row('🔒 Widoczne po weryfikacji', `\`${r.hidden}\``),
          row('🛡️ Prywatne (bez zmian)', `\`${r.skipped}\``),
          i.options.getBoolean('nadaj-obecnym') ? row('✅ Rola dla obecnych członków', `\`${r.members}\``) : null,
        ]
      : [row('🔓 Znów widoczne dla wszystkich', `\`${r.shown}\``)];
    if (r.errors.length) lines.push('', `⚠️ Błędy (${r.errors.length}):`, ...r.errors.slice(0, 8).map((e) => `- ${e}`));
    return i.editReply({
      components: [notice([title(enable ? 'Weryfikacja włączona' : 'Weryfikacja wyłączona', enable ? '🔒' : '🔓'), '>>> ' + lines.filter((l) => l !== null).join('\n')].join('\n'), r.errors.length ? colors.warning : colors.success)],
      flags: V2,
      allowedMentions: { parse: [] },
    });
  },
);

command(
  new SlashCommandBuilder()
    .setName('test-powitanie')
    .setDescription('Wyślij próbne powitanie i informację o zaproszeniu (na Ciebie) i sprawdź, co nie działa')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  async (i) => {
    await i.deferReply({ flags: V2_EPHEMERAL });
    const g = guild(i.guildId);
    const res = await sendJoinMessages(i.member, g, {});
    const ch = (id) => (id ? `<#${id}>` : '`nie ustawiony`');
    const line = (label, id, error) => row(label, `${ch(id)} - ${error ? `❌ ${error}` : '✅ wysłano'}`);
    const lines = [
      line('👋 Powitania', g.settings.welcomeChannelId, res.welcome),
      line('📩 Zaproszenia', g.settings.invitesChannelId, res.invites),
      row('👥 Server Members Intent', membersIntentOn ? '✅ włączony - bot dostaje informację o nowych osobach' : '❌ **wyłączony** - Discord nie informuje bota o wejściu nowej osoby. Włącz go: Developer Portal → Bot → Server Members Intent, potem Restart bota.'),
    ];
    const hint = !g.settings.welcomeChannelId || !g.settings.invitesChannelId ? '\n-# Ustaw kanały: `/setup kanaly powitania:#👋┃witamy zaproszenia:#📩┃zaproszenia`' : '';
    const allOk = !res.welcome && !res.invites && membersIntentOn;
    return i.editReply({
      components: [notice([title('Test powitań', '👋'), '>>> ' + lines.join('\n')].join('\n') + hint, allOk ? colors.success : colors.warning)],
      flags: V2,
      allowedMentions: { parse: [] },
    });
  },
);

command(
  new SlashCommandBuilder()
    .setName('test-boost')
    .setDescription('Wyślij próbne podziękowanie za boosta (na Ciebie) na kanał boostów')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  async (i) => {
    const { settings } = guild(i.guildId);
    if (!settings.boostChannelId) return replyFail(i, 'Najpierw ustaw kanał boostów: `/setup kanaly boosty:#kanał` (albo użyj `/generuj`).');
    await i.deferReply({ flags: V2_EPHEMERAL });
    recentBoosts.delete(`${i.guildId}:${i.user.id}`);
    const sent = await announceBoost(i.guild, i.user);
    return i.editReply({
      components: [sent ? ok(`Wysłano próbne podziękowanie na <#${settings.boostChannelId}>.`) : fail('Nie udało się wysłać - sprawdź, czy bot widzi kanał boostów i może na nim pisać oraz wysyłać pliki.')],
      flags: V2,
    });
  },
);

// ─── /powiadom: wezwanie klienta na ticket (DM) ─────────────────────────
// Działa też w starych ticketach i takich, których nie ma w bazie (klient z opisu kanału).
const SUMMON_GAP_MS = 60_000; // jeden ticket najwyżej raz na minutę
const lastSummon = new Map();

function summonView(guildId, channelId, userName, ticketLabel, message) {
  const b = box(colors.brand);
  text(
    b,
    [
      title('Jesteś wzywany!', '🔔'),
      '>>> ' +
        [
          point(`Hej **${userName}**, **czekamy na Ciebie w Twoim tickecie** <#${channelId}>.`),
          ticketLabel ? row('Ticket', ticketLabel) : null,
          point('Kliknij przycisk poniżej, żeby do niego przejść.'),
        ]
          .filter(Boolean)
          .join('\n'),
    ].join('\n'),
  );
  if (message) {
    sep(b);
    text(b, `### 💬 ${x} Wiadomość\n${codeBlock(message)}`);
  }
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Przejdź do ticketu').setEmoji('🎫').setURL(`https://discord.com/channels/${guildId}/${channelId}`)),
  );
  text(b, '-# Na tę wiadomość nie odpisuj, napisz w tickecie.');
  footer(b);
  return b;
}

command(
  new SlashCommandBuilder()
    .setName('powiadom')
    .setDescription('Wyślij klientowi z tego ticketu powiadomienie na DM')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addStringOption((o) => o.setName('wiadomosc').setDescription('Dopisek dla klienta, np. „Bot gotowy, sprawdź” (nieobowiązkowe)').setMaxLength(500)),
  async (i) => {
    const saved = getTicket(i.guildId, i.channelId);
    const ticket = saved ?? ticketTopic(i.channel?.topic);
    if (!ticket || ticket.closedAt) return replyFail(i, 'Użyj tej komendy na kanale otwartego ticketu.');
    if (!isStaff(i.member, guild(i.guildId).settings)) return replyFail(i, 'Tylko admin może to zrobić.');
    const wait = (lastSummon.get(i.channelId) ?? 0) + SUMMON_GAP_MS - Date.now();
    if (wait > 0) return replyFail(i, `Klient był już przed chwilą powiadomiony. Następny raz ${ts(Date.now() + wait)}.`);
    // Od razu, żeby dwa szybkie kliknięcia nie wysłały dwóch wiadomości.
    lastSummon.set(i.channelId, Date.now());
    await i.deferReply({ flags: V2_EPHEMERAL });
    const t = ticketTypes[ticket.type];
    const user = await i.client.users.fetch(ticket.userId).catch(() => null);
    const view = summonView(i.guildId, i.channelId, user?.globalName ?? user?.username ?? 'kliencie', t ? `${t.emoji} ${t.label}` : null, i.options.getString('wiadomosc')?.trim());
    const sent = await user?.send({ components: [view], flags: V2, allowedMentions: { parse: [] } }).then(() => true, () => false);
    if (sent) return i.editReply({ components: [ok(`Powiadomienie wysłane na DM do <@${ticket.userId}>.`)], flags: V2, allowedMentions: { parse: [] } });
    // Zablokowane DM (albo klient wyszedł z serwera) - chociaż ping w tickecie.
    const pinged = await i.channel.send({ content: `🔔 <@${ticket.userId}>, czekamy na Ciebie w tym tickecie.`, allowedMentions: { users: [ticket.userId] } }).then(() => true, () => false);
    if (!pinged) lastSummon.delete(i.channelId);
    return i.editReply({
      components: [fail(`<@${ticket.userId}> ma zablokowane wiadomości prywatne albo wyszedł z serwera, więc DM nie doszedł.${pinged ? ' Oznaczyłem tę osobę tutaj, w tickecie.' : ''}`)],
      flags: V2,
      allowedMentions: { parse: [] },
    });
  },
);

command(
  new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Usuń ostatnie wiadomości na tym kanale')
    .addIntegerOption((o) => o.setName('ilosc').setDescription('Ile wiadomości usunąć (1-100)').setMinValue(1).setMaxValue(100).setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false),
  async (i) => {
    const amount = i.options.getInteger('ilosc');
    await i.deferReply({ flags: V2_EPHEMERAL });
    // true = pomija wiadomości starsze niż 14 dni (Discord nie pozwala usuwać ich hurtem).
    clearedBy.set(i.channelId, i.user.id);
    const deleted = await i.channel.bulkDelete(amount, true).catch((err) => err);
    if (deleted instanceof Error) return i.editReply({ components: [fail(describeError(deleted))], flags: V2 });
    const old = deleted.size < amount ? `\nPozostałe są starsze niż 14 dni albo kanał ma mniej wiadomości - Discord nie pozwala usuwać starszych hurtem.` : '';
    console.log(`🧹 /clear: ${i.user.tag} usunął ${deleted.size} wiadomości w #${i.channel.name}`);
    return i.editReply({ components: [ok(`Usunięto **${deleted.size}** wiadomości na <#${i.channelId}>.${old}`)], flags: V2 });
  },
);

// ─── Wygląd nicku bota (eksperymentalne) ────────────────────────────────
// Discord nie opisał tego w dokumentacji dla botów - bot próbuje zapisać styl i sprawdza, czy Discord go przyjął.
// Efekty w kolejności jak na liście Discorda (Gradient = 2 sprawdzony). Kolory: liczby RGB (np. 0x00A8FC).
const nameEffects = { solid: [1, 'Jednolity'], gradient: [2, 'Gradient'], neon: [3, 'Neon'], toon: [4, 'Toon'], pop: [5, 'Pop'] };
const parseColor = (value) => {
  const v = String(value ?? '').trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(v) ? parseInt(v, 16) : null;
};
const hexColor = (n) => `#${Number(n).toString(16).padStart(6, '0').toUpperCase()}`;
/** Styl nicku z odpowiedzi Discorda (różne możliwe nazwy pól). */
const readNameStyle = (me) =>
  me?.display_name_styles ?? (me?.display_name_font_id != null ? { font_id: me.display_name_font_id, effect_id: me.display_name_effect_id, colors: me.display_name_colors } : null);
const sameStyle = (a, b) => Boolean(a && b) && a.font_id === b.font_id && a.effect_id === b.effect_id && JSON.stringify(a.colors ?? []) === JSON.stringify(b.colors ?? []);

/** Pola związane z wyglądem nicku z odpowiedzi Discorda (do diagnozy - bez tokenów i danych prywatnych). */
const styleFields = (obj) =>
  obj && typeof obj === 'object'
    ? JSON.stringify(Object.fromEntries(Object.entries(obj.user && !obj.display_name_styles ? { ...obj.user, ...obj } : obj).filter(([k]) => /display|style|font|effect|color|name_/i.test(k) && k !== 'user')))
    : String(obj);

/** Szuka zapisanego stylu nicku w odpowiedzi Discorda (na dowolnym poziomie, np. członek → user). */
function findNameStyle(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 3) return null;
  const direct = readNameStyle(obj);
  if (direct) return direct;
  for (const value of Object.values(obj)) {
    const inner = findNameStyle(value, depth + 1);
    if (inner) return inner;
  }
  return null;
}
/** Odpowiedź Discorda do konsoli: bez ról i długich list, maks. 700 znaków. */
const rawForLog = (obj) => JSON.stringify(obj, (k, v) => (k === 'roles' ? `[${v.length} ról]` : v)).slice(0, 700);

/**
 * Zapisuje styl nicku bota. Tak jak masterbot: osobno na każdym serwerze bota (profil serwerowy).
 * Discord nie opisał tego dla botów, więc próbujemy kilku nazw pól i po każdej próbie odczytujemy członka.
 * Zwraca { ok, results, note, log }. style = null → usunięcie stylu.
 */
async function setBotNameStyle(rest, style, guildIds = []) {
  const me = await rest.get(Routes.user()).catch(() => null);
  const flat = style ? { display_name_font_id: style.font_id, display_name_effect_id: style.effect_id, display_name_colors: style.colors } : { display_name_font_id: null, display_name_effect_id: null, display_name_colors: null };
  const log = [];
  const results = [];
  let lastError = null;
  for (const guildId of guildIds) {
    const attempts = [
      ['members/@me display_name_styles', Routes.guildMember(guildId, '@me'), { display_name_styles: style }],
      ['members/@me display_name_*', Routes.guildMember(guildId, '@me'), flat],
      ['profile/@me display_name_styles', `/guilds/${guildId}/profile/@me`, { display_name_styles: style }],
    ];
    let done = null;
    for (const [label, route, body] of attempts) {
      let answer;
      try {
        answer = await rest.patch(route, { body });
      } catch (err) {
        lastError = err;
        log.push(`❌ ${guildId} ${label}: ${err.status ?? ''} ${err.code ?? ''} ${String(err.message).slice(0, 120)}`);
        continue;
      }
      const member = me ? await rest.get(Routes.guildMember(guildId, me.id)).catch(() => null) : null;
      log.push(`➜ ${guildId} ${label}: odpowiedź ${rawForLog(answer)}`);
      log.push(`➜ ${guildId} odczyt członka: ${rawForLog(member)}`);
      const now = findNameStyle(member) ?? findNameStyle(answer);
      if (style ? sameStyle(now, style) : !now || !now.effect_id) {
        done = label;
        break;
      }
    }
    results.push({ guildId, ok: Boolean(done), variant: done });
  }
  const okCount = results.filter((r) => r.ok).length;
  return {
    ok: okCount > 0,
    results,
    log,
    note: okCount
      ? null
      : lastError && log.every((l) => l.startsWith('❌'))
        ? describeError(lastError)
        : 'Discord przyjął zapis, ale bot nie widzi zapisanego stylu. Sprawdź wizualnie (zrestartuj Discorda), czy nick ma nowy wygląd.',
  };
}

command(
  new SlashCommandBuilder()
    .setName('wyglad-nicku')
    .setDescription('Kolor, efekt i czcionka nicku bota na wszystkich serwerach (funkcja eksperymentalna)')
    .addStringOption((o) =>
      o.setName('efekt').setDescription('Efekt nicku').setRequired(true).addChoices(...Object.entries(nameEffects).map(([value, [, name]]) => ({ name, value })), { name: 'Wyłącz (zwykły nick)', value: 'off' }),
    )
    .addStringOption((o) => o.setName('kolor1').setDescription('Pierwszy kolor, np. #00A8FC'))
    .addStringOption((o) => o.setName('kolor2').setDescription('Drugi kolor do gradientu, np. #5865F2'))
    .addIntegerOption((o) => o.setName('czcionka').setDescription('Numer czcionki (fontId), domyślnie 1').setMinValue(1).setMaxValue(30))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  async (i) => {
    const effect = i.options.getString('efekt');
    await i.deferReply({ flags: V2_EPHEMERAL });
    if (effect === 'off') {
      const res = await setBotNameStyle(i.client.rest, null, [...i.client.guilds.cache.keys()]);
      return i.editReply({ components: [res.ok ? ok('Nick bota wrócił do zwykłego wyglądu.') : fail(res.note)], flags: V2 });
    }
    const raw = [i.options.getString('kolor1') ?? '#00A8FC', i.options.getString('kolor2') ?? (effect === 'gradient' ? '#5865F2' : null)].filter(Boolean);
    const colors = raw.map(parseColor);
    if (colors.some((c) => c === null)) return i.editReply({ components: [fail('Kolor wpisz jako 6 znaków HEX, np. `#00A8FC`.')], flags: V2 });
    const style = { font_id: i.options.getInteger('czcionka') ?? 1, effect_id: nameEffects[effect][0], colors: effect === 'gradient' ? colors.slice(0, 2) : colors.slice(0, 1) };
    const res = await setBotNameStyle(i.client.rest, style, [...i.client.guilds.cache.keys()]);
    // Szczegóły prób (odpowiedzi Discorda, bez tokena) tylko przy niepowodzeniu - do diagnozy.
    if (!res.ok) for (const line of res.log ?? []) console.log(`🎨 ${line}`);
    console.log(`🎨 /wyglad-nicku: ${i.user.tag} → ${nameEffects[effect][1]}, czcionka ${style.font_id}, ${style.colors.map(hexColor).join(' ')} - ${res.ok ? 'OK' : res.note}`);
    if (!res.ok) return i.editReply({ components: [fail(`Nie udało się zmienić wyglądu nicku.\n${res.note}\n-# Szczegóły prób są w konsoli hostingu (linie zaczynające się od 🎨).`)], flags: V2 });
    return i.editReply({
      components: [
        ok(
          [
            `Nowy wygląd nicku bota: **${nameEffects[effect][1]}**, czcionka \`${style.font_id}\`, kolory ${style.colors.map((n) => `\`${hexColor(n)}\``).join(' i ')}.`,
            `Serwery: **${res.results.filter((r) => r.ok).length}/${res.results.length}** (styl ustawia się osobno na każdym serwerze bota).`,
            '-# Jeśli nie widzisz zmiany, zrestartuj aplikację Discorda. To funkcja eksperymentalna - Discord może ją w każdej chwili wyłączyć.',
          ].join('\n'),
        ),
      ],
      flags: V2,
    });
  },
);

const serverOption = (o) => o.setName('serwer').setDescription('ID serwera w panelu (z /hosting lista)').setMinValue(1).setRequired(true);
const langChoices = (withOther) =>
  Object.entries(hostingLanguages)
    .filter(([, l]) => withOther || !l.manualOnly)
    .map(([value, l]) => ({ name: `${l.emoji} ${l.label}`, value }));

command(
  new SlashCommandBuilder()
    .setName('hosting')
    .setDescription('Hosting klientów (panel Pterodactyl)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addSubcommand((s) =>
      s
        .setName('lista')
        .setDescription('Serwery klientów i ich terminy')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Tylko serwery tej osoby')),
    )
    .addSubcommand((s) => s.setName('zamowienia').setDescription('Zamówienia krypto czekające na płatność lub z błędem'))
    .addSubcommand((s) =>
      s
        .setName('utworz')
        .setDescription('Utwórz serwer klientowi (bez płatności przez bota)')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Klient').setRequired(true))
        .addStringOption((o) => o.setName('jezyk').setDescription('Język bota').setRequired(true).addChoices(...langChoices(false)))
        .addStringOption((o) =>
          o
            .setName('okres')
            .setDescription('Okres hostingu')
            .setRequired(true)
            .addChoices(...hostingPlans.map(([name, price, value, days]) => ({ name: `${name} - ${price} (${days} dni)`, value }))),
        )
        .addStringOption((o) => o.setName('email').setDescription('E-mail klienta (login do panelu; pomijany, jeśli klient ma już konto)').setRequired(true))
        .addStringOption((o) => o.setName('nazwa').setDescription('Nazwa serwera (domyślnie: język • nazwa klienta)').setMaxLength(40)),
    )
    .addSubcommand((s) =>
      s
        .setName('dodaj')
        .setDescription('Przypisz istniejący serwer z panelu do klienta (terminy, przypomnienia, blokada)')
        .addUserOption((o) => o.setName('uzytkownik').setDescription('Klient').setRequired(true))
        .addIntegerOption(serverOption)
        .addIntegerOption((o) => o.setName('dni').setDescription('Ile dni hostingu zostało').setMinValue(0).setMaxValue(3650).setRequired(true))
        .addStringOption((o) => o.setName('jezyk').setDescription('Język bota (domyślnie Node.js)').addChoices(...langChoices(true))),
    )
    .addSubcommand((s) =>
      s
        .setName('przedluz')
        .setDescription('Przedłuż hosting (odblokowuje serwer)')
        .addIntegerOption(serverOption)
        .addIntegerOption((o) => o.setName('dni').setDescription('Ile dni dodać').setMinValue(1).setMaxValue(3650).setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('limity')
        .setDescription('Zmień zasoby serwera (np. większy RAM ustalony w tickecie)')
        .addIntegerOption(serverOption)
        .addIntegerOption((o) => o.setName('ram').setDescription('RAM w MB, np. 512').setMinValue(64).setMaxValue(32768))
        .addIntegerOption((o) => o.setName('dysk').setDescription('Dysk w MB, np. 2048').setMinValue(256).setMaxValue(512000))
        .addIntegerOption((o) => o.setName('cpu').setDescription('CPU w % (100 = 1 rdzeń)').setMinValue(5).setMaxValue(800)),
    )
    .addSubcommand((s) => s.setName('zablokuj').setDescription('Zablokuj serwer (Suspend)').addIntegerOption(serverOption))
    .addSubcommand((s) => s.setName('odblokuj').setDescription('Odblokuj serwer (bez zmiany terminu)').addIntegerOption(serverOption))
    .addSubcommand((s) =>
      s
        .setName('usun')
        .setDescription('USUŃ serwer z panelu razem z plikami (nieodwracalne)')
        .addIntegerOption(serverOption)
        .addBooleanOption((o) => o.setName('potwierdz').setDescription('True = tak, usuń serwer i wszystkie pliki').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('logi')
        .setDescription('Kanał logów zakupów automatycznych (jedna wiadomość na zamówienie)')
        .addChannelOption((o) => o.setName('kanal').setDescription('Kanał logów zakupów').addChannelTypes(ChannelType.GuildText).setRequired(true)),
    )
    .addSubcommand((s) => s.setName('test').setDescription('Sprawdź połączenie z panelem, jajka, portfele i API blockchainów')),
  async (i) => {
    const sub = i.options.getSubcommand();
    const g = guild(i.guildId);
    const servers = g.hosting.servers;

    if (sub === 'lista') {
      const user = i.options.getUser('uzytkownik');
      const recs = Object.values(servers).filter((r) => !r.deleted && (!user || r.userId === user.id));
      return i.reply({ components: [hostingListView(recs, user ? `Hosting: ${user.username}` : 'Serwery klientów')], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });
    }
    if (sub === 'zamowienia') {
      const list = Object.values(g.hosting.orders).filter((o) => ['waiting', 'seen', 'paid', 'creating', 'error', 'failed'].includes(o.status));
      const lines = list
        .slice(-25)
        .map((o) => row(`\`${o.id}\` <@${o.userId}>`, `${o.amount} ${cryptoCoins[o.coin].label} • **${o.status}**${o.lastError ? ` • \`${o.lastError.slice(0, 80)}\`` : ''}`));
      return i.reply({
        components: [notice([title(`Zamówienia krypto (${list.length})`, '🧾'), lines.join('\n') || '*Brak aktywnych zamówień.*'].join('\n'))],
        flags: V2_EPHEMERAL,
        allowedMentions: { parse: [] },
      });
    }
    if (sub === 'logi') {
      const channel = i.options.getChannel('kanal');
      updateGuild(i.guildId, (gg) => (gg.settings.purchaseLogChannelId = channel.id));
      return replyOk(i, `Logi zakupów automatycznych będą na ${channel}.\n-# Każde zamówienie to jedna wiadomość aktualizowana na żywo: wpłata, potwierdzenia, serwer, wygaśnięcie.`);
    }
    if (sub === 'test') {
      await i.deferReply({ flags: V2_EPHEMERAL });
      const results = await hostingDiagnostics();
      return i.editReply({ components: [notice([title('Test hostingu', '🩺'), ...results].join('\n'), results.some((r) => r.startsWith('❌')) ? colors.warning : colors.success)], flags: V2 });
    }

    if (!hostingReady()) return replyFail(i, 'Brak konfiguracji panelu: uzupełnij `hosting.panelUrl` i `hosting.apiKey` w config.json i zrestartuj bota.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const done = (content) => i.editReply({ components: [ok(content)], flags: V2, allowedMentions: { parse: [] } });
    const failed = (content) => i.editReply({ components: [fail(content)], flags: V2, allowedMentions: { parse: [] } });
    const serverId = i.options.getInteger('serwer');
    const rec = serverId ? servers[serverId] : null;

    try {
      if (sub === 'utworz') {
        const user = i.options.getUser('uzytkownik');
        const res = await activateHosting(i.client, i.guildId, {
          key: `m-${Date.now().toString(36)}${randomBytes(3).toString('hex')}`,
          userId: user.id,
          lang: i.options.getString('jezyk'),
          plan: i.options.getString('okres'),
          email: i.options.getString('email').trim(),
          name: i.options.getString('nazwa'),
          payment: 'reczne',
          source: `/hosting utworz przez <@${i.user.id}>`,
        });
        return done(`Utworzono serwer **${res.rec.name}** (ID \`${res.rec.id}\`) dla ${user}, ważny do ${ts(res.rec.expiresAt, 'f')}.${res.dmOk ? '' : '\n⚠️ Klient ma zablokowane DM - przekaż mu dane logowania ręcznie.'}`);
      }
      if (sub === 'dodaj') {
        const user = i.options.getUser('uzytkownik');
        const a = (await ptero('GET', `/servers/${serverId}`)).attributes;
        const days = i.options.getInteger('dni');
        const added = {
          id: a.id,
          identifier: a.identifier,
          name: a.name,
          userId: user.id,
          pteroUserId: a.user,
          lang: i.options.getString('jezyk') ?? 'nodejs',
          plan: null,
          payment: null,
          createdAt: Date.now(),
          expiresAt: Date.now() + days * DAY,
          suspended: Boolean(a.suspended),
          suspendedAt: a.suspended ? Date.now() : null,
          reminded: [],
        };
        updateGuild(i.guildId, (gg) => (gg.hosting.servers[a.id] = added));
        // Konto właściciela serwera łączymy z Discordem klienta - kolejne zakupy trafią na to samo konto.
        const owner = (await ptero('GET', `/users/${a.user}`).catch(() => null))?.attributes;
        if (owner) await linkPanelUser(owner, user.id).catch((err) => console.warn('Hosting: łączenie konta:', err.message));
        return done(`Serwer **${a.name}** (ID \`${a.id}\`) przypisany do ${user}, ważny do ${ts(added.expiresAt, 'f')}.${added.suspended ? '\n⚠️ Serwer jest zablokowany - odblokuj go `/hosting odblokuj` albo przedłuż.' : ''}`);
      }
      if (!rec || rec.deleted) return failed(`Nie znam serwera o ID \`${serverId}\`. Sprawdź \`/hosting lista\` albo dodaj go: \`/hosting dodaj\`.`);
      if (sub === 'przedluz') {
        const extended = await extendHosting(i.guildId, serverId, i.options.getInteger('dni'));
        if (!extended.package) await sendHostingDm(i.client, extended.userId, hostingRenewedView(extended, i.guildId));
        await hostingLog(i.client, i.guildId, [`### 🔁 ${x} Hosting przedłużony (+${i.options.getInteger('dni')} dni)`, recLine(extended), row('Przez', `<@${i.user.id}>`)].join('\n'), colors.success);
        return done(`Serwer **${extended.name}** ważny do ${ts(extended.expiresAt, 'f')}.${extended.started === false ? '\n-# Serwer odblokowany - klient musi kliknąć Start (brak `clientApiKey`).' : ''}`);
      }
      if (sub === 'limity') {
        const ram = i.options.getInteger('ram');
        const disk = i.options.getInteger('dysk');
        const cpu = i.options.getInteger('cpu');
        if (!ram && !disk && !cpu) return failed('Podaj co najmniej jedną wartość: ram, dysk albo cpu.');
        const a = (await ptero('GET', `/servers/${serverId}`)).attributes;
        const limits = { ...a.limits, memory: ram ?? a.limits.memory, disk: disk ?? a.limits.disk, cpu: cpu ?? a.limits.cpu };
        await ptero('PATCH', `/servers/${serverId}/build`, {
          allocation: a.allocation,
          memory: limits.memory,
          swap: limits.swap,
          disk: limits.disk,
          io: limits.io,
          cpu: limits.cpu,
          threads: limits.threads,
          feature_limits: a.feature_limits,
        });
        return done(`Nowe limity **${rec.name}**: RAM \`${limits.memory} MB\`, dysk \`${limits.disk} MB\`, CPU \`${limits.cpu}%\`.\n-# Zmiany działają po restarcie serwera.`);
      }
      if (sub === 'zablokuj') {
        if (rec.suspended) return failed('Ten serwer jest już zablokowany.');
        await suspendHosting(i.guildId, rec);
        return done(`Zablokowano **${rec.name}**.`);
      }
      if (sub === 'odblokuj') {
        if (!rec.suspended) return failed('Ten serwer nie jest zablokowany.');
        await ptero('POST', `/servers/${rec.id}/unsuspend`);
        updateGuild(i.guildId, () => Object.assign(rec, { suspended: false, suspendedAt: null, deleteNotified: false }));
        return done(`Odblokowano **${rec.name}**. Termin bez zmian: ${ts(rec.expiresAt, 'f')}${rec.expiresAt < Date.now() ? ' - **już minął**, bot zablokuje go ponownie w ciągu 5 minut. Użyj `/hosting przedluz`.' : '.'}`);
      }
      if (sub === 'usun') {
        if (!i.options.getBoolean('potwierdz')) return failed('Usunięcie wymaga `potwierdz:True`.');
        await ptero('DELETE', `/servers/${rec.id}`).catch((err) => {
          if (!notFound(err)) throw err;
        });
        updateGuild(i.guildId, () => Object.assign(rec, { deleted: true, deletedAt: Date.now() }));
        await hostingLog(i.client, i.guildId, `### 🗑️ ${x} Serwer usunięty\n${recLine(rec)}\n${row('Przez', `<@${i.user.id}>`)}`, colors.danger);
        return done(`Usunięto serwer **${rec.name}** (ID \`${rec.id}\`) z panelu.`);
      }
    } catch (err) {
      if (!err.userFacing) console.error(`/hosting ${sub}:`, err);
      return failed(err.userFacing ? err.message : describeError(err));
    }
  },
);

command(
  new SlashCommandBuilder().setName('moj-hosting').setDescription('Twój hosting: termin ważności i przedłużenie').setDMPermission(false),
  (i) => {
    const g = guild(i.guildId);
    const recs = Object.values(g.hosting.servers).filter((r) => r.userId === i.user.id && !r.deleted);
    const orders = Object.values(g.hosting.orders).filter((o) => o.userId === i.user.id && activeOrder(o));
    return i.reply({ components: [myHostingView(recs, orders, i.guildId)], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });
  },
);

// ═══ PACZKI BOTÓW, PANEL KLIENTA I PANEL ADMINA ═══════════════════════
// Paczka = gotowy bot do sprzedaży. Pliki leżą obok index.js w folderze paczki/: <id>.zip (pliki bota) i <id>.json (opis).
// Nowa paczka: wrzuć oba pliki do paczki/ - bot sam ją pokaże na panelu i w generatorze (bez zmian w kodzie).
// Cenę i widoczność zmienia się w panelu admina (zapis w bazie).

let packagesDir = join(dirname(fileURLToPath(import.meta.url)), 'paczki');
const packageDefaults = {
  exchange: {
    name: 'Bot Exchange',
    emoji: '🔄',
    about: 'Gotowy bot pod wymianę walut i krypto.',
    features: ['Tickety wymiany z formularzem i statusami', 'Kalkulator i lista prowizji', 'Kursy ustawiane komendą', 'Oceny i transcripty', 'Powitania i zaproszenia'],
  },
  mcshop: {
    name: 'Bot Shop (Mc)',
    emoji: '🛒',
    about: 'Gotowy bot pod sklep Minecraft.',
    features: ['Cenniki trybów i kalkulator', 'Tickety zakupu i sprzedaży', 'Legit checki i statystyki', 'Konkursy, koło fortuny i nagrody', 'Bonusy dla stałych klientów'],
  },
  custom: {
    name: 'Bot na zamówienie',
    emoji: '✏️',
    about: 'Masz inny pomysł? Zrobimy bota od zera pod Twój serwer.',
    features: ['Funkcje i wygląd dokładnie pod Ciebie', 'Wycena przed rozpoczęciem pracy', 'Pomoc przy uruchomieniu'],
    prepare: [
      { name: 'Pomysł', emoji: '💡', list: ['co bot ma robić, najlepiej w punktach', 'przykłady botów albo zrzuty ekranu, które Ci się podobają'], fields: ['Co bot ma robić', 'Przykłady i linki', 'Na kiedy bot jest potrzebny', 'Budżet'] },
      { name: 'Marka', emoji: '🏷️', list: ['nazwa serwera, emoji i kolor przewodni w zapisie hex'], fields: ['Nazwa serwera', 'Emoji serwera', 'Kolor główny (hex)', 'Link do serwera Discord'] },
      { name: 'Grafiki', emoji: '🖼️', list: ['logo bez tła, awatar bota i banery, wszystko w jednym .zip', 'nie masz grafik? Napisz, ustalimy to na tickecie'], fields: ['Awatar bota (nazwa pliku)', 'Banery (nazwy plików)'] },
      { name: 'Serwer', emoji: '👥', list: ['kto ma mieć dostęp do komend i jakie role już masz'], fields: ['Discord ID właścicieli', 'Role administracji'] },
    ],
    customOnly: true,
  },
};
/** Bot w kilku rodzajach: na panelu jedna pozycja, a po kliknięciu wybór rodzaju (pola „rodzina” i „rodzaj” w pliku paczki). */
const packageFamilies = {
  shop: { name: 'Bot Shop', emoji: '🛒', about: 'Wybierz rodzaj sklepu. Każdy ma swoje funkcje i cenę.' },
};
const PACKAGE_MEMORY = 384; // MB RAM dla serwera z paczką (instalacja bibliotek potrzebuje więcej niż pusty serwer)

const isPackageId = (id) => /^[a-z0-9_-]{1,30}$/.test(id);
const packageZip = (id) => join(packagesDir, `${id}.zip`);

const textList = (v, n, max) => (Array.isArray(v) ? v : []).slice(0, n).map((t) => String(t).slice(0, max));
/** Sekcje z pliku paczki: „grupy” (wszystkie funkcje) i „przygotuj” (co ma wysłać klient, „pola” trafiają do formularza). */
const packageSections = (v) =>
  (Array.isArray(v) ? v : [])
    .slice(0, 20)
    .map((s) => ({ name: String(s?.nazwa ?? '').slice(0, 60), emoji: String(s?.emoji ?? '📌'), list: textList(s?.lista, 12, 240), fields: textList(s?.pola, 15, 100), tags: textList(s?.skrot, 14, 30) }))
    .filter((s) => s.name && s.list.length);

/** Paczki: opisy z kodu + pliki paczki/<id>.json. */
function packageCatalog() {
  const list = { ...packageDefaults };
  if (existsSync(packagesDir)) {
    for (const file of readdirSync(packagesDir)) {
      const id = /^(.+)\.json$/.exec(file)?.[1];
      if (!id || !isPackageId(id)) continue;
      try {
        const d = readJsonObject(join(packagesDir, file));
        list[id] = {
          ...list[id],
          name: String(d.nazwa ?? list[id]?.name ?? id).slice(0, 60),
          emoji: d.emoji ?? list[id]?.emoji ?? '🤖',
          about: String(d.opis ?? list[id]?.about ?? '').slice(0, 300),
          features: (Array.isArray(d.funkcje) ? d.funkcje : (list[id]?.features ?? [])).slice(0, 15).map((f) => String(f).slice(0, 120)),
          lang: hostingLanguages[d.jezyk] ? d.jezyk : 'nodejs',
          memory: Number(d.ram) || PACKAGE_MEMORY,
          version: d.wersja ? String(d.wersja).slice(0, 20) : null,
          price: d.cena ?? null,
          family: packageFamilies[d.rodzina] ? d.rodzina : null,
          kind: String(d.rodzaj ?? '').slice(0, 30),
          onOrder: d.naZamowienie === true, // opis bez plików: bota robimy dopiero po zamówieniu
          oldNames: textList(d.dawneNazwy, 5, 60),
          groups: packageSections(d.grupy),
          prepare: packageSections(d.przygotuj),
          banners: textList(d.banery, 100, 100),
          emotes: textList(d.emotki, 200, 100),
        };
      } catch (err) {
        warnOnce(`paczka:${id}`, `⚠️ Paczka ${file}: ${err.message}`);
      }
    }
  }
  const custom = list.custom;
  delete list.custom;
  if (custom) list.custom = custom; // „na zamówienie” zawsze na końcu
  return list;
}

/** Paczka z ceną i widocznością ustawioną na tym serwerze. */
function packageOf(g, id) {
  const p = packageCatalog()[id];
  if (!p) return null;
  const own = g.settings.packages?.[id] ?? {};
  return { lang: 'nodejs', memory: PACKAGE_MEMORY, version: null, ...p, id, price: own.price !== undefined ? own.price : (p.price ?? null), hidden: Boolean(own.hidden), ready: !p.customOnly && existsSync(packageZip(id)) };
}
const packagesOf = (g) => Object.keys(packageCatalog()).map((id) => packageOf(g, id));
const visiblePackages = (g) => packagesOf(g).filter((p) => !p.hidden).slice(0, 25);
/** Pozycje na panelu: boty z jednej rodziny (np. Bot Shop) są pod jednym wpisem z polem items. */
function offerEntries(g) {
  const list = visiblePackages(g);
  const kinds = (p) => (p.family ? list.filter((k) => k.family === p.family) : []);
  return list.filter((p) => kinds(p).length < 2 || kinds(p)[0] === p).map((p) => (kinds(p).length > 1 ? { ...packageFamilies[p.family], id: `f:${p.family}`, items: kinds(p) } : p));
}
/** „od 50 zł”, gdy rodzaje mają różne ceny. */
function entryPrice(e) {
  if (!e.items) return priceLabel(e);
  const priced = e.items.filter((p) => p.price);
  if (!priced.length) return 'cena w tickecie';
  const cheapest = priced.reduce((a, p) => (plnValue(p.price) < plnValue(a.price) ? p : a));
  return priced.length === e.items.length && priced.every((p) => p.price === cheapest.price) ? cheapest.price : `od ${cheapest.price}`;
}
const priceLabel = (p) => p.price ?? (p.customOnly ? 'wycena indywidualna' : 'cena w tickecie');

/** Nazwy plików w archiwum ZIP (z katalogu centralnego). */
function zipEntries(buffer) {
  let end = buffer.length - 22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('to nie jest plik ZIP');
  const names = [];
  let pos = buffer.readUInt32LE(end + 16);
  for (let n = buffer.readUInt16LE(end + 10); n > 0; n--) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) throw new Error('uszkodzony ZIP');
    const len = buffer.readUInt16LE(pos + 28);
    names.push(buffer.toString('utf8', pos + 46, pos + 46 + len));
    pos += 46 + len + buffer.readUInt16LE(pos + 30) + buffer.readUInt16LE(pos + 32);
  }
  return names;
}

/** Problem z plikiem paczki albo null. Pilnuje, żeby do klientów nie poszedł czyjś token ani baza. */
function packageProblem(id) {
  const p = packageCatalog()[id];
  if (!p) return 'nie ma takiej paczki';
  if (p.customOnly) return 'bot na zamówienie nie ma gotowych plików';
  if (!existsSync(packageZip(id))) return `brak pliku paczki/${id}.zip`;
  try {
    const names = zipEntries(readFileSync(packageZip(id)));
    const main = { python: 'main.py', java: 'bot.jar' }[p.lang ?? 'nodejs'] ?? 'index.js';
    if (!names.includes(main)) return `w ZIP-ie brakuje ${main} (pliki mają być od razu w środku, bez dodatkowego folderu)`;
    const secret = names.find((n) => /(^|\/)(config\.json|\.env)$/.test(n) || /^data\/.*\.json$/.test(n));
    if (secret) return `w ZIP-ie jest ${secret} - usuń go, bo klient dostałby cudzy token albo bazę`;
    if (names.some((n) => n.startsWith('/') || n.split('/').includes('..'))) return 'ZIP ma niedozwolone ścieżki';
    return null;
  } catch (err) {
    return err.message;
  }
}

// ─── Wgrywanie paczki na serwer klienta ────────────────────────────────

const panelServerUrl = (rec) => `${panelUrl()}/server/${rec.identifier}`;

/** Zapytanie Client API dla konkretnego serwera; body: obiekt (JSON) albo Buffer (plik). */
function pteroClient(rec, method, path, body = null, timeout = 60_000) {
  const raw = Buffer.isBuffer(body) || typeof body === 'string';
  return getJson(`${panelUrl()}/api/client/servers/${rec.identifier}${path}`, {
    method,
    headers: { Authorization: `Bearer ${hostingConfig.clientApiKey}`, Accept: 'application/json', 'Content-Type': raw ? 'application/octet-stream' : 'application/json' },
    body: body === null ? undefined : raw ? body : JSON.stringify(body),
    timeout,
  });
}
/** Konto w panelu, do którego należy clientApiKey (właściciel sklepu). Na nim stoją gotowe boty klientów. */
async function shopAccount() {
  if (!hostingConfig.clientApiKey) throw userError('Brak `clientApiKey` w config.json → hosting. Bez niego bot nie wie, na którym koncie postawić serwer.');
  const a = (await ptero('GET', '/account', null, true))?.attributes;
  if (!a?.id) throw new Error('panel nie zwrócił konta dla clientApiKey');
  return a;
}

/**
 * Serwer na koncie sklepu: gotowy bot albo dowolny serwer stojący na koncie administratora panelu.
 * Klient nie ma do niego wglądu, więc przy przenoszeniu licencji i danych konto w panelu zostaje bez zmian.
 */
async function onShopAccount(rec) {
  if (rec.package) return true;
  const { user } = (await ptero('GET', `/servers/${rec.id}`)).attributes;
  return Boolean((await ptero('GET', `/users/${user}`)).attributes.root_admin);
}
const emptyConfig = () => `${JSON.stringify({ token: 'TUTAJ_WKLEJ_TOKEN', guildId: '', nazwa: '', link: '' }, null, 2)}\n`;
const writePanelFile = (rec, file, content) => pteroClient(rec, 'POST', `/files/write?file=${encodeURIComponent(file)}`, content, 180_000);

/** Czeka, aż panel skończy instalację nowego serwera (do 5 minut). */
async function waitForInstall(rec) {
  for (let n = 0; n < 60; n++) {
    const a = (await ptero('GET', `/servers/${rec.id}`)).attributes;
    if (a.status === 'install_failed') throw userError('Instalacja serwera w panelu się nie powiodła (sprawdź Install Script jajka).');
    if (a.status !== 'installing' && a.container?.installed !== 0) return;
    await hostingDelay(5000);
  }
  throw new Error('instalacja serwera trwa zbyt długo');
}

/** Wysyła archiwum na serwer bota i rozpakowuje je w głównym folderze (pliki o tych samych nazwach są nadpisywane). */
async function uploadZip(rec, zip, file, label) {
  const unpack = () => pteroClient(rec, 'POST', '/files/decompress', { root: '/', file }, 180_000);
  try {
    await writePanelFile(rec, `/${file}`, zip);
    await unpack();
  } catch (err) {
    // Zapasowo ta sama droga co Upload w panelu: jednorazowy link do węzła.
    console.warn(`${label}: zapis przez panel się nie udał (${err.message}), próbuję przez węzeł.`);
    const url = (await pteroClient(rec, 'GET', '/files/upload'))?.attributes?.url;
    if (!url) throw err;
    const form = new FormData();
    form.append('files', new Blob([zip], { type: 'application/zip' }), file);
    await getJson(`${url}&directory=${encodeURIComponent('/')}`, { method: 'POST', body: form, timeout: 180_000 });
    await unpack();
  }
  await pteroClient(rec, 'POST', '/files/delete', { root: '/', files: [file] }).catch(() => {});
}
const uploadPackage = (rec, packageId) => uploadZip(rec, readFileSync(packageZip(packageId)), 'paczka.zip', `Paczka ${packageId}`);

// ─── Emotki i banery wysyłane z Discorda ───────────────────────────────
// Administrator wysyła w okienku obrazki albo .zip. Bot dopasowuje nazwy do list z paczki (pola „emotki” i „banery”),
// zmniejsza za duże obrazki i wgrywa je do folderów emotki/ i banery/ na serwerze bota klienta.

const gfxLimits = { download: 60 * 1048576, unpacked: 120 * 1048576, files: 400, emote: 256 * 1024, banner: 8 * 1048576 };
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let v = n;
  for (let k = 0; k < 8; k++) v = v & 1 ? (v >>> 1) ^ 0xedb88320 : v >>> 1;
  return v >>> 0;
});
function crc32(buffer) {
  let v = 0xffffffff;
  for (const byte of buffer) v = (v >>> 8) ^ CRC_TABLE[(v ^ byte) & 255];
  return (v ^ 0xffffffff) >>> 0;
}

/** Archiwum ZIP bez kompresji (obrazki i tak są skompresowane). files: [[ścieżka, Buffer]]. */
function makeZip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [path, data] of files) {
    const name = Buffer.from(path, 'utf8');
    const meta = Buffer.alloc(26);
    meta.writeUInt16LE(20, 0);
    meta.writeUInt16LE(0x0800, 2); // nazwy w UTF-8
    meta.writeUInt16LE(0x21, 8); // data 1980-01-01
    meta.writeUInt32LE(crc32(data), 10);
    meta.writeUInt32LE(data.length, 14);
    meta.writeUInt32LE(data.length, 18);
    meta.writeUInt16LE(name.length, 22);
    parts.push(Buffer.from([0x50, 0x4b, 3, 4]), meta, name, data);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), meta, tail, name);
    offset += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

/** Obrazki z archiwum ZIP: [[ścieżka, Buffer]]. Inne pliki są pomijane, a limity chronią przed „bombą” ZIP. */
function readZipImages(buffer) {
  const broken = () => userError('Nie mogę otworzyć tego .zip. Spakuj obrazki jeszcze raz (zwykły .zip, bez hasła).');
  let end = buffer.length - 22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw broken();
  const out = [];
  let total = 0;
  try {
    let pos = buffer.readUInt32LE(end + 16);
    for (let n = buffer.readUInt16LE(end + 10); n > 0; n--) {
      if (buffer.readUInt32LE(pos) !== 0x02014b50) throw broken();
      const [flags, method] = [buffer.readUInt16LE(pos + 8), buffer.readUInt16LE(pos + 10)];
      const [packed, size] = [buffer.readUInt32LE(pos + 20), buffer.readUInt32LE(pos + 24)];
      const len = buffer.readUInt16LE(pos + 28);
      const local = buffer.readUInt32LE(pos + 42);
      const path = buffer.toString('utf8', pos + 46, pos + 46 + len).replace(/\\/g, '/');
      pos += 46 + len + buffer.readUInt16LE(pos + 30) + buffer.readUInt16LE(pos + 32);
      if (!/\.(png|gif|jpe?g|webp)$/i.test(path) || /(^|\/)(__MACOSX\/|\._)/.test(path)) continue;
      if (flags & 1) throw userError('Ten .zip ma hasło. Spakuj obrazki bez hasła.');
      total += size;
      if (out.length >= gfxLimits.files || total > gfxLimits.unpacked) throw userError('Za dużo obrazków w jednym .zip. Podziel je na dwie części.');
      if (buffer.readUInt32LE(local) !== 0x04034b50 || ![0, 8].includes(method)) throw broken();
      const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
      const raw = buffer.subarray(start, start + packed);
      const data = method === 8 ? inflateRawSync(raw, { maxOutputLength: Math.max(size, 1) }) : raw;
      if (data.length !== size) throw broken();
      out.push([path, data]);
    }
  } catch (err) {
    throw err.userFacing ? err : broken();
  }
  return out;
}

/** Prawdziwy format obrazka z pierwszych bajtów (rozszerzenie w nazwie bywa inne). */
function imageType(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return 'png';
  if (b.length > 12 && /^GIF8[79]a/.test(b.toString('latin1', 0, 6))) return 'gif';
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 16 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

const gfxKey = (name) => String(name).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[^a-z0-9]/g, '');
// Popularne inne nazwy plików → nazwa z listy w paczce.
const gfxAliases = {
  litecoin: 'ltc', bitcoin: 'btc', ethereum: 'eth', solana: 'sol', tron: 'trx', monero: 'xmr', tether: 'usdt', paysafecard: 'psc', paysafe: 'psc', mypaysafecard: 'mypsc',
  zloty: 'pln', zl: 'pln', euro: 'eur', dolar: 'usd', strzalka: 'arrow', kalkulator: 'calc', portfel: 'wallet', kalendarz: 'calendar', dzwonek: 'bell', prezent: 'gift', koszyk: 'basket',
  legitcheck: 'legitcheck', lc: 'legitcheck', legit: 'czylegit', powitania: 'witamy', powitanie: 'witamy', pozegnanie: 'pozegnania', ticket: 'tickety', konkursy: 'konkurs', wymiany: 'wymiana', znizki: 'znizka', statystyki: 'ranking', cennik: 'cenniki',
};
// Pliki, które trafiają na profil bota, a nie do folderów z grafikami.
const gfxProfile = { awatar: 'avatar', avatar: 'avatar', awatarbota: 'avatar', avatarbota: 'avatar', botavatar: 'avatar', banerbota: 'banner', banerprofilu: 'banner', botbanner: 'banner' };

/** Listy nazw z paczki: klucz → nazwa pliku. */
function gfxNames(packageId) {
  const p = packageCatalog()[packageId];
  const map = (list) => new Map((list ?? []).map((n) => String(n).split(':')[0].trim()).filter(Boolean).map((n) => [gfxKey(n), n]));
  return { emote: map(p?.emotes), banner: map(p?.banners) };
}

/** Do czego służy plik: { kind: emote | banner | avatar | profile, name } albo null, gdy nazwa nie jest znana. */
function matchGraphic(path, names) {
  const parts = path.split('/');
  const base = parts.pop().replace(/\.[a-z0-9]+$/i, '').replace(/\s*\(\d+\)$/, '');
  const folder = gfxKey(parts.join(' '));
  const full = gfxKey(base);
  if (!/emot|emoji/.test(folder) && gfxProfile[full]) return { kind: gfxProfile[full] === 'avatar' ? 'avatar' : 'profile', name: gfxProfile[full] };
  const short = full.replace(/^(baner|banner|emotka|emotki|emoji|sklep)(?=.)/, '');
  const order = /emot|emoji/.test(folder) || /^(emotka|emoji)/.test(full) ? ['emote', 'banner'] : ['banner', 'emote'];
  for (const key of [full, short, gfxAliases[full], gfxAliases[short]]) {
    for (const kind of order) if (key && names[kind].has(key)) return { kind, name: names[kind].get(key) };
  }
  return null;
}

/** Zmniejsza obrazek do limitu. GIF-a nie da się zmniejszyć bez utraty ruchu, więc za duży zwraca null. */
async function fitImage(data, type, kind) {
  const limit = kind === 'emote' ? gfxLimits.emote : gfxLimits.banner;
  if (data.length <= limit) return { data, type, resized: false };
  const lib = type === 'gif' ? null : await loadCanvas();
  if (!lib) return null;
  const img = await lib.loadImage(data).catch(() => null);
  if (!img?.width || img.width * img.height > 60_000_000) return null;
  for (const max of kind === 'emote' ? [128, 96, 64] : [2000, 1500, 1000]) {
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = lib.createCanvas(Math.max(1, Math.round(img.width * scale)), Math.max(1, Math.round(img.height * scale)));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = await canvas.encode('png');
    if (out.length <= limit) return { data: out, type: 'png', resized: true };
  }
  return null;
}

/** Pobiera załącznik z CDN Discorda (tylko stamtąd) z limitem rozmiaru. */
async function fetchAttachment(att) {
  const url = new URL(att.url);
  if (url.protocol !== 'https:' || !/^(cdn\.discordapp\.com|media\.discordapp\.net)$/.test(url.hostname)) throw userError('Tego pliku nie ma w Discordzie. Wyślij go jeszcze raz.');
  const res = await httpFetch(url.href, { signal: AbortSignal.timeout(60_000), headers: {} });
  if (!res.ok) throw userError('Discord nie oddał pliku. Wyślij go jeszcze raz.');
  return Buffer.from(await res.arrayBuffer());
}

/** Wysłane pliki → lista gotowa do wgrania i lista problemów. names = nazwy podane po kolei dla luźnych obrazków. */
async function prepareGraphics(attachments, packageId, names = []) {
  if (attachments.reduce((n, a) => n + (a.size ?? 0), 0) > gfxLimits.download) throw userError('Razem to ponad 60 MB. Wyślij grafiki w dwóch częściach.');
  const lists = gfxNames(packageId);
  const files = [];
  let loose = 0;
  for (const att of attachments) {
    const data = await fetchAttachment(att);
    if (/\.zip$/i.test(att.name) || data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4]))) files.push(...readZipImages(data));
    else {
      const own = names[loose++];
      files.push([own ? `${own}.png` : att.name, data, att.name]);
    }
  }
  const ready = new Map();
  const result = { ready, unknown: [], tooBig: [], broken: [], resized: [], repeated: [] };
  for (const [path, raw, original] of files) {
    const label = original && original !== path ? `${original} (${path.replace(/\.png$/, '')})` : path.split('/').at(-1);
    const type = imageType(raw);
    const target = matchGraphic(path, lists);
    if (!type) result.broken.push(label);
    else if (!target) result.unknown.push(label);
    else {
      const fit = await fitImage(raw, type, target.kind === 'emote' ? 'emote' : 'banner');
      if (!fit) result.tooBig.push(label);
      else {
        const id = `${target.kind}:${target.name}`;
        if (ready.has(id)) result.repeated.push(target.name);
        if (fit.resized) result.resized.push(target.name);
        ready.set(id, { ...target, data: fit.data, type: fit.type });
      }
    }
  }
  return result;
}

const gfxFolders = { emote: 'emotki', banner: 'banery' };
const listPanelFiles = async (rec, folder) => ((await pteroClient(rec, 'GET', `/files/list?directory=${encodeURIComponent(`/${folder}`)}`).catch((err) => (notFound(err) ? null : Promise.reject(err))))?.data ?? []).map((f) => f.attributes.name);
const gfxFileKey = (kind, file) => gfxKey(file.replace(/\.[a-z0-9]+$/i, '').replace(/\s*\(\d+\)$/, '')).replace(kind === 'banner' ? /^baner(?=.)/ : /^sklep(?=.)/, '');

/** Wgrywa gotowe obrazki do emotki/ i banery/, usuwa ich stare wersje z innym rozszerzeniem i liczy, czego brakuje. */
async function uploadGraphics(rec, ready) {
  const items = [...ready.values()].filter((r) => gfxFolders[r.kind]).map((r) => ({ ...r, file: `${r.name}.${r.type}` }));
  if (items.length) await uploadZip(rec, makeZip(items.map((r) => [`${gfxFolders[r.kind]}/${r.file}`, r.data])), 'grafiki.zip', 'Grafiki');
  const lists = gfxNames(rec.package);
  const have = {};
  for (const kind of ['emote', 'banner']) {
    const files = (await listPanelFiles(rec, gfxFolders[kind])).filter((f) => /\.(png|gif|jpe?g|webp)$/i.test(f));
    const mine = new Map(items.filter((r) => r.kind === kind).map((r) => [gfxKey(r.name), r.file]));
    const old = files.filter((f) => mine.has(gfxFileKey(kind, f)) && mine.get(gfxFileKey(kind, f)) !== f);
    if (old.length) await pteroClient(rec, 'POST', '/files/delete', { root: `/${gfxFolders[kind]}`, files: old });
    const keys = new Set(files.map((f) => gfxFileKey(kind, f)));
    have[kind] = { total: lists[kind].size, missing: [...lists[kind]].filter(([key]) => !keys.has(key)).map(([, name]) => name) };
  }
  return have;
}

/** Awatar i baner profilu bota klienta. Token jest czytany na chwilę z config.json bota i nigdzie nie trafia. */
async function setBotProfile(rec, ready) {
  const pick = (kind) => [...ready.values()].find((r) => r.kind === kind);
  const [avatar, banner] = [pick('avatar'), pick('profile')];
  if (!avatar && !banner) return null;
  const config = await pteroClient(rec, 'GET', `/files/contents?file=${encodeURIComponent('/config.json')}`).catch(() => null);
  if (!TOKEN_RE.test(config?.token ?? '')) return 'Awatar i baner profilu ustawię dopiero, gdy wpiszesz token bota.';
  const uri = (r) => `data:image/${r.type === 'jpg' ? 'jpeg' : r.type};base64,${r.data.toString('base64')}`;
  try {
    await getJson('https://discord.com/api/v10/users/@me', {
      method: 'PATCH',
      headers: { Authorization: `Bot ${config.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(avatar ? { avatar: uri(avatar) } : {}), ...(banner ? { banner: uri(banner) } : {}) }),
    });
    return `Ustawione na profilu bota: ${[avatar && '**awatar**', banner && '**baner**'].filter(Boolean).join(' i ')}.`;
  } catch (err) {
    return err.status === 401 ? 'Awatar: token bota jest nieważny, wpisz nowy.' : `Awatar: Discord odrzucił zmianę (HTTP ${err.status ?? '-'}). Spróbuj za kilka minut, bo Discord ogranicza liczbę zmian.`;
  }
}

function graphicsModal(guildId, rec) {
  return new ModalBuilder()
    .setCustomId(`bt:gfxsubmit:${guildId}:${rec.id}`)
    .setTitle('🖼️ Wgraj grafiki')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Emotki i banery')
        .setDescription('Jeden .zip albo do 10 obrazków. Nazwy jak na liście, np. blik.png, konkurs.png.')
        .setFileUploadComponent(new FileUploadBuilder().setCustomId('files').setMinValues(1).setMaxValues(10).setRequired(true)),
      new LabelBuilder()
        .setLabel('Nazwy po kolei (niewymagane)')
        .setDescription('Gdy pliki z telefonu mają nazwy typu IMG_1234. Nie dotyczy .zip.')
        .setTextInputComponent(new TextInputBuilder().setCustomId('names').setStyle(TextInputStyle.Short).setPlaceholder('np. arrow, blik, ltc').setMaxLength(300).setRequired(false)),
    );
}

/** Wynik wgrywania: co weszło, czego nie rozpoznano i czego jeszcze brakuje (pełna lista w pliku). */
function graphicsResult(rec, prepared, have, notes) {
  const names = (list, max = 25) => `${list.slice(0, max).map((n) => `\`${String(n).replace(/[`\n]/g, '').slice(0, 60)}\``).join(', ')}${list.length > max ? ` i ${list.length - max} więcej` : ''}`;
  const done = (kind) => [...prepared.ready.values()].filter((r) => r.kind === kind).map((r) => r.name);
  const [emotes, banners] = [done('emote'), done('banner')];
  const missing = have.emote.missing.length + have.banner.missing.length;
  const count = (h) => `**${h.total - h.missing.length}/${h.total}**`;
  const b = box(prepared.ready.size ? colors.success : colors.warning);
  text(
    b,
    [
      title(prepared.ready.size ? 'Grafiki wgrane' : 'Nic nie wgrano', '🖼️'),
      '>>> ' + [row('Bot', `**${rec.name}**`), row('Emotki na serwerze bota', count(have.emote)), row('Banery na serwerze bota', count(have.banner))].join('\n'),
      emotes.length ? `\n✅ **Emotki (${emotes.length}):** ${names(emotes)}` : null,
      banners.length ? `✅ **Banery (${banners.length}):** ${names(banners)}` : null,
      prepared.resized.length ? `🔧 **Zmniejszone do limitu Discorda:** ${names(prepared.resized)}` : null,
      prepared.repeated.length ? `ℹ️ **Dwa pliki na jedno miejsce, wszedł ostatni:** ${names(prepared.repeated)}` : null,
      prepared.tooBig.length ? `⚠️ **Za duże:** ${names(prepared.tooBig, 10)}. GIF emotki może mieć do 256 KB, baner do 8 MB.` : null,
      prepared.unknown.length ? `❓ **Nie znam tych nazw:** ${names(prepared.unknown, 15)}. Zmień nazwę na taką jak na liście albo podaj nazwy po kolei w okienku.` : null,
      prepared.broken.length ? `❌ **To nie są obrazki:** ${names(prepared.broken, 10)}` : null,
      ...notes.map((n) => `ℹ️ ${n}`),
    ].filter(Boolean).join('\n').slice(0, 3600),
  );
  sep(b);
  const files = [];
  if (missing) {
    const file = `brakuje-${rec.package}.txt`;
    const section = (label, h) => [`${label}: brakuje ${h.missing.length} z ${h.total}`, ...h.missing.map((n) => `[ ] ${n}`), ''];
    files.push(new AttachmentBuilder(Buffer.from([...section('EMOTKI', have.emote), ...section('BANERY', have.banner), 'Czego nie wgrasz, to bot pokaże jako zwykłe emoji albo panel bez obrazka.', ''].join('\n'), 'utf8'), { name: file }));
    b.addFileComponents(new FileBuilder().setURL(`attachment://${file}`));
  } else text(b, `-# ✅ ${x} Komplet: wszystkie emotki i banery z listy są na miejscu.`);
  footer(b);
  return { components: [b], files, flags: V2, allowedMentions: { parse: [] } };
}

const gfxBusy = new Set();
async function onGraphicsSubmit(i, guildId, rec) {
  if (gfxBusy.has(rec.id)) return replyV2(i, fail('Poprzednie grafiki jeszcze się wgrywają. Poczekaj chwilę.'));
  gfxBusy.add(rec.id);
  try {
    await i.deferReply({ flags: V2_EPHEMERAL });
    const attachments = [...(i.fields.getUploadedFiles('files')?.values() ?? [])];
    const names = (i.fields.getTextInputValue('names') ?? '').split(/[,;\s]+/).filter(Boolean);
    const prepared = await prepareGraphics(attachments, rec.package, names);
    const have = await uploadGraphics(rec, prepared.ready);
    const notes = [await setBotProfile(rec, prepared.ready)].filter(Boolean);
    const inFolders = [...prepared.ready.values()].filter((r) => gfxFolders[r.kind]).length;
    if (inFolders) {
      const info = await serverState(rec);
      if (['running', 'starting'].includes(info?.state)) {
        powerAt.set(rec.id, Date.now());
        await pteroClient(rec, 'POST', '/power', { signal: 'restart' });
        notes.push('Bot się restartuje i po chwili pokaże nowe grafiki. Panele wysłane wcześniej wyślij jeszcze raz.');
      } else notes.push('Bot jest wyłączony. Nowe grafiki pokaże po starcie.');
      await hostingLog(i.client, guildId, [`### 🖼️ ${x} Grafiki bota wgrane`, recLine(rec), row('Plików', `\`${inFolders}\``), row('Przez', `<@${i.user.id}>`)].join('\n'), colors.success);
    }
    return await i.editReply(graphicsResult(rec, prepared, have, notes));
  } catch (err) {
    if (!err.userFacing) console.warn(`Grafiki bota ${rec.id}: ${err.message}`);
    return await i.editReply({ components: [fail(err.userFacing ? err.message : 'Nie udało się wgrać grafik. Spróbuj za chwilę.')], flags: V2 });
  } finally {
    gfxBusy.delete(rec.id);
  }
}

const deploying = new Map();
/** Wgrywa pliki paczki na nowy serwer. Przerwane (np. restart bota) dokańcza hostingTick. Zwraca true po sukcesie. */
function deployPackage(client, guildId, rec) {
  const id = `${guildId}:${rec.id}`;
  // Panel admina i tło mogą trafić na ten sam serwer - wgrywanie idzie raz, a oba czekają na ten sam wynik.
  if (!deploying.has(id)) deploying.set(id, runDeploy(client, guildId, rec).finally(() => deploying.delete(id)));
  return deploying.get(id);
}

async function runDeploy(client, guildId, rec) {
  if (rec.deleted || rec.deploy?.status !== 'pending') return rec.deploy?.status === 'done';
  try {
    if (!hostingConfig.clientApiKey) throw userError('Brak `clientApiKey` w config.json → hosting. Bez niego bot nie wgra plików.');
    const problem = packageProblem(rec.package);
    if (problem) throw userError(`Paczka \`${rec.package}\`: ${problem}`);
    await waitForInstall(rec);
    await uploadPackage(rec, rec.package);
    await writePanelFile(rec, '/config.json', emptyConfig());
    updateGuild(guildId, () => (rec.deploy = { status: 'done', at: Date.now(), version: packageCatalog()[rec.package]?.version ?? null }));
    await hostingLog(client, guildId, [`### 📦 ${x} Pliki bota wgrane`, recLine(rec), point(`Zostało wpisać token: panel admina → **Serwery klientów** albo [panel hostingu](${panelServerUrl(rec)}).`)].join('\n'), colors.success);
    return true;
  } catch (err) {
    const attempts = (rec.deploy.attempts ?? 0) + 1;
    const final = err.userFacing || attempts >= 5;
    updateGuild(guildId, () => Object.assign(rec.deploy, { attempts, error: String(err.message).slice(0, 200), status: final ? 'error' : 'pending' }));
    console.error(`Paczka ${rec.package} → serwer ${rec.id} (próba ${attempts}):`, err.message);
    if (final) {
      await hostingLog(client, guildId, [`### ⚠️ ${x} Pliki bota nie zostały wgrane`, recLine(rec), row('Paczka', `\`${rec.package}\``), row('Błąd', `\`${String(err.message).replace(/`/g, '').slice(0, 200)}\``), point('Popraw przyczynę i użyj w panelu admina: **Wgraj pliki ponownie**.')].join('\n'), colors.danger);
    }
    return false;
  }
}

async function resumeDeploys(client, guildId) {
  for (const rec of Object.values(hostingServers(guildId))) {
    if (!rec.deleted && rec.deploy?.status === 'pending') await deployPackage(client, guildId, rec);
  }
}

// ─── Licencje ──────────────────────────────────────────────────────────

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bez 0/O, 1/I/L
const randomCode = (groups = 2) => Array.from({ length: groups }, () => Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')).join('-');
const licensesOf = (g, userId) => Object.values(g.licenses).filter((l) => l.userId === userId);

function newLicenseId(g) {
  let id;
  do id = `TB-${randomCode()}`;
  while (g.licenses[id]);
  return id;
}

/**
 * Paczka: serwer na koncie sklepu + licencja, klient nic nie dostaje (pliki wgrywa potem deployPackage).
 * Pusty serwer: zwykły hosting na koncie klienta, dane do panelu idą do niego w DM.
 */
async function createClientBot(client, guildId, { userId, packageId = null, lang = 'nodejs', days, plan = null, email, name, adminId, key }) {
  const g = guild(guildId);
  const pkg = packageId ? packageOf(g, packageId) : null;
  if (packageId) {
    const problem = packageProblem(packageId);
    if (problem) throw userError(`Paczka: ${problem}`);
    if (!hostingConfig.clientApiKey) throw userError('Brak `clientApiKey` w config.json → hosting. Bez niego bot nie wgra plików do serwera klienta.');
  }
  const user = await client.users.fetch(userId);
  const account = pkg ? { user: await shopAccount(), password: null } : await ensurePanelUser(user, email);
  const licenseId = pkg ? newLicenseId(g) : null;
  const useLang = pkg?.lang ?? lang;
  const server = await createPanelServer({
    owner: account.user.id,
    lang: useLang,
    externalId: `tb-${key}`,
    name: cleanServerName(name) ?? `${pkg?.name ?? hostingLanguages[useLang].label.split(' (')[0]} • ${user.username}`.slice(0, 60),
    discordId: user.id,
    memory: pkg?.memory,
    // Paczka i licencja także w opisie serwera - dzięki temu /przywroc odtworzy je po utracie bazy.
    note: pkg ? ` • paczka ${pkg.id} • licencja ${licenseId}` : '',
  });
  // Ponowna próba po już udanym utworzeniu: serwer i licencja są zapisane.
  const known = g.hosting.servers[server.id];
  if (known && !known.deleted) return { rec: known, account, dmOk: null, pkg, licenseId: known.license ?? null };
  const now = Date.now();
  const rec = {
    id: server.id,
    identifier: server.identifier,
    name: server.name,
    userId: user.id,
    pteroUserId: account.user.id,
    lang: useLang,
    plan,
    payment: 'reczne',
    createdAt: now,
    expiresAt: now + days * DAY,
    suspended: false,
    // Okres krótszy niż przypomnienie (np. test 3 dni) nie może wysłać go od razu po utworzeniu.
    reminded: hostingTimes.remindDays.filter((d) => d >= days),
    ...(pkg ? { package: pkg.id, license: licenseId, deploy: { status: 'pending', attempts: 0 } } : {}),
  };
  updateGuild(guildId, (gg) => {
    gg.hosting.servers[rec.id] = rec;
    if (pkg) gg.licenses[licenseId] = { id: licenseId, userId: user.id, package: pkg.id, name: pkg.name, serverId: rec.id, createdAt: now, history: [] };
  });
  await giveClientRole(client, guildId, user.id);
  const dmOk = pkg ? null : Boolean(await sendHostingDm(client, user.id, hostingReadyView(rec, account, guildId)));
  await hostingLog(
    client,
    guildId,
    [`### 🆕 ${x} ${pkg ? `Nowy bot: ${pkg.name}` : 'Nowy hosting'}`, recLine(rec), pkg ? row('Licencja', `\`${licenseId}\``) : null, row('Wygenerował', `<@${adminId}>`), dmOk !== false ? null : row('⚠️ DM', 'klient ma zablokowane wiadomości prywatne')].filter(Boolean).join('\n'),
    colors.success,
  );
  return { rec, account, dmOk, pkg, licenseId };
}

const credentialLines = (rec, account) => [
  row('🌐 Panel', panelUrl()),
  row('📧 Login (e-mail)', `\`${account.user.email}\``),
  row('🔑 Hasło', account.password ? `||\`${account.password}\`||` : 'to samo, co do Twojego konta w panelu'),
  row('📅 Hosting do', `${ts(rec.expiresAt, 'f')} (${ts(rec.expiresAt)})`),
];

const controlButton = (guildId, rec, action, label, emoji, styleOf, disabled = false) =>
  new ButtonBuilder().setCustomId(`bt:${action}:${guildId}:${rec.id}`).setLabel(label).setEmoji(emoji).setStyle(styleOf).setDisabled(disabled);

const panelLinkButton = (rec) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Panel').setEmoji('🌐').setURL(panelServerUrl(rec));
const tokenButton = (guildId, rec) => controlButton(guildId, rec, 'token', 'Wpisz token', '🔑', ButtonStyle.Primary);
const graphicsButton = (guildId, rec) => controlButton(guildId, rec, 'gfx', 'Wgraj grafiki', '🖼️', ButtonStyle.Success);

// ─── Token bota klienta ────────────────────────────────────────────────
// Wpisuje go tylko administrator. Token idzie z okienka prosto do config.json na serwerze bota. Nie trafia do bazy, logów ani na kanał.

const TOKEN_RE = /^[\w-]{20,}\.[\w-]{5,}\.[\w-]{20,}$/;
const INTENTS = [
  ['Presence Intent', (1 << 12) | (1 << 13)],
  ['Server Members Intent', (1 << 14) | (1 << 15)],
  ['Message Content Intent', (1 << 18) | (1 << 19)],
];

function tokenModal(guildId, rec) {
  const field = (id, label, description, placeholder, max) =>
    new LabelBuilder()
      .setLabel(label)
      .setDescription(description)
      .setTextInputComponent(new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setPlaceholder(placeholder).setMaxLength(max).setRequired(false));
  return new ModalBuilder()
    .setCustomId(`bt:tokensubmit:${guildId}:${rec.id}`)
    .setTitle('🔑 Dane bota')
    .addLabelComponents(
      field('token', 'Token bota', 'Developer Portal → Bot → Reset Token. Puste = bez zmian.', 'Token', 120),
      field('guildId', 'ID serwera Discord', 'Serwer, na którym ma działać bot. Puste = bez zmian.', 'np. 123456789012345678', 20),
      field('name', 'Nazwa w panelach bota', 'Np. nazwa sklepu. Puste = bez zmian.', 'np. Exchange Janka', 60),
    );
}

async function onTokenSubmit(i, guildId, rec) {
  const value = (id) => i.fields.getTextInputValue(id)?.trim() || null;
  const [token, discordId, name] = [value('token')?.replace(/^Bot\s+/i, '') ?? null, value('guildId'), value('name')];
  if (!token && !discordId && !name) return replyV2(i, fail('Wypełnij przynajmniej jedno pole.'));
  if (token && !TOKEN_RE.test(token)) return replyV2(i, fail('To nie wygląda na token bota. Skopiuj go z Developer Portal → **Bot** → **Reset Token**.'));
  if (token && token === i.client.token) return replyV2(i, fail(`To token bota ${brand.name}. Wpisz token bota klienta.`));
  if (discordId && !/^\d{17,20}$/.test(discordId)) return replyV2(i, fail('ID serwera to same cyfry (17-20). Włącz tryb dewelopera w Discordzie i kliknij serwer → **Kopiuj ID**.'));
  await i.deferReply({ flags: V2_EPHEMERAL });
  let app = null;
  if (token) {
    try {
      app = await getJson('https://discord.com/api/v10/applications/@me', { headers: { Authorization: `Bot ${token}` }, timeout: 8000 });
    } catch (err) {
      if (err.status === 401) return i.editReply({ components: [fail('Discord nie przyjmuje tego tokena. Zrób **Reset Token** i wklej nowy.')], flags: V2 });
      console.warn(`Token bota ${rec.id}: nie sprawdzono w Discordzie (HTTP ${err.status ?? '-'}).`);
    }
  }
  const missing = app ? INTENTS.filter(([, bits]) => !((app.flags ?? 0) & bits)).map(([label]) => label) : [];
  try {
    const saved = await pteroClient(rec, 'GET', `/files/contents?file=${encodeURIComponent('/config.json')}`).catch((err) => {
      if (notFound(err)) return null;
      throw err;
    });
    const config = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : JSON.parse(emptyConfig());
    if (token) config.token = token;
    if (discordId) config.guildId = discordId;
    if (name) config.nazwa = name;
    if (!TOKEN_RE.test(config.token ?? '')) return i.editReply({ components: [fail('Najpierw wpisz token bota.')], flags: V2 });
    await writePanelFile(rec, '/config.json', `${JSON.stringify(config, null, 2)}\n`);
    // Bez włączonych intentów bot od razu by się wyłączył.
    if (!missing.length) {
      powerAt.set(rec.id, Date.now());
      await pteroClient(rec, 'POST', '/power', { signal: 'restart' });
      await hostingDelay(2500);
    }
  } catch (err) {
    console.warn(`Token bota ${rec.id}: panel nie zapisał ustawień (${err.message}).`);
    return i.editReply({ components: [fail('Panel nie odpowiada. Spróbuj za chwilę.')], flags: V2 });
  }
  await hostingLog(i.client, guildId, [`### 🔑 ${x} Dane bota zmienione`, recLine(rec), row('Zmienione', [token && 'token', discordId && 'ID serwera', name && 'nazwa'].filter(Boolean).join(', ')), row('Przez', `<@${i.user.id}>`)].join('\n'));
  const note = [
    missing.length ? `**Zapisane, ale bot jeszcze nie ruszy.** W Developer Portal → **Bot** włącz: ${missing.map((m) => `**${m}**`).join(', ')}. Potem kliknij **Start**.` : '**Zapisane, bot się uruchamia.** Pierwszy start trwa minutę lub dwie.',
    app?.id ? `[Zaproś bota na serwer](${inviteUrl(app.id)})` : null,
  ];
  return i.editReply({ components: [botControlView(guildId, rec, await serverState(rec), note.filter(Boolean).join('\n'), true)], flags: V2, allowedMentions: { parse: [] } });
}

// ─── Historia zakupów klienta ──────────────────────────────────────────

const plnNumber = (value) => {
  const m = /(\d+(?:[.,]\d{1,2})?)/.exec(String(value ?? '').replace(/(\d)\s+(?=\d{3}\b)/g, '$1'));
  return m ? Number(m[1].replace(',', '.')) : 0;
};
const plnFormat = (n) => `${n.toFixed(2)} PLN`;

/** Zakupy: zrealizowane tickety, opłacone zamówienia krypto i legit checki odczytane z kanału (po utracie bazy). */
function salesOf(g) {
  const list = [];
  const seenRep = new Set();
  for (const t of Object.values(g.tickets)) {
    if (t.result !== 'done' || !t.deal) continue;
    const rep = /\/(\d+)$/.exec(t.lcUrl ?? '')?.[1];
    if (rep) seenRep.add(rep);
    list.push({ userId: t.userId, product: t.deal.product, price: plnNumber(t.deal.price), at: t.closedAt ?? t.openedAt });
  }
  for (const o of Object.values(g.hosting.orders)) {
    if (o.status === 'done') list.push({ userId: o.userId, product: `${o.renew ? 'Przedłużenie hostingu' : 'Hosting'} ${planOf(o.plan)[0]}`, price: Number(o.pln) || 0, at: o.doneAt ?? o.createdAt });
  }
  const auto = list.slice();
  for (const [id, s] of Object.entries(g.sales)) {
    // Ten sam zakup już policzony: vouch z ticketu albo rep po zakupie krypto (ta sama osoba i cena, do 7 dni później).
    if (seenRep.has(id) || auto.some((o) => o.userId === s.userId && Math.abs(o.price - s.price) < 0.01 && s.at >= o.at - 3600_000 && s.at - o.at < 7 * DAY)) continue;
    list.push(s);
  }
  return list.sort((a, b) => b.at - a.at);
}

/** „+rep @sprzedawca Bot pod exch 100.00 PLN BLIK” → zakup. */
function parseVouch(message) {
  if (message.author?.bot || message.webhookId || !message.author?.id) return null;
  const m = /^\s*\+rep\s+<@!?\d+>\s+([^\n]+?)\s*\[?\s*((?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d{1,2})?)\s*(?:pln|zł)(?![a-ząćęłńóśźż])/i.exec(message.content ?? '');
  return m ? { userId: message.author.id, product: m[1].replace(/[[\]`]/g, '').trim().slice(0, 80), price: plnNumber(m[2]), at: message.createdTimestamp ?? Date.now() } : null;
}

function clientRanking(g) {
  const sums = new Map();
  for (const s of salesOf(g)) {
    const c = sums.get(s.userId) ?? { userId: s.userId, total: 0, count: 0 };
    c.total += s.price;
    c.count++;
    sums.set(s.userId, c);
  }
  return [...sums.values()].sort((a, b) => b.total - a.total || b.count - a.count);
}

// ─── Panele publiczne ──────────────────────────────────────────────────

function botsPanel(g, logo) {
  const list = offerEntries(g);
  const b = box();
  header(
    b,
    [
      title('Boty Discord', '🤖'),
      '>>> ' +
        [
          point('**Szukasz gotowego bota?** Stawiamy go na naszym hostingu i oddajemy gotowego do startu.'),
          point('**Masz własny pomysł?** Zrobimy bota od zera pod Twój serwer.'),
          point('Wybierz bota z menu, żeby zobaczyć **funkcje i cenę**.'),
        ].join('\n'),
    ].join('\n'),
    logo,
  );
  sep(b);
  text(b, [`### 📦 ${x} Oferta`, ...list.map((p) => row(`${p.emoji} ${p.name}`, `\`${entryPrice(p)}\`${p.items ? ` • ${p.items.map((k) => k.kind || k.name).join(' / ')}` : ''}`))].join('\n'));
  text(b, `-# 💡 ${x} Boty mają więcej funkcji, niż widać w skrócie. Pytaj śmiało na tickecie!`);
  text(b, `-# 🖥️ ${x} Hosting bota od ${hostingPlans[0][1]} za ${hostingPlans[0][3]} dni. Start, restart i przedłużenie masz pod ręką w panelu klienta.`);
  banner(b, bannerUrl(g, 'boty'));
  sep(b);
  if (list.length) {
    b.addActionRowComponents((r) =>
      r.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId('pk:show')
          .setPlaceholder('Wybierz bota i zobacz szczegóły')
          .addOptions(list.map((p) => ({ label: p.name.slice(0, 100), value: p.id, description: `${entryPrice(p)}`.slice(0, 100), emoji: selectEmoji(p.emoji) }))),
      ),
    );
  }
  b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setCustomId('tk:quick:bot').setLabel('Wyceń swojego bota').setEmoji('✏️').setStyle(ButtonStyle.Primary)));
  sep(b);
  footer(b);
  return b;
}

/** Wybór rodzaju bota, np. Bot Shop → Mc albo Nitro. */
function familyView(entry) {
  const b = box();
  text(b, [title(entry.name, entry.emoji), `>>> ${point(entry.about)}`].join('\n'));
  sep(b);
  text(b, entry.items.map((p) => `${row(`${p.emoji} ${p.name}`, `\`${priceLabel(p)}\`${p.onOrder ? ' • na zamówienie' : ''}`)}\n-# ${p.about}`).join('\n'));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId('pk:kind')
        .setPlaceholder('Wybierz rodzaj i zobacz funkcje')
        .addOptions(entry.items.map((p) => ({ label: p.name.slice(0, 100), value: p.id, description: priceLabel(p).slice(0, 100), emoji: selectEmoji(p.emoji) }))),
    ),
  );
  footer(b);
  return b;
}

/** Wszystkie funkcje paczki podzielone na strony: moduł zawsze w całości, strona do ok. 2400 znaków. at = strona każdego modułu. */
function featureLayout(p) {
  const pages = [];
  const at = [];
  for (const s of p.groups ?? []) {
    const block = [`### ${s.emoji} ${x} ${s.name}`, ...s.list.map(point)].join('\n');
    const last = pages.at(-1);
    if (last && last.length + block.length < 2400) pages[pages.length - 1] = `${last}\n${block}`;
    else pages.push(block);
    at.push(pages.length);
  }
  return { pages, at };
}
const featurePages = (p) => featureLayout(p).pages;
const plForm = (n, one, few, many) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);

/** Opis bota. kinds = bot ma kilka rodzajów i można wrócić do wyboru. */
function packageView(p, kinds = false) {
  const b = box();
  const pages = featurePages(p).length;
  const groups = p.groups ?? [];
  const count = groups.reduce((n, s) => n + s.list.length, 0);
  const tagged = groups.filter((s) => s.tags.length);
  text(
    b,
    [
      title(p.name, p.emoji),
      '>>> ' +
        [
          row('💰 Cena', `\`${priceLabel(p)}\`${p.price ? ' jednorazowo' : ''}`),
          p.customOnly ? null : row('🖥️ Hosting', `\`${hostingPlans[0][1]} / ${hostingPlans[0][3]} dni\` (płatny osobno)`),
          count ? row('📦 W paczce', `**${count}** ${plForm(count, 'funkcja', 'funkcje', 'funkcji')} w **${groups.length}** ${plForm(groups.length, 'module', 'modułach', 'modułach')}`) : null,
          p.customOnly ? null : p.onOrder ? row('🛠️ Realizacja', 'robimy go na zamówienie, termin ustalamy na tickecie') : point('Bota stawiamy, uruchamiamy i trzymamy na naszym hostingu.'),
        ].filter(Boolean).join('\n'),
      p.about ? `\n${p.about}` : null,
    ].filter(Boolean).join('\n'),
  );
  sep(b);
  if (tagged.length) text(b, tagged.map((s) => `### ${s.emoji} ${x} ${s.name}\n${s.tags.map((t) => `\`${t}\``).join(' ')}`).join('\n'));
  else text(b, [`### 📋 ${x} Co potrafi`, ...p.features.map((f) => point(f))].join('\n'));
  sep(b);
  text(
    b,
    [
      p.customOnly ? null : `-# ℹ️ ${x} Nie wszystko się tu zmieściło. Masz pytanie albo chcesz coś dodać? Otwórz ticket.`,
      p.prepare?.length ? `-# 📦 ${x} Listę rzeczy do przygotowania masz pod przyciskiem, dostaniesz ją też na tickecie.` : null,
    ].filter(Boolean).join('\n') || `-# ℹ️ ${x} Masz pytanie? Otwórz ticket.`,
  );
  const button = (id, label, emoji, look) => b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(look)));
  button(`pk:buy:${p.id}`, p.customOnly ? 'Kliknij, aby zamówić swojego bota!' : 'Kliknij, aby zakupić tego bota!', '🛒', ButtonStyle.Success);
  if (pages) button(`pk:all:${p.id}:1`, `Wszystkie funkcje (${pages} str.)`, '📋', ButtonStyle.Secondary);
  if (p.prepare?.length) button(`pk:prep:${p.id}`, 'Co przygotować', '📦', ButtonStyle.Secondary);
  if (kinds) button(`pk:kinds:${p.family}`, 'Wróć do wyboru rodzaju', '↩️', ButtonStyle.Secondary);
  sep(b);
  footer(b);
  return b;
}

/** „Wszystkie funkcje”: jedna strona, strzałki i powrót do opisu bota. */
function packageFeaturesView(p, page = 1) {
  const pages = featurePages(p);
  const n = Math.min(Math.max(Math.trunc(Number(page)) || 1, 1), pages.length || 1);
  const b = box();
  text(b, [title(p.name, p.emoji), `-# 📋 ${x} Wszystkie funkcje, strona ${n} z ${pages.length || 1}`].join('\n'));
  sep(b);
  text(b, pages[n - 1] ?? p.features.map(point).join('\n'));
  sep(b);
  if (n >= pages.length) {
    text(b, `### 💡 ${x} Chcesz coś jeszcze?\nNie widzisz tu swojej funkcji? Napisz na tickecie. Dorobimy ją i podamy cenę, zanim zaczniemy.`);
    sep(b);
  }
  if (pages.length > 1) {
    b.addActionRowComponents((r) =>
      r.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`pk:mod:${p.id}`)
          .setPlaceholder('Przejdź do modułu, który Cię interesuje')
          .addOptions(p.groups.map((s, k) => ({ label: s.name.slice(0, 100), value: String(k), emoji: selectEmoji(s.emoji) }))),
      ),
    );
    b.addActionRowComponents((r) =>
      r.setComponents(
        new ButtonBuilder().setCustomId(`pk:all:${p.id}:${n - 1}`).setLabel('Poprzednia').setEmoji('⬅️').setStyle(ButtonStyle.Primary).setDisabled(n <= 1),
        new ButtonBuilder().setCustomId('pk:page').setLabel(`Strona ${n}/${pages.length}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
        new ButtonBuilder().setCustomId(`pk:all:${p.id}:${n + 1}`).setLabel('Następna').setEmoji('➡️').setStyle(ButtonStyle.Primary).setDisabled(n >= pages.length),
      ),
    );
  }
  b.addActionRowComponents((r) =>
    r.setComponents(
      new ButtonBuilder().setCustomId(`pk:info:${p.id}`).setLabel('Wróć do opisu').setEmoji('↩️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`pk:buy:${p.id}`).setLabel(p.customOnly ? 'Zamów' : 'Kup tego bota').setEmoji('🛒').setStyle(ButtonStyle.Success),
    ),
  );
  footer(b);
  return b;
}

/** Formularz .txt do wypełnienia: pola z każdej sekcji i nazwy plików z grafikami. */
function packageForm(p) {
  const plain = (t) => String(t).replace(/[*`]/g, '');
  const line = '='.repeat(46);
  const names = (label, info, list) => (list?.length ? ['', line, label, line, info, '', ...list.map((n) => `[ ] ${n}`)] : []);
  return [
    `FORMULARZ - ${p.name.toUpperCase()}`,
    `${brand.name} - wypełnij to, co wiesz. Resztę ustalimy na tickecie.`,
    'Nie wpisuj tu tokenów, haseł ani kluczy.',
    ...p.prepare.flatMap((s, k) => ['', line, `${k + 1}. ${s.name.toUpperCase()}`, line, ...s.list.map((t) => `- ${plain(t)}`), '', ...s.fields.flatMap((f) => [`${f}:`, ''])]),
    ...names('BANERY PANELI', 'Nazwij plik tak jak na liście, np. konkurs.png. Zaznacz [x], co wysyłasz.', p.banners),
    ...names('EMOTKI', 'Nazwij plik tak jak na liście (przed dwukropkiem). Po dwukropku jest opis. Zaznacz [x], co wysyłasz.', p.emotes),
    '',
  ].join('\n');
}

/** „Co przygotować”: lista i formularz w pliku. Zwraca całą treść wiadomości (kontener + plik). */
function packagePrepare(p, userId = null) {
  const name = `formularz-${p.id}.txt`;
  const b = box();
  text(b, [title('Co przygotować', '📦'), `-# ${p.emoji} ${x} ${p.name}`, `>>> ${userId ? `<@${userId}>, poniżej` : 'Poniżej'} masz listę rzeczy, które przydadzą nam się do ustawienia bota. Im szybciej je dostaniemy, tym szybciej bot ruszy.\nWypełnij formularz z pliku na dole i wyślij go na tickecie razem z grafikami.`].join('\n'));
  sep(b);
  text(b, p.prepare.map((s) => [`### ${s.emoji} ${x} ${s.name}`, ...s.list.map(point)].join('\n')).join('\n'));
  sep(b);
  b.addFileComponents(new FileBuilder().setURL(`attachment://${name}`));
  text(b, `-# 🔒 ${x} Nigdy nie wysyłaj nam tokenów ani haseł. Nie masz czegoś z listy? Napisz, pomożemy.`);
  footer(b);
  return { components: [b], files: [new AttachmentBuilder(Buffer.from(packageForm(p), 'utf8'), { name })], allowedMentions: { users: userId ? [userId] : [], parse: [] } };
}

/** Paczka zamówiona w tickecie: opis zaczyna się od nazwy bota (wpisuje ją przycisk zakupu). Inny opis = bot na zamówienie. */
function ticketPackage(g, ticket) {
  if (ticket?.type !== 'bot') return null;
  const desc = String(ticket.form?.desc ?? '').trim().toLowerCase();
  const list = packagesOf(g).filter((p) => p.prepare?.length);
  return list.find((p) => !p.customOnly && [p.name, ...(p.oldNames ?? [])].some((n) => desc.startsWith(n.toLowerCase()))) ?? list.find((p) => p.customOnly) ?? null;
}

const clientOptions = [
  ['stats', 'Moje statystyki', '📊', 'Ile zamówień i za ile'],
  ['history', 'Historia zamówień', '📅', 'Lista Twoich zakupów'],
  ['top', 'Topka klientów', '🏆', 'Kto zamówił u nas najwięcej'],
  ['bots', 'Moje boty i hosting', '🖥️', 'Stan, start, restart, przedłużenie'],
  ['licenses', 'Moje licencje', '🔑', 'Kody licencji i przeniesienie na inną osobę'],
  ['voucher', 'Użyj vouchera', '🎁', 'Darmowe dni hostingu z kodu'],
  ['move', 'Klucz przenoszenia', '🔐', 'Zabezpiecz dane na wypadek utraty konta'],
];

function clientPanel(g, logo) {
  const b = box();
  header(
    b,
    [
      title('Panel klienta', '👤'),
      '>>> ' +
        [
          point('**Twoje boty w jednym miejscu:** sprawdzisz, czy działają, uruchomisz je i zrestartujesz.'),
          point('**Przedłużysz hosting**, użyjesz vouchera i przeniesiesz licencję.'),
          point('Zobaczysz swoje **zamówienia** i topkę klientów.'),
        ].join('\n'),
      '-# Odpowiedzi widzisz tylko Ty.',
    ].join('\n'),
    logo,
  );
  banner(b, bannerUrl(g, 'klient'));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId('kl:menu')
        .setPlaceholder('Wybierz, co chcesz zrobić')
        .addOptions(clientOptions.map(([value, label, emoji, description]) => ({ label, value, description, emoji: selectEmoji(emoji) }))),
    ),
  );
  sep(b);
  footer(b);
  return b;
}

// ─── Widoki panelu klienta ─────────────────────────────────────────────

const ownServers = (g, userId) => Object.values(g.hosting.servers).filter((r) => r.userId === userId && !r.deleted);

function clientStatsView(g, userId) {
  const mine = salesOf(g).filter((s) => s.userId === userId);
  const place = clientRanking(g).findIndex((c) => c.userId === userId) + 1;
  return notice(
    [
      title('Twoje statystyki', '📊'),
      '>>> ' +
        [
          row('🛒 Zamówienia', `\`${mine.length}\``),
          row('💰 Łącznie', `\`${plnFormat(mine.reduce((a, s) => a + s.price, 0))}\``),
          row('🏆 Miejsce w topce', place ? `\`#${place}\`` : '`-`'),
          row('🖥️ Aktywne serwery', `\`${ownServers(g, userId).filter((r) => !r.suspended).length}\``),
          row('🔑 Licencje', `\`${licensesOf(g, userId).length}\``),
          mine.length ? row('📅 Klient od', ts(mine.at(-1).at, 'D')) : point('Nie masz jeszcze zamówień. Zajrzyj do naszej oferty!'),
        ].join('\n'),
    ].join('\n'),
  );
}

function clientHistoryView(g, userId) {
  const mine = salesOf(g).filter((s) => s.userId === userId);
  const lines = mine.slice(0, 15).map((s) => `${ts(s.at, 'd')} • **${String(s.product).replace(/[*`\n]/g, '')}** • \`${plnFormat(s.price)}\``);
  return notice([title('Historia zamówień', '📅'), lines.join('\n') || 'Nie masz jeszcze zamówień.', mine.length > 15 ? `-# i ${mine.length - 15} starszych` : ''].filter(Boolean).join('\n'));
}

function clientTopView(g, userId) {
  const all = clientRanking(g);
  const medals = ['🥇', '🥈', '🥉'];
  const lines = all.slice(0, 10).map((c, n) => `${medals[n] ?? `**${n + 1}.**`} <@${c.userId}> • \`${plnFormat(c.total)}\` • zamówień: ${c.count}`);
  const place = all.findIndex((c) => c.userId === userId);
  return notice([title('Topka klientów', '🏆'), lines.join('\n') || 'Topka jest jeszcze pusta.', place >= 10 ? `\nTwoje miejsce: **#${place + 1}** • \`${plnFormat(all[place].total)}\`` : ''].filter(Boolean).join('\n'), colors.gold);
}

const serverStates = {
  running: ['🟢', 'działa'],
  starting: ['🟡', 'uruchamia się'],
  stopping: ['🟡', 'zatrzymuje się'],
  offline: ['🔴', 'wyłączony'],
};
/** Stan serwera z panelu: { state, memory, uptime } albo null, gdy nie da się go sprawdzić. */
async function serverState(rec) {
  if (!hostingConfig.clientApiKey || !panelUrl() || rec.suspended) return null;
  const a = (await pteroClient(rec, 'GET', '/resources', null, 8000).catch(() => null))?.attributes;
  return a ? { state: a.current_state, memory: Math.round((a.resources?.memory_bytes ?? 0) / 1048576), uptime: a.resources?.uptime ?? 0 } : null;
}

/** admin = ogląda administrator sklepu: widzi link do panelu także przy gotowych botach. */
function botControlView(guildId, rec, info, note = null, admin = false) {
  const g = guild(guildId);
  const [icon, label] = rec.suspended ? ['⛔', 'zablokowany (koniec okresu)'] : (serverStates[info?.state] ?? ['⚪', 'nie udało się sprawdzić']);
  const last = salesOf(g).find((s) => s.userId === rec.userId && /hosting/i.test(s.product));
  const b = box(rec.suspended ? colors.danger : info?.state === 'running' ? colors.success : colors.brand);
  text(
    b,
    [
      title(admin ? 'Bot klienta' : 'Mój bot', '🖥️'),
      note ? `${note}\n` : null,
      '>>> ' +
        [
          row('Nazwa', `**${rec.name}**`),
          row('Stan', `${icon} ${label}`),
          info?.state === 'running' ? row('Pamięć', `\`${info.memory} MB\` • działa od ${duration(info.uptime)}`) : null,
          row(rec.suspended ? 'Zablokowany od' : 'Hosting do', rec.suspended ? ts(rec.suspendedAt ?? rec.expiresAt, 'f') : `${ts(rec.expiresAt, 'f')} (${ts(rec.expiresAt)})`),
          last ? row('Ostatnia wpłata', `\`${plnFormat(last.price)}\` • ${ts(last.at, 'd')}`) : null,
          admin ? row('Klient', `<@${rec.userId}>`) : null,
          rec.package ? row('Bot', packageCatalog()[rec.package]?.name ?? rec.package) : row('Język', langLabel(rec.lang)),
          rec.license ? row('Licencja', `\`${rec.license}\``) : null,
          rec.deploy?.status === 'pending' ? row('Pliki bota', '⏳ jeszcze się wgrywają') : rec.deploy?.status === 'error' ? row('Pliki bota', '⚠️ błąd wgrywania, administracja już o tym wie') : null,
        ]
          .filter(Boolean)
          .join('\n'),
    ]
      .filter(Boolean)
      .join('\n'),
  );
  sep(b);
  const canPower = Boolean(hostingConfig.clientApiKey) && !rec.suspended && rec.deploy?.status !== 'pending';
  if (canPower) {
    const on = ['running', 'starting'].includes(info?.state);
    b.addActionRowComponents((r) =>
      r.setComponents(
        controlButton(guildId, rec, 'start', 'Start', '▶️', ButtonStyle.Success, on),
        controlButton(guildId, rec, 'restart', 'Restart', '🔄', ButtonStyle.Primary, info?.state === 'offline'),
        controlButton(guildId, rec, 'stop', 'Stop', '⛔', ButtonStyle.Danger, info?.state === 'offline'),
        controlButton(guildId, rec, 'view', 'Odśwież', '🔍', ButtonStyle.Secondary),
      ),
    );
  }
  b.addActionRowComponents((r) =>
    r.setComponents(
      ...(admin ? [] : [renewButton(guildId, rec)]), // administrator przedłuża komendą /hosting przedluz
      renameButton(guildId, rec),
      ...(admin && rec.package && canPower ? [tokenButton(guildId, rec), graphicsButton(guildId, rec)] : []),
      ...(panelUrl() && (admin || !rec.package) ? [panelLinkButton(rec)] : []),
    ),
  );
  if (admin) text(b, '-# 🛡️ Widok administratora. Klient nie widzi przycisków **Wpisz token**, **Wgraj grafiki** i **Panel**.');
  sep(b);
  footer(b);
  return b;
}

function botListView(guildId, recs) {
  const b = box();
  const icon = (r) => (r.suspended ? '⛔' : r.expiresAt - Date.now() < 3 * DAY ? '🟡' : '🟢');
  text(b, [title('Moje boty i hosting', '🖥️'), ...recs.slice(0, 25).map((r) => `${icon(r)} **${r.name}** • ${r.suspended ? 'zablokowany' : `do ${ts(r.expiresAt, 'd')} (${ts(r.expiresAt)})`}`)].join('\n'));
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`bt:pick:${guildId}`)
        .setPlaceholder('Wybierz bota, żeby nim zarządzać')
        .addOptions(recs.slice(0, 25).map((s) => ({ label: s.name.slice(0, 100), value: String(s.id), description: `ID ${s.id}`, emoji: selectEmoji('🖥️') }))),
    ),
  );
  footer(b);
  return b;
}

function noBotsView() {
  const b = box(colors.neutral);
  text(b, [title('Moje boty i hosting', '🖥️'), '**Nie masz jeszcze u nas bota ani hostingu.**', point('Hosting działa 24/7, a o końcu okresu przypomnimy Ci na DM.'), point('Masz już hosting, a tu go nie widać? Napisz w tickecie, dopiszemy go.')].join('\n'));
  b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setCustomId('tk:quick:hosting').setLabel('Kup hosting').setEmoji('🖥️').setStyle(ButtonStyle.Primary)));
  return b;
}

async function clientBotsView(guildId, userId) {
  const recs = ownServers(guild(guildId), userId).sort((a, b) => a.expiresAt - b.expiresAt);
  if (!recs.length) return noBotsView();
  if (recs.length === 1) return botControlView(guildId, recs[0], await serverState(recs[0]));
  return botListView(guildId, recs);
}

function licensesView(guildId, userId) {
  const g = guild(guildId);
  const list = licensesOf(g, userId);
  if (!list.length) {
    return notice([title('Moje licencje', '🔑'), '**Nie masz jeszcze licencji.**', point('Licencję dostajesz razem z kupionym botem.'), point('Masz od nas bota, a licencji nie widać? Napisz w tickecie, dopiszemy ją.')].join('\n'), colors.neutral);
  }
  const b = box();
  text(
    b,
    [
      title('Moje licencje', '🔑'),
      ...list.slice(0, 15).map((l) => {
        const rec = g.hosting.servers[l.serverId];
        return `\`${l.id}\` • **${l.name}**${rec && !rec.deleted ? ` • hosting do ${ts(rec.expiresAt, 'd')}` : ' • bez hostingu'}${l.pending && l.pending.until > Date.now() ? ` • ⏳ czeka na przyjęcie przez <@${l.pending.to}>` : ''}`;
      }),
      '',
      '-# Sprzedajesz bota? Przenieś licencję tutaj. Hosting przechodzi razem z nią, a nowa osoba musi ją przyjąć.',
    ].join('\n'),
  );
  sep(b);
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId('li:pick')
        .setPlaceholder('Wybierz licencję do przeniesienia')
        .addOptions(list.slice(0, 25).map((l) => ({ label: l.name.slice(0, 100), value: l.id, description: l.id, emoji: selectEmoji('🔑') }))),
    ),
  );
  footer(b);
  return b;
}

function licenseTransferView(license) {
  const b = box(colors.warning);
  text(b, [title('Przenieś licencję', '🔑'), row('Licencja', `\`${license.id}\` • ${license.name}`), point('Wybierz nowego właściciela. Dostanie DM i musi przyjąć licencję w ciągu **24 godzin**.'), point('Po przyjęciu **stracisz dostęp** do bota.'), license.package ? point('Bot działa dalej na obecnym tokenie.') : point('Zresetuj potem swój token w [Developer Portal](https://discord.com/developers/applications), żeby nowa osoba nie mogła go użyć.')].join('\n'));
  b.addActionRowComponents((r) => r.setComponents(new UserSelectMenuBuilder().setCustomId(`li:to:${license.id}`).setPlaceholder('Wybierz nowego właściciela')));
  if (license.pending) b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setCustomId(`li:cancel:${license.id}`).setLabel('Anuluj trwające przeniesienie').setEmoji('❌').setStyle(ButtonStyle.Danger)));
  return b;
}

function licenseOfferView(guildId, license, fromId) {
  const rec = guild(guildId).hosting.servers[license.serverId];
  const b = box(colors.gold);
  text(
    b,
    [
      title('Ktoś przekazuje Ci bota', '🔑'),
      '>>> ' + [row('Od', `<@${fromId}>`), row('Bot', license.name), row('Licencja', `\`${license.id}\``), rec && !rec.deleted ? row('Hosting', `**${rec.name}** do ${ts(rec.expiresAt, 'f')}`) : point('Bez hostingu.')].join('\n'),
      '-# Po przyjęciu bot jest Twój. Masz 24 godziny.',
    ].join('\n'),
  );
  b.addActionRowComponents((r) =>
    r.setComponents(
      new ButtonBuilder().setCustomId(`li:accept:${guildId}:${license.id}`).setLabel('Przyjmuję').setEmoji('✅').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`li:reject:${guildId}:${license.id}`).setLabel('Odrzucam').setEmoji('❌').setStyle(ButtonStyle.Danger),
    ),
  );
  footer(b);
  return b;
}

// ─── Obsługa: boty klienta (działa też w DM) ───────────────────────────

const powerAt = new Map();
async function routeBots(i, action, guildId, id) {
  const g = store.guilds[guildId] && guild(guildId);
  const rec = g?.hosting.servers[action === 'pick' ? i.values?.[0] : id];
  if (!rec || rec.deleted) return replyV2(i, fail('Ten serwer już nie istnieje.'));
  // Administrator steruje botami klientów z panelu admina - tylko na tym samym serwerze Discord.
  const admin = i.guildId === guildId && isAdmin(i.member);
  if (rec.userId !== i.user.id && !admin) return replyV2(i, fail('To nie jest Twój bot.'));
  if (action === 'pick') {
    await i.deferUpdate();
    return i.editReply({ components: [botControlView(guildId, rec, await serverState(rec), null, admin)], flags: V2, allowedMentions: { parse: [] } });
  }
  if (action === 'view') {
    await i.deferUpdate();
    return i.editReply({ components: [botControlView(guildId, rec, await serverState(rec), null, admin)], flags: V2, allowedMentions: { parse: [] } });
  }
  if (['token', 'tokensubmit', 'gfx', 'gfxsubmit'].includes(action)) {
    const gfx = action.startsWith('gfx');
    if (!admin) return replyV2(i, fail(`${gfx ? 'Grafiki wgrywa' : 'Token wpisuje'} administracja. Napisz do nas w tickecie.`));
    if (!rec.package) return replyV2(i, fail(gfx ? 'Grafiki wgrasz tak tylko do bota z naszej paczki.' : 'Token tego bota wpisujesz w jego plikach w panelu.'));
    if (rec.suspended) return replyV2(i, fail('Hosting tego bota się skończył. Najpierw go przedłuż.'));
    if (rec.deploy?.status !== 'done') return replyV2(i, fail('Pliki bota nie są jeszcze wgrane. Spróbuj za minutę.'));
    if (gfx) {
      const lists = gfxNames(rec.package);
      if (!lists.emote.size && !lists.banner.size) return replyV2(i, fail(`Paczka \`${rec.package}\` nie ma listy grafik (pola „emotki” i „banery” w pliku .json).`));
      if (!hostingConfig.clientApiKey) return replyV2(i, fail('Brak `clientApiKey` w config.json → hosting. Bez niego nie wgram plików.'));
      return action === 'gfx' ? i.showModal(graphicsModal(guildId, rec)) : onGraphicsSubmit(i, guildId, rec);
    }
    return action === 'token' ? i.showModal(tokenModal(guildId, rec)) : onTokenSubmit(i, guildId, rec);
  }
  if (!['start', 'restart', 'stop'].includes(action)) return;
  if (rec.suspended) return replyV2(i, fail('Hosting tego bota się skończył. Przedłuż go, a bot uruchomi się sam.'));
  if (rec.deploy?.status === 'pending') return replyV2(i, fail('Pliki bota jeszcze się wgrywają. Spróbuj za minutę.'));
  if (!hostingConfig.clientApiKey) return replyV2(i, fail('Sterowanie jest chwilowo niedostępne. Użyj panelu.'));
  const wait = (powerAt.get(rec.id) ?? 0) + 10_000 - Date.now();
  if (wait > 0) return replyV2(i, fail(`Poczekaj jeszcze ${Math.ceil(wait / 1000)} s przed kolejnym kliknięciem.`));
  powerAt.set(rec.id, Date.now());
  await i.deferReply({ flags: V2_EPHEMERAL });
  try {
    await pteroClient(rec, 'POST', '/power', { signal: action });
  } catch (err) {
    console.warn(`Hosting: ${action} serwera ${rec.id}:`, err.message);
    return i.editReply({ components: [fail('Panel nie odpowiada. Spróbuj za chwilę.')], flags: V2 });
  }
  await hostingDelay(2500);
  const done = { start: '▶️ Bot się uruchamia.', restart: '🔄 Bot się restartuje.', stop: '⛔ Bot się zatrzymuje.' }[action];
  return i.editReply({ components: [botControlView(guildId, rec, await serverState(rec), `**${done}** Stan sprawdzisz przyciskiem „Odśwież”.${rec.package && action !== 'stop' ? `\n-# Bot po chwili znów jest wyłączony? ${admin ? 'Kliknij **Wpisz token** i podaj go jeszcze raz.' : 'Napisz do nas w tickecie.'}` : ''}`, admin)], flags: V2, allowedMentions: { parse: [] } });
}

// ─── Obsługa: licencje ─────────────────────────────────────────────────

function acceptModal(guildId, licenseId) {
  return new ModalBuilder()
    .setCustomId(`li:acceptsubmit:${guildId}:${licenseId}`)
    .setTitle('🔑 Przyjęcie bota')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('E-mail do Twojego konta w panelu')
        .setDescription('Na ten adres założymy konto, przez które wejdziesz do plików bota.')
        .setTextInputComponent(new TextInputBuilder().setCustomId('email').setStyle(TextInputStyle.Short).setPlaceholder('np. jan.kowalski@gmail.com').setMaxLength(100)),
    );
}

/** Nowy klient w opisie serwera i nowe konto w panelu (null = konto bez zmian). */
async function changeServerOwner(rec, pteroUserId, discordId) {
  const a = (await ptero('GET', `/servers/${rec.id}`)).attributes;
  const description = String(a.description ?? '').replace(/Discord \d+/, `Discord ${discordId}`);
  await ptero('PATCH', `/servers/${rec.id}/details`, { name: a.name, user: pteroUserId ?? a.user, external_id: a.external_id ?? null, description: description || null });
}

/** Osoby dodane do serwera przez poprzedniego właściciela tracą dostęp. */
async function removeSubusers(rec) {
  if (!hostingConfig.clientApiKey) return;
  try {
    for (const u of (await pteroClient(rec, 'GET', '/users'))?.data ?? []) await pteroClient(rec, 'DELETE', `/users/${u.attributes.uuid}`);
  } catch (err) {
    console.warn(`Hosting: nie usunięto współużytkowników serwera ${rec.id}:`, err.message);
  }
}

const licenseBusy = new Set();
async function acceptLicense(i, guildId, license, email) {
  const g = guild(guildId);
  const from = license.userId;
  const rec = g.hosting.servers[license.serverId];
  const hasServer = rec && !rec.deleted;
  let account = null;
  if (hasServer) {
    if (!hostingReady()) throw userError('Panel jest chwilowo niedostępny. Spróbuj później.');
    // Gotowy bot zostaje na koncie sklepu, zmienia się tylko klient. Zwykły hosting przechodzi na konto nowej osoby.
    if (!(await onShopAccount(rec))) account = await ensurePanelUser(i.user, email);
    await changeServerOwner(rec, account?.user.id ?? null, i.user.id);
    if (account) await removeSubusers(rec);
  }
  updateGuild(guildId, () => {
    license.history = [...(license.history ?? []), { from, to: i.user.id, at: Date.now() }].slice(-20);
    license.userId = i.user.id;
    delete license.pending;
    if (hasServer) Object.assign(rec, { userId: i.user.id, ...(account ? { pteroUserId: account.user.id } : {}) });
  });
  await giveClientRole(i.client, guildId, i.user.id, 'Przeniesiona licencja');
  await sendHostingDm(i.client, from, notice([title('Licencja przekazana', '🔑'), row('Licencja', `\`${license.id}\` • ${license.name}`), row('Nowy właściciel', `<@${i.user.id}>`)].join('\n'), colors.success));
  await hostingLog(i.client, guildId, [`### 🔑 ${x} Licencja przeniesiona`, row('Licencja', `\`${license.id}\` • ${license.name}`), row('Z', `<@${from}>`), row('Na', `<@${i.user.id}>`), hasServer ? recLine(rec) : null].filter(Boolean).join('\n'));
  return { account, rec: hasServer ? rec : null };
}

async function routeLicenses(i, action, a, b) {
  // W panelu na serwerze: li:pick, li:to:<licencja>, li:cancel:<licencja>. W DM: li:accept|reject|acceptsubmit:<serwer>:<licencja>.
  if (['accept', 'reject', 'acceptsubmit'].includes(action)) {
    const license = store.guilds[a] && guild(a).licenses[b];
    if (!license?.pending || license.pending.to !== i.user.id || license.pending.until < Date.now()) return replyV2(i, fail('Ta propozycja jest już nieaktualna.'));
    if (action === 'reject') {
      const from = license.userId;
      updateGuild(a, () => delete license.pending);
      await i.update({ components: [notice([title('Licencja odrzucona', '❌'), 'Nic się nie zmieniło.'].join('\n'), colors.neutral)] });
      return sendHostingDm(i.client, from, notice([title('Licencja nie została przyjęta', '❌'), `<@${i.user.id}> odrzucił/a licencję \`${license.id}\`. Bot dalej jest Twój.`].join('\n'), colors.warning));
    }
    if (action === 'accept') {
      const rec = guild(a).hosting.servers[license.serverId];
      // Konto w panelu jest potrzebne tylko do zwykłego hostingu. Okienko trzeba otworzyć w 3 s, więc wolny panel = pytamy o e-mail.
      const check = async () => !(await onShopAccount(rec)) && !(await findPanelUser(i.user.id));
      const needsEmail = rec && !rec.deleted && !rec.package && hostingReady() && (await Promise.race([check().catch(() => true), new Promise((r) => setTimeout(r, 2000, true).unref())]));
      if (needsEmail) return i.showModal(acceptModal(a, b));
    }
    if (licenseBusy.has(b)) return replyV2(i, fail('Licencja już się przenosi…'));
    licenseBusy.add(b);
    await i.deferReply({ flags: V2_EPHEMERAL });
    try {
      const { account, rec } = await acceptLicense(i, a, license, action === 'acceptsubmit' ? i.fields.getTextInputValue('email').trim() : null);
      const lines = [title('Bot jest Twój', '✅'), row('Licencja', `\`${license.id}\` • ${license.name}`)];
      if (rec && account) lines.push(...credentialLines(rec, account));
      else if (rec) lines.push(row('📅 Hosting do', ts(rec.expiresAt, 'f')), point('Bot działa dalej na obecnym tokenie. Chcesz go zmienić? Napisz do nas w tickecie. Resztę znajdziesz w panelu klienta.'));
      const view = notice(lines.join('\n'), colors.success);
      return i.editReply({ components: [view], flags: V2 });
    } catch (err) {
      if (!err.userFacing) console.error('Licencja (przeniesienie):', err);
      return i.editReply({ components: [fail(err.userFacing ? err.message : 'Nie udało się przenieść bota. Spróbuj za chwilę albo napisz w tickecie.')], flags: V2 });
    } finally {
      licenseBusy.delete(b);
    }
  }
  const license = guild(i.guildId).licenses[action === 'pick' ? i.values?.[0] : a];
  if (!license || license.userId !== i.user.id) return replyV2(i, fail('Nie znaleziono Twojej licencji.'));
  if (action === 'pick') return i.update({ components: [licenseTransferView(license)] });
  if (action === 'cancel') {
    updateGuild(i.guildId, () => delete license.pending);
    return i.update({ components: [ok('Przeniesienie anulowane. Bot dalej jest Twój.')] });
  }
  if (action === 'to') {
    const to = i.values[0];
    if (to === i.user.id) return replyV2(i, fail('To już jest Twoja licencja.'));
    const target = await i.client.users.fetch(to).catch(() => null);
    if (!target || target.bot) return replyV2(i, fail('Wybierz osobę, nie bota.'));
    await i.deferUpdate();
    updateGuild(i.guildId, () => (license.pending = { to, until: Date.now() + DAY }));
    const dm = await sendHostingDm(i.client, to, licenseOfferView(i.guildId, license, i.user.id));
    if (!dm) {
      updateGuild(i.guildId, () => delete license.pending);
      return i.editReply({ components: [fail(`<@${to}> ma zablokowane wiadomości prywatne. Poproś o włączenie DM i spróbuj ponownie.`)], flags: V2, allowedMentions: { parse: [] } });
    }
    return i.editReply({ components: [ok(`Wysłano propozycję do <@${to}>. Bot jest Twój, dopóki jej nie przyjmie.`)], flags: V2, allowedMentions: { parse: [] } });
  }
}

// ─── Vouchery i klucz przenoszenia ─────────────────────────────────────

/** Ochrona przed zgadywaniem kodów: 5 błędnych prób na 10 minut. */
const codeAttempts = new Map();
function codeBlocked(userId) {
  const list = (codeAttempts.get(userId) ?? []).filter((t) => Date.now() - t < 10 * 60_000);
  codeAttempts.set(userId, list);
  return list.length >= 5;
}
const codeMiss = (userId) => codeAttempts.set(userId, [...(codeAttempts.get(userId) ?? []), Date.now()]);
const cleanCode = (v) => String(v ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

function voucherModal(recs) {
  const m = new ModalBuilder().setCustomId('kl:vouchersubmit').setTitle('🎁 Użyj vouchera');
  m.addLabelComponents(new LabelBuilder().setLabel('Kod').setTextInputComponent(new TextInputBuilder().setCustomId('code').setStyle(TextInputStyle.Short).setPlaceholder('np. TB-ABCD-EFGH').setMaxLength(40)));
  m.addLabelComponents(
    new LabelBuilder()
      .setLabel('Do którego bota dodać dni?')
      .setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId('server').setPlaceholder('Wybierz…').addOptions(recs.slice(0, 25).map((r) => ({ label: r.name.slice(0, 100), value: String(r.id), description: `ID ${r.id}` })))),
  );
  return m;
}

async function onVoucherSubmit(i) {
  const g = guild(i.guildId);
  if (codeBlocked(i.user.id)) return replyV2(i, fail('Za dużo błędnych kodów. Spróbuj za 10 minut.'));
  const v = g.vouchers[cleanCode(i.fields.getTextInputValue('code'))];
  if (!v || (v.until && v.until < Date.now()) || v.usedBy.length >= v.max) {
    codeMiss(i.user.id);
    return replyV2(i, fail('Ten kod jest nieprawidłowy, wygasł albo został już wykorzystany.'));
  }
  if (v.usedBy.includes(i.user.id)) return replyV2(i, fail('Ten voucher został już przez Ciebie użyty.'));
  const rec = g.hosting.servers[i.fields.getStringSelectValues('server')[0]];
  if (!rec || rec.deleted || rec.userId !== i.user.id) return replyV2(i, fail('To nie jest Twój serwer.'));
  // Zajmujemy użycie od razu, żeby dwa szybkie kliknięcia nie dodały dni dwa razy.
  updateGuild(i.guildId, () => v.usedBy.push(i.user.id));
  await i.deferReply({ flags: V2_EPHEMERAL });
  try {
    await extendHosting(i.guildId, rec.id, v.days);
  } catch (err) {
    updateGuild(i.guildId, () => (v.usedBy = v.usedBy.filter((id) => id !== i.user.id)));
    console.error('Voucher:', err.message);
    return i.editReply({ components: [fail('Panel nie odpowiada, voucher nie został zużyty. Spróbuj za chwilę.')], flags: V2 });
  }
  await hostingLog(i.client, i.guildId, [`### 🎁 ${x} Voucher użyty (+${v.days} dni)`, recLine(rec), row('Kod', `\`${v.code}\` • ${v.usedBy.length}/${v.max}`)].join('\n'), colors.success);
  return i.editReply({ components: [ok(`Dodano **${v.days} dni** do **${rec.name}**. Hosting działa do ${ts(rec.expiresAt, 'f')}.`)], flags: V2 });
}

const hashKey = (key) => createHash('sha256').update(key).digest('hex');

function moveKeyView(g, userId) {
  const has = g.moveKeys[userId];
  const b = box();
  text(
    b,
    [
      title('Klucz przenoszenia', '🔐'),
      point('Stracisz konto Discord? Z tym kluczem przeniesiesz na nowe konto **boty, hosting, licencje i historię zamówień**.'),
      point('Zapisz klucz poza Discordem. **Kto go ma, może przejąć Twoje boty**, więc nikomu go nie dawaj.'),
      row('Twój klucz', has ? `utworzony ${ts(has.at, 'd')}` : '`brak`'),
    ].join('\n'),
  );
  b.addActionRowComponents((r) =>
    r.setComponents(
      new ButtonBuilder().setCustomId('kl:keynew').setLabel(has ? 'Wygeneruj nowy' : 'Wygeneruj klucz').setEmoji('🔐').setStyle(ButtonStyle.Primary),
      ...(has ? [new ButtonBuilder().setCustomId('kl:keydel').setLabel('Usuń klucz').setEmoji('🚫').setStyle(ButtonStyle.Danger)] : []),
      new ButtonBuilder().setCustomId('kl:keyuse').setLabel('Mam klucz ze starego konta').setEmoji('🔑').setStyle(ButtonStyle.Secondary),
    ),
  );
  return b;
}

/** Przenosi wszystko ze starego konta Discord na nowe. */
async function moveClientData(client, guildId, from, to) {
  const g = guild(guildId);
  const recs = Object.values(g.hosting.servers).filter((r) => r.userId === from);
  // Konto w panelu podpinamy do nowego Discorda (jeśli nowe konto nie ma jeszcze swojego).
  if (recs.length && hostingReady()) {
    const [old, own] = [await findPanelUser(from), await findPanelUser(to)];
    if (old && !own && !old.root_admin) {
      await ptero('PATCH', `/users/${old.id}`, { email: old.email, username: old.username, first_name: old.first_name, last_name: old.last_name, external_id: `discord-${to}` });
    }
    const owner = own ?? (old?.root_admin ? null : old);
    for (const r of recs.filter((x) => !x.deleted)) {
      const account = owner && !(await onShopAccount(r)) ? owner.id : null;
      await changeServerOwner(r, account, to);
      if (account) r.pteroUserId = account;
    }
  }
  const moved = { servers: recs.filter((r) => !r.deleted).length, licenses: 0, orders: salesOf(g).filter((s) => s.userId === from).length };
  updateGuild(guildId, () => {
    for (const r of recs) r.userId = to;
    for (const l of Object.values(g.licenses)) if (l.userId === from) (l.userId = to), (l.history = [...(l.history ?? []), { from, to, at: Date.now(), key: true }].slice(-20)), delete l.pending, moved.licenses++;
    for (const o of Object.values(g.hosting.orders)) if (o.userId === from) o.userId = to;
    for (const t of Object.values(g.tickets)) if (t.userId === from && t.closedAt) t.userId = to;
    for (const s of Object.values(g.sales)) if (s.userId === from) s.userId = to;
    delete g.moveKeys[from];
  });
  await giveClientRole(client, guildId, to, 'Klucz przenoszenia');
  return moved;
}

async function onMoveKeySubmit(i) {
  const g = guild(i.guildId);
  if (codeBlocked(i.user.id)) return replyV2(i, fail('Za dużo błędnych kluczy. Spróbuj za 10 minut.'));
  const hash = hashKey(cleanCode(i.fields.getTextInputValue('key')));
  const from = Object.keys(g.moveKeys).find((id) => g.moveKeys[id].hash === hash);
  if (!from) {
    codeMiss(i.user.id);
    return replyV2(i, fail('Ten klucz jest nieprawidłowy albo został już użyty.'));
  }
  if (from === i.user.id) return replyV2(i, fail('To klucz tego konta. Użyj go dopiero na nowym koncie Discord.'));
  if (licenseBusy.has(hash)) return replyV2(i, fail('Przenoszenie już trwa…'));
  licenseBusy.add(hash);
  await i.deferReply({ flags: V2_EPHEMERAL });
  try {
    const m = await moveClientData(i.client, i.guildId, from, i.user.id);
    await sendHostingDm(i.client, from, notice([title('Dane przeniesione na inne konto', '🔐'), `Twoje boty i licencje w **${brand.name}** przeszły na <@${i.user.id}> po użyciu klucza przenoszenia.`, '-# To nie Ty? Od razu napisz do nas w tickecie.'].join('\n'), colors.warning));
    await hostingLog(i.client, i.guildId, [`### 🔐 ${x} Dane klienta przeniesione`, row('Ze starego konta', `<@${from}> (\`${from}\`)`), row('Na nowe', `<@${i.user.id}> (\`${i.user.id}\`)`), row('Serwery', `${m.servers} • licencje ${m.licenses} • zamówienia ${m.orders}`)].join('\n'), colors.warning);
    return i.editReply({ components: [ok(`Przeniesiono: serwery **${m.servers}**, licencje **${m.licenses}**, zamówienia **${m.orders}**. Klucz przestał działać.`)], flags: V2 });
  } catch (err) {
    console.error('Klucz przenoszenia:', err.message);
    return i.editReply({ components: [fail('Panel nie odpowiada, nic nie zostało przeniesione. Klucz dalej działa, spróbuj za chwilę.')], flags: V2 });
  } finally {
    licenseBusy.delete(hash);
  }
}

const singleInputModal = (customId, titleText, id, label, placeholder, { max = 60, value = null, required = true } = {}) => {
  const input = new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setPlaceholder(placeholder).setMaxLength(max).setRequired(required);
  if (value) input.setValue(value);
  return new ModalBuilder().setCustomId(customId).setTitle(titleText).addLabelComponents(new LabelBuilder().setLabel(label).setTextInputComponent(input));
};

/** Menu w panelu wraca do podpowiedzi po wybraniu opcji. */
const resetPanel = (i, type) => i.message?.edit?.({ components: [panelBuilders[type](guild(i.guildId), logoOf(i.guild, i.client))], flags: V2 })?.catch(() => {});

async function routeClient(i, action) {
  const g = guild(i.guildId);
  if (action === 'bots') {
    await i.deferReply({ flags: V2_EPHEMERAL });
    return i.editReply({ components: [await clientBotsView(i.guildId, i.user.id)], flags: V2, allowedMentions: { parse: [] } });
  }
  if (action === 'menu') {
    const pick = i.values[0];
    if (pick === 'stats') await replyV2(i, clientStatsView(g, i.user.id));
    if (pick === 'history') await replyV2(i, clientHistoryView(g, i.user.id));
    if (pick === 'top') await replyV2(i, clientTopView(g, i.user.id));
    if (pick === 'licenses') await replyV2(i, licensesView(i.guildId, i.user.id));
    if (pick === 'move') await replyV2(i, moveKeyView(g, i.user.id));
    if (pick === 'bots') await routeClient(i, 'bots');
    if (pick === 'voucher') {
      const recs = ownServers(g, i.user.id);
      if (recs.length) await i.showModal(voucherModal(recs));
      else await replyV2(i, fail('Voucher dodaje dni do hostingu, a nie masz jeszcze u nas serwera.'));
    }
    return resetPanel(i, 'klient');
  }
  if (action === 'vouchersubmit') return onVoucherSubmit(i);
  if (action === 'keynew') {
    const key = `TBK-${randomCode(6)}`;
    updateGuild(i.guildId, (gg) => (gg.moveKeys[i.user.id] = { hash: hashKey(key), at: Date.now() }));
    return i.update({ components: [notice([title('Twój klucz przenoszenia', '🔐'), codeBlock(key), point('Zapisz go **teraz**, poza Discordem. Drugi raz go nie pokażemy.'), point('Poprzedni klucz przestał działać.')].join('\n'), colors.success)] });
  }
  if (action === 'keydel') {
    updateGuild(i.guildId, (gg) => delete gg.moveKeys[i.user.id]);
    return i.update({ components: [ok('Klucz usunięty.')] });
  }
  if (action === 'keyuse') return i.showModal(singleInputModal('kl:keysubmit', '🔐 Klucz ze starego konta', 'key', 'Klucz', 'TBK-…'));
  if (action === 'keysubmit') return onMoveKeySubmit(i);
}

async function routePackages(i, action, id, page) {
  const g = guild(i.guildId);
  const gone = () => fail('Tego bota nie ma już w ofercie.');
  const family = (key) => offerEntries(g).find((e) => e.items && e.id === `f:${key}`);
  const view = (p) => packageView(p, Boolean(p.family && family(p.family)));
  if (action === 'show') {
    const entry = offerEntries(g).find((e) => e.items && e.id === i.values[0]);
    const p = entry ? null : packageOf(g, i.values[0]);
    await replyV2(i, entry ? familyView(entry) : p && !p.hidden ? view(p) : gone());
    return resetPanel(i, 'boty');
  }
  if (action === 'kinds') {
    const entry = family(id);
    return i.update({ components: [entry ? familyView(entry) : gone()] });
  }
  if (action === 'kind') [action, id] = ['info', i.values[0]];
  // Przycisk w tickecie: administracja wysyła listę na kanał (klient dostaje ping), klient widzi ją tylko u siebie.
  if (action === 'prept') {
    const ticket = g.tickets[i.channelId];
    const p = ticketPackage(g, ticket);
    if (!p) return replyV2(i, fail('Ten przycisk działa tylko w tickecie z zamówieniem bota.'));
    const staff = isStaff(i.member, g.settings) && i.user.id !== ticket.userId;
    return i.reply({ ...packagePrepare(p, staff ? ticket.userId : null), flags: staff ? V2 : V2_EPHEMERAL });
  }
  if (['all', 'mod', 'info', 'prep', 'buy'].includes(action)) {
    const p = packageOf(g, id);
    if (!p || p.hidden) return replyV2(i, gone());
    if (action === 'info') return i.update({ components: [view(p)] });
    if (action === 'mod') return i.update({ components: [packageFeaturesView(p, featureLayout(p).at[Number(i.values[0])])] });
    if (action === 'all') return i.update({ components: [packageFeaturesView(p, page)] });
    if (action === 'prep') return p.prepare?.length ? i.reply({ ...packagePrepare(p), flags: V2_EPHEMERAL }) : replyV2(i, fail('Listę dostaniesz na tickecie.'));
    return onTicketSelect(i, 'bot', p.customOnly ? {} : { desc: `${p.name} (${priceLabel(p)})\nCo jeszcze dodać: `, budget: p.price ? String(plnNumber(p.price)) : null });
  }
}

// ─── Panel admina ──────────────────────────────────────────────────────

const isAdmin = (member) => Boolean(member?.permissions?.has(PermissionFlagsBits.Administrator));
const adminOptions = [
  ['gen', 'Wygeneruj bota klientowi', '🤖', 'Serwer z plikami paczki i licencja'],
  ['servers', 'Serwery klientów', '🖥️', 'Lista, terminy, tokeny i sterowanie'],
  ['prices', 'Ceny i widoczność botów', '💰', 'To, co widać na panelu botów'],
  ['vouchers', 'Vouchery', '🎁', 'Kody na darmowe dni hostingu'],
  ['sales', 'Sprzedaż', '📈', 'Ten miesiąc, poprzedni i razem'],
  ['files', 'Pliki paczek', '📦', 'Sprawdź, wgraj ponownie, zaktualizuj'],
  ['license', 'Dopisz licencję', '🔑', 'Dla klienta, który kupił bota wcześniej'],
  ['verify', 'Boty weryfikacji', '🔐', 'Lista botów i wyłącznik'],
];

function adminPanel(g, logo) {
  const b = box(colors.gold);
  header(b, [title('Panel admina', '🛡️'), '>>> ' + [point('**Wygeneruj bota:** wybierasz klienta, paczkę i okres, a serwer z plikami staje na Twoim koncie w panelu. Klient nie ma do niego wglądu.'), point('Ceny, vouchery, sprzedaż i pliki paczek też są tutaj.')].join('\n'), '-# Działa tylko dla administratorów serwera.'].join('\n'), logo);
  banner(b, bannerUrl(g, 'admin'));
  sep(b);
  b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setCustomId('am:gen').setLabel('Wygeneruj bota').setEmoji('🤖').setStyle(ButtonStyle.Success)));
  b.addActionRowComponents((r) =>
    r.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId('am:menu')
        .setPlaceholder('Inne opcje')
        .addOptions(adminOptions.slice(1).map(([value, label, emoji, description]) => ({ label, value, description, emoji: selectEmoji(emoji) }))),
    ),
  );
  sep(b);
  footer(b);
  return b;
}

// Szkic generowanego bota (admin → wybory z menu), ważny 15 minut.
const adminDrafts = new Map();
const TRIAL_DAYS = 3;
const draftOf = (i) => {
  const key = `${i.guildId}:${i.user.id}`;
  const d = adminDrafts.get(key);
  if (d && Date.now() - d.at < 15 * 60_000) return d;
  const fresh = { at: Date.now(), userId: null, target: null, plan: null };
  adminDrafts.set(key, fresh);
  return fresh;
};
const draftPlans = () => [...hostingPlans.map(([name, price, id, days]) => ({ id, days, label: `${name} (${days} dni) - ${price}` })), { id: 'test', days: TRIAL_DAYS, label: `Test (${TRIAL_DAYS} dni)` }];
/** Co postawić: paczka albo pusty serwer danego języka. */
function draftTargets(g) {
  return [
    ...packagesOf(g).filter((p) => p.ready).map((p) => ({ id: `p:${p.id}`, label: p.name, emoji: p.emoji, description: `Paczka z plikami • ${priceLabel(p)}` })),
    ...Object.entries(hostingLanguages).filter(([, l]) => !l.manualOnly).map(([id, l]) => ({ id: `l:${id}`, label: `Pusty serwer: ${l.label}`, emoji: l.emoji, description: 'Sam hosting na koncie klienta, dane idą na DM' })),
  ].slice(0, 25);
}

function draftView(g, d) {
  const targets = draftTargets(g);
  const plans = draftPlans();
  const t = targets.find((o) => o.id === d.target);
  const p = plans.find((o) => o.id === d.plan);
  const b = box(colors.gold);
  const notReady = packagesOf(g).filter((k) => !k.customOnly && !k.onOrder && !k.ready).map((k) => `\`${k.id}.zip\``);
  text(
    b,
    [
      title('Generowanie bota', '🤖'),
      row('1. Klient', d.userId ? `<@${d.userId}>` : '`wybierz`'),
      row('2. Bot', t ? `${t.emoji} ${t.label}` : '`wybierz`'),
      row('3. Okres', p ? p.label : '`wybierz`'),
      t ? `-# ${t.id.startsWith('p:') ? 'Serwer stanie na Twoim koncie w panelu. Klient nie dostanie wiadomości.' : 'Zwykły hosting: konto i dane do panelu dostanie klient.'}` : null,
      notReady.length ? `-# ⚠️ Brak plików w folderze paczki: ${notReady.join(', ')}` : null,
    ]
      .filter(Boolean)
      .join('\n'),
  );
  const user = new UserSelectMenuBuilder().setCustomId('am:duser').setPlaceholder('Klient');
  if (d.userId) user.setDefaultUsers(d.userId);
  b.addActionRowComponents((r) => r.setComponents(user));
  b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('am:dtarget').setPlaceholder('Bot').addOptions(targets.map((o) => ({ label: o.label.slice(0, 100), value: o.id, description: o.description.slice(0, 100), emoji: selectEmoji(o.emoji), default: o.id === d.target })))));
  b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('am:dplan').setPlaceholder('Okres hostingu').addOptions(plans.map((o) => ({ label: o.label, value: o.id, default: o.id === d.plan })))));
  b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setCustomId('am:dnext').setLabel('Dalej').setEmoji('➡️').setStyle(ButtonStyle.Success).setDisabled(!(d.userId && t && p))));
  return b;
}

/** E-mail jest potrzebny tylko do zwykłego hostingu (konto klienta w panelu). */
function draftModal(target) {
  const input = (id, label, description, placeholder, max) =>
    new LabelBuilder().setLabel(label).setDescription(description).setTextInputComponent(new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder(placeholder).setMaxLength(max));
  const m = new ModalBuilder().setCustomId('am:dsubmit').setTitle('🤖 Wygeneruj bota');
  if (!target?.startsWith('p:')) m.addLabelComponents(input('email', 'E-mail klienta (login do panelu)', 'Zostaw puste, jeśli klient ma już u nas konto w panelu.', 'np. jan.kowalski@gmail.com', 100));
  return m.addLabelComponents(input('name', 'Nazwa serwera', 'Zostaw puste, a bot nazwie go sam.', 'np. Exchange Janka', 40));
}

const generating = new Set();
async function onGenerateSubmit(i) {
  const g = guild(i.guildId);
  const key = `${i.guildId}:${i.user.id}`;
  const d = adminDrafts.get(key);
  const target = draftTargets(g).find((o) => o.id === d?.target);
  const plan = draftPlans().find((o) => o.id === d?.plan);
  if (!d?.userId || !target || !plan) return replyV2(i, fail('Wybory wygasły. Kliknij **Wygeneruj bota** jeszcze raz.'));
  if (!hostingReady()) return replyV2(i, fail('Brak konfiguracji panelu (config.json → hosting).'));
  if (generating.has(key)) return replyV2(i, fail('Poprzedni bot jeszcze się tworzy.'));
  generating.add(key);
  await i.deferReply({ flags: V2_EPHEMERAL });
  const show = (container) => i.editReply({ components: [container], flags: V2, allowedMentions: { parse: [] } }).catch(() => {});
  try {
    await show(notice([title('Tworzę serwer', '⏳'), row('Klient', `<@${d.userId}>`), row('Bot', `${target.emoji} ${target.label}`)].join('\n'), colors.warning));
    const [kind, id] = target.id.split(':');
    const res = await createClientBot(i.client, i.guildId, {
      userId: d.userId,
      packageId: kind === 'p' ? id : null,
      lang: kind === 'l' ? id : 'nodejs',
      days: plan.days,
      plan: plan.id === 'test' ? null : plan.id,
      email: kind === 'l' ? i.fields.getTextInputValue('email')?.trim() || null : null,
      name: i.fields.getTextInputValue('name')?.trim() || null,
      adminId: i.user.id,
      key: `a${d.at.toString(36)}${i.user.id.slice(-4)}`,
    });
    adminDrafts.delete(key);
    let files = null;
    if (res.pkg) {
      await show(notice([title('Wgrywam pliki bota', '⏳'), recLine(res.rec), '-# Panel instaluje serwer. Zwykle trwa to do minuty, możesz zamknąć tę wiadomość.'].join('\n'), colors.warning));
      files = await deployPackage(i.client, i.guildId, res.rec);
    }
    const lines = [
      title(files === false ? 'Serwer jest, pliki jeszcze nie' : 'Gotowe', files === false ? '⚠️' : '✅'),
      recLine(res.rec),
      res.licenseId ? row('Licencja', `\`${res.licenseId}\``) : null,
      files === false ? row('Pliki', res.rec.deploy.status === 'pending' ? `bot spróbuje ponownie sam (\`${res.rec.deploy.error}\`)` : `błąd: \`${res.rec.deploy.error}\``) : null,
      res.pkg ? row('Konto w panelu', `\`${res.account.user.email}\``) : row('DM', res.dmOk ? 'klient dostał dane do panelu' : '**zablokowane** - przekaż dane sam:'),
      ...(res.pkg || res.dmOk ? [] : credentialLines(res.rec, res.account)),
      files ? point('Zostało wpisać token bota. Zrobisz to przyciskiem poniżej.') : null,
    ];
    const view = notice(lines.filter(Boolean).join('\n'), files === false || res.dmOk === false ? colors.warning : colors.success);
    if (res.pkg) view.addActionRowComponents((r) => r.setComponents(...(files ? [tokenButton(i.guildId, res.rec)] : []), panelLinkButton(res.rec)));
    return show(view);
  } catch (err) {
    if (!err.userFacing) console.error('Generowanie bota:', err);
    return show(fail(err.userFacing ? err.message : describeError(err)));
  } finally {
    generating.delete(key);
  }
}

function pricesView(g) {
  const b = box(colors.gold);
  const list = packagesOf(g);
  text(b, [title('Ceny i widoczność', '💰'), ...list.map((p) => row(`${p.emoji} ${p.name}`, `\`${priceLabel(p)}\`${p.hidden ? ' • 🚫 ukryty' : ''}`))].join('\n'));
  b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('am:price').setPlaceholder('Zmień cenę').addOptions(list.slice(0, 25).map((p) => ({ label: p.name, value: p.id, emoji: selectEmoji(p.emoji) })))));
  b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('am:hide').setPlaceholder('Pokaż albo ukryj na panelu').addOptions(list.slice(0, 25).map((p) => ({ label: `${p.hidden ? 'Pokaż' : 'Ukryj'}: ${p.name}`.slice(0, 100), value: p.id, emoji: selectEmoji(p.emoji) })))));
  return b;
}

function vouchersView(g) {
  const b = box(colors.gold);
  const list = Object.values(g.vouchers).sort((a, c) => c.at - a.at);
  const state = (v) => (v.usedBy.length >= v.max ? 'wykorzystany' : v.until && v.until < Date.now() ? 'wygasł' : `użyto ${v.usedBy.length}/${v.max}`);
  text(b, [title('Vouchery', '🎁'), list.slice(0, 20).map((v) => `\`${v.code}\` • **+${v.days} dni** • ${state(v)}${v.until ? ` • do ${ts(v.until, 'd')}` : ''}`).join('\n') || 'Nie ma jeszcze żadnego vouchera.'].join('\n'));
  b.addActionRowComponents((r) => r.setComponents(new ButtonBuilder().setCustomId('am:vnew').setLabel('Nowy voucher').setEmoji('🎁').setStyle(ButtonStyle.Success)));
  if (list.length) b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('am:vdel').setPlaceholder('Usuń voucher').addOptions(list.slice(0, 25).map((v) => ({ label: v.code, value: v.code, description: `+${v.days} dni, ${state(v)}` })))));
  return b;
}

const voucherNewModal = () => {
  const field = (id, label, placeholder, required, description) => {
    const l = new LabelBuilder().setLabel(label).setTextInputComponent(new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setPlaceholder(placeholder).setRequired(required).setMaxLength(30));
    return description ? l.setDescription(description) : l;
  };
  return new ModalBuilder().setCustomId('am:vsubmit').setTitle('🎁 Nowy voucher').addLabelComponents(field('days', 'Ile dni hostingu', 'np. 7', true), field('max', 'Ile osób może go użyć', 'np. 1', true), field('valid', 'Ile dni kod jest ważny', 'np. 14', false, 'Puste = bez terminu.'), field('code', 'Własny kod', 'np. SWIETA2026', false, 'Puste = bot wylosuje.'));
};

function onVoucherCreate(i) {
  const num = (id, max) => {
    const n = Number(i.fields.getTextInputValue(id)?.trim());
    return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
  };
  const days = num('days', 3650);
  const max = num('max', 1000);
  const validRaw = i.fields.getTextInputValue('valid')?.trim();
  const valid = validRaw ? num('valid', 3650) : null;
  if (!days || !max || (validRaw && !valid)) return replyV2(i, fail('Wpisz same liczby: dni od 1 do 3650, osoby od 1 do 1000.'));
  const g = guild(i.guildId);
  const code = cleanCode(i.fields.getTextInputValue('code')) || `TB-${randomCode()}`;
  if (code.length < 5) return replyV2(i, fail('Własny kod musi mieć co najmniej 5 znaków, inaczej łatwo go zgadnąć.'));
  if (g.vouchers[code]) return replyV2(i, fail('Taki kod już istnieje.'));
  updateGuild(i.guildId, (gg) => (gg.vouchers[code] = { code, days, max, usedBy: [], at: Date.now(), until: valid ? Date.now() + valid * DAY : null, by: i.user.id }));
  return replyV2(i, notice([title('Voucher gotowy', '🎁'), codeBlock(code), row('Daje', `+${days} dni hostingu`), row('Dla', `${max} os.`), valid ? row('Ważny do', ts(Date.now() + valid * DAY, 'f')) : null, point('Klient używa go w panelu klienta: **Użyj vouchera**.')].filter(Boolean).join('\n'), colors.success));
}

function salesView(g) {
  const all = salesOf(g);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const sum = (list) => `\`${plnFormat(list.reduce((a, s) => a + s.price, 0))}\` • zamówień: ${list.length}`;
  const products = new Map();
  for (const s of all) products.set(s.product, (products.get(s.product) ?? 0) + 1);
  const servers = Object.values(g.hosting.servers).filter((r) => !r.deleted);
  return notice(
    [
      title('Sprzedaż', '📈'),
      '>>> ' + [row('Ten miesiąc', sum(all.filter((s) => s.at >= start))), row('Poprzedni miesiąc', sum(all.filter((s) => s.at >= prev && s.at < start))), row('Razem', sum(all)), row('Serwery klientów', `działa ${servers.filter((r) => !r.suspended).length} • zablokowane ${servers.filter((r) => r.suspended).length}`), row('Kończą się w 7 dni', `\`${servers.filter((r) => !r.suspended && r.expiresAt - Date.now() < 7 * DAY).length}\``)].join('\n'),
      products.size ? `### 🏆 ${x} Najczęściej kupowane\n${[...products].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([p, n]) => `**${String(p).replace(/[*`\n]/g, '')}** • ${n}`).join('\n')}` : null,
      '-# Liczone ze zrealizowanych ticketów, zakupów krypto i legit checków.',
    ].filter(Boolean).join('\n'),
    colors.gold,
  );
}

// ─── Licencja dopisana ręcznie (boty sprzedane przed panelem admina) ───

function licenseGrantView() {
  const b = box(colors.gold);
  text(b, [title('Dopisz licencję', '🔑'), point('Wybierz klienta, który ma już od nas bota.')].join('\n'));
  b.addActionRowComponents((r) => r.setComponents(new UserSelectMenuBuilder().setCustomId('am:luser').setPlaceholder('Klient')));
  return b;
}

/** Serwery klienta, które nie mają jeszcze licencji. */
const unlicensedServers = (g, userId) => ownServers(g, userId).filter((r) => !r.license || !g.licenses[r.license]);

function licenseGrantModal(g, userId) {
  const servers = unlicensedServers(g, userId).slice(0, 24);
  return new ModalBuilder()
    .setCustomId(`am:lsubmit:${userId}`)
    .setTitle('🔑 Dopisz licencję')
    .addLabelComponents(
      new LabelBuilder().setLabel('Nazwa bota').setTextInputComponent(new TextInputBuilder().setCustomId('name').setStyle(TextInputStyle.Short).setPlaceholder('np. Bot Exchange').setMaxLength(60)),
      new LabelBuilder()
        .setLabel('Hosting klienta')
        .setDescription('Przy przeniesieniu licencji serwer przejdzie razem z nią.')
        .setStringSelectMenuComponent(
          new StringSelectMenuBuilder()
            .setCustomId('server')
            .setPlaceholder('Wybierz…')
            .addOptions([...servers.map((r) => ({ label: r.name.slice(0, 100), value: String(r.id), description: `ID ${r.id}` })), { label: 'Bez hostingu u nas', value: 'none' }]),
        ),
    );
}

async function onLicenseGrant(i, userId) {
  const g = guild(i.guildId);
  const name = i.fields.getTextInputValue('name').replace(/[`*\n]/g, '').trim();
  if (!name) return replyV2(i, fail('Wpisz nazwę bota.'));
  const pick = i.fields.getStringSelectValues('server')[0];
  const rec = pick === 'none' ? null : unlicensedServers(g, userId).find((r) => String(r.id) === pick);
  if (pick !== 'none' && !rec) return replyV2(i, fail('Ten serwer ma już licencję albo nie należy do tego klienta.'));
  await i.deferReply({ flags: V2_EPHEMERAL });
  const id = newLicenseId(g);
  updateGuild(i.guildId, (gg) => {
    gg.licenses[id] = { id, userId, package: null, name, serverId: rec?.id ?? null, createdAt: Date.now(), history: [] };
    if (rec) rec.license = id;
  });
  await hostingLog(i.client, i.guildId, [`### 🔑 ${x} Licencja dopisana`, row('Klient', `<@${userId}>`), row('Licencja', `\`${id}\` • ${name}`), rec ? recLine(rec) : null, row('Dodał', `<@${i.user.id}>`)].filter(Boolean).join('\n'));
  return i.editReply({ components: [ok(`Licencja \`${id}\` dopisana dla <@${userId}>. Klient widzi ją w panelu klienta: **Moje licencje**.`)], flags: V2, allowedMentions: { parse: [] } });
}

const outdatedBots = (g, id) => {
  const version = packageCatalog()[id]?.version ?? null;
  return Object.values(g.hosting.servers).filter((r) => r.package === id && !r.deleted && !r.suspended && r.deploy?.status === 'done' && version && r.deploy.version !== version);
};

function filesView(g) {
  const b = box(colors.gold);
  const list = packagesOf(g).filter((p) => !p.customOnly && !p.onOrder);
  const failed = Object.values(g.hosting.servers).filter((r) => !r.deleted && r.deploy?.status === 'error');
  text(
    b,
    [
      title('Pliki paczek', '📦'),
      ...list.map((p) => {
        const problem = packageProblem(p.id);
        const old = outdatedBots(g, p.id).length;
        return row(`${p.emoji} ${p.name}`, `${problem ? `❌ ${problem}` : `✅ gotowa${p.version ? ` • wersja ${p.version}` : ''}`}${old ? ` • do aktualizacji: **${old}**` : ''}`);
      }),
      hostingConfig.clientApiKey ? null : '⚠️ Brak `clientApiKey` w config.json: bot nie wgra plików do serwerów.',
      '-# Aktualizacja podmienia pliki bota u klientów i go restartuje. Token, ustawienia i baza klienta zostają, ale ręczne zmiany w `index.js` przepadną.',
    ].filter(Boolean).join('\n'),
  );
  const updatable = list.filter((p) => !packageProblem(p.id) && outdatedBots(g, p.id).length);
  if (updatable.length) b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('am:update').setPlaceholder('Zaktualizuj boty klientów').addOptions(updatable.slice(0, 25).map((p) => ({ label: `${p.name}: ${outdatedBots(g, p.id).length}`, value: p.id, emoji: selectEmoji(p.emoji) })))));
  if (failed.length) b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('am:retry').setPlaceholder('Wgraj pliki ponownie').addOptions(failed.slice(0, 25).map((s) => ({ label: s.name.slice(0, 100), value: String(s.id), description: String(s.deploy.error ?? '').slice(0, 100) || 'błąd' })))));
  return b;
}

/** Nowa wersja paczki u klientów, po kolei. Token i baza zostają (paczka nie zawiera config.json ani data/). */
async function updateClientBots(client, guildId, packageId) {
  const g = guild(guildId);
  const problem = packageProblem(packageId);
  if (problem) throw userError(`Paczka: ${problem}`);
  const version = packageCatalog()[packageId].version;
  const result = { done: 0, failed: [] };
  for (const rec of outdatedBots(g, packageId)) {
    try {
      const info = await serverState(rec);
      await uploadPackage(rec, packageId);
      updateGuild(guildId, () => (rec.deploy = { status: 'done', at: Date.now(), version }));
      if (['running', 'starting'].includes(info?.state)) await pteroClient(rec, 'POST', '/power', { signal: 'restart' });
      result.done++;
    } catch (err) {
      console.error(`Aktualizacja bota ${rec.id}:`, err.message);
      result.failed.push(rec);
    }
  }
  return result;
}

/** Lista serwerów z wyborem: sterowanie, token i link do panelu. */
function adminServersView(guildId) {
  const recs = Object.values(hostingServers(guildId)).filter((r) => !r.deleted).sort((a, b) => a.expiresAt - b.expiresAt);
  const b = hostingListView(recs, 'Serwery klientów');
  if (recs.length) {
    b.addActionRowComponents((r) =>
      r.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`bt:pick:${guildId}`)
          .setPlaceholder('Zarządzaj serwerem')
          .addOptions(recs.slice(0, 25).map((s) => ({ label: s.name.slice(0, 100), value: String(s.id), description: `ID ${s.id}`, emoji: selectEmoji('🖥️') }))),
      ),
    );
  }
  return b;
}

async function routeAdmin(i, action, id) {
  if (!isAdmin(i.member)) return replyV2(i, fail('Ten panel jest tylko dla administratorów serwera.'));
  const g = guild(i.guildId);
  if (action === 'gen') {
    adminDrafts.delete(`${i.guildId}:${i.user.id}`);
    if (!hostingReady()) return replyV2(i, fail('Brak konfiguracji panelu (config.json → hosting).'));
    return replyV2(i, draftView(g, draftOf(i)));
  }
  if (action === 'menu') {
    const pick = i.values[0];
    if (pick === 'servers') await replyV2(i, adminServersView(i.guildId));
    if (pick === 'prices') await replyV2(i, pricesView(g));
    if (pick === 'vouchers') await replyV2(i, vouchersView(g));
    if (pick === 'sales') await replyV2(i, salesView(g));
    if (pick === 'files') await replyV2(i, filesView(g));
    if (pick === 'license') await replyV2(i, licenseGrantView());
    if (pick === 'verify') await replyV2(i, verifyAdminView(i.guildId));
    return resetPanel(i, 'admin');
  }
  if (['duser', 'dtarget', 'dplan'].includes(action)) {
    const d = draftOf(i);
    d.at = Date.now();
    if (action === 'duser') {
      if (i.users?.first?.()?.bot) return replyV2(i, fail('Wybierz osobę, nie bota.'));
      d.userId = i.values[0] ?? null;
    }
    if (action === 'dtarget') d.target = i.values[0];
    if (action === 'dplan') d.plan = i.values[0];
    return i.update({ components: [draftView(g, d)], allowedMentions: { parse: [] } });
  }
  if (action === 'luser') {
    if (i.users?.first?.()?.bot) return replyV2(i, fail('Wybierz osobę, nie bota.'));
    return i.showModal(licenseGrantModal(g, i.values[0]));
  }
  if (action === 'lsubmit') return onLicenseGrant(i, id);
  if (action === 'dnext') return i.showModal(draftModal(draftOf(i).target));
  if (action === 'dsubmit') return onGenerateSubmit(i);
  if (action === 'price') {
    const p = packageOf(g, i.values[0]);
    return p && i.showModal(singleInputModal(`am:pricesubmit:${p.id}`, '💰 Cena bota', 'price', `Cena: ${p.name}`.slice(0, 45), 'np. 50 zł (puste = cena w tickecie)', { max: 30, value: p.price, required: false }));
  }
  if (action === 'pricesubmit' || action === 'hide') {
    const pid = action === 'hide' ? i.values[0] : id;
    if (!packageCatalog()[pid]) return replyV2(i, fail('Nie ma takiej paczki.'));
    let price = null;
    if (action === 'pricesubmit') {
      price = i.fields.getTextInputValue('price')?.replace(/[`*\n]/g, '').trim() || null;
      if (price && /^\d+([.,]\d{1,2})?$/.test(price)) price += ' zł';
    }
    updateGuild(i.guildId, (gg) => {
      const own = ((gg.settings.packages ??= {})[pid] ??= {});
      if (action === 'hide') own.hidden = !own.hidden;
      else own.price = price;
    });
    if (i.isFromMessage?.() === false) await replyV2(i, pricesView(g));
    else await i.update({ components: [pricesView(g)] });
    return refreshPanel(i.client, i.guildId, 'boty');
  }
  if (action === 'vnew') return i.showModal(voucherNewModal());
  if (action === 'vsubmit') return onVoucherCreate(i);
  if (action === 'vdel') {
    updateGuild(i.guildId, (gg) => delete gg.vouchers[i.values[0]]);
    return i.update({ components: [vouchersView(g)] });
  }
  if (action === 'vfstop') {
    const bot = verifyHere(i.guildId).find((o) => o.id === i.values[0]);
    if (!bot) return replyV2(i, fail('Tego bota już nie ma.'));
    bot.suspended = !bot.suspended;
    if (bot.suspended && verifyPulls.has(bot.id)) verifyPulls.get(bot.id).stop = true;
    saveVerify(bot);
    return i.update({ components: [verifyAdminView(i.guildId)], allowedMentions: { parse: [] } });
  }
  if (action === 'retry') {
    const rec = g.hosting.servers[i.values[0]];
    if (!rec || rec.deploy?.status !== 'error') return replyV2(i, fail('Ten serwer nie wymaga już wgrywania.'));
    await i.deferReply({ flags: V2_EPHEMERAL });
    updateGuild(i.guildId, () => (rec.deploy = { status: 'pending', attempts: 0 }));
    const done = await deployPackage(i.client, i.guildId, rec);
    return i.editReply({ components: [done ? ok(`Pliki wgrane: **${rec.name}**. Token wpiszesz w **Serwery klientów**.`) : fail(`Nadal błąd: \`${rec.deploy.error}\``)], flags: V2 });
  }
  if (action === 'update') {
    await i.deferReply({ flags: V2_EPHEMERAL });
    try {
      const r = await updateClientBots(i.client, i.guildId, i.values[0]);
      return i.editReply({ components: [notice([title('Aktualizacja botów', '📦'), row('Zaktualizowane', `**${r.done}**`), r.failed.length ? row('Nieudane', r.failed.map((s) => `\`#${s.id}\` ${s.name}`).join(', ').slice(0, 900)) : null].filter(Boolean).join('\n'), r.failed.length ? colors.warning : colors.success)], flags: V2 });
    } catch (err) {
      return i.editReply({ components: [fail(err.userFacing ? err.message : describeError(err))], flags: V2 });
    }
  }
}

// ═══ BOTY WERYFIKACJI (/panel typ:weryfikacje) ════════════════════════
// Każdy właściciel serwera zakłada tu własną weryfikację przez Discorda. Osoby logują się na stronie, dostają rolę,
// a po utracie serwera właściciel dodaje je do nowego (Pull) - tylko te, które się na to zgodziły.
// Strona działa w tym samym procesie co bot, za nginx z https (instalacja: narzedzia/weryfikacja-https.sh, opis w README).
//
// Zabezpieczenia:
// - tokeny i klucze są szyfrowane (AES-256-GCM), a klucz leży poza folderem data/ (klucz-weryfikacji.json),
// - adresy IP są zaszyfrowane i widzi je tylko właściciel bota, a do porównań służy skrót (HMAC) osobny dla każdego bota,
// - link do kopiowania prowadzi prosto do autoryzacji Discorda, a jego kod działa raz i tylko z Client Secret bota,
// - cofanie autoryzacji chronione podpisanym i jednorazowym `state` oraz ciasteczkiem (__Host-, HttpOnly, SameSite),
// - strona odpowiada tylko nginxowi, który zna klucz z config.json, i ma limity zapytań,
// - Pull idzie tylko na serwer, na którym właściciel jest administratorem, najwyżej na 3 różne serwery w tygodniu,
// - bot nigdy nie pokazuje tokenów i nie da się ich pobrać z panelu.

const verifyRules = { botsPerUser: 3, targetsPerWeek: 3, events: 500, stateMinutes: 10, pullsAtOnce: 3, perPage: 10, bots: 500 };
let verifyConfig = {};
/** Wspólny bot („nasz bot”): { appId, userId } po sprawdzeniu tokena z config.json albo null. */
let verifyShared = null;
let verifyKeys = null;
let verifyKeyFile = join(dirname(fileURLToPath(import.meta.url)), 'klucz-weryfikacji.json');
const VERIFY_FOLDER = 'weryfikacja';
const verifyBots = new Map();
const verifyDirty = new Set();
let verifyTimer = null;

const verifySite = () => String(verifyConfig.adres ?? '').trim().replace(/\/+$/, '');
const verifyRedirect = () => `${verifySite()}/oauth/callback`;
/** Link, który właściciel kopiuje: od razu autoryzacja Discorda. `state` mówi, do którego bota wraca osoba. */
const verifyLink = (bot) => `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: verifyApp(bot).appId ?? '0', response_type: 'code', redirect_uri: verifyRedirect(), scope: 'identify guilds.join', state: bot.id })}`;
/** Strona z informacjami i cofaniem autoryzacji. */
const verifyInfoLink = (bot) => `${verifySite()}/w/${bot.id}`;
const verifyPrivacy = () => `${verifySite()}/prywatnosc`;
/** Czego brakuje w config.json → weryfikacja (null = strona może działać). */
function verifyProblem() {
  if (!verifySite()) return 'brak `adres` w config.json → weryfikacja';
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(verifySite())) return '`adres` musi zaczynać się od https:// i być samą domeną, np. https://weryfikacja.tanieboty.xyz';
  if (String(verifyConfig.kluczProxy ?? '').length < 24) return 'brak `kluczProxy` w config.json → weryfikacja (podaje go skrypt weryfikacja-https.sh)';
  return null;
}

// ─── Szyfrowanie ───────────────────────────────────────────────────────

/** Klucze: tokeny, skróty IP, podpis logowania. Pierwszy start tworzy plik z losowym sekretem. */
function verifySecrets() {
  if (verifyKeys) return verifyKeys;
  let secret;
  if (existsSync(verifyKeyFile)) {
    secret = Buffer.from(String(readJsonObject(verifyKeyFile).klucz ?? ''), 'base64');
    if (secret.length !== 32) throw new Error('klucz-weryfikacji.json ma złą zawartość. Przywróć go z kopii, inaczej zapisane tokeny będą nieczytelne');
  } else {
    secret = randomBytes(32);
    writeFileSync(verifyKeyFile, `${JSON.stringify({ uwaga: 'Nie wysyłaj nikomu i zrób kopię. Bez tego pliku zapisane weryfikacje są nieczytelne.', klucz: secret.toString('base64') }, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
    if (verifyBots.size) console.warn('⚠️ Weryfikacja: nie było pliku klucz-weryfikacji.json, więc powstał nowy klucz. Wcześniejsze tokeny są nieczytelne, a osoby muszą zweryfikować się ponownie.');
  }
  const derive = (use) => Buffer.from(hkdfSync('sha256', secret, 'tanieboty-weryfikacja', use, 32));
  return (verifyKeys = { tokens: derive('tokeny'), ip: derive('adresy'), state: derive('logowanie') });
}
/** Szyfruje tekst. place wiąże go z miejscem w bazie: przeklejony do innego rekordu się nie odszyfruje. */
function seal(plain, place) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', verifySecrets().tokens, iv).setAAD(Buffer.from(place));
  const body = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}
function unseal(sealed, place) {
  try {
    const raw = Buffer.from(String(sealed ?? ''), 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', verifySecrets().tokens, raw.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(place));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
const safeEqual = (a, b) => {
  const [p, q] = [a, b].map((v) => createHash('sha256').update(String(v ?? '')).digest());
  return timingSafeEqual(p, q);
};
/** IPv4 w całości, IPv6 do /64 (jedna sieć domowa). */
function ipScope(ip) {
  const v = String(ip).replace(/^::ffff:(?=\d+\.)/i, '').split('%')[0];
  if (isIP(v) !== 6) return v;
  const [a, b] = v.toLowerCase().split('::');
  const head = a ? a.split(':') : [];
  const tail = b ? b.split(':') : [];
  const full = b === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return full.slice(0, 4).map((h) => parseInt(h || '0', 16).toString(16)).join(':');
}
/** Czytelny adres (tylko dla właściciela bota): z karty osoby, z historii i z blacklisty. */
const sealIp = (bot, ip) => seal(ip, `${bot.id}:ip`);
const showIp = (bot, sealed) => (sealed ? unseal(sealed, `${bot.id}:ip`) : null);
const ipMark = (bot, ip) => createHmac('sha256', verifySecrets().ip).update(`${bot.id}|${ipScope(ip)}`).digest('base64url').slice(0, 22);

// ─── Zapis ─────────────────────────────────────────────────────────────

const verifyDir = () => join(dataDir, VERIFY_FOLDER);
/** Ktoś wpisał ID zamiast nazwy: pokazujemy nazwę serwera. */
const fixBotName = (bot) => (/^\d{15,}$/.test(bot.name) ? Object.assign(bot, { name: `Weryfikacja ${bot.guildName}`.slice(0, 32) }) : bot);
function loadVerifyBots() {
  verifyBots.clear();
  if (!existsSync(verifyDir())) return;
  for (const file of readdirSync(verifyDir())) {
    if (!/^[a-z0-9]+\.json$/.test(file)) continue;
    let bot;
    try {
      bot = readJsonObject(join(verifyDir(), file));
    } catch (err) {
      if (err.code) throw err;
      bot = recoverFile(VERIFY_FOLDER, file, err);
    }
    if (bot.id === file.slice(0, -5)) verifyBots.set(bot.id, fixBotName(bot));
  }
}
function saveVerify(bot) {
  verifyDirty.add(bot.id);
  verifyTimer ??= setTimeout(flushVerify, 1000);
}
function flushVerify() {
  clearTimeout(verifyTimer);
  verifyTimer = null;
  if (!verifyDirty.size) return;
  mkdirSync(verifyDir(), { recursive: true });
  for (const id of verifyDirty) {
    const bot = verifyBots.get(id);
    if (bot) writeText(join(verifyDir(), `${id}.json`), JSON.stringify(bot));
    else rmSync(join(verifyDir(), `${id}.json`), { force: true });
  }
  verifyDirty.clear();
}

// Obrazki strony leżą u nas. Link do cudzego serwera zdradzałby adresy IP wszystkich, którzy tylko otworzą stronę, bez logowania.
const verifyImages = { logo: 'logo', banner: 'baner' };
const verifyImageFile = (bot, what) => join(verifyDir(), 'obrazki', `${bot.id}-${what}.${bot.design[what]}`);
/** Adres obrazka na stronie: ikona serwera z CDN Discorda, nasz plik albo null. */
function verifyImageUrl(bot, what) {
  const v = bot?.design[what];
  if (!v) return null;
  if (v.startsWith('https://cdn.discordapp.com/')) return v;
  return existsSync(verifyImageFile(bot, what)) ? `/w/${bot.id}/${verifyImages[what]}?${bot.design.version ?? 0}` : null;
}
function setVerifyImage(bot, what, image) {
  if (bot.design[what] && !bot.design[what].startsWith('https://')) rmSync(verifyImageFile(bot, what), { force: true });
  bot.design[what] = image?.type ?? null;
  bot.design.version = Date.now();
  if (image) {
    mkdirSync(join(verifyDir(), 'obrazki'), { recursive: true });
    writeFileSync(verifyImageFile(bot, what), image.data);
  }
}

const dayKey = (at = Date.now()) => new Date(at).toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
/** Zdarzenie do historii bota i statystyk dnia. */
function verifyEvent(bot, type, data = {}) {
  bot.events = [{ type, at: Date.now(), ...data }, ...bot.events].slice(0, verifyRules.events);
  if (['ok', 'no'].includes(type)) {
    const day = (bot.daily[dayKey()] ??= { ok: 0, no: 0, vpn: 0 });
    day[type]++;
    if (data.vpn) day.vpn++;
    const days = Object.keys(bot.daily).sort();
    for (const old of days.slice(0, Math.max(0, days.length - 400))) delete bot.daily[old];
  }
  saveVerify(bot);
}

// ─── Discord (REST w imieniu bota weryfikacji) ─────────────────────────

async function verifyRest(method, path, { auth = null, json = null, form = null, reason = null } = {}) {
  for (let n = 1; ; n++) {
    let res;
    let raw;
    try {
      res = await httpFetch(`https://discord.com/api/v10${path}`, {
        method,
        headers: {
          ...(auth ? { Authorization: auth } : {}),
          ...(json ? { 'Content-Type': 'application/json' } : form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
          ...(reason ? { 'X-Audit-Log-Reason': encodeURIComponent(reason) } : {}),
        },
        body: json ? JSON.stringify(json) : form ? new URLSearchParams(form).toString() : undefined,
        signal: AbortSignal.timeout(15_000),
      });
      raw = await res.text();
    } catch {
      // Ponawiamy tylko zapytania, które można bezpiecznie powtórzyć (odświeżenie tokena jest jednorazowe).
      if (method !== 'POST' && n < 3) {
        await hostingDelay(700);
        continue;
      }
      throw Object.assign(new Error('Discord nie odpowiada'), { status: 0 });
    }
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {}
    if (res.ok) return data;
    if (res.status === 429 && n < 5) {
      await hostingDelay(Math.min(60, Number(data?.retry_after) || 5) * 1000 + 250);
      continue;
    }
    // Treść odpowiedzi nie trafia do błędu w całości, bo mogłaby zawierać dane osoby.
    throw Object.assign(new Error(`Discord: HTTP ${res.status}${data?.code ? ` (${data.code})` : ''}`), { status: res.status, code: data?.code ?? null, oauth: data?.error ?? null });
  }
}
const verifyToken = (bot) => (bot.kind === 'own' ? unseal(bot.token, `${bot.id}:token`) : verifyConfig.token);
const verifyClientSecret = (bot) => (bot.kind === 'own' ? unseal(bot.secret, `${bot.id}:secret`) : verifyConfig.clientSecret);
const verifyApp = (bot) => (bot.kind === 'own' ? bot : (verifyShared ?? {}));
function verifyBotRest(bot, method, path, options = {}) {
  const token = verifyToken(bot);
  if (!token) throw userError('Token tego bota jest nieczytelny. Wpisz go jeszcze raz: Ustawienia bota → **Zmień token**.');
  return verifyRest(method, path, { ...options, auth: `Bot ${token}` });
}
const verifyBasic = (appId, secret) => `Basic ${Buffer.from(`${appId}:${secret}`).toString('base64')}`;
const VERIFY_PERMS = 1n + 1024n + 2048n + 16384n + 268435456n; // zaproszenia, widok kanałów, wiadomości, osadzanie linków, role
const verifyInvite = (appId, guildId = null) => `https://discord.com/oauth2/authorize?client_id=${appId}&permissions=${VERIFY_PERMS}&scope=bot${guildId ? `&guild_id=${guildId}` : ''}`;

/** Token i Client Secret własnego bota sprawdzone w Discordzie. Zwraca { appId, userId, name, redirects }. */
async function checkVerifyApp(token, secret) {
  let app;
  let me;
  try {
    app = await verifyRest('GET', '/applications/@me', { auth: `Bot ${token}` });
    me = await verifyRest('GET', '/users/@me', { auth: `Bot ${token}` });
  } catch (err) {
    if (err.status === 401) throw userError('Discord nie przyjmuje tego tokena. Zrób **Reset Token** w Developer Portal i wklej nowy.');
    throw err;
  }
  try {
    await verifyRest('POST', '/oauth2/token', { auth: verifyBasic(app.id, secret), form: { grant_type: 'client_credentials', scope: 'identify' } });
  } catch (err) {
    if (err.oauth === 'invalid_client' || err.status === 401) throw userError('Client Secret nie pasuje do tego bota. Skopiuj go z Developer Portal → OAuth2 → **Reset Secret**.');
    if (!err.status || err.status >= 500) throw err;
  }
  return { appId: app.id, userId: me.id, name: String(me.username ?? app.name ?? 'Bot').slice(0, 32), redirects: app.redirect_uris ?? [], privacy: Boolean(app.privacy_policy_url) };
}

const permsOf = (g, member) => {
  if (!member) return 0n;
  if (member.user?.id === g.owner_id) return ~0n;
  const all = g.roles.filter((r) => r.id === g.id || member.roles.includes(r.id)).reduce((p, r) => p | BigInt(r.permissions), 0n);
  return all & 8n ? ~0n : all;
};
/**
 * Sprawdza serwer: czy bot na nim jest i czy osoba jest tam administratorem.
 * Bez tego ktoś mógłby podpiąć wspólnego bota pod cudzy serwer.
 */
async function verifyGuildAccess(bot, guildId, userId) {
  const { appId, userId: botUserId } = verifyApp(bot);
  let g;
  let me;
  try {
    g = await verifyBotRest(bot, 'GET', `/guilds/${guildId}`);
    me = await verifyBotRest(bot, 'GET', `/guilds/${guildId}/members/${botUserId}`);
  } catch (err) {
    if (err.status === 401) throw userError('Token bota weryfikacji jest nieważny. Wpisz nowy w ustawieniach bota.');
    if (err.status === 403 || err.status === 404) throw userError(`Bota weryfikacji nie ma na serwerze \`${guildId}\`. [Dodaj go tym linkiem](${verifyInvite(appId, guildId)}) i spróbuj jeszcze raz.`);
    throw err;
  }
  const member = await verifyBotRest(bot, 'GET', `/guilds/${guildId}/members/${userId}`).catch((err) => (err.status === 404 ? null : Promise.reject(err)));
  if (g.owner_id !== userId && !(permsOf(g, member) & 8n)) throw userError(`Nie jesteś administratorem serwera **${cleanName(g.name)}**, więc nie możesz go tu użyć.`);
  const mine = permsOf(g, me);
  return { guild: g, name: cleanName(g.name), canInvite: Boolean(mine & 1n), canRoles: Boolean(mine & 268435456n), top: Math.max(0, ...g.roles.filter((r) => me.roles.includes(r.id)).map((r) => r.position)) };
}
// Rola po weryfikacji nie może dawać władzy nad serwerem: administrator, wyrzucanie, bany, kanały, serwer, wiadomości, @everyone, role, webhooki, przerwy.
const RISKY_PERMS = 8n | 2n | 4n | 16n | 32n | 8192n | 131072n | 268435456n | 536870912n | (1n << 40n);
function checkVerifyRole(access, roleId) {
  if (!roleId) return null;
  const role = access.guild.roles.find((r) => r.id === roleId);
  if (!role || roleId === access.guild.id) return 'Nie ma takiej roli na tym serwerze.';
  if (role.managed) return 'To rola bota albo integracji. Wybierz zwykłą rolę.';
  if (BigInt(role.permissions) & RISKY_PERMS) return `Rola **${cleanName(role.name)}** ma uprawnienia administracji. Dla bezpieczeństwa wybierz rolę bez nich.`;
  if (!access.canRoles) return 'Bot weryfikacji nie ma uprawnienia **Zarządzanie rolami**.';
  if (role.position >= access.top) return `Przesuń rolę bota weryfikacji wyżej niż **${cleanName(role.name)}** (Ustawienia serwera → Role).`;
  return null;
}

/** Nazwa bez znaków, które psują wygląd wiadomości. */
const cleanName = (v) => String(v ?? '').replace(/[`*_~|<>@#[\]()\\\n\r]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'bez nazwy';
const accountAge = (userId) => Date.now() - (Number(BigInt(userId) >> 22n) + 1420070400000);
const regionNames = new Intl.DisplayNames(['pl'], { type: 'region' });
const countryName = (iso) => {
  if (!/^[A-Z]{2}$/.test(iso ?? '')) return 'nieznany';
  try {
    return regionNames.of(iso) ?? iso;
  } catch {
    return iso;
  }
};
const flagOf = (iso) => (/^[A-Z]{2}$/.test(iso ?? '') ? String.fromCodePoint(...[...iso].map((l) => 0x1f1a5 + l.charCodeAt(0))) : '🏳️');
/** Kod kraju z kodu albo polskiej nazwy, np. „Niemcy” → DE. Stare kody (DD, UK) zamieniamy na obecne. */
function countryCode(value) {
  const v = String(value).trim().toLowerCase();
  const known = (iso) => iso !== 'ZZ' && regionNames.of(iso) !== iso && new Intl.Locale(`und-${iso}`).region;
  if (/^[a-z]{2}$/.test(v)) return known(v.toUpperCase()) || null;
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const iso = String.fromCharCode(a, b);
    if (countryName(iso).toLowerCase() === v && known(iso)) return known(iso);
  }
  return null;
}

// ─── Kraj, dostawca i VPN ──────────────────────────────────────────────

const ipInfoCache = new Map();
/** Dane o adresie z proxycheck.io (darmowy klucz: config.json → weryfikacja.proxycheckKey). Brak odpowiedzi = nie sprawdzono. */
async function ipInfo(ip) {
  const known = ipInfoCache.get(ip);
  if (known && known.until > Date.now()) return known.info;
  const info = { country: null, net: null, vpn: null };
  try {
    const key = verifyConfig.proxycheckKey ? `&key=${encodeURIComponent(verifyConfig.proxycheckKey)}` : '';
    const data = await getJson(`https://proxycheck.io/v2/${encodeURIComponent(ip)}?vpn=1&asn=1${key}`, { timeout: 5000 });
    const entry = data?.[ip] ?? Object.values(data ?? {}).find((v) => v && typeof v === 'object');
    if (!entry) throw new Error(`status ${data?.status ?? '-'}`);
    info.country = /^[A-Z]{2}$/.test(entry.isocode ?? '') ? entry.isocode : null;
    info.net = [entry.provider, entry.asn].filter(Boolean).join(' ').slice(0, 80) || null;
    info.vpn = entry.proxy === undefined ? null : entry.proxy === 'yes';
    if (ipInfoCache.size > 5000) ipInfoCache.clear();
    ipInfoCache.set(ip, { info, until: Date.now() + 3600_000 });
  } catch (err) {
    warnOnce('proxycheck', `⚠️ Weryfikacja: nie sprawdzono kraju i VPN (${String(err.message).replace(ip, 'adres')}).`);
  }
  return info;
}

// ─── Decyzja, zapis osoby, usuwanie ────────────────────────────────────

const twinsOf = (bot, userId, mark) => Object.entries(bot.members).filter(([id, m]) => id !== userId && m.ip === mark).map(([id]) => id);
/** null = wpuszczamy, inaczej [powód do logów, tekst dla osoby]. */
function verifyRefusal(bot, userId, mark, info) {
  const bl = bot.blacklist;
  const blocked = 'Właściciel serwera nie wpuszcza tego konta albo sieci. Jeśli to pomyłka, napisz do administracji serwera.';
  if (bl.users[userId]) return ['osoba na blackliście', blocked];
  if (bl.ips[mark]) return ['adres IP na blackliście', blocked];
  if (info.country && bl.countries.includes(info.country)) return [`kraj na blackliście (${info.country})`, blocked];
  if (info.net && bl.networks.some((n) => info.net.toLowerCase().includes(n.toLowerCase()))) return ['dostawca na blackliście', blocked];
  if (bot.rules.vpn && info.vpn) return ['VPN lub proxy', 'Wyłącz VPN albo proxy i spróbuj jeszcze raz.'];
  if (bot.rules.alts && twinsOf(bot, userId, mark).length) return ['drugie konto z tego samego adresu', 'Z tego połączenia ktoś już się zweryfikował. Jeśli to pomyłka, napisz do administracji serwera.'];
  if (bot.rules.minAge && accountAge(userId) < bot.rules.minAge * DAY) return [`konto młodsze niż ${bot.rules.minAge} dni`, `Twoje konto na Discordzie musi mieć co najmniej ${bot.rules.minAge} dni.`];
  return null;
}
const memberPlace = (bot, userId, what) => `${bot.id}:${userId}:${what}`;
function storeTokens(bot, userId, member, data) {
  Object.assign(member, {
    access: seal(data.access_token, memberPlace(bot, userId, 'access')),
    refresh: seal(data.refresh_token, memberPlace(bot, userId, 'refresh')),
    until: Date.now() + (Number(data.expires_in) || 604800) * 1000,
    dead: false,
  });
  saveVerify(bot);
}
/** Cofnięcie zgody w Discordzie. Unieważnia wszystkie tokeny osoby w tej aplikacji, więc nie robimy tego, gdy korzysta z niej jeszcze inny bot. */
async function revokeVerify(bot, userId, token) {
  const { appId } = verifyApp(bot);
  const shared = [...verifyBots.values()].some((o) => o.id !== bot.id && verifyApp(o).appId === appId && o.members[userId] && !o.members[userId].dead);
  if (!token || shared) return false;
  return verifyRest('POST', '/oauth2/token/revoke', { auth: verifyBasic(appId, verifyClientSecret(bot)), form: { token } }).then(() => true, () => false);
}
async function forgetMember(bot, userId) {
  const m = bot.members[userId];
  if (!m) return false;
  delete bot.members[userId];
  saveVerify(bot);
  return { revoked: await revokeVerify(bot, userId, unseal(m.refresh, memberPlace(bot, userId, 'refresh'))) };
}

/** Ważny token osoby. Wygasły jest odświeżany, a cofnięta zgoda oznacza wpis jako nieaktywny (null). */
async function memberAccess(bot, userId, force = false) {
  const m = bot.members[userId];
  if (!m || m.dead) return null;
  if (!force && m.until > Date.now() + 60_000) {
    const token = unseal(m.access, memberPlace(bot, userId, 'access'));
    if (token) return token;
  }
  const refresh = unseal(m.refresh, memberPlace(bot, userId, 'refresh'));
  try {
    if (!refresh) throw Object.assign(new Error('nieczytelny token'), { oauth: 'invalid_grant' });
    const data = await verifyRest('POST', '/oauth2/token', { auth: verifyBasic(verifyApp(bot).appId, verifyClientSecret(bot)), form: { grant_type: 'refresh_token', refresh_token: refresh } });
    storeTokens(bot, userId, m, data);
    return data.access_token;
  } catch (err) {
    if (err.oauth !== 'invalid_grant') throw err;
    m.dead = true;
    saveVerify(bot);
    return null;
  }
}

/** Dodaje jedną osobę na serwer: added | already | dead | full (limit 100 serwerów) | banned | error. Brak uprawnień bota = wyjątek. */
async function pullMember(bot, guildId, userId, roles = []) {
  for (const retry of [false, true]) {
    const token = await memberAccess(bot, userId, retry);
    if (!token) return 'dead';
    try {
      const added = await verifyBotRest(bot, 'PUT', `/guilds/${guildId}/members/${userId}`, { json: { access_token: token, ...(roles.length ? { roles } : {}) } });
      return added ? 'added' : 'already';
    } catch (err) {
      if (err.code === 30001) return 'full';
      if (err.code === 40007) return 'banned';
      if (err.code === 50025 && !retry) continue;
      if (err.code === 50025) return 'dead';
      if (err.code === 50013 || err.code === 50001 || err.status === 401 || err.code === 10004) throw userError('Bot weryfikacji stracił dostęp do tego serwera albo nie ma prawa **Tworzenie zaproszeń**.');
      return 'error';
    }
  }
  return 'error';
}

async function verifyRole(bot, userId) {
  if (!bot.roleId) return true;
  try {
    await verifyBotRest(bot, 'PUT', `/guilds/${bot.guildId}/members/${userId}/roles/${bot.roleId}`, { reason: 'Weryfikacja' });
    return true;
  } catch (err) {
    if (err.code !== 10007) return false; // 10007 = osoby nie ma na serwerze
    return ['added', 'already'].includes(await pullMember(bot, bot.guildId, userId, [bot.roleId]).catch(() => 'error'));
  }
}

// Wspólny bot weryfikacji to osobna aplikacja, więc emotki z logów muszą być także u niego. Bot kopiuje je sam przy starcie.
// Własne boty klientów i webhooki dostają zwykłe emoji i „» ×”.
const logEmotes = ['✅', '👥', '💤', '📦', '🚫', '⚠️', '🔐'];
const bareEmoji = (e) => e.replace(/\uFE0F/g, '');
const logEmoteRe = new RegExp([`${c} ${x}`, ...logEmotes.map((e) => `${bareEmoji(e)}\\uFE0F?`)].join('|'), 'gu');
const sharedEmotes = new Map();
async function syncSharedEmotes() {
  const path = `/applications/${verifyShared.appId}/emojis`;
  const auth = `Bot ${verifyConfig.token}`;
  const have = new Map(((await verifyRest('GET', path, { auth }))?.items ?? []).map((e) => [e.name, e]));
  for (const plain of [`${c} ${x}`, ...logEmotes]) {
    const own = Object.keys(botEmotes).find((name) => botEmotes[name].includes(plain));
    const [, animated = '', name = own, id = null] = /^<(a?):(\w+):(\d+)>$/.exec(plain === `${c} ${x}` ? rowMark : (emojiSwap[plain] ?? '')) ?? [];
    let emote = have.get(name);
    if (!emote) {
      let image;
      if (id) {
        const res = await httpFetch(`https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}`, { signal: AbortSignal.timeout(15_000) });
        if (!res.ok) throw new Error(`emotka ${name}: HTTP ${res.status}`);
        image = Buffer.from(await res.arrayBuffer());
      } else image = emoteFile(name) && readFileSync(emoteFile(name));
      if (!image) continue;
      emote = await verifyRest('POST', path, { auth, json: { name, image: `data:image/${animated ? 'gif' : 'png'};base64,${image.toString('base64')}` } });
    }
    sharedEmotes.set(bareEmoji(plain), `<${animated}:${name}:${emote.id}>`);
  }
}
const swapLogText = (content) =>
  content
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) => (i % 2 ? part : part.replace(logEmoteRe, (m) => sharedEmotes.get(bareEmoji(m)) ?? m)))
    .join('');

/** Osoba w logach jako link do profilu. Oznaczenie <@id> kogoś spoza serwera wyświetla się jako same cyfry. */
const profileLink = (userId, name) => `[${cleanName(name)}](https://discord.com/users/${userId})`;
const userAvatar = (user) =>
  /^(a_)?[0-9a-f]{32}$/.test(user.avatar ?? '')
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith('a_') ? 'gif' : 'png'}?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(user.id) >> 22n) % 6n}.png`;

/** Karta logu weryfikacji: tytuł w ramce, grupy linii oddzielone separatorem, avatar po prawej i stopka. */
function verifyLogCard(bot, { emoji, heading, groups, color = colors.brand, thumb = null }) {
  const b = box(color);
  const [first = [], ...rest] = groups.map((g) => g.filter(Boolean)).filter((g) => g.length);
  header(b, `## \`\`\`${emoji} Weryfikacja ${x} ${upper(heading)}\`\`\`\n>>> ${first.join('\n')}`, thumb);
  for (const group of rest) {
    sep(b);
    text(b, `>>> ${group.join('\n')}`);
  }
  sep(b);
  text(b, `-# 🔐 ${cleanName(bot.name)} • ${ts(Date.now(), 'f')}`);
  return b;
}

/** Wpis na kanał logów albo webhook właściciela. */
async function sendVerifyLog(bot, card) {
  const hook = bot.logs.webhook ? unseal(bot.logs.webhook, `${bot.id}:webhook`) : null;
  const content = (key, value) => (key === 'content' && !hook && bot.kind === 'shared' ? swapLogText(value) : value);
  const body = { flags: V2, components: [JSON.parse(JSON.stringify(verifyLogCard(bot, card).toJSON(), content))], allowed_mentions: { parse: [] } };
  try {
    // Bez with_components Discord pomija komponenty w webhookach i wiadomość jest pusta.
    if (hook) await verifyRest('POST', `/webhooks/${hook}?with_components=true`, { json: body });
    else if (bot.logs.channelId) await verifyBotRest(bot, 'POST', `/channels/${bot.logs.channelId}/messages`, { json: body });
  } catch (err) {
    bot.logs.problem = `${err.message}, ${dayKey()}`;
    if (err.status === 404) bot.logs.webhook = null;
    saveVerify(bot);
  }
}

// ─── Strona (za nginx) ─────────────────────────────────────────────────

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const hexOf = (v, fallback = '#00b0f4') => (/^#[0-9a-f]{6}$/i.test(v ?? '') ? v : fallback);
/** Czarny albo biały napis na danym kolorze, zależnie od tego, który jest czytelniejszy. */
function inkOn(hex) {
  const [r, g, b] = [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#08111a' : '#ffffff';
}
/** Strona weryfikacji. main i foot to gotowy HTML, reszta jest zabezpieczana tutaj. */
function verifyPage({ bot = null, heading, main, button = null, foot = '', nonce, status = null }) {
  const color = hexOf(bot?.design.color);
  const image = (url, cls) => (url ? `<img class="${cls}" src="${esc(url)}" alt="" referrerpolicy="no-referrer">` : '');
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="dark"><title>${esc(heading)}</title><style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 16px;background:#0c1118;color:#dbe4ee;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{width:100%;max-width:460px;background:#141b25;border:1px solid #243040;border-top:3px solid ${color};border-radius:14px;overflow:hidden}
.top{display:block;width:100%;max-height:170px;object-fit:cover}.in{padding:26px 24px 22px}.logo{width:64px;height:64px;border-radius:16px;object-fit:cover;margin-bottom:14px;display:block}
h1{font-size:23px;line-height:1.25;margin:0 0 10px;color:#fff;text-wrap:balance;overflow-wrap:anywhere}p{margin:0 0 12px;overflow-wrap:anywhere}ul{margin:0 0 18px;padding:0;list-style:none;border-top:1px solid #243040}li{padding:11px 0;border-bottom:1px solid #243040;font-size:15px;color:#b6c3d1}li b{color:#eef4fa;font-weight:600}
.go{display:block;text-align:center;text-decoration:none;font-weight:650;padding:13px 16px;border-radius:10px;background:${color};color:${inkOn(color)}}.go:hover{filter:brightness(1.08)}.go:focus-visible,a:focus-visible{outline:2px solid #fff;outline-offset:2px}
.bad h1{color:#ff8b8d}.good h1{color:#7fe0a4}footer{margin-top:18px;font-size:13px;color:#8595a6;display:flex;gap:14px;flex-wrap:wrap}footer a{color:#a9b8c8}
</style></head><body><main class="${status === 'ok' ? 'good' : status === 'no' ? 'bad' : ''}">${image(verifyImageUrl(bot, 'banner'), 'top')}<div class="in">${image(verifyImageUrl(bot, 'logo'), 'logo')}<h1>${esc(heading)}</h1>${main}${button ? `<a class="go" href="${esc(button[1])}">${esc(button[0])}</a>` : ''}<footer>${foot}<span>${esc(brand.name)}</span></footer></div></main></body></html>`;
}

const verifyHits = new Map();
/** Prosty limit: max zapytań w oknie ms dla danego klucza. */
function tooMany(key, max, ms) {
  const now = Date.now();
  if (verifyHits.size > 20_000) for (const [k, v] of verifyHits) if (v.until < now) verifyHits.delete(k);
  let hit = verifyHits.get(key);
  if (!hit || hit.until < now) verifyHits.set(key, (hit = { n: 0, until: now + ms }));
  return ++hit.n > max;
}

const usedStates = new Map();
const signState = (body) => createHmac('sha256', verifySecrets().state).update(body).digest('base64url');
/** Podpisany `state` ważny 10 minut i związany z ciasteczkiem tej przeglądarki. */
function newState(botId, mode, cookie) {
  const body = Buffer.from(JSON.stringify([botId, mode, Date.now() + verifyRules.stateMinutes * 60_000, signState(`c|${cookie}`).slice(0, 22), randomBytes(9).toString('base64url')])).toString('base64url');
  return `${body}.${signState(body)}`;
}
function readState(state, cookie) {
  const [body, sign, extra] = String(state ?? '').split('.');
  if (!body || !sign || extra !== undefined || !safeEqual(sign, signState(body))) return null;
  const [botId, mode, until, mark] = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (until < Date.now() || !cookie || !safeEqual(mark, signState(`c|${cookie}`).slice(0, 22)) || usedStates.has(sign)) return null;
  for (const [k, v] of usedStates) if (v < Date.now()) usedStates.delete(k);
  usedStates.set(sign, until);
  return { botId, mode };
}

const VERIFY_COOKIE = '__Host-tbw';
const cookieOf = (req) => new RegExp(`(?:^|;\\s*)${VERIFY_COOKIE}=([\\w-]{20,64})(?:;|$)`).exec(req.headers.cookie ?? '')?.[1] ?? null;

async function verifyHttp(req, res) {
  const nonce = randomBytes(12).toString('base64url');
  const send = (status, html, headers = {}) => {
    res.writeHead(status, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; img-src 'self' https://cdn.discordapp.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      'Strict-Transport-Security': 'max-age=31536000',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Cache-Control': 'no-store',
      ...headers,
    });
    res.end(req.method === 'HEAD' ? undefined : html);
  };
  const page = (status, heading, message, { bot = null, tone = 'no', button = null, foot = '', headers } = {}) =>
    send(status, verifyPage({ bot, heading, main: `<p>${esc(message)}</p>`, button, foot, nonce, status: tone }), headers);

  if (!['GET', 'HEAD'].includes(req.method)) return page(405, 'Tego tu nie ma', 'Ta strona służy tylko do weryfikacji.');
  // Sprawdzenie dla skryptu instalacyjnego: bez żadnych danych.
  if (req.url === '/zdrowie') return send(200, 'ok', { 'Content-Type': 'text/plain; charset=utf-8' });
  // Bez klucza od nginx nie wierzymy nagłówkom z adresem IP i nie odpowiadamy na nieszyfrowanym porcie.
  if (!safeEqual(req.headers['x-tb-klucz'], verifyConfig.kluczProxy)) return page(403, 'Wejdź przez https', 'Ten adres działa tylko przez bezpieczne połączenie.');
  const ip = String(req.headers['x-real-ip'] ?? '').replace(/^::ffff:(?=\d+\.)/i, '');
  if (!isIP(ip)) return page(400, 'Coś poszło nie tak', 'Odśwież stronę i spróbuj jeszcze raz.');
  const wait = { headers: { 'Retry-After': '120' } };
  // Limity z zapasem: w sieci komórkowej wiele osób ma jeden wspólny adres.
  if (tooMany(`w|${ipScope(ip)}`, 240, 60_000)) return page(429, 'Za dużo prób', 'Poczekaj dwie minuty i odśwież stronę.', wait);

  let url;
  try {
    url = new URL(req.url, 'https://strona.test');
  } catch {
    return page(400, 'Zły adres', 'Skopiuj link jeszcze raz.');
  }
  if (url.pathname === '/prywatnosc') {
    const main = `<ul><li><b>Co zapisujemy:</b> ID i nazwę konta Discord, datę weryfikacji, adres IP, kraj, nazwę dostawcy internetu, informację o VPN i token Discorda. Adres IP i token są zaszyfrowane.</li><li><b>Czego nie widzimy:</b> hasła, e-maila ani wiadomości.</li><li><b>Po co:</b> żeby nadać rolę, chronić serwer przed drugimi kontami i dodać Cię do zapasowego albo nowego serwera tych samych właścicieli. Danych nie sprzedajemy.</li><li><b>Kto to widzi:</b> właściciel serwera, na którym się weryfikujesz (może też wysyłać te dane na swój kanał logów). Tokena nie widzi nikt. Kraj i VPN sprawdza usługa proxycheck.io na podstawie adresu IP.</li><li><b>Jak cofnąć autoryzację:</b> link „Cofnij autoryzację” na stronie weryfikacji albo Discord → Ustawienia → Autoryzowane aplikacje. Bot nie doda Cię wtedy do żadnego serwera. Wpis z nazwą, ID i adresem IP zostaje u właściciela serwera, żeby chronić serwer przed drugimi kontami.</li><li><b>Jak usunąć wpis:</b> napisz do właściciela serwera, na którym się weryfikujesz. Kopie zapasowe kasują się same po 7 dniach.</li></ul>`;
    return send(200, verifyPage({ heading: 'Prywatność', main, nonce }));
  }

  const route = /^\/w\/([a-z0-9]{6,20})(?:\/(start|cofnij|logo|baner))?$/.exec(url.pathname);
  if (route) {
    const bot = verifyBots.get(route[1]);
    if (!bot || bot.suspended || !verifyApp(bot).appId) return page(404, 'Ta weryfikacja nie działa', 'Link jest nieaktualny albo właściciel wyłączył weryfikację.');
    if (['logo', 'baner'].includes(route[2])) {
      const what = route[2] === 'logo' ? 'logo' : 'banner';
      if (!verifyImageUrl(bot, what)?.startsWith('/')) return page(404, 'Tego tu nie ma', 'Nie ma takiego obrazka.');
      return send(200, readFileSync(verifyImageFile(bot, what)), { 'Content-Type': `image/${bot.design[what].replace('jpg', 'jpeg')}`, 'Cache-Control': 'public, max-age=3600' });
    }
    if (route[2]) {
      if (tooMany(`s|${ipScope(ip)}`, 60, 600_000)) return page(429, 'Za dużo prób', 'Poczekaj kilka minut i spróbuj jeszcze raz.', { bot, ...wait });
      const cookie = randomBytes(24).toString('base64url');
      const remove = route[2] === 'cofnij';
      const target = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: verifyApp(bot).appId, response_type: 'code', redirect_uri: verifyRedirect(), scope: remove ? 'identify' : 'identify guilds.join', state: newState(bot.id, remove ? 'cofnij' : 'wejdz', cookie), prompt: remove ? 'none' : 'consent' })}`;
      return send(302, '', { Location: target, 'Set-Cookie': `${VERIFY_COOKIE}=${cookie}; Path=/; Max-Age=${verifyRules.stateMinutes * 60}; Secure; HttpOnly; SameSite=Lax` });
    }
    const main = `<p>${esc(bot.design.text)}</p><ul><li><b>Zapisujemy</b> nazwę i ID konta, adres IP, kraj i dostawcę internetu. Widzi je właściciel serwera. Nie widzimy hasła, e-maila ani wiadomości.</li><li><b>Zgadzasz się</b>, że bot może dodać Cię do serwera ${esc(bot.guildName)} oraz do zapasowego albo nowego serwera tych samych właścicieli.</li><li><b>Zgodę cofniesz</b> w każdej chwili: linkiem na dole albo w ustawieniach Discorda.</li></ul>`;
    return send(200, verifyPage({ bot, heading: bot.design.title, main, button: ['Zweryfikuj się przez Discord', `/w/${bot.id}/start`], foot: `<a href="/prywatnosc">Prywatność</a><a href="/w/${bot.id}/cofnij">Cofnij autoryzację</a>`, nonce }));
  }
  if (url.pathname === '/oauth/callback') {
    if (tooMany(`c|${ipScope(ip)}`, 60, 600_000)) return page(429, 'Za dużo prób', 'Poczekaj kilka minut i spróbuj jeszcze raz.', wait);
    const clear = { 'Set-Cookie': `${VERIFY_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax` };
    // Skopiowany link ma w `state` samo ID bota i pozwala tylko na weryfikację. Cofnięcie autoryzacji wymaga podpisu i ciasteczka.
    const raw = url.searchParams.get('state') ?? '';
    const state = /^[a-z0-9]{6,20}$/.test(raw) ? { botId: raw, mode: 'wejdz' } : readState(raw, cookieOf(req));
    const bot = state && verifyBots.get(state.botId);
    if (!bot || bot.suspended) return page(400, 'Link stracił ważność', 'Wróć na Discorda i kliknij przycisk weryfikacji jeszcze raz.', { headers: clear });
    const again = ['Spróbuj jeszcze raz', verifyLink(bot)];
    const code = url.searchParams.get('code');
    if (!code || url.searchParams.get('error')) return page(400, 'Weryfikacja przerwana', 'Bez zgody w Discordzie nie możemy Cię zweryfikować.', { bot, button: again, headers: clear });
    const r = await finishVerify(bot, state.mode, code, ip);
    // Co zapisujemy i kto to widzi, mówi strona „Prywatność”. Link do niej i do cofnięcia autoryzacji jest zawsze na dole, także po odmowie.
    const foot = r.saved ? `<a href="/prywatnosc">Prywatność</a><a href="/w/${bot.id}/cofnij">Cofnij autoryzację</a>` : '';
    return page(r.ok ? 200 : 403, r.heading, r.message, { bot, tone: r.ok ? 'ok' : 'no', button: r.ok ? r.button : r.retry ? again : null, foot, headers: clear });
  }
  return page(404, 'Tego tu nie ma', 'Sprawdź, czy link jest cały.');
}

/** Osoba wróciła z Discorda: sprawdzenie, zapis, rola, serwer zapasowy i log. */
async function finishVerify(bot, mode, code, ip) {
  const { appId } = verifyApp(bot);
  let tokens;
  let user;
  try {
    tokens = await verifyRest('POST', '/oauth2/token', { auth: verifyBasic(appId, verifyClientSecret(bot)), form: { grant_type: 'authorization_code', code, redirect_uri: verifyRedirect() } });
    user = await verifyRest('GET', '/users/@me', { auth: `Bearer ${tokens.access_token}` });
  } catch (err) {
    console.warn(`Weryfikacja ${bot.id}: logowanie nie wyszło (${err.message}${err.oauth ? `, ${err.oauth}` : ''}).`);
    return { ok: false, retry: true, heading: 'Nie udało się', message: 'Discord nie potwierdził logowania. Spróbuj jeszcze raz.' };
  }
  if (!/^\d{17,20}$/.test(user?.id ?? '')) return { ok: false, retry: true, heading: 'Nie udało się', message: 'Discord nie podał danych konta. Spróbuj jeszcze raz.' };
  const name = cleanName(user.global_name || user.username);
  if (mode === 'cofnij') {
    const m = bot.members[user.id];
    // Bez aktywnego wpisu zostaje tylko token z tego logowania i też go cofamy.
    if (!m || m.dead) {
      await revokeVerify(bot, user.id, tokens.access_token);
      return { ok: true, heading: 'Nie ma czego cofać', message: 'Ta weryfikacja nie ma Twojej autoryzacji.' };
    }
    const refresh = unseal(m.refresh, memberPlace(bot, user.id, 'refresh'));
    Object.assign(m, { dead: true, access: null, refresh: null });
    verifyEvent(bot, 'off', { userId: user.id, name });
    const revoked = await revokeVerify(bot, user.id, refresh ?? tokens.access_token);
    return { ok: true, heading: 'Autoryzacja cofnięta', message: `Ta weryfikacja nie doda Cię już do żadnego serwera. Twój wpis zostaje na liście właściciela serwera.${revoked ? '' : ' Zgodę w Discordzie cofniesz w Ustawieniach → Autoryzowane aplikacje.'}` };
  }
  const scopes = String(tokens.scope ?? '').split(' ');
  if (!scopes.includes('guilds.join') || !tokens.refresh_token) return { ok: false, retry: true, heading: 'Brakuje zgody', message: 'Do weryfikacji potrzebna jest zgoda na dodanie do serwera. Spróbuj jeszcze raz.' };
  const info = await ipInfo(ip);
  const mark = ipMark(bot, ip);
  const nick = cleanName(user.username);
  const created = Date.now() - accountAge(user.id);
  const logCardOf = (emoji, heading, color, ...more) => ({
    emoji, heading, color, thumb: userAvatar(user),
    groups: [
      [row('Osoba', `${profileLink(user.id, name)}${nick && nick !== name ? ` • ${nick}` : ''}`), row('ID', `\`${user.id}\``), row('Konto założone', `${ts(created, 'd')} (${ts(created)})`)],
      [row('Kraj', `${flagOf(info.country)} ${countryName(info.country)}`), info.net ? row('Internet', cleanName(info.net)) : null, row('VPN', info.vpn === null ? 'nie sprawdzono' : info.vpn ? 'tak' : 'nie'), bot.logs.ip ? row('Adres IP', `||\`${ip}\`||`) : null],
      ...more,
    ],
  });
  const refusal = verifyRefusal(bot, user.id, mark, info);
  if (refusal) {
    // Osoba zweryfikowana wcześniej zachowuje wpis (np. dziś wchodzi z VPN), nowa nie zostawia żadnego tokena.
    if (!bot.members[user.id]) await revokeVerify(bot, user.id, tokens.access_token);
    verifyEvent(bot, 'no', { userId: user.id, name, reason: refusal[0], addr: sealIp(bot, ip), country: info.country, vpn: Boolean(info.vpn) });
    sendVerifyLog(bot, logCardOf('❌', 'Odmowa', colors.danger, [row('Powód', `**${refusal[0]}**`)])).catch(() => {});
    return { ok: false, saved: true, heading: 'Nie możemy Cię wpuścić', message: refusal[1], retry: refusal[0] === 'VPN lub proxy' };
  }
  const old = bot.members[user.id];
  const member = (bot.members[user.id] = { name, at: Date.now(), first: old?.first ?? Date.now(), ip: mark, addr: sealIp(bot, ip), country: info.country, net: info.net, vpn: info.vpn, note: old?.note ?? null });
  storeTokens(bot, user.id, member, tokens);
  verifyEvent(bot, 'ok', { userId: user.id, name, addr: sealIp(bot, ip), country: info.country, vpn: Boolean(info.vpn) });
  const role = await verifyRole(bot, user.id);
  let extra = null;
  if (bot.autoAdd && bot.backupGuildId) extra = await pullMember(bot, bot.backupGuildId, user.id).catch(() => 'error');
  const twins = twinsOf(bot, user.id, mark);
  sendVerifyLog(
    bot,
    logCardOf('✅', old ? 'Ponowna weryfikacja' : 'Nowa osoba', role ? colors.success : colors.warning, [
      bot.roleId && role ? row('Rola', `**${bot.roleName}**`) : null,
      extra ? row('Serwer zapasowy', pullWords[extra]) : null,
      twins.length ? `⚠️ **Ten sam adres:** ${twins.slice(0, 5).map((id) => profileLink(id, bot.members[id].name)).join(', ')}${twins.length > 5 ? ` i ${twins.length - 5} więcej` : ''}` : null,
      bot.roleId && !role ? '⚠️ **Nie nadałem roli.** Sprawdź, czy rola bota jest wyżej i czy ma prawo **Zarządzanie rolami**.' : null,
    ]),
  ).catch(() => {});
  return {
    ok: true,
    saved: true,
    heading: 'Gotowe, witaj!',
    message: role ? `Konto ${name} jest zweryfikowane. Możesz wrócić na serwer.` : `Konto ${name} jest zweryfikowane, ale nie udało się nadać roli. Napisz do administracji serwera.`,
    button: bot.rules.redirect ? ['Wróć na serwer', bot.rules.redirect] : ['Otwórz Discorda', `https://discord.com/channels/${bot.guildId}`],
  };
}
const pullWords = { added: 'dodano', already: 'już tam jest', dead: 'zgoda cofnięta', full: 'ma limit serwerów', banned: 'ma bana', error: 'błąd Discorda' };

let verifyServer = null;
function startVerifyServer(port, host = '0.0.0.0') {
  verifyServer = createServer({ maxHeaderSize: 8192, headersTimeout: 10_000, requestTimeout: 15_000, keepAliveTimeout: 5_000 }, (req, res) => {
    req.resume();
    verifyHttp(req, res).catch((err) => {
      console.error('Weryfikacja (strona):', err.message);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Chwilowy błąd. Spróbuj jeszcze raz.');
    });
  });
  verifyServer.maxConnections = 400;
  return new Promise((resolve, reject) => {
    verifyServer.on('error', (err) => (console.error('Weryfikacja (serwer):', err.message), reject(err)));
    verifyServer.listen(port, host, () => resolve(verifyServer.address().port));
  });
}

/** Sprawdza wspólnego bota. Gdy Discord akurat nie odpowiada, ponawia co 5 minut. */
async function connectSharedVerify() {
  if (!verifyConfig.token || !verifyConfig.clientSecret) return;
  try {
    const app = await checkVerifyApp(verifyConfig.token, verifyConfig.clientSecret);
    verifyShared = { appId: app.appId, userId: app.userId };
    if (!app.redirects.includes(verifyRedirect())) console.warn(`⚠️ Weryfikacja: dodaj w Developer Portal → OAuth2 → Redirects adres ${verifyRedirect()} (bot ${app.name}).`);
    // W tle: do tego czasu logi mają zwykłe emoji.
    syncSharedEmotes().catch((err) => console.warn(`⚠️ Weryfikacja: emotki w logach wspólnego bota niegotowe (${err.message}).`));
    if (!app.privacy) console.warn(`⚠️ Weryfikacja: wpisz w Developer Portal → General Information → Privacy Policy URL adres ${verifyPrivacy()} (bot ${app.name}). Discord pokaże go w oknie autoryzacji.`);
  } catch (err) {
    console.warn(`⚠️ Weryfikacja: wspólny bot nie działa (${err.message}).`);
    if (!err.userFacing) setTimeout(connectSharedVerify, 5 * 60_000).unref();
  }
}

/** Start modułu po zalogowaniu TanieBoty. Brak konfiguracji = panel mówi, że jest w przygotowaniu, reszta bota działa normalnie. */
async function startVerify() {
  loadVerifyBots();
  if (!verifySite() && !verifyBots.size) return;
  const problem = verifyProblem();
  if (problem) return console.warn(`⚠️ Weryfikacja wyłączona: ${problem}.`);
  verifySecrets();
  const port = Number(verifyConfig.port || process.env.SERVER_PORT);
  if (!port) return console.warn('⚠️ Weryfikacja wyłączona: brak `port` w config.json → weryfikacja.');
  await startVerifyServer(port);
  await connectSharedVerify();
  const people = [...verifyBots.values()].reduce((n, bot) => n + Object.keys(bot.members).length, 0);
  console.log(`🔐 Weryfikacja: ${verifySite()} (port ${port}) • botów: ${verifyBots.size} • osób: ${people} • wspólny bot: ${verifyShared ? 'tak' : 'nie'}`);
}

// ─── Pull ──────────────────────────────────────────────────────────────

const verifyPulls = new Map();
/** Osoby do dodania: aktywne, bez blokady, według filtrów, najnowsze najpierw. */
const pullList = (bot, { country = null, days = null, limit = null } = {}) =>
  Object.entries(bot.members)
    .filter(([id, m]) => !m.dead && !bot.blacklist.users[id] && (!country || m.country === country) && (!days || m.at > Date.now() - days * DAY))
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, limit ?? Infinity)
    .map(([id]) => id);
/** Najwyżej kilka różnych serwerów docelowych w tygodniu: Pull ma odzyskiwać społeczność, a nie zapełniać cudze serwery. */
function pullTargetAllowed(bot, guildId) {
  const recent = (bot.targets ??= []).filter((t) => t.at > Date.now() - 7 * DAY);
  bot.targets = recent;
  if (guildId === bot.guildId || guildId === bot.backupGuildId || recent.some((t) => t.guildId === guildId)) return true;
  if (recent.length >= verifyRules.targetsPerWeek) return false;
  recent.push({ guildId, at: Date.now() });
  saveVerify(bot);
  return true;
}
const pullSummary = (job) =>
  [
    row('Serwer', `**${job.guildName}**`),
    row('Postęp', `**${job.done}/${job.list.length}**`),
    row('✅ Dodane', `\`${job.added}\``),
    row('👥 Już na serwerze', `\`${job.already}\``),
    row('💤 Cofnięta zgoda', `\`${job.dead}\``),
    job.full ? row('📦 Limit serwerów u osoby', `\`${job.full}\``) : null,
    job.banned ? row('🚫 Mają bana', `\`${job.banned}\``) : null,
    job.error ? row('⚠️ Błędy Discorda', `\`${job.error}\``) : null,
  ].filter(Boolean);
async function runPull(bot, job, onProgress) {
  let shown = Date.now();
  try {
    for (const userId of job.list) {
      if (job.stop) break;
      const result = await pullMember(bot, job.guildId, userId);
      job[result]++;
      job.done++;
      if (Date.now() - shown > 8000) {
        shown = Date.now();
        await onProgress(job).catch(() => {});
      }
      await hostingDelay(600);
    }
  } catch (err) {
    job.failed = err.userFacing ? err.message : 'Discord przerwał dodawanie. Spróbuj za kilka minut, osoby już dodane zostaną pominięte.';
    if (!err.userFacing) console.warn(`Pull ${bot.id}: ${err.message}`);
  } finally {
    verifyPulls.delete(bot.id);
  }
  job.finished = true;
  verifyEvent(bot, 'pull', { name: job.guildName, count: job.added });
  sendVerifyLog(bot, { emoji: '🚀', heading: job.stop ? 'Pull zatrzymany' : 'Pull zakończony', color: job.failed ? colors.warning : colors.success, groups: [pullSummary(job), [job.failed ? `⚠️ ${job.failed}` : null]] }).catch(() => {});
}

// ─── Panel na Discordzie ───────────────────────────────────────────────

const verifySections = {
  dash: ['Dashboard', '📊', 'Zweryfikowani, wykres, kraje, VPN i odmowy'],
  people: ['Ludzie', '👥', 'Lista osób z adresem IP, blokada, notatka, usunięcie'],
  pull: ['Pull', '🚀', 'Dodaj zweryfikowane osoby na nowy serwer'],
  black: ['Blacklista', '🚫', 'Osoby, adresy, kraje i dostawcy'],
  logs: ['Logi', '📜', 'Historia, kanał logów albo webhook'],
  page: ['Wygląd strony', '🎨', 'Tytuł, opis, kolor, logo i baner'],
  rules: ['Zabezpieczenia', '🛡️', 'VPN, drugie konta, wiek konta'],
  bot: ['Ustawienia bota', '⚙️', 'Serwer, rola, token, usunięcie'],
  links: ['Linki', '🔗', 'Link weryfikacji i dodania bota'],
  mine: ['Moje boty', '🤖', 'Przełącz się na innego bota'],
  new: ['Utwórz bota weryfikacji', '➕', 'Nasz bot albo Twój własny'],
  help: ['Jak to działa?', '💡', 'Cztery kroki od zera do Pulla'],
};
const verifySectionOptions = () => Object.entries(verifySections).map(([value, [label, emoji, description]]) => ({ label, value, description, emoji: selectEmoji(emoji) }));

function verifyOwnersPanel(g, logo) {
  const b = box();
  header(
    b,
    [
      title('Boty weryfikacji', '🔐'),
      '>>> ' +
        [
          point('**Twoja weryfikacja przez Discorda** za darmo: strona z Twoim wyglądem, rola po zalogowaniu i lista osób.'),
          point('**Stracisz serwer?** Dodasz na nowy wszystkich, którzy się na to zgodzili.'),
          point('**Dostajesz własny link** do wstawienia, gdzie chcesz. Hostingu nie potrzebujesz.'),
          point('Wybierz część panelu z menu. Widzisz ją tylko Ty.'),
        ].join('\n'),
    ].join('\n'),
    logo,
  );
  sep(b);
  text(
    b,
    [
      `### 📋 ${x} Co masz w panelu`,
      point('**Dashboard:** zweryfikowani, wykres, kraje, VPN i odmowy z 7, 30 albo 90 dni.'),
      point('**Ludzie:** adres IP, kraj i dostawca, blokada, notatka, usunięcie i dodanie jednej osoby.'),
      point('**Pull:** wszyscy, wybrany kraj albo tylko najnowsi. Do tego auto-dodawanie na serwer zapasowy.'),
      point('**Blacklista:** osoby, adresy, kraje i dostawcy internetu.'),
      point('**Zabezpieczenia:** blokada VPN, drugich kont i zbyt młodych kont.'),
      point('**Wygląd i logi:** strona po zalogowaniu, kanał logów albo webhook.'),
    ].join('\n'),
  );
  text(b, `-# 🔒 ${x} Tokeny i adresy IP są zaszyfrowane, a listę osób widzisz tylko Ty. Do ${verifyRules.botsPerUser} botów na osobę.`);
  banner(b, bannerUrl(g, 'weryfikacje'));
  sep(b);
  b.addActionRowComponents((r) => r.setComponents(new StringSelectMenuBuilder().setCustomId('wf:menu').setPlaceholder('Otwórz panel swojego bota').addOptions(verifySectionOptions())));
  sep(b);
  footer(b);
  return b;
}

const verifyButton = (id, label, emoji, look = ButtonStyle.Secondary, disabled = false) => {
  const button = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(look).setDisabled(disabled);
  return emoji ? button.setEmoji(emoji) : button;
};
const linkButton = (label, emoji, url) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label).setEmoji(emoji).setURL(url);
const addRow = (b, ...items) => b.addActionRowComponents((r) => r.setComponents(...items));
const verifyBoxOf = (section, bot) => {
  const b = box(bot.suspended ? colors.danger : colors.brand);
  text(b, [title(verifySections[section][0], verifySections[section][1]), `-# 🔐 ${x} ${bot.name} • ${bot.guildName}${bot.suspended ? ' • wyłączony przez administrację' : ''}`].join('\n'));
  sep(b);
  return b;
};
/** Menu części panelu pod każdym widokiem i stopka. */
function verifyNav(b, bot) {
  sep(b);
  addRow(b, new StringSelectMenuBuilder().setCustomId(`wf:nav:${bot.id}`).setPlaceholder('Przejdź do innej części').addOptions(verifySectionOptions()));
  footer(b);
  return b;
}

const verifyHelpView = () => {
  const b = box();
  text(
    b,
    [
      title('Jak to działa', '💡'),
      '>>> ' +
        [
          '**1.** Utwórz bota: nasz (dodajesz go przyciskiem na serwer) albo własny, z Twoją nazwą i awatarem.',
          '**2.** Podaj ID serwera i rolę dla zweryfikowanych. Rola bota musi być wyżej niż ta rola.',
          '**3.** Skopiuj swój link i wstaw go, gdzie chcesz, np. pod przycisk w swoim bocie. Osoby logują się przez Discorda i dostają rolę.',
          '**4.** Gdy stracisz serwer, zrób nowy, dodaj na niego bota i użyj **Pull**.',
        ].join('\n'),
    ].join('\n'),
  );
  sep(b);
  text(b, ['-# ⚠️ Pull działa tylko dla osób, które same się zweryfikowały. Każda może cofnąć zgodę, wtedy jej wpis jest nieaktywny.', `-# 🛡️ Dodasz osoby tylko na serwer, na którym jesteś administratorem, najwyżej na ${verifyRules.targetsPerWeek} nowe serwery w tygodniu.`].join('\n'));
  addRow(b, verifyButton('wf:new', 'Utwórz bota', '➕', ButtonStyle.Primary));
  footer(b);
  return b;
};

function verifyNewView(section = null) {
  const b = box();
  text(b, [title('Nowy bot weryfikacji', '➕'), section ? `>>> Najpierw utwórz bota, potem otworzysz część **${verifySections[section][0]}**.` : null].filter(Boolean).join('\n'));
  sep(b);
  text(
    b,
    [
      `### 🤖 ${x} Nasz czy własny?`,
      verifyShared ? point('**Nasz bot:** nic nie ustawiasz. Dodajesz go na serwer przyciskiem i podajesz ID serwera.') : point('**Nasz bot:** jeszcze niedostępny, użyj własnego.'),
      point('**Własny bot:** Twoja nazwa i awatar. Potrzebujesz tokena i Client Secret z Developer Portal.'),
      `### ⚙️ ${x} Własny bot krok po kroku`,
      `${c} ${x} **1.** Developer Portal → OAuth2 → Redirects → dodaj:\n\`${verifyRedirect()}\`\nGeneral Information → Privacy Policy URL:\n\`${verifyPrivacy()}\``,
      `${c} ${x} **2.** OAuth2 → **Reset Secret** (Client Secret) i Bot → **Reset Token** (token).`,
      `${c} ${x} **3.** Dodaj bota na serwer z prawami: **Tworzenie zaproszeń**, **Zarządzanie rolami**, **Wyświetlanie kanałów**, **Wysyłanie wiadomości**, **Osadzanie linków**. Bez administratora.`,
    ].join('\n'),
  );
  text(b, `-# 🔒 ${x} Token i Client Secret zapisujemy zaszyfrowane i nigdzie ich nie pokazujemy. Wpisuj je tylko w okienku, nigdy na czacie.`);
  sep(b);
  addRow(b, verifyButton('wf:newshared', 'Nasz bot', '🤖', ButtonStyle.Primary, !verifyShared), verifyButton('wf:newown', 'Własny bot', '🔑', ButtonStyle.Secondary));
  if (verifyShared) addRow(b, linkButton('Dodaj naszego bota na serwer', '➕', verifyInvite(verifyShared.appId)));
  footer(b);
  return b;
}

const verifyField = (id, label, placeholder, { description = null, max = 100, required = true, value = null, long = false } = {}) => {
  const input = new TextInputBuilder().setCustomId(id).setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setPlaceholder(placeholder).setMaxLength(max).setRequired(required);
  if (value) input.setValue(String(value).slice(0, max));
  const l = new LabelBuilder().setLabel(label).setTextInputComponent(input);
  return description ? l.setDescription(description) : l;
};
const verifyModal = (id, name, ...fields) => new ModalBuilder().setCustomId(id).setTitle(name).addLabelComponents(...fields);
const guildField = (value = null) => verifyField('guild', 'ID serwera', 'np. 123456789012345678', { description: 'Tryb dewelopera → przytrzymaj serwer → Kopiuj ID serwera.', max: 20, value });
const roleField = (value = null) => verifyField('role', 'ID roli dla zweryfikowanych', 'puste = bez roli', { description: 'Ustawienia serwera → Role → Kopiuj ID roli.', max: 20, required: false, value });
const verifyNewModal = (kind) =>
  kind === 'own'
    ? verifyModal('wf:newsubmit:own', '🔐 Własny bot weryfikacji', verifyField('token', 'Token bota', 'Developer Portal → Bot → Reset Token', { max: 120 }), verifyField('secret', 'Client Secret', 'Developer Portal → OAuth2 → Reset Secret', { max: 80 }), guildField(), roleField())
    : verifyModal('wf:newsubmit:shared', '🔐 Nasz bot weryfikacji', verifyField('name', 'Nazwa (widzisz ją tylko Ty)', 'np. Weryfikacja mój serwer', { max: 32 }), guildField(), roleField());

function verifyMineView(list, note = null) {
  const b = box();
  text(b, [title('Moje boty weryfikacji', '🤖'), note, ...list.map((bot) => row(`${bot.suspended ? '⛔' : '🟢'} ${bot.name}`, `${bot.guildName} • osób: **${Object.keys(bot.members).length}**`))].filter(Boolean).join('\n'));
  sep(b);
  addRow(b, new StringSelectMenuBuilder().setCustomId('wf:pick').setPlaceholder('Wybierz bota').addOptions(list.slice(0, 25).map((bot) => ({ label: bot.name, value: bot.id, description: bot.guildName.slice(0, 100), emoji: selectEmoji('🔐') }))));
  if (list.length < verifyRules.botsPerUser) addRow(b, verifyButton('wf:new', 'Utwórz kolejnego', '➕'));
  footer(b);
  return b;
}

/** Dane dashboardu z ostatnich dni. */
function verifyStats(bot, days) {
  const keys = Array.from({ length: days }, (_, n) => dayKey(Date.now() - (days - 1 - n) * DAY));
  const series = keys.map((key) => ({ key, ...(bot.daily[key] ?? { ok: 0, no: 0, vpn: 0 }) }));
  const members = Object.values(bot.members);
  const countries = new Map();
  for (const m of members) countries.set(m.country, (countries.get(m.country) ?? 0) + 1);
  const sum = (k) => series.reduce((n, d) => n + d[k], 0);
  return { series, total: members.length, active: members.filter((m) => !m.dead).length, ok: sum('ok'), no: sum('no'), vpn: sum('vpn'), countries: [...countries].sort((a, b) => b[1] - a[1]) };
}
/** Wykres weryfikacji dzień po dniu (PNG). Bez biblioteki do rysowania zostają same liczby. */
async function verifyChart(series) {
  const lib = await loadCanvas();
  if (!lib) return null;
  const [W, H, L, R, T, B] = [1200, 440, 64, 24, 64, 52];
  const canvas = lib.createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const font = (size, weight = 'regular') => (ctx.font = `${size}px "${shopFont[weight]}"`);
  ctx.fillStyle = '#111821';
  ctx.fillRect(0, 0, W, H);
  const top = Math.max(...series.map((d) => d.ok));
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find((s) => s * 5 >= top) ?? Math.ceil(top / 5);
  const lines = Math.max(1, Math.ceil(top / step));
  const max = step * lines;
  const y = (v) => T + (H - T - B) * (1 - v / max);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8eff6';
  font(24, 'semibold');
  ctx.fillText('Weryfikacje dziennie', L, 32);
  font(18);
  for (let n = 0; n <= lines; n++) {
    ctx.fillStyle = n ? '#22303f' : '#3b4b5c';
    ctx.fillRect(L, Math.round(y(step * n)), W - L - R, 1);
    ctx.fillStyle = '#93a4b5';
    ctx.textAlign = 'right';
    ctx.fillText(String(step * n), L - 12, y(step * n));
  }
  const slot = (W - L - R) / series.length;
  const width = Math.min(28, Math.max(3, slot - (series.length > 40 ? 2 : 6)));
  const peak = series.reduce((a, d, n) => (d.ok > series[a].ok ? n : a), 0);
  ctx.textAlign = 'center';
  series.forEach((d, n) => {
    const cx = L + slot * n + slot / 2;
    if (d.ok) {
      const h = H - B - y(d.ok);
      const r = Math.min(4, width / 2, h);
      ctx.fillStyle = '#00b0f4';
      ctx.beginPath();
      ctx.roundRect(cx - width / 2, y(d.ok), width, h, [r, r, 0, 0]);
      ctx.fill();
    }
    const every = Math.ceil(series.length / 8);
    if ((series.length - 1 - n) % every === 0) {
      ctx.fillStyle = '#93a4b5';
      ctx.fillText(`${d.key.slice(8)}.${d.key.slice(5, 7)}`, Math.min(cx, W - R - 24), H - 26);
    }
    if (top && n === peak) {
      ctx.fillStyle = '#e8eff6';
      ctx.fillText(String(d.ok), cx, y(d.ok) - 14);
    }
  });
  return canvas.encode('png');
}
async function verifyDashView(bot, days = 30) {
  const s = verifyStats(bot, days);
  const b = verifyBoxOf('dash', bot);
  text(
    b,
    '>>> ' +
      [
        row('👥 Zweryfikowani', `**${s.total}** • aktywni: **${s.active}** • cofnięta zgoda: **${s.total - s.active}**`),
        row(`✅ Ostatnie ${days} dni`, `**${s.ok}** weryfikacji`),
        row('❌ Odmowy', `**${s.no}** • w tym VPN: **${s.vpn}**`),
        row('🌍 Kraje', s.countries.slice(0, 6).map(([iso, n]) => `${flagOf(iso)} ${countryName(iso)} **${n}**`).join(', ') || 'brak danych'),
        row('🚀 Serwer zapasowy', bot.backupGuildId ? `**${bot.backupName}** • auto-dodawanie: ${bot.autoAdd ? 'włączone' : 'wyłączone'}` : 'nie ustawiony'),
      ].join('\n'),
  );
  const image = s.ok ? await verifyChart(s.series) : null;
  if (image) banner(b, 'attachment://wykres.png');
  else if (!s.ok) text(b, `-# 📊 ${x} W tym okresie nikt się jeszcze nie zweryfikował.`);
  addRow(b, ...[7, 30, 90].map((d) => verifyButton(`wf:dash:${bot.id}:${d}`, `${d} dni`, null, d === days ? ButtonStyle.Primary : ButtonStyle.Secondary, d === days)), verifyButton(`wf:dash:${bot.id}:${days}:o`, 'Odśwież', '🔄'));
  return { view: verifyNav(b, bot), files: image ? [new AttachmentBuilder(Buffer.from(image), { name: 'wykres.png' })] : [] };
}

function verifyPeopleView(bot, page = 1, query = '') {
  const q = query.toLowerCase();
  const mark = isIP(q) ? ipMark(bot, q) : null;
  const all = Object.entries(bot.members)
    .filter(([id, m]) => !q || id === q || m.ip === mark || m.name.toLowerCase().includes(q) || (m.note ?? '').toLowerCase().includes(q))
    .sort((a, b) => b[1].at - a[1].at);
  const pages = Math.max(1, Math.ceil(all.length / verifyRules.perPage));
  const n = Math.min(Math.max(Math.trunc(page) || 1, 1), pages);
  const list = all.slice((n - 1) * verifyRules.perPage, n * verifyRules.perPage);
  const b = verifyBoxOf('people', bot);
  text(
    b,
    [
      `-# ${q ? `Szukasz: ${cleanName(query)} • znaleziono: ${all.length}` : `Osób: ${all.length}`} • strona ${n} z ${pages}`,
      // Stan słowem przy każdej osobie, bez wspólnej legendy (wyglądała jak opis jednej osoby).
      list.map(([id, m]) => `${bot.blacklist.users[id] ? '🚫' : m.dead ? '💤' : '🟢'} <@${id}> **${m.name}** • ${bot.blacklist.users[id] ? 'zablokowany' : m.dead ? 'cofnięta zgoda' : 'aktywny'} • ${flagOf(m.country)}${showIp(bot, m.addr) ? ` \`${showIp(bot, m.addr)}\`` : ''} • ${ts(m.at, 'd')}${m.vpn ? ' • VPN' : ''}${m.note ? ' • 📝' : ''}`).join('\n') || (q ? 'Nikogo nie znaleziono.' : 'Nikt się jeszcze nie zweryfikował.'),
    ].filter(Boolean).join('\n'),
  );
  if (list.length) addRow(b, new StringSelectMenuBuilder().setCustomId(`wf:person:${bot.id}`).setPlaceholder('Zarządzaj osobą').addOptions(list.map(([id, m]) => ({ label: m.name.slice(0, 100), value: id, description: id }))));
  addRow(b, verifyButton(`wf:people:${bot.id}:${n - 1}`, 'Poprzednia', '⬅️', ButtonStyle.Primary, n <= 1 || Boolean(q)), verifyButton(`wf:people:${bot.id}:${n + 1}`, 'Następna', '➡️', ButtonStyle.Primary, n >= pages || Boolean(q)), verifyButton(`wf:find:${bot.id}`, 'Szukaj', '🔍'));
  return verifyNav(b, bot);
}

function verifyPersonView(bot, userId) {
  const m = bot.members[userId];
  const blocked = bot.blacklist.users[userId];
  const traces = bot.events.some((e) => e.userId === userId);
  const twins = m ? twinsOf(bot, userId, m.ip) : [];
  const b = verifyBoxOf('people', bot);
  text(
    b,
    m || blocked || traces
      ? '>>> ' +
          [
            row('Osoba', `<@${userId}> • \`${userId}\``),
            m ? row('Nazwa', `**${m.name}**`) : null,
            row('Konto założone', ts(Date.now() - accountAge(userId))),
            m ? row('Zweryfikowany', `${ts(m.at, 'f')}${m.first !== m.at ? ` • pierwszy raz ${ts(m.first, 'd')}` : ''}`) : point('Nie ma na liście (odmowa albo wpis usunięty).'),
            m ? row('🌐 Adres IP', showIp(bot, m.addr) ? `\`${showIp(bot, m.addr)}\`` : 'nieczytelny albo sprzed tej funkcji') : null,
            m ? row('Skąd', `${flagOf(m.country)} ${countryName(m.country)}${m.net ? ` • ${cleanName(m.net)}` : ''} • VPN: ${m.vpn === null ? 'nie sprawdzono' : m.vpn ? 'tak' : 'nie'}`) : null,
            m ? row('Zgoda', m.dead ? '💤 cofnięta, nie da się dodać na serwer' : '🟢 aktywna') : null,
            twins.length ? row('Ten sam adres', twins.slice(0, 10).map((id) => `<@${id}>`).join(', ')) : null,
            blocked ? row('🚫 Zablokowany', ts(blocked.at, 'd')) : null,
            m?.note ? row('📝 Notatka', cleanName(m.note)) : null,
          ].filter(Boolean).join('\n')
      : 'Nie ma takiej osoby na liście.',
  );
  const id = `${bot.id}:${userId}`;
  if (m || blocked || traces) {
    addRow(
      b,
      verifyButton(`wf:pullone:${id}`, 'Dodaj na serwer', '🚀', ButtonStyle.Primary, !m || m.dead || Boolean(blocked)),
      blocked ? verifyButton(`wf:unblock:${id}`, 'Odblokuj', '✅', ButtonStyle.Success) : verifyButton(`wf:block:${id}`, 'Zablokuj', '🚫', ButtonStyle.Danger),
      ...(m && !bot.blacklist.ips[m.ip] ? [verifyButton(`wf:blockip:${id}`, 'Zablokuj z adresem', '🌐', ButtonStyle.Danger)] : []),
    );
    if (m || traces) addRow(b, ...(m ? [verifyButton(`wf:note:${id}`, 'Notatka', '📝')] : []), verifyButton(`wf:forget:${id}`, 'Usuń wpis', '🗑️', ButtonStyle.Danger));
  }
  addRow(b, verifyButton(`wf:people:${bot.id}:1`, 'Wróć do listy', '↩️'));
  return verifyNav(b, bot);
}

function verifyPullView(bot) {
  const b = verifyBoxOf('pull', bot);
  const job = verifyPulls.get(bot.id);
  if (job) {
    text(b, `>>> ${pullSummary(job).join('\n')}`);
    addRow(b, verifyButton(`wf:pull:${bot.id}`, 'Odśwież', '🔄'), verifyButton(`wf:pullstop:${bot.id}`, 'Zatrzymaj', '⛔', ButtonStyle.Danger));
    return verifyNav(b, bot);
  }
  text(
    b,
    [
      '>>> ' + [row('Do dodania', `**${pullList(bot).length}** osób`), row('Serwer zapasowy', bot.backupGuildId ? `**${bot.backupName}**` : 'nie ustawiony'), row('Auto-dodawanie', bot.autoAdd ? '✅ każda nowa osoba trafia od razu na serwer zapasowy' : 'wyłączone')].join('\n'),
      '',
      point('Najpierw dodaj bota weryfikacji na nowy serwer (przycisk niżej).'),
      point('Dodawanie trwa około sekundy na osobę. Osoby, które już tam są, bot pomija.'),
      point(`Musisz być administratorem nowego serwera. Najwyżej ${verifyRules.targetsPerWeek} nowe serwery w tygodniu.`),
    ].join('\n'),
  );
  addRow(b, verifyButton(`wf:pullm:${bot.id}`, 'Rozpocznij Pull', '🚀', ButtonStyle.Success, !pullList(bot).length), verifyButton(`wf:auto:${bot.id}`, 'Serwer zapasowy', '🏠', ButtonStyle.Primary), linkButton('Dodaj bota na serwer', '➕', verifyInvite(verifyApp(bot).appId ?? '0')));
  return verifyNav(b, bot);
}
const verifyPullModal = (bot, userId = null) =>
  verifyModal(
    `wf:pullsubmit:${bot.id}${userId ? `:${userId}` : ''}`,
    userId ? '🚀 Dodaj osobę na serwer' : '🚀 Pull na serwer',
    guildField(bot.backupGuildId),
    ...(userId ? [] : [verifyField('country', 'Tylko z kraju', 'np. Polska albo PL, puste = wszyscy', { max: 40, required: false }), verifyField('days', 'Zweryfikowani w ostatnich dniach', 'np. 30, puste = wszyscy', { max: 4, required: false }), verifyField('limit', 'Ile osób najwyżej', 'np. 100, puste = wszyscy', { max: 6, required: false })]),
  );

/** Adres z blacklisty, a gdy osoba usunęła swoje dane, sam początek skrótu. */
const blackIp = (bot, mark) => showIp(bot, bot.blacklist.ips[mark]?.addr) ?? mark.slice(0, 6);
function verifyBlackView(bot) {
  const bl = bot.blacklist;
  const b = verifyBoxOf('black', bot);
  const some = (list, n = 12) => (list.length ? `${list.slice(-n).reverse().join(', ')}${list.length > n ? ` i ${list.length - n} więcej` : ''}` : 'brak');
  text(
    b,
    '>>> ' +
      [
        row(`👤 Osoby (${Object.keys(bl.users).length})`, some(Object.keys(bl.users).map((id) => `<@${id}>`))),
        row(`🌐 Adresy (${Object.keys(bl.ips).length})`, some(Object.entries(bl.ips).map(([mark, e]) => `\`${blackIp(bot, mark)}\`${e.userId ? ` od <@${e.userId}>` : ''}`))),
        row(`🌍 Kraje (${bl.countries.length})`, some(bl.countries.map((iso) => `${flagOf(iso)} ${countryName(iso)}`))),
        row(`📡 Dostawcy (${bl.networks.length})`, some(bl.networks.map((v) => `\`${v}\``))),
      ].join('\n'),
  );
  const entries = [
    ...Object.keys(bl.users).map((id) => ['u', id, `Osoba ${bot.members[id]?.name ?? id}`]),
    ...Object.keys(bl.ips).map((mark) => ['i', mark, `Adres ${blackIp(bot, mark)}`]),
    ...bl.countries.map((iso) => ['c', iso, `Kraj ${countryName(iso)}`]),
    ...bl.networks.map((v) => ['n', v, `Dostawca ${v}`]),
  ];
  addRow(b, verifyButton(`wf:bladd:${bot.id}`, 'Dodaj do blacklisty', '➕', ButtonStyle.Primary), ...(entries.length > 25 ? [verifyButton(`wf:blrem:${bot.id}`, 'Zdejmij inny wpis', '✅')] : []));
  if (entries.length) addRow(b, new StringSelectMenuBuilder().setCustomId(`wf:bldel:${bot.id}`).setPlaceholder('Zdejmij z blacklisty').addOptions(entries.slice(-25).reverse().map(([k, v, label]) => ({ label: label.slice(0, 100), value: `${k}|${v}`.slice(0, 100) }))));
  return verifyNav(b, bot);
}
const blackKinds = { user: 'Osoba (ID)', ip: 'Adres IP', country: 'Kraj', net: 'Dostawca internetu' };
const verifyBlackModal = (bot, remove = false) =>
  verifyModal(
    `wf:${remove ? 'blremove' : 'blsubmit'}:${bot.id}`,
    remove ? '✅ Zdejmij z blacklisty' : '🚫 Dodaj do blacklisty',
    new LabelBuilder().setLabel(remove ? 'Co odblokowujesz' : 'Co blokujesz').setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId('kind').addOptions(Object.entries(blackKinds).map(([value, label]) => ({ label, value })))),
    verifyField('value', 'Wartość', 'np. 123456789012345678, Niemcy, NordVPN', { description: 'Kraj: nazwa albo kod. Dostawca: część nazwy albo numer AS.', max: 60 }),
  );

const eventWords = {
  ok: ['✅', 'zweryfikowano'], no: ['❌', 'odmowa'], del: ['🗑️', 'usunięto wpis'], off: ['💤', 'cofnięta autoryzacja'], pull: ['🚀', 'Pull na'], block: ['🚫', 'blokada'], unblock: ['✅', 'zdjęta blokada'], set: ['⚙️', 'zmiana'],
};
function verifyLogsView(bot) {
  const b = verifyBoxOf('logs', bot);
  const lines = bot.events.slice(0, 15).map((e) => {
    const [emoji, word] = eventWords[e.type] ?? ['•', e.type];
    return `${ts(e.at, 'd')} ${ts(e.at, 't')} ${emoji} ${word} ${e.userId ? `<@${e.userId}>` : `**${cleanName(e.name)}**`}${showIp(bot, e.addr) ? ` • \`${showIp(bot, e.addr)}\`` : ''}${e.reason ? ` • ${e.reason}` : ''}${e.count !== undefined ? ` • dodano: ${e.count}` : ''}`;
  });
  text(b, [row('Gdzie idą logi', bot.logs.webhook ? 'webhook' : bot.logs.channelId ? `<#${bot.logs.channelId}>` : 'tylko tutaj'), bot.logs.webhook || bot.logs.channelId ? row('Adres IP na kanale logów', bot.logs.ip ? '✅ tak, widzi go każdy, kto ma dostęp do kanału' : 'nie, tylko w tym panelu') : null, bot.logs.problem ? `⚠️ Ostatni błąd wysyłki: \`${cleanName(bot.logs.problem)}\`` : null, '', lines.join('\n') || 'Nic się jeszcze nie wydarzyło.'].filter((l) => l !== null).join('\n'));
  addRow(b, verifyButton(`wf:logm:${bot.id}`, 'Ustaw kanał albo webhook', '📜', ButtonStyle.Primary), ...(bot.logs.webhook || bot.logs.channelId ? [verifyButton(`wf:logip:${bot.id}`, `IP w logach: ${bot.logs.ip ? 'wyłącz' : 'włącz'}`, '🌐', bot.logs.ip ? ButtonStyle.Secondary : ButtonStyle.Success)] : []), verifyButton(`wf:logs:${bot.id}`, 'Odśwież', '🔄'));
  return verifyNav(b, bot);
}
function verifyLookView(bot) {
  const d = bot.design;
  const b = verifyBoxOf('page', bot);
  text(b, ['>>> ' + [row('Tytuł', `**${cleanName(d.title)}**`), row('Opis', String(d.text).replace(/[`*]/g, '')), row('Kolor', `\`${d.color}\``), row('Logo', d.logo ? 'ustawione' : 'brak'), row('Baner', d.banner ? 'ustawiony' : 'brak')].join('\n'), `-# 🎨 ${x} Logo, baner i kolor widać po zalogowaniu, tytuł i opis na stronie z informacjami. Obrazki wysyłasz prosto z telefonu.`].join('\n'));
  addRow(b, verifyButton(`wf:lookm:${bot.id}`, 'Zmień wygląd', '🎨', ButtonStyle.Primary), linkButton('Zobacz stronę', '🔗', verifyInfoLink(bot)), ...(d.logo || d.banner ? [verifyButton(`wf:lookclear:${bot.id}`, 'Usuń obrazki', '🗑️')] : []));
  return verifyNav(b, bot);
}
const verifyLookModal = (bot) =>
  verifyModal(
    `wf:looksubmit:${bot.id}`,
    '🎨 Wygląd strony',
    verifyField('title', 'Tytuł', 'np. Weryfikacja na serwerze', { max: 60, value: bot.design.title }),
    verifyField('text', 'Opis', 'Napisz, po co jest weryfikacja', { max: 400, value: bot.design.text, long: true }),
    verifyField('color', 'Kolor (hex)', 'np. #00B0F4', { max: 7, value: bot.design.color }),
    ...[['logo', 'Logo', 'Kwadratowe. Puste = zostaje obecne.'], ['banner', 'Baner', 'Szeroki obrazek na górze strony. Puste = zostaje obecny.']].map(([id, label, hint]) =>
      new LabelBuilder().setLabel(label).setDescription(hint).setFileUploadComponent(new FileUploadBuilder().setCustomId(id).setMinValues(0).setMaxValues(1).setRequired(false)),
    ),
  );

function verifyRulesView(bot) {
  const r = bot.rules;
  const b = verifyBoxOf('rules', bot);
  const on = (v) => (v ? '✅ włączone' : 'wyłączone');
  text(
    b,
    '>>> ' +
      [
        row('Blokada VPN i proxy', on(r.vpn)),
        row('Blokada drugich kont', on(r.alts)),
        row('Najmłodsze konto', r.minAge ? `**${r.minAge} dni**` : 'bez limitu'),
        row('Przycisk po weryfikacji', r.redirect ? r.redirect : 'otwiera serwer w Discordzie'),
      ].join('\n'),
  );
  text(b, ['-# ⚠️ Blokada drugich kont odrzuca też rodzinę i sieć komórkową, bo wiele osób ma tam ten sam adres.', '-# 💡 Gdy usługa od VPN nie odpowie, osoba przechodzi, a w logach jest dopisek „nie sprawdzono”.'].join('\n'));
  addRow(
    b,
    verifyButton(`wf:flip:${bot.id}:vpn`, `VPN: ${r.vpn ? 'wyłącz' : 'włącz'}`, '🌐', r.vpn ? ButtonStyle.Secondary : ButtonStyle.Success),
    verifyButton(`wf:flip:${bot.id}:alts`, `Drugie konta: ${r.alts ? 'wyłącz' : 'włącz'}`, '👥', r.alts ? ButtonStyle.Secondary : ButtonStyle.Success),
    verifyButton(`wf:rulesm:${bot.id}`, 'Wiek konta i link', '✏️', ButtonStyle.Primary),
  );
  return verifyNav(b, bot);
}
function verifyBotView(bot) {
  const b = verifyBoxOf('bot', bot);
  text(b, '>>> ' + [row('Rodzaj', bot.kind === 'own' ? 'własny bot' : 'nasz bot'), row('Serwer', `**${bot.guildName}** • \`${bot.guildId}\``), row('Rola', bot.roleId ? `**${bot.roleName}** • \`${bot.roleId}\`` : 'bez roli'), row('Utworzony', ts(bot.createdAt, 'd'))].join('\n'));
  addRow(b, verifyButton(`wf:botm:${bot.id}`, 'Zmień serwer i rolę', '✏️', ButtonStyle.Primary), ...(bot.kind === 'own' ? [verifyButton(`wf:tokenm:${bot.id}`, 'Zmień token', '🔑')] : []), verifyButton(`wf:del:${bot.id}`, 'Usuń bota', '🗑️', ButtonStyle.Danger));
  return verifyNav(b, bot);
}
function verifyLinksView(bot) {
  const b = verifyBoxOf('links', bot);
  text(b, [row('Link do weryfikacji (autoryzacja Discorda)', ''), codeBlock(verifyLink(bot)), row('Link do dodania bota', ''), codeBlock(verifyInvite(verifyApp(bot).appId ?? '0')), ...(bot.kind === 'own' ? [row('Redirect w Developer Portal', ''), codeBlock(verifyRedirect())] : [])].join('\n'));
  text(b, `-# 🔗 ${x} Link wstaw, gdzie chcesz, także w swoim bocie. Hostingu nie potrzebujesz. Dopisz obok, że weryfikacja zapisuje adres IP.`);
  addRow(b, verifyButton(`wf:copy:${bot.id}`, 'Skopiuj link', '🔗', ButtonStyle.Success), linkButton('Otwórz link', '🌐', verifyLink(bot)));
  return verifyNav(b, bot);
}
function verifyDeleteView(bot) {
  const b = verifyBoxOf('bot', bot);
  text(b, `⚠️ **Usunąć bota ${bot.name}?**\n>>> Skasujemy **${Object.keys(bot.members).length}** zweryfikowanych osób, ustawienia i historię, a zgody w Discordzie zostaną cofnięte. Tego nie da się odwrócić.`);
  addRow(b, verifyButton(`wf:delyes:${bot.id}`, 'Tak, usuń wszystko', '🗑️', ButtonStyle.Danger), verifyButton(`wf:bot:${bot.id}`, 'Zostaw', '↩️'));
  return verifyNav(b, bot);
}

const verifyViews = {
  dash: (bot) => verifyDashView(bot), people: (bot) => verifyPeopleView(bot), pull: verifyPullView, black: verifyBlackView, logs: verifyLogsView, page: verifyLookView,
  rules: verifyRulesView, bot: verifyBotView, links: verifyLinksView,
};
/** Który bot jest teraz otwarty u danej osoby. */
const verifyChoice = new Map();
const verifyOwned = (userId) => [...verifyBots.values()].filter((bot) => bot.ownerId === userId).sort((a, b) => a.createdAt - b.createdAt);
/** Otwiera część panelu: bez bota pokazuje tworzenie, przy kilku botach bierze ostatnio wybranego. */
async function verifySection(userId, section, bot = null) {
  if (section === 'help') return verifyHelpView();
  if (section === 'new') return verifyNewView();
  const mine = verifyOwned(userId);
  if (!mine.length) return verifyNewView(section === 'mine' ? null : section);
  if (section === 'mine') return verifyMineView(mine);
  const chosen = bot ?? mine.find((o) => o.id === verifyChoice.get(userId)) ?? (mine.length === 1 ? mine[0] : null);
  return chosen ? verifyViews[section](chosen) : verifyMineView(mine, point('Masz kilku botów, wybierz jednego.'));
}

const httpsLink = (value, hosts = null) => {
  const v = String(value ?? '').trim();
  if (!v) return null;
  let u;
  try {
    u = new URL(v);
  } catch {
    u = null;
  }
  if (!u || u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.') || /[\s"'<>()]/.test(v)) throw userError('Link musi zaczynać się od `https://` i prowadzić prosto do pliku albo strony.');
  if (hosts && !hosts.test(u.hostname)) throw userError('Ten link może prowadzić tylko do Discorda, np. `https://discord.gg/…`.');
  return u.href.slice(0, 500);
};
const idValue = (value, what, optional = false) => {
  const v = String(value ?? '').trim();
  if (!v && optional) return null;
  if (!/^\d{17,20}$/.test(v)) throw userError(`${what} to same cyfry (17-20). Włącz tryb dewelopera w Discordzie i skopiuj ID.`);
  return v;
};
const hexValue = (value) => {
  const v = `#${String(value ?? '').trim().replace(/^#/, '')}`;
  if (!/^#[0-9a-f]{6}$/i.test(v)) throw userError('Kolor wpisz jako 6 znaków hex, np. `#00B0F4`.');
  return v;
};
const wholeNumber = (value, what, max) => {
  const v = String(value ?? '').trim();
  if (!v) return null;
  if (!/^\d+$/.test(v) || Number(v) < 1 || Number(v) > max) throw userError(`${what}: wpisz liczbę od 1 do ${max} albo zostaw puste.`);
  return Number(v);
};

async function createVerifyBot(i, kind) {
  const value = (id) => i.fields.getTextInputValue(id)?.trim() || '';
  const g = guild(i.guildId);
  if (verifyOwned(i.user.id).length >= verifyRules.botsPerUser) throw userError(`Masz już ${verifyRules.botsPerUser} boty weryfikacji. Usuń jednego, żeby dodać nowego.`);
  if (verifyBots.size >= verifyRules.bots) throw userError('Osiągnęliśmy limit botów. Napisz do nas w tickecie.');
  if (verifyConfig.tylkoKlienci && !isAdmin(i.member) && !ownServers(g, i.user.id).length && !salesOf(g).some((s) => s.userId === i.user.id)) throw userError('Boty weryfikacji są dla naszych klientów. Kup dowolnego bota albo hosting i wróć tutaj.');
  if (tooMany(`n|${i.user.id}`, 10, 3600_000)) throw userError('Za dużo prób. Spróbuj za godzinę.');
  const guildId = idValue(value('guild'), 'ID serwera');
  const roleId = idValue(value('role'), 'ID roli', true);
  let id;
  do id = randomBytes(6).toString('hex').slice(0, 10);
  while (verifyBots.has(id));
  const bot = { id, ownerId: i.user.id, home: i.guildId, kind, name: cleanName(value('name') || 'Weryfikacja').slice(0, 32) };
  if (kind === 'own') {
    const token = value('token').replace(/^Bot\s+/i, '');
    const secret = value('secret');
    if (!TOKEN_RE.test(token)) throw userError('To nie wygląda na token bota. Skopiuj go z Developer Portal → Bot → **Reset Token**.');
    if (!/^[\w-]{20,80}$/.test(secret)) throw userError('To nie wygląda na Client Secret. Skopiuj go z Developer Portal → OAuth2 → **Reset Secret**.');
    if (token === i.client.token || token === verifyConfig.token) throw userError('To token naszego bota. Wpisz token swojego bota.');
    const app = await checkVerifyApp(token, secret);
    Object.assign(bot, { name: cleanName(app.name).slice(0, 32), appId: app.appId, userId: app.userId, token: seal(token, `${id}:token`), secret: seal(secret, `${id}:secret`), redirectOk: app.redirects.includes(verifyRedirect()), privacyOk: app.privacy });
  } else if (!verifyShared) throw userError('Nasz bot jest chwilowo niedostępny. Użyj własnego.');
  const access = await verifyGuildAccess(bot, guildId, i.user.id);
  const wrong = checkVerifyRole(access, roleId);
  if (wrong) throw userError(wrong);
  Object.assign(bot, {
    guildId, guildName: access.name, roleId, roleName: roleId ? cleanName(access.guild.roles.find((r) => r.id === roleId).name) : null,
    backupGuildId: null, backupName: null, autoAdd: false, createdAt: Date.now(), suspended: false,
    design: { title: `Weryfikacja: ${access.name}`.slice(0, 60), text: 'Zaloguj się przez Discorda, żeby wejść na serwer. Trwa to kilka sekund.', color: '#00b0f4', logo: access.guild.icon ? `https://cdn.discordapp.com/icons/${guildId}/${access.guild.icon}.png?size=256` : null, banner: null },
    rules: { vpn: false, alts: false, minAge: 0, redirect: null },
    blacklist: { users: {}, ips: {}, countries: [], networks: [] },
    logs: { channelId: null, webhook: null }, targets: [], members: {}, events: [], daily: {},
  });
  verifyBots.set(id, fixBotName(bot));
  saveVerify(bot);
  verifyChoice.set(i.user.id, id);
  await hostingLog(i.client, i.guildId, [`### 🔐 ${x} Nowy bot weryfikacji`, row('Właściciel', `<@${i.user.id}>`), row('Serwer', bot.guildName), row('Rodzaj', kind === 'own' ? 'własny bot' : 'nasz bot')].join('\n'));
  const b = verifyBoxOf('links', bot);
  text(
    b,
    [
      '✅ **Bot weryfikacji gotowy.** To Twój link do autoryzacji Discorda. Skopiuj go i wstaw, gdzie chcesz: na kanał, do ogłoszenia albo pod przycisk w swoim bocie.',
      codeBlock(verifyLink(bot)),
      point('Hostingu nie potrzebujesz. Strona i bot działają u nas.'),
      kind === 'own' && !bot.redirectOk ? `⚠️ Dodaj jeszcze w Developer Portal → OAuth2 → Redirects ten adres, bez niego logowanie nie zadziała:\n\`${verifyRedirect()}\`` : null,
      kind === 'own' && !bot.privacyOk ? `⚠️ W General Information → Privacy Policy URL wpisz \`${verifyPrivacy()}\`. Discord pokaże go osobom w oknie autoryzacji.` : null,
      access.canInvite ? null : '⚠️ Bot nie ma prawa **Tworzenie zaproszeń**, więc Pull na ten serwer nie zadziała.',
      point('Potem ustaw kanał logów i zabezpieczenia.'),
    ].filter(Boolean).join('\n'),
  );
  addRow(b, verifyButton(`wf:copy:${bot.id}`, 'Skopiuj link', '🔗', ButtonStyle.Success), linkButton('Otwórz link', '🌐', verifyLink(bot)));
  return verifyNav(b, bot);
}

/** Ostatnio otwarta część panelu. Postęp Pulla odświeżamy tylko komuś, kto na niego patrzy. */
const verifyScreen = new Map();
const watchingPull = (userId) => ['pull', 'pullsubmit', 'pullstop'].includes(verifyScreen.get(userId));

/** Pokazuje widok w tej samej wiadomości (albo odpowiedź odłożoną wcześniej). */
async function verifyShow(i, shown) {
  const { view, files = [] } = shown.view ? shown : { view: shown };
  return i.editReply({ components: [view], files, attachments: [], flags: V2, allowedMentions: { parse: [] } });
}
/** Kanał musi być na serwerze tego bota, inaczej wspólny bot mógłby pisać na cudzym serwerze. */
async function verifyChannel(bot, channelId) {
  const ch = await verifyBotRest(bot, 'GET', `/channels/${channelId}`).catch((err) => ([403, 404].includes(err.status) ? null : Promise.reject(err)));
  if (!ch || ![bot.guildId, bot.backupGuildId].filter(Boolean).includes(ch.guild_id)) throw userError('Bot weryfikacji nie widzi takiego kanału na Twoim serwerze. Sprawdź ID kanału i uprawnienia bota.');
  return ch;
}

const verifyModals = {
  pullm: (bot) => verifyPullModal(bot),
  pullone: (bot, userId) => verifyPullModal(bot, userId),
  auto: (bot) => verifyModal(`wf:autosubmit:${bot.id}`, '🏠 Serwer zapasowy', verifyField('guild', 'ID serwera zapasowego', 'puste = wyłącz', { max: 20, required: false, value: bot.backupGuildId, description: 'Musisz być tam administratorem, a bot weryfikacji musi tam być.' }), new LabelBuilder().setLabel('Auto-dodawanie').setDescription('Czy każda nowa osoba ma od razu trafiać na ten serwer.').setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId('auto').addOptions({ label: 'Tak, dodawaj od razu', value: 'tak', default: bot.autoAdd }, { label: 'Nie, dodam sam przez Pull', value: 'nie', default: !bot.autoAdd }))),
  find: (bot) => verifyModal(`wf:findsubmit:${bot.id}`, '🔍 Szukaj osoby', verifyField('query', 'Nazwa, ID, adres IP albo notatka', 'np. janek', { max: 60 })),
  note: (bot, userId) => verifyModal(`wf:notesubmit:${bot.id}:${userId}`, '📝 Notatka', verifyField('note', 'Notatka (widzisz ją tylko Ty)', 'puste = usuń', { max: 200, required: false, value: bot.members[userId]?.note })),
  bladd: (bot) => verifyBlackModal(bot),
  blrem: (bot) => verifyBlackModal(bot, true),
  logm: (bot) => verifyModal(`wf:logsubmit:${bot.id}`, '📜 Gdzie wysyłać logi', verifyField('channel', 'ID kanału', 'puste = bez kanału', { max: 20, required: false, value: bot.logs.channelId }), verifyField('webhook', 'Albo link webhooka', 'https://discord.com/api/webhooks/…', { max: 300, required: false, description: 'Webhook ma pierwszeństwo przed kanałem. Zapisujemy go zaszyfrowany.' })),
  lookm: verifyLookModal,
  rulesm: (bot) => verifyModal(`wf:rulessubmit:${bot.id}`, '🛡️ Wiek konta i link', verifyField('age', 'Najmłodsze konto (dni)', 'np. 14, puste = bez limitu', { max: 4, required: false, value: bot.rules.minAge || null }), verifyField('redirect', 'Link po weryfikacji', 'https://discord.gg/…', { max: 200, required: false, value: bot.rules.redirect })),
  botm: (bot) => verifyModal(`wf:botsubmit:${bot.id}`, '⚙️ Serwer i rola', guildField(bot.guildId), roleField(bot.roleId), verifyField('name', 'Nazwa (widzisz ją tylko Ty)', 'np. Weryfikacja mój serwer', { max: 32, value: bot.name })),
  tokenm: (bot) => verifyModal(`wf:tokensubmit:${bot.id}`, '🔑 Nowy token', verifyField('token', 'Token bota', 'Developer Portal → Bot → Reset Token', { max: 120 }), verifyField('secret', 'Client Secret', 'Developer Portal → OAuth2 → Reset Secret', { max: 80 })),
};

/** Dane zdarzenia blacklisty. Osoba idzie jako userId, dzięki temu na jej prośbę znika też z historii. */
const blackEvent = (list, value, label) => (list === 'users' ? { userId: value } : { name: label });
/** Wpis z formularza blacklisty: [lista, wartość, opis do historii]. */
function blackEntry(bot, kind, value) {
  if (kind === 'user') return ['users', idValue(value, 'ID osoby'), null];
  if (kind === 'ip') {
    if (!isIP(value)) throw userError('To nie jest adres IP. Przykład: `203.0.113.7`.');
    return ['ips', ipMark(bot, value), 'adres IP'];
  }
  if (kind === 'country') {
    const iso = countryCode(value);
    if (!iso) throw userError('Nie znam takiego kraju. Wpisz nazwę albo kod, np. `Niemcy` albo `DE`.');
    return ['countries', iso, countryName(iso)];
  }
  const net = value.length < 3 ? '' : cleanName(value);
  if (net.length < 3 || net === 'bez nazwy') throw userError('Wpisz co najmniej 3 znaki nazwy dostawcy albo numer AS.');
  return ['networks', net, net];
}
function dropBlack(bot, list, value) {
  const bl = bot.blacklist;
  if (Array.isArray(bl[list])) {
    const had = bl[list].includes(value);
    bl[list] = bl[list].filter((v) => v !== value);
    return had;
  }
  return Object.hasOwn(bl[list], value) && delete bl[list][value];
}

/** Zapis formularzy i kliknięcia. Zwraca widok do pokazania. */
const verifyActions = {
  async pullsubmit(i, bot, userId) {
    const v = (id) => i.fields.getTextInputValue(id)?.trim() || '';
    if (verifyPulls.has(bot.id)) throw userError('Jeden Pull już trwa. Poczekaj, aż się skończy.');
    if (verifyPulls.size >= verifyRules.pullsAtOnce) throw userError('Inni właściciele właśnie dodają osoby. Spróbuj za kilka minut.');
    const guildId = idValue(v('guild'), 'ID serwera');
    const filters = {};
    if (!userId) {
      if (v('country') && !(filters.country = countryCode(v('country')))) throw userError('Nie znam takiego kraju. Wpisz nazwę albo kod, np. `Polska` albo `PL`.');
      filters.days = wholeNumber(v('days'), 'Dni', 3650);
      filters.limit = wholeNumber(v('limit'), 'Ile osób', 100_000);
    }
    const list = userId ? pullList(bot).filter((id) => id === userId) : pullList(bot, filters);
    if (!list.length) throw userError('Nie ma osób, które pasują do tych ustawień i mają aktywną zgodę.');
    const access = await verifyGuildAccess(bot, guildId, i.user.id);
    if (!access.canInvite) throw userError(`Bot weryfikacji nie ma na serwerze **${access.name}** prawa **Tworzenie zaproszeń**.`);
    if (verifyPulls.has(bot.id)) throw userError('Jeden Pull już trwa. Poczekaj, aż się skończy.');
    if (!pullTargetAllowed(bot, guildId)) throw userError(`W tym tygodniu masz już ${verifyRules.targetsPerWeek} różne serwery. Następny dodasz za kilka dni.`);
    const job = { guildId, guildName: access.name, list, done: 0, added: 0, already: 0, dead: 0, full: 0, banned: 0, error: 0, stop: false };
    verifyPulls.set(bot.id, job);
    const started = Date.now();
    runPull(bot, job, () => (Date.now() - started < 13 * 60_000 && watchingPull(i.user.id) ? verifyShow(i, verifyPullView(bot)) : Promise.resolve()))
      .then(async () => {
        const done = box(job.failed ? colors.warning : colors.success);
        text(done, [title(job.stop ? 'Pull zatrzymany' : 'Pull zakończony', '🚀'), `>>> ${pullSummary(job).join('\n')}`, job.failed ? `⚠️ ${job.failed}` : null].filter(Boolean).join('\n'));
        // Interakcja żyje 15 minut. Po dłuższym Pullu wynik idzie w wiadomości prywatnej.
        if (Date.now() - started < 13 * 60_000) {
          if (watchingPull(i.user.id)) await verifyShow(i, verifyNav(done, bot));
          else await i.followUp({ components: [done], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });
        } else await sendHostingDm(i.client, i.user.id, done);
      })
      .catch((err) => console.warn('Pull (wynik):', err.message));
    return verifyPullView(bot);
  },
  pullstop(i, bot) {
    const job = verifyPulls.get(bot.id);
    if (job) job.stop = true;
    return verifyPullView(bot);
  },
  async autosubmit(i, bot) {
    const guildId = idValue(i.fields.getTextInputValue('guild'), 'ID serwera', true);
    if (guildId && guildId === bot.guildId) throw userError('Serwer zapasowy musi być inny niż główny.');
    const access = guildId ? await verifyGuildAccess(bot, guildId, i.user.id) : null;
    if (access && !access.canInvite) throw userError(`Bot weryfikacji nie ma na serwerze **${access.name}** prawa **Tworzenie zaproszeń**.`);
    if (guildId && !pullTargetAllowed(bot, guildId)) throw userError(`W tym tygodniu masz już ${verifyRules.targetsPerWeek} różne serwery. Następny dodasz za kilka dni.`);
    Object.assign(bot, { backupGuildId: guildId, backupName: access?.name ?? null, autoAdd: Boolean(guildId) && i.fields.getStringSelectValues('auto')?.[0] === 'tak' });
    verifyEvent(bot, 'set', { name: 'serwer zapasowy' });
    return verifyPullView(bot);
  },
  findsubmit(i, bot) {
    const q = i.fields.getTextInputValue('query')?.trim() ?? '';
    // Osoby po odmowie nie ma na liście, ale jest w historii: po ID otwieramy jej kartę.
    return !bot.members[q] && (bot.blacklist.users[q] || bot.events.some((e) => e.userId && e.userId === q)) ? verifyPersonView(bot, q) : verifyPeopleView(bot, 1, q);
  },
  person: (i, bot) => verifyPersonView(bot, i.values[0]),
  async block(i, bot, userId, { address = false } = {}) {
    const m = bot.members[userId];
    bot.blacklist.users[userId] ??= { at: Date.now() };
    if (address && m) bot.blacklist.ips[m.ip] ??= { at: Date.now(), userId, addr: m.addr };
    verifyEvent(bot, 'block', { userId, name: m?.name, reason: address ? 'razem z adresem' : undefined });
    if (bot.roleId) await verifyBotRest(bot, 'DELETE', `/guilds/${bot.guildId}/members/${userId}/roles/${bot.roleId}`, { reason: 'Blokada w weryfikacji' }).catch(() => {});
    return verifyPersonView(bot, userId);
  },
  blockip: (i, bot, userId) => verifyActions.block(i, bot, userId, { address: true }),
  unblock(i, bot, userId) {
    delete bot.blacklist.users[userId];
    for (const [mark, e] of Object.entries(bot.blacklist.ips)) if (e.userId === userId) delete bot.blacklist.ips[mark];
    verifyEvent(bot, 'unblock', { userId, name: bot.members[userId]?.name });
    return verifyPersonView(bot, userId);
  },
  notesubmit(i, bot, userId) {
    if (bot.members[userId]) bot.members[userId].note = i.fields.getTextInputValue('note')?.trim().slice(0, 200) || null;
    saveVerify(bot);
    return verifyPersonView(bot, userId);
  },
  async forget(i, bot, userId) {
    const had = await forgetMember(bot, userId);
    const traces = bot.events.filter((e) => e.userId === userId);
    // Usunięcie wpisu czyści też historię, żeby na prośbę osoby naprawdę nic po niej nie zostało (blokada zostaje).
    for (const e of traces) Object.assign(e, { userId: undefined, name: 'usunięta osoba', addr: undefined, country: undefined });
    for (const e of Object.values(bot.blacklist.ips)) if (e.userId === userId) delete e.addr;
    if (had || traces.length) verifyEvent(bot, 'del', { name: 'osoby' });
    return verifyPeopleView(bot);
  },
  blsubmit(i, bot) {
    const bl = bot.blacklist;
    if (Object.keys(bl.users).length + Object.keys(bl.ips).length + bl.countries.length + bl.networks.length >= 2000) throw userError('Blacklista jest pełna (2000 wpisów).');
    const [list, value, label] = blackEntry(bot, i.fields.getStringSelectValues('kind')?.[0], i.fields.getTextInputValue('value')?.trim() ?? '');
    if (value === bot.ownerId) throw userError('Nie możesz zablokować siebie.');
    if (list === 'ips') bl.ips[value] ??= { at: Date.now(), addr: sealIp(bot, i.fields.getTextInputValue('value').trim()) };
    else if (!Array.isArray(bl[list])) bl[list][value] ??= { at: Date.now() };
    else if (!bl[list].includes(value)) bl[list].push(value);
    verifyEvent(bot, 'block', blackEvent(list, value, label));
    return verifyBlackView(bot);
  },
  blremove(i, bot) {
    const [list, value, label] = blackEntry(bot, i.fields.getStringSelectValues('kind')?.[0], i.fields.getTextInputValue('value')?.trim() ?? '');
    if (!dropBlack(bot, list, value)) throw userError('Nie ma takiego wpisu na blackliście.');
    verifyEvent(bot, 'unblock', blackEvent(list, value, label));
    return verifyBlackView(bot);
  },
  bldel(i, bot) {
    const [kind, ...rest] = String(i.values[0]).split('|');
    const value = rest.join('|');
    const list = { u: 'users', i: 'ips', c: 'countries', n: 'networks' }[kind];
    if (list && dropBlack(bot, list, value)) verifyEvent(bot, 'unblock', blackEvent(list, value, kind === 'i' ? 'adres IP' : value));
    return verifyBlackView(bot);
  },
  async logsubmit(i, bot) {
    const channelId = idValue(i.fields.getTextInputValue('channel'), 'ID kanału', true);
    const hook = i.fields.getTextInputValue('webhook')?.trim() || null;
    const parts = hook ? /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d{17,20}\/[\w-]{40,100})\/?$/.exec(hook) : null;
    if (hook && !parts) throw userError('To nie jest link webhooka Discorda. Skopiuj go z: Ustawienia kanału → Integracje → Webhooki.');
    if (channelId) await verifyChannel(bot, channelId);
    // Nowe miejsce logów może widzieć ktoś inny, więc adresy IP trzeba tam włączyć jeszcze raz.
    bot.logs = { channelId, webhook: parts ? seal(parts[1], `${bot.id}:webhook`) : null, ip: false };
    verifyEvent(bot, 'set', { name: 'logi' });
    if (channelId || hook) await sendVerifyLog(bot, { emoji: '📜', heading: 'Logi włączone', groups: [[point('Tu pojawią się nowe osoby, odmowy i wyniki Pulla.'), point('Adres IP zobaczysz w logach dopiero po włączeniu w panelu: **Logi**.')]] });
    return verifyLogsView(bot);
  },
  logip(i, bot) {
    bot.logs.ip = !bot.logs.ip;
    verifyEvent(bot, 'set', { name: 'adres IP w logach' });
    return verifyLogsView(bot);
  },
  async looksubmit(i, bot) {
    const v = (id) => i.fields.getTextInputValue(id)?.trim() || '';
    const next = { title: v('title').slice(0, 60) || bot.design.title, text: v('text').slice(0, 400) || bot.design.text, color: hexValue(v('color')) };
    // Najpierw sprawdzamy oba pliki, dopiero potem coś zapisujemy.
    const images = {};
    for (const what of Object.keys(verifyImages)) {
      const file = i.fields.getUploadedFiles?.(what)?.first?.();
      if (!file) continue;
      if (file.size > 8 * 1024 * 1024) throw userError('Obrazek może mieć najwyżej 8 MB.');
      const data = await fetchAttachment(file);
      const type = imageType(data);
      if (!type) throw userError('To nie jest obrazek PNG, JPG, WEBP ani GIF.');
      images[what] = await fitImage(data, type, what === 'logo' ? 'emote' : 'banner');
      if (!images[what]) throw userError(what === 'logo' ? 'Logo jest za duże. Wyślij obrazek do 256 KB albo zwykły PNG lub JPG zamiast GIF-a.' : 'Baner jest za duży. Wyślij mniejszy obrazek.');
    }
    Object.assign(bot.design, next);
    for (const [what, image] of Object.entries(images)) setVerifyImage(bot, what, image);
    verifyEvent(bot, 'set', { name: 'wygląd strony' });
    return verifyLookView(bot);
  },
  lookclear(i, bot) {
    for (const what of Object.keys(verifyImages)) setVerifyImage(bot, what, null);
    verifyEvent(bot, 'set', { name: 'wygląd strony' });
    return verifyLookView(bot);
  },
  flip(i, bot, key) {
    if (['vpn', 'alts'].includes(key)) bot.rules[key] = !bot.rules[key];
    verifyEvent(bot, 'set', { name: key === 'vpn' ? 'blokada VPN' : 'blokada drugich kont' });
    return verifyRulesView(bot);
  },
  rulessubmit(i, bot) {
    const age = wholeNumber(i.fields.getTextInputValue('age'), 'Wiek konta', 3650);
    const redirect = httpsLink(i.fields.getTextInputValue('redirect'), /^(discord\.gg|(www\.)?discord\.com)$/);
    Object.assign(bot.rules, { minAge: age ?? 0, redirect });
    verifyEvent(bot, 'set', { name: 'zabezpieczenia' });
    return verifyRulesView(bot);
  },
  async botsubmit(i, bot) {
    const guildId = idValue(i.fields.getTextInputValue('guild'), 'ID serwera');
    const roleId = idValue(i.fields.getTextInputValue('role'), 'ID roli', true);
    const access = await verifyGuildAccess(bot, guildId, i.user.id);
    const wrong = checkVerifyRole(access, roleId);
    if (wrong) throw userError(wrong);
    // Przejście na inny serwer też liczy się do tygodniowego limitu, żeby nie dało się go obejść tędy.
    if (guildId !== bot.guildId && !pullTargetAllowed(bot, guildId)) throw userError(`W tym tygodniu masz już ${verifyRules.targetsPerWeek} różne serwery. Następny dodasz za kilka dni.`);
    if (guildId !== bot.guildId) Object.assign(bot, { logs: { ...bot.logs, channelId: null, ip: false } });
    if (guildId === bot.backupGuildId) Object.assign(bot, { backupGuildId: null, backupName: null, autoAdd: false });
    Object.assign(bot, { guildId, guildName: access.name, roleId, roleName: roleId ? cleanName(access.guild.roles.find((r) => r.id === roleId).name) : null, name: cleanName(i.fields.getTextInputValue('name') || bot.name).slice(0, 32) });
    fixBotName(bot);
    verifyEvent(bot, 'set', { name: 'serwer i rola' });
    return verifyBotView(bot);
  },
  async tokensubmit(i, bot) {
    const token = (i.fields.getTextInputValue('token') ?? '').trim().replace(/^Bot\s+/i, '');
    const secret = (i.fields.getTextInputValue('secret') ?? '').trim();
    if (!TOKEN_RE.test(token) || !/^[\w-]{20,80}$/.test(secret)) throw userError('Token albo Client Secret ma zły format. Skopiuj je jeszcze raz z Developer Portal.');
    const app = await checkVerifyApp(token, secret);
    // Zgody osób należą do aplikacji, więc token innego bota zepsułby całą listę.
    if (app.appId !== bot.appId) throw userError('To token innego bota. Zgody osób są przypisane do poprzedniego, więc dla nowego utwórz osobną weryfikację.');
    Object.assign(bot, { token: seal(token, `${bot.id}:token`), secret: seal(secret, `${bot.id}:secret`) });
    verifyEvent(bot, 'set', { name: 'token bota' });
    return verifyBotView(bot);
  },
  del: (i, bot) => verifyDeleteView(bot),
  delyes(i, bot) {
    if (verifyPulls.has(bot.id)) throw userError('Trwa Pull. Zatrzymaj go, a potem usuń bota.');
    removeVerifyBot(bot);
    const mine = verifyOwned(i.user.id);
    return mine.length ? verifyMineView(mine, '✅ Bot usunięty.') : verifyNewView();
  },
};
/** Kasuje bota od razu, a zgody osób cofa w tle (Discord ogranicza liczbę zapytań). */
function removeVerifyBot(bot) {
  const people = Object.entries(bot.members).filter(([, m]) => !m.dead).map(([id, m]) => [id, unseal(m.refresh, memberPlace(bot, id, 'refresh'))]);
  for (const what of Object.keys(verifyImages)) setVerifyImage(bot, what, null);
  verifyBots.delete(bot.id);
  saveVerify(bot);
  (async () => {
    for (const [id, token] of people) {
      await revokeVerify(bot, id, token);
      await hostingDelay(300);
    }
  })().catch((err) => console.warn('Weryfikacja (cofanie zgód):', err.message));
}

async function routeVerify(i, action, botId, arg) {
  const problem = verifyProblem() ?? (verifyServer?.listening ? null : 'strona nie działa, powód jest w konsoli bota (sprawdź `port`)');
  if (problem) {
    await replyV2(i, fail(isAdmin(i.member) ? `Boty weryfikacji nie są jeszcze włączone: ${problem}. Instrukcja jest w README, część „Boty weryfikacji”.` : 'Boty weryfikacji są w przygotowaniu. Zajrzyj tu niedługo.'));
    return action === 'menu' ? resetPanel(i, 'weryfikacje') : undefined;
  }
  if (action === 'menu') {
    await i.deferReply({ flags: V2_EPHEMERAL });
    await verifyShow(i, await verifySection(i.user.id, i.values[0]));
    return resetPanel(i, 'weryfikacje');
  }
  // Każda akcja na bocie jest dostępna tylko dla jego właściciela, także dla administracji TanieBoty.
  const bot = botId && !['own', 'shared'].includes(botId) ? verifyBots.get(botId) : null;
  const needsBot = !['new', 'newshared', 'newown', 'newsubmit', 'pick', 'mine', 'help'].includes(action);
  if (needsBot && (!bot || bot.ownerId !== i.user.id)) return replyV2(i, fail('Tego bota już nie ma albo nie należy do Ciebie.'));
  if (needsBot && bot.suspended) return replyV2(i, fail('Administracja wyłączyła tego bota. Napisz do nas w tickecie.'));
  if (needsBot && bot.kind !== 'own' && !verifyShared) return replyV2(i, fail('Nasz bot weryfikacji chwilowo nie działa. Spróbuj później.'));
  verifyScreen.set(i.user.id, action === 'nav' ? i.values[0] : action);
  if (action === 'newown' || action === 'newshared') return i.showModal(verifyNewModal(action.slice(3)));
  // Sam link w zwykłej wiadomości, żeby na telefonie łatwo go skopiować przytrzymaniem.
  if (action === 'copy') return i.reply({ content: verifyLink(bot), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  if (verifyModals[action]) return i.showModal(verifyModals[action](bot, arg));
  await i.deferUpdate();
  try {
    let view;
    if (action === 'newsubmit') view = await createVerifyBot(i, botId === 'own' ? 'own' : 'shared');
    else if (action === 'nav') view = await verifySection(i.user.id, i.values[0], bot);
    else if (action === 'pick') {
      const chosen = verifyOwned(i.user.id).find((o) => o.id === i.values[0]);
      if (chosen) verifyChoice.set(i.user.id, chosen.id);
      view = await verifySection(i.user.id, chosen ? 'dash' : 'mine', chosen);
    } else if (action === 'dash') view = await verifyDashView(bot, [7, 30, 90].includes(Number(arg)) ? Number(arg) : 30);
    else if (action === 'people') view = verifyPeopleView(bot, Number(arg));
    else if (Object.hasOwn(verifyActions, action)) view = await verifyActions[action](i, bot, arg);
    else view = await verifySection(i.user.id, Object.hasOwn(verifySections, action) ? action : 'mine', bot);
    return await verifyShow(i, view);
  } catch (err) {
    if (!err.userFacing) console.warn(`Weryfikacja (${action}): ${err.message}`);
    return i.followUp({ components: [fail(err.userFacing ? err.message : 'Discord nie odpowiada. Spróbuj za chwilę.')], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });
  }
}

/** Panel admina: lista botów weryfikacji i wyłącznik. Danych osób administracja nie widzi. */
const verifyHere = (guildId) => [...verifyBots.values()].filter((bot) => bot.home === guildId);
function verifyAdminView(guildId) {
  const list = verifyHere(guildId).sort((a, b) => b.createdAt - a.createdAt);
  const b = box(colors.gold);
  text(
    b,
    [
      title('Boty weryfikacji', '🔐'),
      verifyProblem() ? `⚠️ Wyłączone: ${verifyProblem()}` : row('Strona', verifySite()),
      row('Razem', `botów: **${list.length}** • osób: **${list.reduce((n, o) => n + Object.keys(o.members).length, 0)}**`),
      ...list.slice(0, 15).map((o) => `${o.suspended ? '⛔' : '🟢'} **${o.name}** • ${o.guildName} • <@${o.ownerId}> • osób: ${Object.keys(o.members).length}`),
      list.length > 15 ? `-# i ${list.length - 15} więcej` : null,
    ].filter(Boolean).join('\n'),
  );
  if (list.length) addRow(b, new StringSelectMenuBuilder().setCustomId('am:vfstop').setPlaceholder('Wyłącz albo włącz bota').addOptions(list.slice(0, 25).map((o) => ({ label: `${o.suspended ? 'Włącz' : 'Wyłącz'}: ${o.name}`.slice(0, 100), value: o.id, description: o.guildName.slice(0, 100) }))));
  footer(b);
  return b;
}

// ═══ ROUTING INTERAKCJI ════════════════════════════════════════════════

const inviteUrl = (clientId) => `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`;

async function route(i) {
  if (i.inGuild() && !i.inCachedGuild() && i.isRepliable()) {
    return replyV2(
      i,
      notice(`### ⚠️ Bot nie jest członkiem tego serwera\nZaproś go ponownie (zakresy \`bot\` + \`applications.commands\`):\n${inviteUrl(i.client.user.id)}`, colors.warning),
    );
  }
  if (i.isChatInputCommand()) return commands.get(i.commandName)?.execute(i);

  const [scope, action, arg] = i.customId?.split(':') ?? [];

  // Opinie działają też w DM (przycisk po zamknięciu ticketu), więc guildId bierzemy z customId.
  if (scope === 'rev') {
    const guildId = arg ?? i.guildId;
    if (action === 'open' && i.isButton()) return onReviewOpen(i, guildId);
    if (action === 'submit' && i.isModalSubmit()) return onReviewSubmit(i, guildId);
  }
  if (scope === 'hs') return routeHosting(i);
  // Sterowanie botem i przyjmowanie licencji działają też w DM (ID serwera Discord jest w customId).
  if (scope === 'bt') return routeBots(i, action, arg, i.customId.split(':')[3]);
  if (scope === 'li') return routeLicenses(i, action, arg, i.customId.split(':')[3]);
  if (!i.inGuild()) return;
  if (scope === 'kl') return routeClient(i, action);
  if (scope === 'pk') return routePackages(i, action, arg, i.customId.split(':')[3]);
  if (scope === 'am') return routeAdmin(i, action, arg);
  if (scope === 'wf') return routeVerify(i, action, arg, i.customId.split(':')[3]);
  if (scope === 'sh') return routeShop(i, action);

  if (scope === 'tk') {
    if (i.isStringSelectMenu() && action === 'open') {
      await onTicketSelect(i, i.values[0]);
      // Odświeżamy panel, żeby menu wróciło do „Nie wybrałeś/aś żadnej kategorii”.
      return i.message.edit({ components: [ticketsPanel(guild(i.guildId), logoOf(i.guild, i.client))], flags: V2 }).catch(() => {});
    }
    if (i.isModalSubmit() && action === 'form') return onTicketForm(i, arg);
    if ((i.isButton() && action === 'otherpay') || (i.isModalSubmit() && action === 'otherpaysubmit')) return onOtherPayment(i, arg);
    if (i.isModalSubmit() && action === 'donesubmit') return onDoneSubmit(i);
    if (i.isModalSubmit() && action === 'closesubmit') return closeTicket(i, { reason: i.fields.getTextInputValue('reason'), result: 'closed' });
    if (i.isModalSubmit() && action === 'notdonesubmit') return closeTicket(i, { reason: i.fields.getTextInputValue('reason') || null });
    if (i.isButton()) {
      if (action === 'quick') return onTicketSelect(i, arg);
      if (action === 'close') return onCloseRequest(i);
      // Stary przycisk „Zamknij” klienta (sprzed zmiany) - zamknięcie i tak sprawdza, czy to admin.
      if (action === 'userclose') return closeTicket(i, { reason: 'Zamknięte' });
      if (action === 'done' || action === 'notdone') {
        const { error } = staffTicket(i);
        if (error) return replyV2(i, fail(error));
        return i.showModal(action === 'done' ? doneModal(getTicket(i.guildId, i.channelId)) : notDoneModal());
      }
      if (action === 'copyrep') {
        const ticket = getTicket(i.guildId, i.channelId);
        if (!ticket?.deal) return replyV2(i, fail('Brak danych zamówienia.'));
        // Zwykła wiadomość (bez Components V2), żeby na telefonie łatwo ją skopiować przytrzymaniem.
        return i.reply({ content: repTemplate(ticket), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
      }
      if (action === 'closenorep') {
        const { error } = staffTicket(i);
        if (error) return replyV2(i, fail(error));
        return closeTicket(i, { reason: 'Zrealizowane - zamknięte bez legit checka', result: 'done' });
      }
    }
  }

  if (scope === 'rules') {
    if (i.isStringSelectMenu() && action === 'show') {
      const [first, ...rest] = rulesMessages(Number(i.values[0]));
      await replyV2(i, first);
      for (const more of rest) await i.followUp({ components: [more], flags: V2_EPHEMERAL, allowedMentions: { parse: [] } });
      return i.message.edit({ components: [rulesPanel(guild(i.guildId), logoOf(i.guild, i.client))], flags: V2 }).catch(() => {});
    }
    if (i.isButton() && action === 'accept') {
      const roleId = guild(i.guildId).settings.rulesRoleId;
      if (guild(i.guildId).settings.verifyOnly) {
        const ch = guild(i.guildId).panels.weryfikacja?.channelId;
        return replyFail(i, `Rolę dostaniesz po weryfikacji${ch ? ` na kanale <#${ch}>` : ''}.`);
      }
      if (!roleId) return replyFail(i, 'Rola za regulamin nie jest ustawiona.');
      if (i.member.roles.cache.has(roleId)) return replyV2(i, notice(`### ✅ ${x} Regulamin już zaakceptowany`, colors.success));
      await i.member.roles.add(roleId, 'Akceptacja regulaminu');
      return replyV2(i, notice(`### ✅ ${x} Dziękujemy!\nZaakceptowałeś/aś regulamin i otrzymałeś/aś rolę <@&${roleId}>.`, colors.success));
    }
  }

  if (scope === 'gen' && i.isButton()) return onGenerateButton(i, action, arg);
  if (scope === 'as' && action === 'unmute' && i.isButton()) return onSpamUnmute(i, arg);

  if (scope === 'gw' && i.isButton()) {
    if (action === 'join') return onGiveawayJoin(i);
    if (action === 'list') {
      const gw = guild(i.guildId).giveaways[i.message.id];
      return gw ? replyV2(i, entrantsView(gw)) : replyFail(i, 'Nie znaleziono konkursu.');
    }
  }
}

const knownErrors = {
  50001: 'Bot nie ma dostępu do tego kanału lub serwera.',
  50013: 'Bot nie ma wymaganych uprawnień. Najprościej nadaj mu rolę z Administratorem i przesuń ją wyżej.',
  50035: 'Discord odrzucił wiadomość (np. zły link do obrazka).',
  10003: 'Kanał nie istnieje. Sprawdź `/setup pokaz`.',
};
function describeError(err) {
  const hint = knownErrors[err?.code] ?? 'Coś poszło nie tak. Spróbuj ponownie.';
  return `${hint}\n-# Szczegóły: \`${err?.code ?? 'brak kodu'}\` ${String(err?.message ?? err).slice(0, 300).replace(/`/g, "'")}`;
}

async function onInteraction(i) {
  try {
    await route(i);
  } catch (err) {
    console.error(err);
    if (!i.isRepliable()) return;
    const payload = { components: [fail(describeError(err))], flags: V2_EPHEMERAL };
    if (i.deferred || i.replied) await i.followUp(payload).catch(() => {});
    else await i.reply(payload).catch(() => {});
  }
}

// ═══ SPRAWDZENIE OFFLINE (node index.js --check) ═══════════════════════

async function selfTest() {
  const img = 'https://cdn.discordapp.com/embed/avatars/0.png';
  const user = { id: '2', displayAvatarURL: () => img, toString: () => '<@2>' };
  const g = guild('selftest');
  Object.assign(g.settings, { rulesRoleId: '1', banners: { tickety: img, regulamin: img, opinie: img, cennik: img } });
  const review = { number: 3, userId: '2', product: 'bot', content: 'Świetny bot ```test```', ratings: { quality: 5, time: 4, service: 5 }, at: Date.now() };
  g.reviews.push(review);
  const base = { channelId: '1', number: 7, userId: '2', openedAt: Date.now(), };
  const tickets = [
    { ...base, type: 'bot', form: { desc: 'Bot z ticketami', budget: '50', deadline: null } },
    { ...base, type: 'hosting', form: { lang: 'python', period: '3m', mode: 'manual', payment: 'blik', email: 'a@b.pl' } },
    { ...base, type: 'hosting', guildId: 'selftest', form: { lang: 'nodejs', period: '1m', mode: 'manual', payment: 'ltc', renew: '5' } },
    { ...base, type: 'hosting', form: { bot: 'discord.js', period: '3m', notes: 'stary ticket' } },
    { ...base, type: 'question', form: { question: 'Ile kosztuje?' } },
    { ...base, type: 'partner', form: { server: null, offer: 'Reklama' } },
  ];
  const closed = { ...tickets[0], closedAt: Date.now(), closedBy: '3', closeReason: 'Gotowe' };
  const dealTicket = { ...tickets[0], deal: { product: 'Bot do exchange', price: '50 PLN', payment: 'ltc', sellerId: '3' } };
  const gw = { channelId: '1', prize: '20% zniżki', winners: 1, requirements: null, image: img, hostId: '2', endsAt: Date.now() + 1e6, entrants: ['1', '2'], ended: false };

  const built = [
    ...[...commands.values()].map((cmd) => cmd.data),
    ...Object.values(panelBuilders).flatMap((fn) => [fn(g, img), fn(guild('empty'), null)]),
    ...rules.flatMap((_, idx) => rulesMessages(idx)),
    reviewCard(review, user),
    reviewModal('9'),
    ...Object.keys(ticketTypes).map(ticketModal),
    ...tickets.map((t) => ticketMessage(t, user)),
    closedView(closed, 'Serwer', false),
    closedView(closed, 'Dzięki', true, '9'),
    giveawayView(gw, 300),
    giveawayView({ ...gw, ended: true, winnerIds: ['2'] }, 300),
    giveawayView({ ...gw, ended: true, winnerIds: [], entrants: [] }, 0),
    entrantsView(gw),
    doneModal(),
    notDoneModal(),
    repRequestView(dealTicket, '5'),
    repRequestView(dealTicket, null),
    vouchPanel(g, img),
    closedView({ ...dealTicket, closedAt: Date.now(), closedBy: null, result: 'done', lcUrl: 'https://discord.com/channels/1/2/3' }, 'Serwer', true, '9'),
    boostView(user, 23, 2),
    ...hostingViewsForTest(),
  ];
  for (const item of built) item.toJSON();
  if (parseDuration('1d 2h 30m') !== 95_400_000) throw new Error('parseDuration');
  // Tytuły w ramce w krótkich wiadomościach.
  const noticeText = (c) => c.toJSON().components[0].content;
  if (noticeText(notice(`### 🔇 ${x} Otrzymałeś/aś przerwę na 7 dni\nReakcja wymaga dowodu.`)) !== `${title('Otrzymałeś/aś przerwę na 7 dni', '🔇')}\nReakcja wymaga dowodu.`) {
    throw new Error('Tytuł w ramce (przerwa)');
  }
  if (!noticeText(notice(`### ✅ ${x} Vouch otrzymany!\nDziękujemy <@1>!`)).startsWith('## ```✅ TanieBoty × VOUCH OTRZYMANY!```')) throw new Error('Tytuł w ramce (vouch)');
  if (noticeText(notice(`### 🗑️ ${x} Ticket #0001 usunięty przez <@1>`)) !== `### 🗑️ ${x} Ticket #0001 usunięty przez <@1>`) throw new Error('Tytuł z oznaczeniem zostaje nagłówkiem');
  if (!noticeText(ok('Ticket utworzony: <#5>')).startsWith('## ```✅ TanieBoty × GOTOWE```\n>>> Ticket utworzony: <#5>')) throw new Error('ok() z tytułem');
  if (!noticeText(fail('Tylko admin może to zrobić.')).startsWith('## ```❌ TanieBoty × BŁĄD```\n>>> Tylko admin')) throw new Error('fail() z tytułem');

  // Numer ticketu nigdzie się nie pokazuje (karta, zamknięcie, transcript).
  const numbered = { channelId: '1', number: 3, type: 'hosting', userId: '2', openedAt: Date.UTC(2026, 8, 30, 15, 18), form: {}, closedAt: Date.now(), result: 'notdone' };
  const ticketJson = JSON.stringify([ticketMessage(numbered, user).toJSON(), closedView(numbered, 'x', false).toJSON()]);
  if (/#000|0003/.test(ticketJson) || transcriptName(numbered) !== 'transcript-2026-09-30-15-18.html') throw new Error('Numer ticketu widoczny');
  if (!ticketJson.includes('HOSTING BOTA DISCORD') || !ticketJson.includes('TICKET ZAMKNIĘTY')) throw new Error('Tytuły ticketu');

  // Konkurs, który skończył się, gdy bot był wyłączony: losowanie po starcie z planowaną datą końca.
  const gwg = guild('gw-restart');
  const plannedEnd = Date.now() - 3_600_000;
  gwg.giveaways.m1 = { channelId: 'c', prize: 'P', winners: 1, entrants: ['a', 'b'], ended: false, endsAt: plannedEnd };
  await endGiveaway({ channels: { fetch: async () => null } }, 'gw-restart', 'm1');
  if (!gwg.giveaways.m1.ended || gwg.giveaways.m1.endsAt !== plannedEnd || gwg.giveaways.m1.winnerIds.length !== 1) throw new Error('Konkurs po restarcie');
  delete store.guilds['gw-restart'];

  // /ustaw-licznik: każdy licznik da się odczytać i zapisać.
  const cg = guild('counter-test');
  for (const [key, [, read, write]] of Object.entries(editableCounters)) {
    write(cg, 42);
    if (read(cg) !== 42) throw new Error(`Licznik ${key}`);
  }
  if (cg.stats.done !== 42 || cg.legitVotes.yes !== 42 || cg.legitVotes.no !== 0 || cg.counter !== 42) throw new Error('Liczniki w bazie');
  if (!counterTargets({ ...cg, settings: { lcChannelId: 'lc' }, panels: {} }).some(([id, , n]) => id === 'lc' && n === 42)) throw new Error('legit-check→N = zrealizowane');
  delete store.guilds['counter-test'];

  // Banery wbudowane: plik z grafiki/, własny link ma pierwszeństwo, „brak” wyłącza.
  const bg = guild('banner-test');
  for (const key of Object.keys(bannerFiles)) {
    if (key === 'sklep') continue; // rysowany przez bota przy starcie
    if (!builtinBanner(key)) throw new Error(`Brak pliku grafiki/${bannerFiles[key]}`);
    if (bannerUrl(bg, key) !== `attachment://${bannerFiles[key]}` || bannerAttachments(bg, key).length !== 1) throw new Error(`Baner wbudowany: ${key}`);
  }
  bg.settings.banners.tickety = img;
  bg.settings.banners.cennik = false;
  if (bannerUrl(bg, 'tickety') !== img || bannerAttachments(bg, 'tickety').length) throw new Error('Własny link banera');
  if (bannerUrl(bg, 'cennik') !== null || bannerAttachments(bg, 'cennik').length) throw new Error('Baner: brak');
  const panelJson = JSON.stringify(ticketsPanel(guild('banner-empty'), null).toJSON());
  if (!panelJson.includes('attachment://baner-tickety.jpg')) throw new Error('Panel ticketów z wbudowanym banerem');
  const welcomeMember = { id: '5', guild: { memberCount: 10 }, user: { displayAvatarURL: () => img }, toString: () => '<@5>' };
  if (!JSON.stringify(welcomeView(welcomeMember, bg).toJSON()).includes('attachment://baner-witamy.jpg')) throw new Error('Powitanie z banerem');
  if (!JSON.stringify(inviteLogView(welcomeMember, bg, {}).toJSON()).includes('attachment://baner-zaproszenia.jpg')) throw new Error('Zaproszenia z banerem');
  if (!JSON.stringify(boostView({ id: '5', displayAvatarURL: () => img, toString: () => '<@5>' }, 3, 1, bg).toJSON()).includes('attachment://baner-boosty.jpg')) throw new Error('Boost z banerem');
  if (!JSON.stringify(giveawayView({ ...gw, image: null, builtinBanner: true }, 10).toJSON()).includes('attachment://baner-konkursy.jpg')) throw new Error('Konkurs z banerem');
  delete store.guilds['banner-test'];
  delete store.guilds['banner-empty'];
  console.log(`✅ ${built.length} komponentów/komend przeszło walidację`);
}


// ─── Test przepływu (symulacja Discorda, bez sieci) ────────────────────

async function flowTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test nie przeszedł: ${msg}`);
  };
  const log = [];
  const img = 'https://cdn.discordapp.com/embed/avatars/0.png';
  const GID = 'flow-guild';
  const STAFF = 'staff1';
  const CLIENT = 'client1';
  const TICKET_CH = 'ticket-ch';
  const LC_CH = 'lc-ch';
  const LOG_CH = 'log-ch';
  const LEGIT_CH = 'legit-ch';

  const mkUser = (id) => ({ id, bot: false, tag: id, displayAvatarURL: () => img, toString: () => `<@${id}>`, send: async (p) => log.push(['dm', id, p]) });
  const users = { [STAFF]: mkUser(STAFF), [CLIENT]: mkUser(CLIENT) };
  const mkChannel = (id, name) => ({
    id,
    name,
    messages: { fetch: async () => ({ edit: async (p) => log.push(['edit', id, p]) }) },
    send: async (p) => (log.push(['send', id, p]), { id: `m-${log.length}`, url: `https://discord.com/channels/${GID}/${id}/m`, delete: async () => {} }),
    setName: async (n) => (log.push(['rename', id, n]), (channels[id].name = n)),
    delete: async () => log.push(['delete', id]),
  });
  const channels = {
    [TICKET_CH]: mkChannel(TICKET_CH, 'bot-0001'),
    [LC_CH]: mkChannel(LC_CH, 'legit-check'),
    [LOG_CH]: mkChannel(LOG_CH, 'logi'),
    [LEGIT_CH]: mkChannel(LEGIT_CH, 'czy-legit'),
  };
  const member = (id, staff) => ({
    id,
    permissions: { has: () => false },
    roles: { cache: { has: (r) => staff && r === 'staff-role' } },
    moderatable: true,
    timeout: async (ms) => log.push(['timeout', id, ms]),
  });
  const fakeGuild = {
    id: GID,
    name: 'TanieBoty',
    channels: { fetch: async (id) => channels[id] ?? null },
    members: { fetch: async (id) => member(id, id === STAFF) },
  };
  const fakeClient = {
    users: { fetch: async (id) => users[id] },
    channels: { fetch: async (id) => channels[id] ?? null },
    guilds: { cache: { has: (id) => id === GID } },
  };
  const interaction = (userId, extra = {}) => ({
    guildId: GID,
    channelId: TICKET_CH,
    channel: channels[TICKET_CH],
    guild: fakeGuild,
    client: fakeClient,
    user: users[userId],
    member: member(userId, userId === STAFF),
    replies: [],
    reply(p) {
      this.replies.push(p);
      log.push(['reply', userId, p]);
      return Promise.resolve();
    },
    showModal(m) {
      this.modal = m;
      return Promise.resolve();
    },
    ...extra,
  });
  makeTranscript = async () => ({ name: 'transcript.html' });

  // Przygotowanie: serwer, ticket przejęty przez staff.
  const g = guild(GID);
  Object.assign(g.settings, { staffRoleId: 'staff-role', logChannelId: LOG_CH, lcChannelId: null });
  g.tickets[TICKET_CH] = { channelId: TICKET_CH, number: 1, type: 'bot', userId: CLIENT, openedAt: Date.now(), form: { desc: 'x', budget: '50' }, messageId: 'card' };
  const doneFields = {
    getTextInputValue: (id) => ({ product: 'Bot do exchange', price: '50 PLN' })[id],
    getStringSelectValues: () => ['ltc'],
  };

  // 1. Karta ticketu nie ma menu statusu.
  assert(ticketChannelName({ username: 'wojtek3509', globalName: 'Wojtek Kowalski', id: '1' }) === 'wojtek3509', 'nazwa kanału = nazwa konta, nie nick');
  assert(ticketChannelName({ username: 'jan.nowak_99', id: '1' }) === 'jannowak_99', 'kropka usunięta, reszta zostaje');
  const cardJson = JSON.stringify(ticketMessage(g.tickets[TICKET_CH], users[CLIENT]).toJSON());
  assert(!cardJson.includes('tk:status'), 'ticket nie może mieć menu statusu');
  assert(!cardJson.includes('tk:claim'), 'ticket nie może mieć przycisku Przejmij');
  assert(cardJson.includes('"type":11'), 'ticket pokazuje avatar klienta');
  const texts = (j) => (j.components ?? []).flatMap((cmp) => (cmp.content ? [cmp.content] : texts(cmp)));
  const rulesMsgs = rules.map((_, idx) => rulesMessages(idx).map((m) => m.toJSON()));
  assert(!JSON.stringify(rulesMsgs).includes('§') && !JSON.stringify(rulesPanel(g, null).toJSON()).includes('§'), 'regulamin bez §');
  for (const msgs of rulesMsgs) for (const m of msgs) {
    assert(texts(m).join('').length <= 4000, 'każda wiadomość regulaminu w limicie 4000 znaków');
    const out = JSON.stringify(swapToFit({ components: [JSON.parse(JSON.stringify(m))] }));
    assert(!out.includes(`${c} ${x}`), 'regulamin z emotką na początku linii');
  }
  const ch1 = texts(rulesMsgs[0][0]).join('\n');
  assert(ch1.includes('`1.1`') && ch1.includes('`1.15`') && ch1.includes('ROZDZIAŁ 1. POSTANOWIENIA OGÓLNE'), 'rozdział 1: punkty 1.1-1.15');
  const ch3 = rulesMsgs[2].map((m) => texts(m).join('\n')).join('\n');
  assert(ch3.includes('`3.1` Składanie zamówień') && ch3.includes('`3.2.6`') && ch3.includes('`3.4.4`'), 'rozdział 3: podrozdziały 3.1-3.4');
  assert(texts(rulesMsgs[3][0]).join('').includes('`4.5.1`'), 'rozdział 4: punkt 4.5.1');
  assert(['Kryptowaluty', 'BTC', 'ETH', 'USDT', 'LTC'].every((w) => texts(rulesMsgs[3][0]).join('').includes(w)), 'rozdział 4: kryptowaluty');
  assert(texts(rulesMsgs[1][0]).join('').includes('punktu `1.14`'), 'odwołanie do punktu 1.14 w zwrotach');
  const priceJson = JSON.stringify(pricingPanel(g, null).toJSON());
  assert(['1 miesiąc', '5 zł', '3 miesiące', '14 zł', '1 rok', '50 zł'].every((t) => priceJson.includes(t)), 'cennik: 3 pakiety hostingu');
  assert(!priceJson.includes('tk:quick:bot') && !priceJson.includes('Boty Discord'), 'cennik bez botów');
  const hostingJson = JSON.stringify(ticketModal('hosting').toJSON());
  assert(hostingJson.includes('1 rok - 50 zł') && !hostingJson.includes('6 miesięcy'), 'formularz hostingu z pakietami z cennika');
  const logo = logoOf({ iconURL: () => img }, { user: { displayAvatarURL: () => img } });
  for (const [type, build] of Object.entries(panelBuilders)) {
    assert(!JSON.stringify(build(g, logo).toJSON()).includes('"type":11'), `panel ${type} bez zdjęcia bota/serwera`);
  }
  const modals = [...Object.keys(ticketTypes).map(ticketModal), reviewModal('x'), doneModal(), notDoneModal(), closeReasonModal()];
  const minLengths = JSON.stringify(modals.map((m) => m.toJSON())).match(/"min_length":\d+/g) ?? [];
  assert(minLengths.every((m) => Number(m.split(':')[1]) <= 1), `w formularzach wystarczy 1 znak (${minLengths})`);

  // 2. Klient nie może kliknąć „Zrealizowane”.
  const iClientDone = interaction(CLIENT);
  const { error } = staffTicket(iClientDone);
  assert(error, 'klient nie może oznaczyć zrealizowania');

  // 3. „Zrealizowane” bez kanału LC → błąd, ticket dalej otwarty.
  let i = interaction(STAFF, { fields: doneFields });
  await onDoneSubmit(i);
  assert(!getTicket(GID, TICKET_CH).awaitingRep && !getTicket(GID, TICKET_CH).closedAt, 'bez kanału LC ticket nie może się zamknąć');

  // 4. „Zrealizowane” z kanałem LC → karta repa, ticket czeka.
  g.settings.lcChannelId = LC_CH;
  i = interaction(STAFF, { fields: doneFields });
  await onDoneSubmit(i);
  let t = getTicket(GID, TICKET_CH);
  assert(t.awaitingRep && !t.closedAt, 'po „Zrealizowane” ticket czeka na repa');
  assert(t.deal.product === 'Bot do exchange' && t.deal.payment === 'ltc' && t.deal.sellerId === STAFF, 'dane zamówienia zapisane');

  // 5. „Skopiuj wzór” nie zamyka ticketu.
  i = interaction(CLIENT, { customId: 'tk:copyrep', isChatInputCommand: () => false, inGuild: () => true, inCachedGuild: () => true, isRepliable: () => true, isButton: () => true, isStringSelectMenu: () => false, isModalSubmit: () => false });
  await route(i);
  assert(i.replies[0]?.content === `+rep <@${STAFF}> Bot do exchange 50.00 PLN LTC`, `wzór repa do skopiowania (${i.replies[0]?.content})`);
  assert(!getTicket(GID, TICKET_CH).closedAt, 'kopiowanie nie zamyka ticketu');

  const lcMessage = (authorId, content, mentions) => ({
    guild: fakeGuild,
    channelId: LC_CH,
    author: users[authorId] ?? mkUser(authorId),
    content,
    url: `https://discord.com/channels/${GID}/${LC_CH}/rep`,
    mentions: { users: { has: (id) => mentions.includes(id), size: mentions.length } },
    channel: channels[LC_CH],
    client: fakeClient,
    member: member(authorId, authorId === STAFF),
    react: async (e) => log.push(['react', e]),
    reply: async (p) => (log.push(['lcreply', p]), { delete: async () => {} }),
    delete: async () => log.push(['lc-delete', authorId, content]),
  });
  const lcDeleted = () => log.filter(([type]) => type === 'lc-delete');
  const lcWarnings = () => log.filter(([type, id, p]) => type === 'send' && id === LC_CH && JSON.stringify(p.components?.[0]?.toJSON?.() ?? '').includes('TanieBoty ×') && !JSON.stringify(p.components[0].toJSON()).includes('JAK NAPISAĆ'));

  // 6. Wiadomość innej osoby na LC → nic.
  channels[LC_CH].guild = fakeGuild;
  channels[LC_CH].messages.fetch = async () => ({ delete: async () => log.push(['delete-panel']) });
  await onLegitCheckMessage(Object.assign(lcMessage('ktos', `+rep <@${STAFF}> Bot [ 10 PLN ] [ BLIK ]`, [STAFF]), { channel: channels[LC_CH] }));
  await panelQueues.get(GID);
  assert(!getTicket(GID, TICKET_CH).closedAt, 'vouch innej osoby nie zamyka ticketu');
  assert(lcDeleted().some(([, id]) => id === 'ktos'), 'vouch bez ticketu usunięty');
  assert(JSON.stringify(lcWarnings().at(-1)[2].components[0].toJSON()).includes('TYLKO VOUCHE Z TICKETÓW'), 'informacja: tylko vouche z ticketów');
  assert(g.stats.lc === 0 && g.stats.done === 0, 'vouch osoby bez ticketu nie zmienia licznika (liczą się zrealizowane zamówienia)');

  // 7. Klient pisze coś innego niż rep → podpowiedź, ticket otwarty.
  messageContentOn = true;
  await onLegitCheckMessage(lcMessage(CLIENT, 'hej, dzięki!', []));
  assert(!getTicket(GID, TICKET_CH).closedAt, 'zwykła wiadomość nie zamyka ticketu');
  await onLegitCheckMessage(lcMessage(CLIENT, 'polecam', [STAFF]));
  assert(!getTicket(GID, TICKET_CH).closedAt, 'bez „+rep” ticket się nie zamyka');
  await onLegitCheckMessage(lcMessage(CLIENT, `+rep <@${STAFF}> Bot do exchange [ 10 PLN ] [ LTC ]`, [STAFF]));
  assert(!getTicket(GID, TICKET_CH).closedAt, 'rep z inną ceną nie zamyka ticketu');
  assert(lcDeleted().filter(([, id]) => id === CLIENT).length === 3, 'wiadomości inne niż wzór z ticketu są usuwane');
  const wrongWarn = JSON.stringify(lcWarnings().at(-1)[2].components[0].toJSON());
  assert(wrongWarn.includes('TO NIE JEST POPRAWNY VOUCH') && wrongWarn.includes('Bot do exchange 50.00 PLN LTC'), 'bot pokazuje poprawny wzór z ticketu');
  // Admin też nie może pisać niczego poza vouchem - wiadomość jest usuwana i nie jest liczona.
  const deletedBefore = lcDeleted().length;
  await onLegitCheckMessage(lcMessage(STAFF, '+', []));
  assert(lcDeleted().length === deletedBefore + 1 && g.stats.lc === 0, 'wiadomość admina usunięta i nie liczona');

  // 8. Poprawny rep → reakcja, karta LC, zamknięcie, logi, DM.
  const before = log.length;
  await onLegitCheckMessage(lcMessage(CLIENT, `  +REP   <@!${STAFF}> Bot do exchange 50.00 pln ltc  `, [STAFF]));
  await panelQueues.get(GID);
  t = getTicket(GID, TICKET_CH);
  assert(t.closedAt && t.result === 'done' && !t.awaitingRep && t.lcUrl, 'poprawny rep zamyka ticket jako zrealizowany');
  const after = log.slice(before);
  assert(after.some(([type, e]) => type === 'react' && e === '✅'), 'reakcja ✅ pod repem');
  assert(after.some(([type, id]) => type === 'send' && id === LOG_CH), 'log zamknięcia na kanale logów');
  assert(after.some(([type, id]) => type === 'dm' && id === CLIENT), 'transcript do klienta w DM');
  assert(g.stats.done === 1, 'statystyki zrealizowanych');
  const lcSends = after.filter(([type, id]) => type === 'send' && id === LC_CH).map(([, , p]) => JSON.stringify(p.components[0].toJSON()));
  assert(lcSends.some((j) => j.includes('JAK NAPISAĆ LEGIT CHECKA')), 'panel „Jak napisać legit checka?” pod vouchem');
  assert(!JSON.stringify(after).includes('LEGIT CHECK #'), 'bez karty LEGIT CHECK #');
  assert(g.panels.vouch?.channelId === LC_CH, 'panel voucha zapisany');
  const doneLog = JSON.stringify(closedView(t, 'x', false).toJSON());
  assert(doneLog.includes('Oznaczył jako zrealizowane') && doneLog.includes(`<@${STAFF}>`), 'log pokazuje, kto kliknął Zrealizowane');

  // 8a. Log idzie na kanał przypisany do rodzaju ticketu.
  assert(after.some(([type, id]) => type === 'send' && id === LOG_CH), 'bez ustawień rodzaju - ogólny kanał logów');
  channels['log-questions'] = mkChannel('log-questions', 'logi-pytania');
  g.settings.ticketLogs = { question: 'log-questions' };

  // 8b. Zakup niezrealizowany: log pokazuje osobę, która kliknęła.
  channels['ticket-2'] = mkChannel('ticket-2', 'klient');
  g.tickets['ticket-2'] = { channelId: 'ticket-2', number: 2, type: 'bot', userId: CLIENT, openedAt: Date.now(), form: { desc: 'y' }, messageId: 'card2' };
  const iNot = interaction(STAFF, { channelId: 'ticket-2', channel: channels['ticket-2'] });
  await onCloseRequest(iNot);
  assert(!iNot.modal && JSON.stringify(iNot.replies[0].components[0].toJSON()).includes('tk:notdone'), 'zakup: Zamknij pokazuje Zrealizowane / Niezrealizowane');
  await closeTicket(iNot, { reason: 'Klient zrezygnował' });
  const notLog = JSON.stringify(closedView(getTicket(GID, 'ticket-2'), 'x', false).toJSON());
  assert(notLog.includes('Oznaczył jako niezrealizowane') && notLog.includes(`<@${STAFF}>`), 'log pokazuje, kto kliknął Niezrealizowane');
  assert(JSON.stringify(iNot.replies[1].components[0].toJSON()).includes('Oznaczył jako niezrealizowane'), 'wiadomość w tickecie pokazuje, kto kliknął');

  // 8c. Pytanie: Zamknij → od razu formularz z powodem → zamknięte (bez zrealizowane/niezrealizowane).
  channels['ticket-3'] = mkChannel('ticket-3', 'klient');
  g.tickets['ticket-3'] = { channelId: 'ticket-3', number: 3, type: 'question', userId: CLIENT, openedAt: Date.now(), form: { question: '?' }, messageId: 'card3' };
  const iQ = interaction(STAFF, { channelId: 'ticket-3', channel: channels['ticket-3'] });
  await onCloseRequest(iQ);
  assert(iQ.modal?.toJSON().custom_id === 'tk:closesubmit' && !iQ.replies.length, 'pytanie: Zamknij od razu pokazuje formularz z powodem');
  const iQSubmit = interaction(STAFF, {
    channelId: 'ticket-3',
    channel: channels['ticket-3'],
    customId: 'tk:closesubmit',
    fields: { getTextInputValue: () => 'Pytanie wyjaśnione' },
    isChatInputCommand: () => false,
    inGuild: () => true,
    inCachedGuild: () => true,
    isRepliable: () => true,
    isButton: () => false,
    isStringSelectMenu: () => false,
    isModalSubmit: () => true,
  });
  await route(iQSubmit);
  const q = getTicket(GID, 'ticket-3');
  assert(q.closedAt && q.result === 'closed' && q.closeReason === 'Pytanie wyjaśnione', 'pytanie zamknięte z powodem');
  const qLog = JSON.stringify(closedView(q, 'x', false).toJSON());
  assert(qLog.includes('Zamknięte') && !qLog.includes('Niezrealizowane') && qLog.includes('Pytanie wyjaśnione'), 'log pytania: „Zamknięte” i powód');
  assert(log.some(([type, id]) => type === 'send' && id === 'log-questions'), 'log pytania trafia na kanał logów pytań');
  // Klient też dostaje od razu formularz.
  channels['ticket-4'] = mkChannel('ticket-4', 'klient');
  g.tickets['ticket-4'] = { channelId: 'ticket-4', number: 4, type: 'partner', userId: CLIENT, openedAt: Date.now(), form: { offer: 'x' }, messageId: 'card4' };
  const iP = interaction(CLIENT, { channelId: 'ticket-4', channel: channels['ticket-4'] });
  await onCloseRequest(iP);
  assert(!iP.modal && JSON.stringify(iP.replies.at(-1)?.components?.[0]?.toJSON()).includes('tylko **administracja**'), 'klient nie może zamknąć ticketu');
  const iPStaff = interaction(STAFF, { channelId: 'ticket-4', channel: channels['ticket-4'] });
  await onCloseRequest(iPStaff);
  assert(iPStaff.modal?.toJSON().custom_id === 'tk:closesubmit', 'współpraca: admin dostaje formularz z powodem');
  const iOld = interaction(CLIENT, { channelId: 'ticket-4', channel: channels['ticket-4'] });
  await closeTicket(iOld, { reason: 'Zamknięte' });
  assert(!g.tickets['ticket-4'].closedAt, 'stary przycisk klienta nie zamyka ticketu');

  // 9. Bez Message Content: wystarczy oznaczenie sprzedawcy.
  messageContentOn = false;
  assert(matchesTicketRep({ content: '', mentions: { users: { has: (id) => id === STAFF } } }, { deal: { sellerId: STAFF } }), 'bez intentu: oznaczenie sprzedawcy wystarcza');
  messageContentOn = true;

  // 10. „Czy legit?” - ✅ zapisuje się od razu (bez bota), ❌ znika i daje przerwę 7 dni (staff bez przerwy).
  g.panels.legit = { channelId: LEGIT_CH, messageId: 'legit-msg' };
  const YES = { id: '1554504948211785778', name: 'TAK', animated: true };
  const NO = { id: '1554505001492021248', name: 'NIE', animated: true };
  const reactions = new Map([
    [YES.id, { emoji: YES, count: 405, me: true }],
    [NO.id, { emoji: NO, count: 2, me: true }],
    ['✅', { emoji: { id: null, name: '✅' }, count: 3, me: false }],
  ]);
  const removed = [];
  const reaction = (emoji) => ({
    partial: false,
    emoji,
    users: { remove: async (id) => removed.push([emoji.name, id]) },
    message: { id: 'legit-msg', partial: false, guildId: GID, guild: fakeGuild, channelId: LEGIT_CH, client: fakeClient, reactions: { cache: reactions } },
  });
  await onLegitReaction(reaction(YES), mkUser('fan'), true);
  assert(g.legitVotes.yes === 407, `TAK (własne emoji) + zapasowe ✅ liczone razem, bez bota (${g.legitVotes.yes})`);
  await onLegitReaction(reaction(NO), mkUser('hater'), true);
  assert(removed.some(([e, id]) => e === 'NIE' && id === 'hater'), 'reakcja NIE usunięta');
  const hater = log.find(([type, id]) => type === 'timeout' && id === 'hater');
  assert(hater && hater[2] === 7 * 86_400_000, 'przerwa 7 dni za NIE');
  assert(log.some(([type, id]) => type === 'dm' && id === 'hater'), 'DM o przerwie');
  const timeoutsBefore = log.filter(([type]) => type === 'timeout').length;
  await onLegitReaction(reaction(NO), mkUser(STAFF), true);
  assert(removed.some(([e, id]) => e === 'NIE' && id === STAFF), 'NIE od staffu też usunięte');
  assert(log.filter(([type]) => type === 'timeout').length === timeoutsBefore, 'staff bez przerwy');
  assert(g.legitVotes.yes === 407, 'NIE nie zmienia licznika');
  await onLegitReaction(reaction({ id: '999', name: 'inne' }), mkUser('x'), true);
  assert(g.legitVotes.yes === 407 && !removed.some(([e]) => e === 'inne'), 'inne emoji ignorowane');
  reactions.delete('✅');
  reactions.get(YES.id).count = 404;
  await onLegitReaction(reaction(YES), mkUser('fan'), false);
  assert(g.legitVotes.yes === 403, 'cofnięcie TAK zmniejsza licznik');
  reactions.get(YES.id).count = 405;
  await onLegitReaction(reaction(YES), mkUser('fan'), true);
  const legitJson = JSON.stringify(legitPanel(g, null).toJSON());
  assert(legitJson.includes('<a:TAK:1554504948211785778>') && legitJson.includes('<a:NIE:1554505001492021248>'), 'panel z emoji TAK / NIE');
  assert(legitJson.includes('zieloną') && legitJson.includes('czerwoną'), 'panel: TAK zielone, NIE czerwone');

  // 11. Liczniki kanałów: nazwy z bazy.
  g.settings.reviewChannelId = null;
  await updateCounters(fakeClient);
  assert(channels[LEGIT_CH].name === '🤔┃czy-legit→404', `licznik czy legit (${channels[LEGIT_CH].name})`);
  assert(channels[LC_CH].name === '✅┃legit-check→1', `licznik legit check = zrealizowane zamówienia (${channels[LC_CH].name})`);
  const renames = log.filter(([type]) => type === 'rename').length;
  await updateCounters(fakeClient);
  assert(log.filter(([type]) => type === 'rename').length === renames, 'bez zmian liczby nie zmieniamy nazwy');

  // 12. Opinie: bez numeru w tytule, panel zawsze na dole (także przy dwóch opiniach naraz).
  const REV_CH = 'rev-ch';
  const revMessages = new Map();
  let revSeq = 0;
  const revOrder = [];
  const revChannel = {
    id: REV_CH,
    guild: fakeGuild,
    send: async (p) => {
      const id = `rev-m${++revSeq}`;
      const json = JSON.stringify(p.components[0].toJSON());
      const kind = json.includes('rev:open') ? 'panel' : 'review';
      const msg = { id, url: `https://discord.com/channels/${GID}/${REV_CH}/${id}`, kind, json, react: async () => {}, delete: async () => revMessages.delete(id) };
      revMessages.set(id, msg);
      revOrder.push(id);
      return msg;
    },
    messages: { fetch: async (id) => revMessages.get(id) ?? null },
  };
  channels[REV_CH] = revChannel;
  fakeGuild.iconURL = () => null;
  fakeClient.user = { id: 'bot', displayAvatarURL: () => null };
  g.settings.reviewChannelId = REV_CH;
  assert(title('Jak napisać voucha?', '✅') === '## ```✅ TanieBoty × JAK NAPISAĆ VOUCHA?```', `format tytułu (${title('Jak napisać voucha?', '✅')})`);
  const firstPanel = await postPanel(fakeClient, fakeGuild, revChannel, 'opinie');
  const reviewInteraction = (userId) =>
    interaction(userId, {
      fields: {
        getStringSelectValues: (id) => [id === 'product' ? 'bot' : '5'],
        getTextInputValue: () => 'Super bot, polecam!',
      },
      deferReply: async () => {},
      editReply: async () => {},
    });
  g.reviews = [];
  users.client2 = mkUser('client2');
  await Promise.all([onReviewSubmit(reviewInteraction(CLIENT), GID), onReviewSubmit(reviewInteraction('client2'), GID)]);
  await panelQueues.get(GID);
  const remaining = [...revMessages.values()];
  const panelsLeft = remaining.filter((m) => m.kind === 'panel');
  const reviewsLeft = remaining.filter((m) => m.kind === 'review');
  assert(!revMessages.has(firstPanel.message.id), 'stary panel usunięty');
  assert(panelsLeft.length === 1, `dokładnie jeden panel (${panelsLeft.length})`);
  assert(reviewsLeft.length === 2, 'obie opinie wysłane');
  const lastId = revOrder.filter((id) => revMessages.has(id)).at(-1);
  assert(revMessages.get(lastId).kind === 'panel', 'panel jest ostatnią wiadomością');
  assert(g.panels.opinie.messageId === lastId, 'baza wskazuje nowy panel');
  assert(!reviewsLeft[0].json.includes('#0001') && reviewsLeft[0].json.includes('OPINIA'), 'tytuł opinii bez numeru');
  assert(panelsLeft[0].json.includes('`2`'), 'panel pokazuje aktualną liczbę opinii');

  delete store.guilds[GID];
  console.log('✅ Test przepływu: 12 scenariuszy (w tym czy legit i opinie z panelem na dole) OK');
}


// ─── Test generatora serwera (symulacja) ───────────────────────────────

async function generatorTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test generatora nie przeszedł: ${msg}`);
  };
  const GID = 'gen-guild';
  const created = [];
  const deleted = [];
  const dms = [];
  let seq = 0;
  const oldChannels = new Map([
    ['old1', { id: 'old1', name: 'general', type: ChannelType.GuildText, delete: async () => deleted.push('old1') }],
    ['oldcat', { id: 'oldcat', name: 'Kategoria', type: ChannelType.GuildCategory, delete: async () => deleted.push('oldcat') }],
    ['rules', { id: 'rules', name: 'rules', type: ChannelType.GuildText, delete: async () => Promise.reject(new Error('Cannot delete a channel required for community servers')) }],
  ]);
  const roles = new Map([['everyone', { id: 'everyone', name: '@everyone' }]]);
  const fakeGuild = {
    id: GID,
    name: 'TanieBoty',
    iconURL: () => null,
    roles: {
      everyone: { id: 'everyone' },
      fetch: async () => roles,
      create: async (opts) => {
        const role = { id: `role${++seq}`, ...opts };
        roles.set(role.id, role);
        return role;
      },
    },
    members: { fetch: async (id) => ({ id, roles: { add: async (r) => dms.push(['role', id, r]) } }) },
    channels: {
      fetch: async () => oldChannels,
      create: async (opts) => {
        const ch = {
          id: `ch${++seq}`,
          ...opts,
          send: async (p) => (created.find((item) => item.id === ch.id).sent.push(p), { id: `msg${++seq}`, react: async () => {} }),
          sent: [],
        };
        created.push(ch);
        return ch;
      },
    },
  };
  const fakeClient = { user: { id: 'bot', displayAvatarURL: () => null }, users: { fetch: async (id) => ({ id, send: async (p) => dms.push(['dm', id, p]) }) } };

  // Stary otwarty ticket nie może blokować nowych po generowaniu.
  const g = guild(GID);
  g.tickets.old = { channelId: 'old', userId: 'u', openedAt: 1, type: 'bot', form: {} };

  const report = await generateServer(fakeClient, fakeGuild, 'admin-user');
  const byName = (name) => created.find((item) => item.name === name);
  const cats = created.filter((item) => item.type === ChannelType.GuildCategory);
  const chans = created.filter((item) => item.type !== ChannelType.GuildCategory);

  assert(deleted.includes('old1') && deleted.includes('oldcat'), 'stare kanały usunięte');
  assert(deleted.indexOf('old1') < deleted.indexOf('oldcat'), 'najpierw kanały, potem kategorie');
  assert(report.errors.some((e) => e.includes('#rules')), 'błąd usuwania kanału społeczności zgłoszony, generowanie trwa dalej');
  assert(cats.length === 12 && chans.length === 28, `12 kategorii i 28 kanałów (${cats.length}/${chans.length})`);
  assert(Object.keys(serverLogTypes).every((k) => guild(GID).settings.serverLogs[k]), 'kanały logów serwera ustawione');
  assert(['👋┃witamy', '📩┃zaproszenia'].every((n) => created.find((item) => item.id === byName(n).parent)?.name === '━━ 👋 WITAMY ━━'), 'WITAMY: witamy i zaproszenia');
  assert(['━━ 📌 WAŻNE ━━', '━━ 🤝 ZAUFANIE ━━', '━━ 🎫 TICKETY ━━', '━━ 💻 ZAMÓWIENIA BOTÓW ━━', '━━ 🖥️ ZAMÓWIENIA HOSTINGU ━━', '━━ ❓ PYTANIA ━━', '━━ 🤝 WSPÓŁPRACA ━━', '━━ 🛡️ ADMINISTRACJA ━━'].every(byName), 'nazwy kategorii w stylu ━━');
  const parentOf = (name) => created.find((item) => item.id === byName(name).parent)?.name;
  assert(['📜┃regulamin', '📢┃ogłoszenia', '💰┃cennik', '🎉┃konkursy', '🚀┃boosty'].every((n) => parentOf(n) === '━━ 📌 WAŻNE ━━'), 'WAŻNE: regulamin, ogłoszenia, cennik, konkursy, boosty');
  assert(['✅┃legit-check→0', '⭐┃opinie→0', '🤔┃czy-legit→0'].every((n) => parentOf(n) === '━━ 🤝 ZAUFANIE ━━'), 'ZAUFANIE: legit-check, opinie, czy-legit');
  assert(parentOf('🎫┃tickety') === '━━ 🎫 TICKETY ━━', 'panel ticketów w osobnej kategorii');
  assert(byName('🎉┃konkursy') && byName('📜┃regulamin') && byName('⭐┃opinie→0') && byName('🤔┃czy-legit→0') && byName('✅┃legit-check→0'), 'nazwy kanałów w stylu ┃');
  assert(byName('🔊┃rozmowy').type === ChannelType.GuildVoice, 'kanały głosowe');
  assert([...roles.values()].filter((r) => r.name !== '@everyone').length === 4, '4 role');
  assert(dms.some(([t, id]) => t === 'role' && id === 'admin-user'), 'rola Administracja dla osoby, która generuje');

  const everyoneDeny = (ch) => ch.permissionOverwrites.find((o) => o.id === 'everyone').deny;
  assert(['💻┃logi-boty', '🖥️┃logi-hosting', '🧾┃logi-zakupy', '❓┃logi-pytania', '🤝┃logi-współpraca'].every((n) => everyoneDeny(byName(n)).includes(F.ViewChannel)), '5 kanałów logów ukrytych przed wszystkimi');
  assert(['━━ 💻 ZAMÓWIENIA BOTÓW ━━', '━━ 🖥️ ZAMÓWIENIA HOSTINGU ━━', '━━ ❓ PYTANIA ━━', '━━ 🤝 WSPÓŁPRACA ━━'].every((n) => everyoneDeny(byName(n)).includes(F.ViewChannel)), '4 kategorie ticketów prywatne');
  // Weryfikacja: przed akceptacją regulaminu widać tylko WITAMY (witamy, zaproszenia) i regulamin.
  const verifiedId = [...roles.values()].find((r) => r.name === serverLayout.roles.verified.name).id;
  const verifiedCanSee = (ch) => ch.permissionOverwrites.some((o) => o.id === verifiedId && o.allow.includes(F.ViewChannel));
  for (const n of ['━━ 🎫 TICKETY ━━', '🎫┃tickety', '💰┃cennik', '📢┃ogłoszenia', '💬┃czat', '🔊┃rozmowy', '✅┃legit-check→0', '⭐┃opinie→0']) {
    assert(everyoneDeny(byName(n)).includes(F.ViewChannel) && verifiedCanSee(byName(n)), `${n}: widoczne dopiero po regulaminie`);
  }
  for (const n of ['━━ 👋 WITAMY ━━', '👋┃witamy', '📩┃zaproszenia', '📜┃regulamin', '━━ 📌 WAŻNE ━━']) {
    assert(!everyoneDeny(byName(n)).includes(F.ViewChannel), `${n}: widoczne od razu`);
  }
  assert(!verifiedCanSee(byName('💬┃admin-czat')), 'kanały administracji dalej prywatne');
  assert(everyoneDeny(byName('📜┃regulamin')).includes(F.SendMessages), 'regulamin tylko do czytania');
  assert(!everyoneDeny(byName('✅┃legit-check→0')).includes(F.SendMessages), 'na legit-check można pisać');
  assert(!everyoneDeny(byName('💬┃czat')).includes(F.SendMessages), 'na czacie można pisać');
  assert(byName('📜┃regulamin').permissionOverwrites.some((o) => o.id === 'bot' && o.allow.includes(F.SendMessages)), 'bot może pisać wszędzie');

  const s = guild(GID).settings;
  const typeMap = { bot: ['━━ 💻 ZAMÓWIENIA BOTÓW ━━', '💻┃logi-boty'], hosting: ['━━ 🖥️ ZAMÓWIENIA HOSTINGU ━━', '🖥️┃logi-hosting'], question: ['━━ ❓ PYTANIA ━━', '❓┃logi-pytania'], partner: ['━━ 🤝 WSPÓŁPRACA ━━', '🤝┃logi-współpraca'] };
  for (const [type, [catName, logName]] of Object.entries(typeMap)) {
    assert(ticketCategoryFor(s, type) === byName(catName).id, `ticket ${type} tworzy się w ${catName}`);
    assert(ticketLogFor(s, type) === byName(logName).id, `log ticketu ${type} idzie na ${logName}`);
  }
  assert(s.lcChannelId === byName('✅┃legit-check→0').id, 'legit check ustawiony');
  assert(s.reviewChannelId === byName('⭐┃opinie→0').id && s.boostChannelId === byName('🚀┃boosty').id, 'opinie i boosty ustawione');
  assert(s.staffRoleId && s.rulesRoleId, 'role staff i regulaminu ustawione');
  assert(s.welcomeChannelId === byName('👋┃witamy').id && s.invitesChannelId === byName('📩┃zaproszenia').id, 'powitania i zaproszenia ustawione');
  assert(report.panels.length === 6 && ['📜┃regulamin', '💰┃cennik', '🎫┃tickety', '⭐┃opinie→0', '🤔┃czy-legit→0', '✅┃legit-check→0'].every((n) => byName(n).sent.length === 1), '6 paneli wysłanych');
  assert(JSON.stringify(byName('📜┃regulamin').sent[0].components[0].toJSON()).includes('rules:accept'), 'regulamin z przyciskiem akceptacji');
  assert(byName('💬┃admin-czat').sent.length === 1 && dms.some(([t]) => t === 'dm'), 'podsumowanie na admin-czat i w DM');
  assert(guild(GID).tickets.old.closedAt, 'stare tickety zamknięte w bazie');
  assert(openTicketsOf(GID, 'u').length === 0, 'klient może otworzyć nowy ticket');

  delete store.guilds[GID];
  console.log('✅ Test generatora: 35 sprawdzeń OK');
}

// ═══ REJESTRACJA KOMEND ════════════════════════════════════════════════

/**
 * Komendy mogą być zarejestrowane globalnie albo na konkretnym serwerze. Jeśli istnieją w obu miejscach,
 * Discord pokazuje je podwójnie - dlatego zawsze czyścimy ten zestaw, którego nie używamy.
 */
async function registerCommands(rest, appId, guildId, guildIds, body) {
  const registerGlobal = async () => {
    await rest.put(Routes.applicationCommands(appId), { body });
    // Usuwamy stare komendy serwerowe, żeby nie dublowały globalnych.
    for (const id of guildIds) await rest.put(Routes.applicationGuildCommands(appId, id), { body: [] }).catch(() => {});
    console.log(`✅ Zarejestrowano ${body.length} komend globalnie (mogą pojawić się z opóźnieniem do ~1h)`);
    return 'global';
  };
  if (!guildId) return registerGlobal();
  try {
    await rest.put(Routes.applicationGuildCommands(appId, guildId), { body });
  } catch (err) {
    if (err.code !== 50001) throw err;
    console.warn(`⚠️ Brak dostępu do serwera ${guildId} - rejestruję komendy globalnie.`);
    return registerGlobal();
  }
  // Usuwamy stare komendy globalne, żeby nie dublowały serwerowych.
  await rest.put(Routes.applicationCommands(appId), { body: [] });
  console.log(`✅ Zarejestrowano ${body.length} komend na serwerze ${guildId} (stare komendy globalne usunięte)`);
  return 'guild';
}

async function registerTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test rejestracji nie przeszedł: ${msg}`);
  };
  const mkRest = (failGuild) => {
    const calls = [];
    return {
      calls,
      put: async (path, { body }) => {
        if (failGuild && path.includes('/guilds/') && body.length) throw Object.assign(new Error('Missing Access'), { code: 50001 });
        calls.push([path, body.length]);
      },
    };
  };
  const body = [{ name: 'a' }, { name: 'b' }];
  const log = console.log;
  const warn = console.warn;
  console.log = console.warn = () => {};
  try {
    let rest = mkRest(false);
    assert((await registerCommands(rest, 'app', 'g1', ['g1'], body)) === 'guild', 'rejestracja na serwerze');
    assert(rest.calls.some(([r, n]) => r === Routes.applicationGuildCommands('app', 'g1') && n === 2), 'komendy na serwerze');
    assert(rest.calls.some(([r, n]) => r === Routes.applicationCommands('app') && n === 0), 'globalne wyczyszczone');

    rest = mkRest(false);
    assert((await registerCommands(rest, 'app', null, ['g1', 'g2'], body)) === 'global', 'rejestracja globalna');
    assert(rest.calls.some(([r, n]) => r === Routes.applicationCommands('app') && n === 2), 'komendy globalne');
    assert(['g1', 'g2'].every((g) => rest.calls.some(([r, n]) => r === Routes.applicationGuildCommands('app', g) && n === 0)), 'serwerowe wyczyszczone');

    rest = mkRest(true);
    assert((await registerCommands(rest, 'app', 'g1', ['g1'], body)) === 'global', 'brak dostępu → globalnie');
  } finally {
    console.log = log;
    console.warn = warn;
  }
  console.log('✅ Test rejestracji komend: bez duplikatów OK');
}

// ─── Test powitań i zaproszeń (symulacja) ──────────────────────────────

async function welcomeTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test powitań nie przeszedł: ${msg}`);
  };
  joinDedupeDelay = 0;
  recentJoins.clear();
  const GID = 'welcome-guild';
  const sent = { welcome: [], invites: [] };
  const invites = new Map([['abc', { code: 'abc', uses: 1, inviter: { id: 'inviter1' } }]]);
  let vanityUses = 10;
  const fakeGuild = {
    id: GID,
    memberCount: 26,
    vanityURLCode: 'tanieboty',
    invites: { fetch: async () => new Map([...invites].map(([k, v]) => [k, { ...v }])) },
    fetchVanityData: async () => ({ uses: vanityUses }),
    channels: { fetch: async (id) => ({ send: async (p) => sent[id].push(JSON.stringify(p.components[0].toJSON())) }) },
  };
  const mkMember = (id, ageDays) => ({
    id,
    guild: fakeGuild,
    user: { bot: false, createdTimestamp: Date.now() - ageDays * 86_400_000, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/1.png' },
    toString: () => `<@${id}>`,
  });
  const g = guild(GID);
  Object.assign(g.settings, { welcomeChannelId: 'welcome', invitesChannelId: 'invites' });
  // 0. Wejście, zanim zaproszenia się wczytały po starcie: nikomu nie dopisujemy zaproszenia.
  inviteCache.delete(GID);
  const early = await findUsedInvite(fakeGuild);
  assert(early.unknown && inviteCache.has(GID), 'przed wczytaniem zaproszeń: nieznane, potem stan zapisany');
  await cacheInvites(fakeGuild);

  // 1. Wejście z zaproszenia.
  invites.get('abc').uses = 2;
  await onMemberAdd(mkMember('new1', 365));
  assert(g.invites.inviter1.regular === 1, 'zaproszenie policzone');
  assert(sent.welcome[0].includes('NOWA OSOBA') && sent.welcome[0].includes('26. członkiem') && sent.welcome[0].includes('"type":11'), 'powitanie z avatarem i numerem członka');
  assert(sent.invites[0].includes('ZAPROSZENIA') && sent.invites[0].includes('<@inviter1>') && sent.invites[0].includes('**1** zaproszeń'), 'log zaproszenia z zapraszającym');
  assert(!sent.invites[0].includes('"type":11'), 'log zaproszeń bez zdjęcia');

  // 2. Nowe konto → fałszywe zaproszenie.
  invites.get('abc').uses = 3;
  await onMemberAdd(mkMember('new2', 1));
  assert(g.invites.inviter1.fake === 1 && g.invites.inviter1.regular === 1, 'nowe konto liczy się jako fałszywe');
  assert(sent.invites[1].includes('Nowe konto'), 'ostrzeżenie o nowym koncie');

  // 3. Wyjście → „wyszło”.
  onMemberRemove(mkMember('new1', 365));
  assert(g.invites.inviter1.left === 1 && inviteTotal(g.invites.inviter1) === 0, 'wyjście odejmuje zaproszenie');

  // 4. Link własny serwera.
  vanityUses = 11;
  await onMemberAdd(mkMember('new3', 365));
  assert(sent.invites[2].includes('.gg/tanieboty'), 'wejście przez link własny serwera');

  // 6. Wolne pobieranie zaproszeń nie wstrzymuje powitania.
  let release;
  const slowFetch = fakeGuild.invites.fetch;
  fakeGuild.invites.fetch = () => new Promise((r) => (release = () => r(slowFetch())));
  const welcomesBefore = sent.welcome.length;
  const pending = onMemberAdd(mkMember('new4', 365));
  await new Promise((r) => setTimeout(r, 10));
  assert(sent.welcome.length === welcomesBefore + 1 && sent.invites.length === 3, 'powitanie wysłane przed ustaleniem zaproszenia');
  release();
  await pending;
  assert(sent.invites.length === 4, 'zaproszenie wysłane po ustaleniu');
  fakeGuild.invites.fetch = slowFetch;

  // 7. To samo wejście drugi raz (Discord wysłał zdarzenie podwójnie) - bez drugiego powitania.
  const welcomesNow = sent.welcome.length;
  await onMemberAdd(mkMember('new4', 365));
  assert(sent.welcome.length === welcomesNow, 'powtórzone wejście pominięte');

  // 8. Dwie kopie bota: każda wysłała powitanie - zostaje najstarsze, nasze (nowsze) jest usuwane.
  joinDedupeDelay = 0;
  const warn = console.warn;
  console.warn = () => {};
  try {
    const deleted = [];
    const msg = (id, memberId, t) => ({ id, author: { id: 'bot' }, createdTimestamp: t, components: [{ toJSON: () => ({ c: `<@${memberId}>` }) }], delete: async () => deleted.push(id) });
    const now = Date.now();
    const other = { ...msg('100', 'm9', now - 500), components: [{ type: 17, content: '<@m9>' }] };
    const mine = msg('200', 'm9', now);
    const ch = { messages: { fetch: async () => new Map([['200', mine], ['100', other]]) } };
    assert((await removeDuplicateJoinMessage(ch, mine, 'm9', [0])) && deleted.includes('200') && !deleted.includes('100'), 'nowsza kopia usunięta, najstarsza zostaje');
    // Druga kopia bota ze starym kodem wysłała później - nasza (starsza) usuwa jej wiadomość.
    deleted.length = 0;
    assert((await removeDuplicateJoinMessage(ch, other, 'm9', [0])) && deleted.includes('200') && !deleted.includes('100'), 'nowsza kopia drugiego bota usunięta przez nas');
    const otherPerson = { ...msg('150', 'x1', now - 100), components: [{ content: '<@x1>' }] };
    const ch2 = { messages: { fetch: async () => new Map([['200', mine], ['150', otherPerson]]) } };
    deleted.length = 0;
    assert(!(await removeDuplicateJoinMessage(ch2, mine, 'm9', [0])) && !deleted.length, 'powitanie innej osoby to nie duplikat');
    // Powitanie i zaproszenie tej samej osoby na jednym kanale - to nie duplikaty.
    const welcomeMsg = { ...msg('300', 'm7', now - 200), components: [{ c: '## ```👋 TanieBoty × NOWA OSOBA``` <@m7>' }] };
    const inviteMsg = { ...msg('310', 'm7', now), components: [{ c: '## ```📩 TanieBoty × ZAPROSZENIA``` <@m7>' }] };
    const ch3 = { messages: { fetch: async () => new Map([['300', welcomeMsg], ['310', inviteMsg]]) } };
    deleted.length = 0;
    assert(!(await removeDuplicateJoinMessage(ch3, inviteMsg, 'm7', [0])) && !deleted.length, 'powitanie + zaproszenie na jednym kanale zostają');
  } finally {
    console.warn = warn;
  }

  // 5. Widoki komendy /zaproszenia.
  invitesView({ displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/1.png', toString: () => '<@inviter1>' }, g.invites.inviter1).toJSON();
  invitesRanking(g).toJSON();

  delete store.guilds[GID];
  console.log('✅ Test powitań i zaproszeń: 8 scenariuszy (w tym podwójne powitania) OK');
}

// ─── Test auto LC i spójności bazy (symulacja) ─────────────────────────

async function autoLcTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test auto LC nie przeszedł: ${msg}`);
  };
  const GID = 'autolc-guild';
  const sent = [];
  const hookSends = [];
  let seq = 0;
  const mkChannel = (id) => ({
    id,
    guildId: GID,
    name: id,
    send: async (p) => (sent.push([id, p]), { id: `m${++seq}`, url: `https://discord.com/channels/${GID}/${id}/m${seq}`, delete: async () => {}, react: async () => {} }),
    messages: { fetch: async () => null },
    delete: async () => sent.push([id, 'deleted']),
  });
  const channels = { lc: mkChannel('lc'), log: mkChannel('log'), t1: mkChannel('t1'), t2: mkChannel('t2') };
  let createdHooks = 0;
  channels.lc.fetchWebhooks = async () => new Map();
  channels.lc.createWebhook = async () => {
    createdHooks++;
    return {
      send: async (p) => (hookSends.push(p), { id: `hook${++seq}`, url: `https://discord.com/channels/${GID}/lc/hook${seq}`, react: async () => {} }),
    };
  };
  const users = {
    c1: { id: 'c1', username: 'wojtek3509', displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/1.png', send: async () => {} },
    c2: { id: 'c2', username: 'klient2', displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/2.png', send: async () => {} },
  };
  const fakeGuild = { id: GID, name: 'TanieBoty', iconURL: () => null, channels: { fetch: async (id) => channels[id] ?? null } };
  for (const ch of Object.values(channels)) ch.guild = fakeGuild;
  const fakeClient = { user: { id: 'bot' }, users: { fetch: async (id) => users[id] }, channels: { fetch: async (id) => channels[id] ?? null } };
  makeTranscript = async () => ({ name: 'transcript.html' });

  const g = guild(GID);
  Object.assign(g.settings, { lcChannelId: 'lc', logChannelId: 'log' });
  const deal = { product: 'Bot do exchange', price: '50 zł', payment: 'ltc', sellerId: 'staff' };
  g.tickets.t1 = { channelId: 't1', number: 1, type: 'bot', userId: 'c1', openedAt: 1, form: {}, deal, awaitingRep: true, decidedBy: 'staff' };
  g.tickets.t2 = { channelId: 't2', number: 2, type: 'hosting', userId: 'c2', openedAt: 1, form: {}, deal, awaitingRep: true, decidedBy: 'staff' };
  g.tickets.t3 = { channelId: 't3', number: 3, type: 'bot', userId: 'c1', openedAt: 1, form: {} }; // otwarty, bez „Zrealizowane”

  // 1. /autolc: webhook z nazwą konta + [AUTO LC], zamknięcie, logi.
  const res = await autoLegitCheck(fakeClient, fakeGuild, 'admin');
  assert(res.done.length === 2 && !res.failed.length, 'auto LC dla 2 czekających ticketów');
  assert(createdHooks === 1, 'jeden webhook dla wszystkich');
  assert(hookSends[0].username === 'wojtek3509 [AUTO LC]', `nazwa webhooka (${hookSends[0].username})`);
  assert(hookSends[0].content === '+rep <@staff> Bot do exchange 50.00 PLN LTC' && hookSends[0].avatarURL, 'treść repa i avatar klienta');
  assert(g.tickets.t1.closedAt && g.tickets.t1.result === 'done' && g.tickets.t1.autoLc, 'ticket zamknięty jako zrealizowany (auto LC)');
  assert(!g.tickets.t3.closedAt, 'ticket bez „Zrealizowane” nietknięty');
  assert(g.stats.done === 2, 'licznik zrealizowanych = 2');
  assert(sent.some(([id, p]) => id === 'lc' && JSON.stringify(p.components?.[0]?.toJSON?.() ?? '').includes('JAK NAPISAĆ LEGIT CHECKA')), 'panel voucha na dole po auto LC');
  const logSend = sent.find(([id, p]) => id === 'log' && p.components);
  assert(logSend && JSON.stringify(logSend[1].components[0].toJSON()).includes('[AUTO LC]'), 'log z oznaczeniem AUTO LC');
  assert(counterTargets(g).some(([id, , n]) => id === 'lc' && n === 2), 'nazwa kanału LC = liczba zrealizowanych');
  assert((await autoLegitCheck(fakeClient, fakeGuild, 'admin')).done.length === 0, 'drugie /autolc nic nie robi');
  // Webhook (auto LC) nie jest traktowany jak rep klienta.
  assert((await onLegitCheckMessage({ guild: fakeGuild, channelId: 'lc', author: { id: 'x', bot: true }, webhookId: 'h' })) === false, 'wiadomość webhooka pomijana');

  // 2. Usunięta opinia → znika z bazy.
  g.reviews = [{ number: 1, userId: 'c1', messageId: 'rev1', ratings: { quality: 5, time: 5, service: 5 }, at: 1 }];
  await onMessageDeleted({ id: 'rev1', guildId: GID, client: fakeClient });
  assert(g.reviews.length === 0, 'usunięta opinia usunięta z bazy');

  // 3. Usunięty panel „czy legit” → zapomniany, głosy od zera.
  g.panels.legit = { channelId: 'x', messageId: 'legitmsg' };
  g.legitVotes = { yes: 40, no: 0 };
  await onMessageDeleted({ id: 'legitmsg', guildId: GID, client: fakeClient });
  assert(!g.panels.legit && g.legitVotes.yes === 0, 'usunięty panel czy legit: reset do 0');

  // 4. Usunięty konkurs → anulowany, bez losowania.
  g.giveaways.gw1 = { channelId: 'x', prize: 'P', winners: 1, endsAt: Date.now() + 1e6, entrants: ['a'], ended: false };
  await onMessageDeleted({ id: 'gw1', guildId: GID, client: fakeClient });
  assert(g.giveaways.gw1.ended && g.giveaways.gw1.cancelled, 'usunięty konkurs anulowany');

  // 5. Ręcznie usunięty kanał ticketu → zamknięty w bazie, klient może otworzyć nowy.
  await onChannelDeleted({ id: 't3', guildId: GID, client: fakeClient });
  assert(g.tickets.t3.closedAt && openTicketsOf(GID, 'c1').length === 0, 'usunięty kanał zamyka ticket w bazie');
  assert(sent.some(([id, p]) => id === 'log' && JSON.stringify(p.components?.[0]?.toJSON?.() ?? '').includes('USUNIĘTY RĘCZNIE')), 'informacja w logach');

  delete store.guilds[GID];
  console.log('✅ Test auto LC i spójności bazy: 5 scenariuszy OK');
}

// ─── Test bazy danych: podział na pliki i przeniesienie starego db.json ─

function databaseTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test bazy nie przeszedł: ${msg}`);
  };
  const savedDir = dataDir;
  const savedStore = store;
  const tmp = mkdtempSync(join(tmpdir(), 'tanieboty-db-'));
  const log = console.log;
  const logError = console.error;
  console.log = () => {};
  try {
    dataDir = tmp;
    const GID = '155312766976629564';
    const old = {
      guilds: {
        [GID]: {
          settings: { lcChannelId: '1', banners: {} },
          counter: 7,
          tickets: { t1: { number: 7 } },
          reviews: [{ number: 1, content: 'Super' }],
          giveaways: {},
          invites: { u: { regular: 2 } },
          joins: {},
          stats: { done: 3 },
          legitVotes: { yes: 5, no: 0 },
          panels: { cennik: { channelId: '2', messageId: '3' } },
          hosting: { orders: {}, servers: { 101: { name: 'Bot' } }, usedTx: [] },
          nowaSekcja: { x: 1 },
        },
      },
    };
    writeFileSync(join(tmp, 'db.json'), JSON.stringify(old));

    // 1. Pierwsze uruchomienie po aktualizacji: db.json → osobne pliki.
    store = loadStore();
    assert(existsSync(join(tmp, 'db.json.stary')) && !existsSync(join(tmp, 'db.json')), 'stary db.json zachowany jako db.json.stary');
    const files = readdirSync(join(tmp, GID)).sort();
    assert(
      JSON.stringify(files) === JSON.stringify(['hosting.json', 'inne.json', 'konkursy.json', 'opinie.json', 'panele.json', 'statystyki.json', 'tickety.json', 'ustawienia.json', 'zaproszenia.json']),
      `pliki: ${files.join(', ')}`,
    );
    const read = (f) => JSON.parse(readFileSync(join(tmp, GID, f), 'utf8'));
    assert(read('opinie.json').reviews[0].content === 'Super' && !read('opinie.json').tickets, 'opinie tylko w opinie.json');
    assert(read('tickety.json').counter === 7 && read('tickety.json').tickets.t1, 'tickety i licznik w tickety.json');
    assert(read('hosting.json').hosting.servers[101].name === 'Bot', 'hosting w hosting.json');
    assert(read('zaproszenia.json').invites.u.regular === 2 && read('statystyki.json').legitVotes.yes === 5, 'zaproszenia i statystyki');
    assert(read('inne.json').nowaSekcja.x === 1, 'nieznane sekcje w inne.json');

    // 2. Zapis zmian i ponowne wczytanie (restart bota) - nic nie ginie.
    store.guilds[GID].reviews.push({ number: 2, content: 'Polecam' });
    store.guilds['test-guild'] = { settings: {} }; // testowe ID bez cyfr nie trafia na dysk
    flush();
    assert(!existsSync(join(tmp, 'test-guild')), 'testowe serwery nie są zapisywane');
    const reloaded = loadStore();
    const sorted = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b))));
    assert(sorted(reloaded.guilds[GID]) === sorted(store.guilds[GID]), 'po restarcie dane identyczne');
    assert(reloaded.guilds[GID].reviews.length === 2, 'nowa opinia zapisana');
    mkdirSync(join(tmp, 'kopie'), { recursive: true });
    assert(Object.keys(loadStore().guilds).length === 1, 'inne foldery w data/ są pomijane');

    // 2b. Kopie zapasowe: co 6 h, najwyżej 28, uszkodzony plik wraca z najnowszej dobrej kopii.
    console.error = () => {};
    const t0 = Date.parse('2026-01-01T00:00:00Z');
    const first = backupStore(t0);
    assert(first === '2026-01-01_00-00-00' && backupTime(first) === t0, `nazwa kopii (${first})`);
    assert(readJsonObject(join(tmp, 'kopie', first, GID, 'opinie.json')).reviews.length === 2, 'kopia zawiera dane');
    assert(backupStore(t0 + 5 * 3600_000) === null, 'przed upływem 6 h bez nowej kopii (restarty)');
    store.guilds[GID].reviews.push({ number: 3, content: 'Super' });
    const second = backupStore(t0 + 6 * 3600_000);
    writeFileSync(join(tmp, 'kopie', second, GID, 'opinie.json'), ''); // najnowsza kopia też zła → starsza
    for (const bad of ['{"reviews": [{"num', '', 'null']) {
      dbProblems = [];
      writeFileSync(join(tmp, GID, 'opinie.json'), bad);
      const back = loadStore().guilds[GID];
      assert(back.reviews.length === 2 && back.counter === 7, `uszkodzony plik (${bad || 'pusty'}) → dane z kopii, reszta bez zmian`);
      assert(dbProblems.length === 1 && dbProblems[0].from === first && dbProblemView(dbProblems).includes('opinie.json'), 'informacja o uszkodzonym pliku');
    }
    assert(readdirSync(join(tmp, GID)).filter((f) => f.startsWith('opinie.json.uszkodzony-')).length >= 1, 'uszkodzony plik zachowany');
    for (let k = 2; k < 40; k++) backupStore(t0 + k * 6 * 3600_000);
    assert(listBackups().length === backupRules.keep && !listBackups().includes(first), 'stare kopie są usuwane');
    dbProblems = [];

    // 2c. Uszkodzony plik bez żadnej kopii: bot i tak startuje (osobny proces).
    const brokenDir = join(tmp, 'zepsuta');
    mkdirSync(join(brokenDir, GID), { recursive: true });
    writeFileSync(join(brokenDir, GID, 'opinie.json'), '{"reviews": [');
    writeFileSync(join(brokenDir, GID, 'tickety.json'), '{"counter": 9}');
    const brokenRun = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--tylko-baza'], { env: { ...process.env, TANIEBOTY_DATA_DIR: brokenDir }, encoding: 'utf8' });
    assert(brokenRun.status === 0 && brokenRun.stdout.includes('BAZA OK: 1') && brokenRun.stderr.includes('opinie.json jest uszkodzony'), `start z uszkodzonym plikiem: ${brokenRun.stderr}`);

    // 3. Prawdziwy start bota (osobny proces) ze starym db.json - przeniesienie przy starcie nie może się wysypać.
    const startDir = join(tmp, 'start');
    mkdirSync(startDir);
    writeFileSync(join(startDir, 'db.json'), JSON.stringify(old));
    const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--tylko-baza'], {
      env: { ...process.env, TANIEBOTY_DATA_DIR: startDir },
      encoding: 'utf8',
    });
    assert(run.status === 0 && run.stdout.includes('BAZA OK: 1'), `start z przeniesieniem bazy: ${run.stderr || run.stdout}`);
    assert(existsSync(join(startDir, GID, 'opinie.json')) && existsSync(join(startDir, 'db.json.stary')), 'start: pliki utworzone, db.json.stary zachowany');
    const again = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--tylko-baza'], {
      env: { ...process.env, TANIEBOTY_DATA_DIR: startDir },
      encoding: 'utf8',
    });
    assert(again.status === 0 && again.stdout.includes('BAZA OK: 1'), 'drugi start: odczyt z nowych plików');
  } finally {
    console.log = log;
    console.error = logError;
    dbProblems = [];
    writtenFiles.clear();
    dataDir = savedDir;
    store = savedStore;
    rmSync(tmp, { recursive: true, force: true });
  }
  console.log('✅ Test bazy: osobne pliki, przeniesienie db.json, zapis i odczyt, kopie zapasowe, uszkodzone pliki OK');
}

// ─── Test /weryfikacja (symulacja istniejącego serwera) ────────────────

async function verificationTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test weryfikacji nie przeszedł: ${msg}`);
  };
  const GID = 'verify-guild';
  const EVERYONE = 'everyone-id';
  const ROLE = 'verified-id';
  // Uproszczone nadpisania uprawnień: { id → { allow:Set, deny:Set } } z metodą edit jak w discord.js.
  const mkChannel = (id, name, { type = ChannelType.GuildText, parentId = null, privateCh = false } = {}) => {
    const cache = new Map();
    const view = (bits) => ({ has: (flag) => bits.has(flag) });
    const set = (ow, flag, value) => {
      ow.allowBits.delete(flag);
      ow.denyBits.delete(flag);
      if (value === true) ow.allowBits.add(flag);
      if (value === false) ow.denyBits.add(flag);
    };
    const ensure = (oid) => {
      if (!cache.has(oid)) {
        const ow = { allowBits: new Set(), denyBits: new Set() };
        ow.allow = view(ow.allowBits);
        ow.deny = view(ow.denyBits);
        cache.set(oid, ow);
      }
      return cache.get(oid);
    };
    if (privateCh) ensure(EVERYONE).denyBits.add(F.ViewChannel);
    return {
      id,
      name,
      type,
      parentId,
      isThread: () => false,
      permissionOverwrites: { cache, edit: async (oid, perms) => set(ensure(oid), F.ViewChannel, perms.ViewChannel) },
    };
  };
  const chans = [
    mkChannel('cat-witamy', 'WITAMY', { type: ChannelType.GuildCategory }),
    mkChannel('witamy', 'witamy', { parentId: 'cat-witamy' }),
    mkChannel('zaproszenia', 'zaproszenia', { parentId: 'cat-witamy' }),
    mkChannel('cat-wazne', 'WAŻNE', { type: ChannelType.GuildCategory }),
    mkChannel('regulamin', 'regulamin', { parentId: 'cat-wazne' }),
    mkChannel('cennik', 'cennik', { parentId: 'cat-wazne' }),
    mkChannel('czat', 'czat'),
    mkChannel('rozmowy', 'rozmowy', { type: ChannelType.GuildVoice }),
    mkChannel('ticket', 'wojtek3509', { privateCh: true }),
    mkChannel('admin-czat', 'admin-czat', { privateCh: true }),
  ];
  const byId = (id) => chans.find((c) => c.id === id);
  const canSeeBefore = (c) => !c.permissionOverwrites.cache.get(EVERYONE)?.deny.has(F.ViewChannel);
  const canSeeAfter = (c) => canSeeBefore(c) || Boolean(c.permissionOverwrites.cache.get(ROLE)?.allow.has(F.ViewChannel));
  const added = [];
  const fakeGuild = {
    id: GID,
    roles: { everyone: { id: EVERYONE } },
    members: {
      me: { id: 'bot' },
      fetch: async () =>
        new Map([
          ['m1', { user: { bot: false, tag: 'm1' }, roles: { cache: { has: () => false }, add: async () => added.push('m1') } }],
          ['m2', { user: { bot: false, tag: 'm2' }, roles: { cache: { has: (r) => r === ROLE }, add: async () => added.push('m2') } }],
          ['b', { user: { bot: true, tag: 'b' }, roles: { cache: { has: () => false }, add: async () => added.push('b') } }],
        ]),
    },
    channels: { fetch: async () => new Map(chans.map((c) => [c.id, c])) },
  };
  const g = guild(GID);
  Object.assign(g.settings, { rulesRoleId: ROLE, staffRoleId: 'staff-id', welcomeChannelId: 'witamy', invitesChannelId: 'zaproszenia' });
  g.panels.regulamin = { channelId: 'regulamin', messageId: 'r' };
  try {
    const r = await applyVerificationGate(fakeGuild, true, { giveExisting: true });
    for (const id of ['witamy', 'zaproszenia', 'regulamin', 'cat-witamy', 'cat-wazne']) assert(canSeeBefore(byId(id)), `${id}: widoczne przed regulaminem`);
    for (const id of ['cennik', 'czat', 'rozmowy']) assert(!canSeeBefore(byId(id)) && canSeeAfter(byId(id)), `${id}: widoczne dopiero po regulaminie`);
    for (const id of ['ticket', 'admin-czat']) assert(!canSeeAfter(byId(id)), `${id}: prywatne bez zmian`);
    assert(byId('czat').permissionOverwrites.cache.get('staff-id')?.allow.has(F.ViewChannel), 'admini widzą ukryte kanały');
    assert(r.hidden === 3 && r.gate === 5 && r.skipped === 2 && !r.errors.length, `raport: ${JSON.stringify(r)}`);
    assert(JSON.stringify(added) === '["m1"]' && r.members === 1, 'rola tylko dla obecnych bez roli, bez botów');
    const again = await applyVerificationGate(fakeGuild, true);
    assert(again.hidden === 3 && again.skipped === 2, 'ponowne włączenie nic nie psuje');
    const off = await applyVerificationGate(fakeGuild, false);
    assert(off.shown === 3 && canSeeBefore(byId('czat')) && !canSeeBefore(byId('ticket')), 'wyłączenie: znów widoczne, prywatne dalej ukryte');
    assert(g.settings.verificationGate === false, 'zapisany stan');

    // Weryfikacja linkiem: kanał z panelem widoczny od razu, link serwera, a po „tylko-link” regulamin nie daje roli.
    chans.push(mkChannel('weryfikacja', 'weryfikacja'));
    g.panels.weryfikacja = { channelId: 'weryfikacja', messageId: 'w' };
    await applyVerificationGate(fakeGuild, true);
    assert(canSeeBefore(byId('weryfikacja')) && !canSeeBefore(byId('czat')), 'kanał weryfikacji widoczny przed weryfikacją');
    const panelJson = () => JSON.stringify(verifyPanel(g, null).toJSON());
    assert(!panelJson().includes('"url":"https'), 'bez linku nie ma przycisku');
    const link = defaultVerifyLinks['1553127669766295645'];
    assert(verifyLinkError(link) === null && verifyLinkOf('1553127669766295645') === link, 'link TanieBoty');
    assert(/https/.test(verifyLinkError('http://x.pl')) && /poprawny/.test(verifyLinkError('abc')) && /jednorazowy/.test(verifyLinkError('https://x.pl/callback?code=1')) && /512/.test(verifyLinkError(`https://x.pl/${'a'.repeat(520)}`)), 'złe linki odrzucone');
    const refreshed = [];
    const run = async (opts) => {
      const i = {
        guildId: GID,
        replies: [],
        client: { channels: { fetch: async (id) => ({ guild: {}, messages: { fetch: async (mid) => ({ edit: async (p) => refreshed.push([mid, JSON.stringify(p.components[0].toJSON())]) }) } }) } },
        options: { getSubcommand: () => 'weryfikacja', getString: (n) => opts[n] ?? null, getBoolean: (n) => opts[n] ?? null, getChannel: () => null, getRole: () => null, getInteger: () => null },
        reply(p) {
          this.replies.push(JSON.stringify(p.components[0].toJSON()));
          return Promise.resolve();
        },
      };
      await commands.get('setup').execute(i);
      return i.replies.at(-1);
    };
    assert((await run({ link: 'http://zly.pl' })).includes('https://') && !g.settings.verifyLink, 'zły link nie jest zapisywany');
    await run({ link });
    assert(g.settings.verifyLink === link && panelJson().includes('guilds.join') && panelJson().includes('dodamy Cię do nowego') && panelJson().includes('Nie widzimy Twojego hasła'), 'przycisk z linkiem i jasna informacja o zgodzie');
    assert(JSON.stringify(rulesPanel(g, null).toJSON()).includes('rules:accept'), 'domyślnie regulamin dalej daje rolę');
    await run({ 'tylko-link': true });
    assert(g.settings.verifyOnly && refreshed.some(([mid, j]) => mid === 'r' && !j.includes('rules:accept')) && refreshed.some(([mid]) => mid === 'w'), 'tylko link: przycisk pod regulaminem znika, panele odświeżone');
    g.settings.verifyLink = 'https://example.com/verify?scope=identify+email';
    assert(!panelJson().includes('Nie widzimy') && !panelJson().includes('dodamy Cię'), 'przy innych zgodach panel nie obiecuje na wyrost');
    delete g.panels.weryfikacja;
    g.settings.verifyOnly = false;
    assert((await run({ 'tylko-link': true })).includes('/panel typ:weryfikacja') && !g.settings.verifyOnly, 'bez panelu nie da się odciąć wejścia');
  } finally {
    delete store.guilds[GID];
  }
  console.log('✅ Test weryfikacji: widoczne tylko witamy/zaproszenia/regulamin do akceptacji, weryfikacja linkiem OK');
}

// ─── Test boostów (symulacja) ──────────────────────────────────────────

async function boostTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test boostów nie przeszedł: ${msg}`);
  };
  const GID = 'boost-guild';
  const sent = [];
  const fakeGuild = {
    id: GID,
    premiumSubscriptionCount: 3,
    premiumTier: 1,
    fetch: async () => fakeGuild,
    channels: { fetch: async (id) => (id === 'boost-ch' ? { send: async (p) => (sent.push(p), { id: 'm' }) } : null) },
  };
  const user = { id: 'u1', tag: 'u1', bot: false, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png', toString: () => '<@u1>' };
  const member = (since, partial = false) => ({ partial, premiumSinceTimestamp: since, user, guild: fakeGuild });
  const warn = console.warn;
  console.warn = () => {};
  try {
    // Bez kanału boostów nic nie jest wysyłane.
    await onMemberUpdate(member(null), member(Date.now()));
    assert(sent.length === 0, 'bez kanału boostów brak wiadomości');
    guild(GID).settings.boostChannelId = 'boost-ch';
    recentBoosts.clear();

    // 1. Zmiana statusu członka (działa bez wiadomości systemowych Discorda).
    await onMemberUpdate(member(null), member(Date.now()));
    assert(sent.length === 1, 'boost wykryty ze zmiany statusu członka');
    const json = JSON.stringify(sent[0].components[0].toJSON());
    assert(json.includes('NOWY BOOST') && json.includes('<@u1>') && json.includes('`3`'), 'treść podziękowania');
    assert(json.includes('attachment://baner-boosty.jpg') && sent[0].files.length === 1, 'baner BOOSTY w załączniku');

    // 2. Ta sama osoba - systemowa wiadomość chwilę później nie dubluje podziękowania.
    await onMessage({ guild: fakeGuild, type: MessageType.GuildBoost, author: user, channelId: 'x' });
    assert(sent.length === 1, 'bez duplikatu (status + wiadomość systemowa)');

    // 3. Kolejny boost po czasie (np. drugi boost tej osoby) - z wiadomości systemowej.
    recentBoosts.set(`${GID}:u1`, Date.now() - BOOST_DEDUPE_MS - 1);
    await onMessage({ guild: fakeGuild, type: MessageType.GuildBoostTier1, author: user, channelId: 'x' });
    assert(sent.length === 2, 'kolejny boost z wiadomości systemowej');

    // 4. Brak zmian: już boostował, nieznany stary stan, zwykła wiadomość.
    recentBoosts.clear();
    await onMemberUpdate(member(123), member(123));
    await onMemberUpdate(member(null, true), member(Date.now()));
    await onMessage({ guild: fakeGuild, type: MessageType.Default, author: user, channelId: 'x' });
    assert(sent.length === 2, 'brak fałszywych podziękowań');
  } finally {
    console.warn = warn;
    delete store.guilds[GID];
    recentBoosts.clear();
  }
  console.log('✅ Test boostów: wykrywanie, baner, bez duplikatów OK');
}

// ─── Test hostingu (symulacja panelu, blockchainów i Discorda) ─────────

function hostingViewsForTest() {
  const rec = { id: 7, identifier: 'abcd1234', name: 'Node.js • wojtek', userId: '2', lang: 'nodejs', plan: '1m', expiresAt: Date.now() + 5 * DAY, suspended: false };
  const order = (status, coin = 'ltc') => ({
    id: 'o1',
    userId: '2',
    coin,
    wallet: 'ltc1qexample',
    amount: '0.01250417',
    pln: 5,
    plan: '1m',
    lang: 'nodejs',
    status,
    confirmations: 1,
    txid: 'abc:internal',
    expiresAt: Date.now() + 1e6,
  });
  return [
    hostingReadyView(rec, { user: { email: 'a@b.pl' }, password: 'x' }, '9'),
    hostingReadyView({ ...rec, lang: 'other' }, { user: { email: 'a@b.pl' }, password: null }, '9'),
    hostingRenewedView({ ...rec, started: true }, '9'),
    hostingRenewedView({ ...rec, started: false }, '9'),
    hostingReminderView(rec, '9'),
    hostingExpiredView(rec, '9'),
    ...['waiting', 'seen', 'paid', 'creating', 'error', 'failed', 'done', 'expired', 'cancelled'].map((s) => orderView(order(s), '9')),
    ...Object.keys(cryptoCoins).map((coin) => orderView(order('seen', coin), '9')),
    orderView({ ...order('done'), renew: '7' }, '9'),
    ...Object.keys(hostingPayments).map((payment) => manualPaymentView({ lang: 'nodejs', period: '1m', payment })),
    manualPaymentView({ lang: 'other', period: '12m', payment: 'blik' }),
    myHostingView([rec, { ...rec, id: 8, suspended: true }], [order('waiting')], '9'),
    myHostingView([], [], '9'),
    hostingListView([rec, { ...rec, id: 8, suspended: true }], 'Serwery'),
    hostingListView([], 'Serwery'),
    renewModal('9', '7'),
  ];
}

// ─── Test antyspamu i /clear (symulacja) ───────────────────────────────

async function antispamTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test antyspamu nie przeszedł: ${msg}`);
  };
  const GID = 'spam-guild';
  const deleted = [];
  const logs = [];
  const timeouts = [];
  const mkChannel = (id) => ({
    id,
    name: id,
    bulkDelete: async (ids) => (deleted.push(...ids.map((m) => `${id}/${m}`)), new Map(ids.map((m) => [m, m]))),
    messages: { delete: async (m) => deleted.push(`${id}/${m}`) },
  });
  const ch = { a: mkChannel('a'), b: mkChannel('b'), c: mkChannel('c'), ticket: mkChannel('ticket') };
  const fakeGuild = {
    id: GID,
    ownerId: 'owner',
    channels: { fetch: async (id) => (id === 'log' ? { name: 'log', send: async (p) => logs.push(p) } : null) },
    members: { fetch: async () => null },
  };
  const mkMember = (id, staff = false) => ({
    id,
    moderatable: true,
    permissions: { has: () => staff },
    roles: { cache: new Map() },
    timeout: async (ms) => timeouts.push({ id, ms }),
  });
  let n = 0;
  let clock = Date.now();
  const send = (member, channel, at = (clock += 1000)) =>
    onMessage({
      id: `m${++n}`,
      guild: fakeGuild,
      channel: ch[channel],
      channelId: channel,
      type: MessageType.Default,
      author: { id: member.id, tag: member.id, bot: false, toString: () => `<@${member.id}>` },
      member,
      createdTimestamp: at,
    });
  const g = guild(GID);
  Object.assign(g.settings, { logChannelId: 'log' });
  g.tickets.ticket = { channelId: 'ticket', userId: 'spammer' };
  spamTracker.clear();
  spamPunished.clear();
  const log = console.log;
  console.log = () => {};
  try {
    // 1. Normalne pisanie: 6 wiadomości w 15 s nie wystarcza.
    const normal = mkMember('normal');
    for (let k = 0; k < 6; k++) await send(normal, 'a');
    assert(!timeouts.length && !deleted.length, '6 wiadomości to nie spam');

    // 2. Wolne pisanie: 7 wiadomości, ale co 3 s (ponad 15 s) - bez kary.
    const slow = mkMember('slow');
    for (let k = 0; k < 7; k++) await send(slow, 'a', (clock += 3000));
    assert(!timeouts.length, 'wolne pisanie bez kary');

    // 3. Spam na kilku kanałach: 7 w kilka sekund → mute 7 dni, wszystkie usunięte, log z przyciskiem.
    const spammer = mkMember('spammer');
    for (const c of ['a', 'b', 'c', 'a', 'b', 'c', 'a']) await send(spammer, c);
    assert(timeouts.length === 1 && timeouts[0].id === 'spammer' && timeouts[0].ms === 7 * 86_400_000, 'mute na 7 dni');
    assert(deleted.length === 7 && deleted.filter((d) => d.startsWith('a/')).length === 3, 'usunięte wszystkie 7 wiadomości z 3 kanałów');
    const card = JSON.stringify(logs[0].components[0].toJSON());
    assert(card.includes('ANTYSPAM') && card.includes('<@spammer>') && card.includes('<#b>') && card.includes('as:unmute:spammer'), 'log z kanałami i przyciskiem');

    // 4. Wiadomość wysłana tuż po karze też znika, bez drugiego mute.
    await send(spammer, 'b');
    assert(deleted.length === 8 && timeouts.length === 1 && logs.length === 1, 'wiadomość po karze usunięta, bez dubla');

    // 5. Admin i ticket są pomijani.
    const admin = mkMember('admin', true);
    for (let k = 0; k < 10; k++) await send(admin, 'a');
    spamPunished.clear();
    for (let k = 0; k < 10; k++) await send(spammer, 'ticket');
    assert(timeouts.length === 1 && deleted.length === 8, 'admin i ticket bez kary');

    // 6. „Zdejmij mute”: tylko admin, potem karta bez przycisku.
    const reply = [];
    const btn = (member) => ({
      guildId: GID,
      member,
      user: { tag: member.id, toString: () => `<@${member.id}>` },
      guild: { members: { fetch: async () => spammer } },
      message: logs[0],
      reply: async (p) => reply.push(p),
      update: async (p) => reply.push(p),
    });
    await onSpamUnmute(btn(normal), 'spammer');
    assert(timeouts.length === 1 && JSON.stringify(reply[0].components[0].toJSON()).includes('Tylko admin'), 'zwykła osoba nie zdejmie mute');
    const fromApi = { components: [{ components: logs[0].components[0].toJSON().components.map((c) => ({ ...c })) }] };
    await onSpamUnmute({ ...btn(admin), message: fromApi }, 'spammer');
    const updated = JSON.stringify(reply[1].components[0].toJSON());
    assert(timeouts[1].ms === null && updated.includes('Zdjęty przez') && !updated.includes('as:unmute'), 'admin zdejmuje mute');

    // 7. /clear: usuwa podaną liczbę i mówi, ile się udało.
    let asked = 0;
    const edits = [];
    await commands.get('clear').execute({
      options: { getInteger: () => 5 },
      user: { tag: 'admin' },
      channelId: 'a',
      channel: { name: 'a', bulkDelete: async (amount) => ((asked = amount), new Map([['1', 1], ['2', 2], ['3', 3]])) },
      deferReply: async () => {},
      editReply: async (p) => edits.push(p),
    });
    const clearMsg = JSON.stringify(edits[0].components[0].toJSON());
    assert(asked === 5 && clearMsg.includes('**3**') && clearMsg.includes('14 dni'), '/clear z informacją o starszych wiadomościach');
  } finally {
    console.log = log;
    spamTracker.clear();
    spamPunished.clear();
    delete store.guilds[GID];
  }
  console.log('✅ Test antyspamu i /clear: 7 scenariuszy OK');
}

// ─── Test logów serwera i /setup (symulacja) ───────────────────────────

async function serverLogsTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test logów nie przeszedł: ${msg}`);
  };
  const GID = 'logs-guild';
  const sent = {};
  let failFiles = false;
  const mkLogChannel = (id) => ({
    id,
    send: async (p) => {
      if (failFiles && p.files?.length) throw new Error('Cannot upload attachments');
      (sent[id] ??= []).push({ json: JSON.stringify(p.components[0].toJSON()), files: p.files?.length ?? 0 });
    },
  });
  const created = [];
  const fakeGuild = {
    id: GID,
    memberCount: 50,
    client: { user: { id: 'bot' }, users: { fetch: async (id) => ({ id, tag: `user-${id}`, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' }) } },
    channels: {
      fetch: async (id) => (id.startsWith('L-') ? mkLogChannel(id) : null),
      create: async (o) => {
        const ch = { id: `L-new-${created.length}`, ...o };
        created.push(ch);
        return ch;
      },
    },
  };
  const user = (id, bot = false) => ({ id, bot, tag: `user-${id}`, username: `user-${id}`, createdTimestamp: Date.now() - 2 * 86_400_000, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/1.png' });
  const g = guild(GID);
  const types = Object.keys(serverLogTypes);
  g.settings.serverLogs = Object.fromEntries(types.map((k) => [k, `L-${k}`]));
  const last = (type) => sent[`L-${type}`]?.at(-1)?.json ?? '';
  const count = (type) => sent[`L-${type}`]?.length ?? 0;
  const msg = (extra) => ({ id: 'm1', guild: fakeGuild, channelId: 'czat', author: user('u1'), content: 'siema to test', createdTimestamp: Date.now() - 1000, attachments: new Map(), partial: false, ...extra });

  // 1. Usunięta wiadomość: treść, autor, kanał.
  await logMessageDelete(msg());
  assert(last('wiadomosci').includes('USUNIĘTA WIADOMOŚĆ') && last('wiadomosci').includes('siema to test') && last('wiadomosci').includes('<#czat>'), 'usunięta wiadomość z treścią');
  // Nieznana (sprzed startu), bot, usunięta przez bota, na kanale logów - odpowiednio opisane albo pominięte.
  await logMessageDelete({ id: 'm2', guild: fakeGuild, channelId: 'czat', partial: true, author: null });
  assert(last('wiadomosci').includes('Treść nieznana'), 'nieznana treść');
  const before = count('wiadomosci');
  await logMessageDelete(msg({ author: user('b', true) }));
  markBotDeleted('m3');
  await logMessageDelete(msg({ id: 'm3' }));
  await logMessageDelete(msg({ channelId: 'L-serwer' }));
  assert(count('wiadomosci') === before, 'boty, usunięte przez bota i kanały logów pominięte');

  // 2. Edycja: przed i po; sama zmiana podglądu linku pomijana.
  await logMessageUpdate(msg({ content: 'stara' }), msg({ content: 'nowa', url: 'https://discord.com/channels/x/y/z' }));
  assert(last('wiadomosci').includes('EDYTOWANA') && last('wiadomosci').includes('stara') && last('wiadomosci').includes('nowa'), 'edycja przed/po');
  const beforeEdit = count('wiadomosci');
  await logMessageUpdate(msg({ content: 'to samo' }), msg({ content: 'to samo' }));
  assert(count('wiadomosci') === beforeEdit, 'bez zmiany treści brak logu');

  // 3. Masowe usunięcie (/clear) z plikiem .txt; bez pliku, gdy Discord blokuje załączniki.
  const bulk = new Map([['a', msg({ id: 'a', content: 'raz' })], ['b', msg({ id: 'b', content: 'dwa' })]]);
  clearedBy.set('czat', 'admin1');
  await logBulkDelete(bulk, { id: 'czat', name: 'czat', guild: fakeGuild });
  const bulkLog = sent['L-wiadomosci'].at(-1);
  assert(bulkLog.json.includes('MASOWE USUNIĘCIE') && bulkLog.json.includes('<@admin1>') && bulkLog.json.includes('dwa') && bulkLog.files === 1, 'masowe usunięcie z plikiem');
  failFiles = true;
  await logBulkDelete(bulk, { id: 'czat', name: 'czat', guild: fakeGuild });
  assert(sent['L-wiadomosci'].at(-1).files === 0 && sent['L-wiadomosci'].at(-1).json.includes('MASOWE'), 'bez pliku, gdy załączniki zablokowane');
  failFiles = false;
  const beforeSpam = count('wiadomosci');
  for (const id of bulk.keys()) markBotDeleted(id);
  await logBulkDelete(bulk, { id: 'czat', name: 'czat', guild: fakeGuild });
  assert(count('wiadomosci') === beforeSpam, 'usunięcia antyspamu pominięte');

  // 4. Wejście (nowe konto, zaproszenie) i wyjście (role, czas na serwerze).
  await logMemberJoin({ id: 'u1', guild: fakeGuild, user: user('u1') }, { inviterId: 'inv', code: 'abc' });
  assert(last('wejscia').includes('NOWA OSOBA') && last('wejscia').includes('nowe konto') && last('wejscia').includes('<@inv>'), 'wejście z zaproszeniem i ostrzeżeniem');
  await logMemberLeave({ id: 'u1', guild: fakeGuild, user: user('u1'), partial: false, joinedTimestamp: Date.now() - 3 * 86_400_000, roles: { cache: new Map([[GID, { id: GID }], ['r1', { id: 'r1' }]]) } });
  assert(last('wejscia').includes('OSOBA WYSZŁA') && last('wejscia').includes('<@&r1>') && !last('wejscia').includes(`<@&${GID}>`) && last('wejscia').includes('3 d'), 'wyjście z rolami');

  // 5. Głosowe: wejście, przejście, wyjście.
  const vs = (channelId) => ({ channelId, guild: fakeGuild, member: { id: 'u1', user: user('u1') } });
  await logVoice(vs(null), vs('v1'));
  await logVoice(vs('v1'), vs('v2'));
  await logVoice(vs('v2'), vs(null));
  assert(count('glosowe') === 3 && last('glosowe').includes('WYJŚCIE Z GŁOSOWEGO'), 'logi głosowe');

  // 6. Dziennik zdarzeń: ban, mute, role, nick, zmiany kanałów; zmiany robione przez bota w kanałach pominięte.
  const A = AuditLogEvent;
  const entry = (action, targetType, extra) => ({ action, targetType, targetId: 'u2', executorId: 'mod', reason: null, changes: [], extra: null, ...extra });
  await onAuditLogEntry(entry(A.MemberBanAdd, 'User', { reason: 'scam' }), fakeGuild);
  assert(last('moderacja').includes('BAN') && last('moderacja').includes('<@mod>') && last('moderacja').includes('scam') && last('moderacja').includes('<@u2>'), 'ban z moderatorem i powodem');
  const until = new Date(Date.now() + 7 * 86_400_000).toISOString();
  await onAuditLogEntry(entry(A.MemberUpdate, 'User', { executorId: 'bot', reason: 'Antyspam', changes: [{ key: 'communication_disabled_until', old: null, new: until }] }), fakeGuild);
  assert(last('moderacja').includes('MUTE') && last('moderacja').includes('(bot)') && last('moderacja').includes('Antyspam'), 'mute od antyspamu');
  await onAuditLogEntry(entry(A.MemberRoleUpdate, 'User', { changes: [{ key: '$add', new: [{ id: 'r9', name: 'Klient' }] }, { key: '$remove', new: [{ id: 'r8' }] }] }), fakeGuild);
  assert(last('czlonkowie').includes('ZMIANA RÓL') && last('czlonkowie').includes('<@&r9>') && last('czlonkowie').includes('Zabrane'), 'role dodane i zabrane');
  await onAuditLogEntry(entry(A.MemberUpdate, 'User', { executorId: 'u2', changes: [{ key: 'nick', old: 'stary', new: 'nowy' }] }), fakeGuild);
  assert(last('czlonkowie').includes('ZMIANA NICKU') && last('czlonkowie').includes('`stary` → `nowy`') && !last('czlonkowie').includes('Przez'), 'nick zmieniony przez siebie');
  await onAuditLogEntry(entry(A.ChannelUpdate, 'Channel', { targetId: 'c1', changes: [{ key: 'name', old: 'czat', new: 'czat-2' }, { key: 'rate_limit_per_user', old: 0, new: 5 }] }), fakeGuild);
  assert(last('serwer').includes('ZMIANA KANAŁU') && last('serwer').includes('`czat` → `czat-2`') && last('serwer').includes('Tryb powolny'), 'zmiana kanału');
  await onAuditLogEntry(entry(A.RoleUpdate, 'Role', { targetId: 'r5', changes: [{ key: 'permissions', old: '0', new: String(PermissionFlagsBits.BanMembers) }] }), fakeGuild);
  assert(last('serwer').includes('➕ BanMembers'), 'uprawnienia roli jako ➕/➖');
  await onAuditLogEntry(entry(A.ChannelOverwriteUpdate, 'Channel', { targetId: 'c1', extra: { id: GID, type: '0' }, changes: [{ key: 'deny', old: '0', new: String(PermissionFlagsBits.SendMessages) }] }), fakeGuild);
  assert(last('serwer').includes('@everyone') && last('serwer').includes('➕ SendMessages'), 'uprawnienia kanału dla @everyone');
  const beforeBot = count('serwer');
  await onAuditLogEntry(entry(A.ChannelCreate, 'Channel', { executorId: 'bot', targetId: 'ticket-1' }), fakeGuild);
  await onAuditLogEntry(entry(A.MessagePin, 'Message'), fakeGuild);
  assert(count('serwer') === beforeBot, 'kanały tworzone przez bota i nieobsługiwane zdarzenia pominięte');
  await onAuditLogEntry(entry(A.BotAdd, 'User', { targetId: 'obcy-bot' }), fakeGuild);
  assert(last('serwer').includes('DODANO BOTA'), 'dodanie bota');

  // 7. Wyłączony rodzaj logów = brak wysyłki.
  delete g.settings.serverLogs.glosowe;
  await logVoice(vs(null), vs('v1'));
  assert(count('glosowe') === 3, 'wyłączone logi nic nie wysyłają');

  // 8. /setup: pokaz, kanaly, logi, wylacz, ticket, logi-utworz.
  const run = async (sub, opts = {}) => {
    const replies = [];
    await commands.get('setup').execute({
      guildId: GID,
      guild: fakeGuild,
      options: {
        getSubcommand: () => sub,
        getChannel: (n) => (opts[n] ? { id: opts[n] } : null),
        getRole: (n) => (opts[n] ? { id: opts[n] } : null),
        getString: (n) => opts[n] ?? null,
        getBoolean: (n) => opts[n] ?? null,
        getInteger: (n) => opts[n] ?? null,
      },
      reply: async (p) => replies.push(p),
      deferReply: async () => {},
      editReply: async (p) => replies.push(p),
    });
    return JSON.stringify(replies.at(-1).components[0].toJSON());
  };
  let out = await run('pokaz');
  assert(['PODSTAWOWE', 'Kanały', 'Tickety według rodzaju', 'Logi serwera', 'Kanały głosowe', 'wyłączone'].every((t) => out.toUpperCase().includes(t.toUpperCase())), '/setup pokaz pokazuje wszystko');
  out = await run('kanaly', { boosty: 'boost-ch', zakupy: 'buy-ch' });
  assert(g.settings.boostChannelId === 'boost-ch' && g.settings.purchaseLogChannelId === 'buy-ch' && out.includes('<#buy-ch>'), '/setup kanaly');
  out = await run('kanaly');
  assert(out.includes('co najmniej jeden'), '/setup kanaly bez opcji → błąd');
  await run('logi', { rodzaj: 'glosowe', kanal: 'L-voice' });
  assert(g.settings.serverLogs.glosowe === 'L-voice', '/setup logi ustawia kanał');
  await run('logi', { rodzaj: 'serwer', wylacz: true });
  assert(!g.settings.serverLogs.serwer, '/setup logi wylacz');
  await run('ticket', { rodzaj: 'hosting', logi: 'host-logs' });
  assert(g.settings.ticketLogs.hosting === 'host-logs', '/setup ticket');
  await run('podstawowe', { limit: 3 });
  assert(g.settings.maxOpen === 3 && g.settings.boostChannelId === 'boost-ch', '/setup podstawowe zmienia tylko podane');
  out = await run('logi-utworz');
  assert(created.length === 7 && created[0].type === ChannelType.GuildCategory && types.every((k) => g.settings.serverLogs[k]?.startsWith('L-new-')), '/setup logi-utworz tworzy kategorię i 6 kanałów');
  assert(created[1].permissionOverwrites.some((o) => o.id === GID && o.deny.includes(PermissionFlagsBits.ViewChannel)), 'kanały logów prywatne');
  assert(!commands.has('ustaw-ticket'), '/ustaw-ticket przeniesione do /setup ticket');

  delete store.guilds[GID];
  console.log('✅ Test logów serwera i /setup: 8 scenariuszy OK');
}

// ─── Test blokady plików (symulacja) ───────────────────────────────────

async function uploadGuardTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test blokady plików nie przeszedł: ${msg}`);
  };
  const calls = [];
  const rest = {
    request: async (o) => {
      calls.push(o);
      if (o.files?.length) throw Object.assign(new Error('Access to file uploads has been limited for this guild'), { code: UPLOADS_BLOCKED });
      return { id: 'ok' };
    },
  };
  guardUploads(rest);
  const warn = console.warn;
  console.warn = () => {};
  try {
    const g = { settings: { banners: {} } };
    const body = { components: [welcomeView({ id: 'u', user: { createdTimestamp: 0, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' }, displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png', toString: () => '<@u>', guild: { memberCount: 5 } }, g).toJSON()], attachments: [{ id: 0 }], flags: V2 };
    assert(JSON.stringify(body).includes('attachment://'), 'powitanie ma baner z załącznika');
    const res = await rest.request({ fullRoute: '/channels/123/messages', method: 'POST', files: [{ name: 'baner-witamy.jpg' }], body });
    const retry = calls[1];
    assert(res.id === 'ok' && calls.length === 2 && !retry.files && !JSON.stringify(retry.body).includes('attachment://') && !retry.body.attachments, 'ponowione bez pliku i bez baneru');
    assert(JSON.stringify(retry.body).includes('NOWA OSOBA'), 'reszta wiadomości bez zmian');
    // Ten sam kanał: od razu bez pliku (jedno zapytanie).
    await rest.request({ fullRoute: '/channels/123/messages', method: 'POST', files: [{ name: 'x' }], body });
    assert(calls.length === 3 && !calls[2].files, 'zablokowany kanał od razu bez plików');
    // Odpowiedź na interakcję (body.data) też jest czyszczona.
    await rest.request({ fullRoute: '/interactions/1/t/callback', method: 'POST', files: [{ name: 'x' }], body: { type: 4, data: body } });
    assert(!JSON.stringify(calls.at(-1).body).includes('attachment://'), 'interakcja bez baneru');
    // Inne błędy nie są ukrywane.
    rest.request = guardUploads({ request: async () => { throw Object.assign(new Error('Missing Permissions'), { code: 50013 }); } }).request;
    const err = await rest.request({ fullRoute: '/channels/9/messages', files: [{}], body: {} }).catch((e) => e);
    assert(err.code === 50013, 'inne błędy przechodzą dalej');
  } finally {
    console.warn = warn;
    uploadBlocked.clear();
  }
  console.log('✅ Test blokady plików: ponowienie bez banerów i transcriptów OK');
}

// ─── Test płatności w zamówieniu bota (symulacja) ──────────────────────

async function botPaymentTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test płatności bota nie przeszedł: ${msg}`);
  };
  const GID = 'pay-guild';
  const g = guild(GID);
  Object.assign(g.settings, { categoryId: 'cat', staffRoleId: 'staff', maxOpen: 2 });
  const sent = [];
  const fakeChannel = { id: 'tch', toString: () => '<#tch>', send: async (p) => (sent.push(p), { id: `m${sent.length}`, pin: async () => {}, delete: async () => {} }) };
  let createdWith = null;
  missingRoleWarned.add('staff'); // bez ostrzeżenia w wyniku testu
  const fakeGuild = { id: GID, roles: { everyone: { id: GID }, cache: new Map([[GID, {}], ['other', {}]]) }, channels: { create: async (o) => ((createdWith = o), fakeChannel) } };
  const user = { id: 'k1', username: 'klient', tag: 'klient', displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' };
  const J = (p) => JSON.stringify(p?.components?.map((c) => c.toJSON?.() ?? c) ?? p?.toJSON?.() ?? p);
  const mk = (extra) => {
    const out = { replies: [], modal: null };
    return Object.assign(out, {
      guildId: GID,
      guild: fakeGuild,
      user,
      client: { user: { id: 'bot' } },
      isButton: () => false,
      isModalSubmit: () => true,
      reply: async (p) => out.replies.push(p),
      deferReply: async () => {},
      editReply: async (p) => out.replies.push(p),
      showModal: async (m) => (out.modal = m),
      ...extra,
    });
  };
  const values = { payment: 'inne' };
  const texts = { desc: 'Bot do ticketów', budget: '50', deadline: '' };
  const fields = { getStringSelectValues: (id) => (values[id] ? [values[id]] : []), getTextInputValue: (id) => texts[id] ?? '' };

  // 1. Formularz ma pole „Płatność” z całą listą i „Inna”.
  const modal = JSON.stringify(ticketModal('bot').toJSON());
  assert(modal.includes('Płatność') && modal.includes('BLIK') && modal.includes('PayPal') && modal.includes('"value":"inne"'), 'pole płatności z „Inna”');
  assert(ticketTypes.bot.fields.length <= 5, 'maks. 5 pól w formularzu');
  // Własne emoji płatności: w menu jako { id, name } (nie jako tekst w nazwie), w tekście jako <:nazwa:id>.
  assert(modal.includes('"emoji":{"id":"1572559823323791572","name":"blik"') && !modal.includes('"label":"<:'), 'emoji BLIK w menu formularza bota');
  const hostingModal = JSON.stringify(ticketModal('hosting').toJSON());
  assert(hostingModal.includes('"id":"1572602967943549242"') && hostingModal.includes('"id":"1572545884976062491"') && !hostingModal.includes('"label":"<:'), 'emoji USDC i LTC w menu hostingu');
  assert(paymentName('blik') === '<:blik:1572559823323791572> BLIK' && payLabel('sol').startsWith('<:sol:'), 'emoji w tekście');
  assert(Object.values(payments).every((pm) => pm.emoji.startsWith('<:')) && Object.values(hostingPayments).every((pm) => pm.emoji.startsWith('<:')), 'wszystkie płatności mają nowe emoji');
  // Podmiana emoji przy wysyłce: tekst, tytuł w ramce, przyciski i menu; bloki kodu i formularze bez zmian.
  const swapped = swapEmojiPayload({
    flags: 32768,
    components: [
      {
        type: 17,
        components: [
          { type: 10, content: '## ```🎫 TanieBoty × TICKETY```\n» × ✅ Gotowe ⚠️ uwaga\n```+rep ✅```' },
          { type: 1, components: [{ type: 2, custom_id: 'x', label: 'Zamknij', emoji: { name: '🔒' } }] },
          { type: 1, components: [{ type: 3, custom_id: 's', options: [{ label: 'Bot', value: 'b', emoji: { name: '🎫' } }] }] },
        ],
      },
    ],
  });
  const sj = JSON.stringify(swapped);
  assert(sj.includes('## ```🎫 TanieBoty × TICKETY```'), 'tytuł ze zwykłym emoji');
  assert(swapEmojiText('### 📊 × Nasze oceny\n✅ ok') === '### <:wykres:1562879059036217344> × Nasze oceny\n<a:TAK:1554504948211785778> ok', 'nagłówek ### i tekst z własnymi emoji');
  assert(sj.includes(`\\n${rowMark} <a:TAK:`) && row('Cena', '`» × 5 zł`') === '» × **Cena:** `» × 5 zł`' && swapEmojiText(row('Cena', '`» × 5 zł`')) === `${rowMark} **Cena:** \`» × 5 zł\``, 'znacznik linii: emotka zamiast „» ×”, w kodzie bez zmian');
  assert(swapEmojiText('## ```🎫 TanieBoty × X```') === '## ```🎫 TanieBoty × X```', 'tytuł w ramce bez zmian');
  assert(sj.includes('<a:TAK:1554504948211785778> Gotowe <:zagroenie:1572529172734148649> uwaga') && sj.includes('```+rep ✅```'), 'emoji w tekście podmienione, w bloku kodu nie');
  assert(sj.includes('"emoji":{"id":"1572561074778017853","name":"klodka"') && sj.includes('"emoji":{"id":"1562879421893968062","name":"bilet"'), 'przyciski i menu z własnymi emoji');
  const doneBtn = JSON.stringify(swapEmojiPayload({ components: [{ type: 1, components: [{ type: 2, custom_id: 'tk:done', label: 'Zrealizowane', emoji: { name: '✅' } }, { type: 2, custom_id: 'tk:notdone', label: 'Niezrealizowane', emoji: { name: '❌' } }] }] }));
  assert(doneBtn.includes('"id":"1554504948211785778"') && doneBtn.includes('"id":"1554505001492021248"'), 'Zrealizowane/Niezrealizowane z zielonym TAK i czerwonym NIE');
  const modalBody = { type: 9, data: { custom_id: 'm', title: '🎫 Bot', components: [{ type: 18, label: '✅ Pole' }] } };
  assert(JSON.stringify(swapEmojiPayload(modalBody)) === JSON.stringify(modalBody), 'formularz bez zmian');
  // Prawdziwy formularz zamówienia bota: własne emoji płatności znikają z menu (Discord ich tam nie przyjmuje), zwykłe zostają.
  const realModal = JSON.stringify(swapEmojiPayload({ type: 9, data: ticketModal('bot').toJSON() }));
  assert(realModal.includes('"emoji":{"id":"1572559823323791572","name":"blik"') && realModal.includes('"emoji":{"id":"1572545399573581844","name":"kredka"'), 'formularz z własnymi emoji w menu');
  const hostModal = JSON.stringify(ticketModal('hosting').toJSON());
  assert(hostModal.includes('"name":"piorun"') && hostModal.includes('"name":"zegar"') && !hostModal.includes('⚡') && !hostModal.includes('⏳'), 'sposób zakupu z własnymi emoji');
  // Karta ticketu: emoji płatności poza `kodem`, bez „?:” przy „Na kiedy?”.
  const cardJson = JSON.stringify(ticketMessage({ type: 'bot', userId: 'k1', openedAt: Date.now(), form: { desc: 'Z', budget: '50', deadline: 'jutro', payment: 'blik' } }, user).toJSON());
  assert(cardJson.includes('<:blik:1572559823323791572> `BLIK`') && cardJson.includes('**Na kiedy?**') && !cardJson.includes('?:**'), 'karta ticketu: emoji płatności i etykiety');
  // Konkurs: procent = szansa na wygraną (zwycięzcy / uczestnicy).
  const gwLabel = (entrants, winners) => JSON.stringify(giveawayView({ prize: 'x', winners, entrants, endsAt: Date.now() + 1000, hostId: 'h', channelId: 'c' }, 1500).toJSON());
  assert(gwLabel(['a'], 1).includes('1 osoba | 100.00%') && gwLabel(['a', 'b', 'c', 'd'], 1).includes('4 osoby | 25.00%') && gwLabel(['a', 'b'], 3).includes('100.00%') && gwLabel([], 1).includes('0.00%'), 'procent szansy w konkursie');
  // Discord odrzuca emoji → ta sama wiadomość jeszcze raz, bez własnych emoji.
  const tries = [];
  const rejecting = customEmojiRequests({
    request: async (o) => {
      tries.push(JSON.stringify(o.body));
      if (tries.length === 1) throw Object.assign(new Error('Invalid Form Body\ndata.components[3].component.options[0].emoji.id[COMPONENT_INVALID_EMOJI]: Invalid emoji'), { code: 50035 });
      return { ok: true };
    },
  });
  const warnBefore = console.warn;
  console.warn = () => {};
  await rejecting.request({ fullRoute: '/interactions/1/t/callback', method: 'POST', body: { type: 9, data: ticketModal('bot').toJSON() } });
  console.warn = warnBefore;
  assert(tries.length === 2 && tries[0].includes('"emoji":{"id"') && !tries[1].includes('"emoji":{"id"') && tries[1].includes('"value":"blik"'), 'odrzucone emoji → ponowienie bez nich');
  // Niedostępne emoji (usunięte albo z innego serwera) - bot je pomija zamiast wysyłać tekst <:nazwa:id>.
  availableEmojiIds = new Set(['1554504948211785778']); // tylko „TAK”
  const partial = JSON.stringify(swapEmojiPayload({ components: [{ type: 10, content: '✅ ok ⚠️ uwaga <:blik:1572559823323791572> BLIK' }, { type: 3, options: [{ label: 'BLIK', value: 'b', emoji: { id: '1557667222867157052', name: 'blik' } }] }] }));
  assert(swapEmojiText(point('tekst')) === '» × tekst', 'bez dostępu do emotki zostaje „» ×”');
  availableEmojiIds = new Set();
  assert(partial.includes('<a:TAK:1554504948211785778> ok') && partial.includes('⚠️ uwaga') && partial.includes('BLIK') && !partial.includes('<:blik:') && !partial.includes('"emoji"'), 'niedostępne emoji pomijane');
  const swapCalls = [];
  const fakeRest = customEmojiRequests({ request: async (o) => swapCalls.push(o) });
  await fakeRest.request({ fullRoute: '/channels/1/messages', method: 'POST', body: { content: '✅ ok' } });
  await fakeRest.request({ fullRoute: '/applications/1/guilds/2/commands', method: 'PUT', body: [{ name: 'x', description: '✅ opis' }] });
  assert(swapCalls[0].body.content.startsWith('<a:TAK:') && swapCalls[1].body[0].description === '✅ opis', 'tylko wiadomości (bez komend)');

  // 2. Zwykła płatność → ticket od razu, płatność na karcie.
  values.payment = 'blik';
  let i = mk({ fields });
  await onTicketForm(i, 'bot');
  const card = J(sent.find((p) => p.components)).toString();
  assert(J(i.replies.at(-1)).includes('Ticket utworzony') && card.includes('BLIK'), 'zwykła płatność → ticket od razu');
  // Usunięta rola admina z ustawień nie blokuje ticketu, a każde uprawnienie ma podany typ (rola/osoba).
  assert(!createdWith.permissionOverwrites.some((o) => o.id === 'staff') && createdWith.permissionOverwrites.every((o) => o.type !== undefined), 'ticket bez usuniętej roli, z typami uprawnień');

  // 3. „Inna” → najpierw prośba o wpisanie (bez ticketu), przycisk otwiera okienko, potem ticket.
  values.payment = 'inne';
  const before = sent.length;
  i = mk({ fields });
  await onTicketForm(i, 'bot');
  assert(sent.length === before && J(i.replies.at(-1)).includes('tk:otherpay:bot'), '„Inna” → przycisk, ticket jeszcze nie powstał');
  const btn = mk({ isButton: () => true, isModalSubmit: () => false });
  await onOtherPayment(btn, 'bot');
  assert(JSON.stringify(btn.modal.toJSON()).includes('Jak chcesz zapłacić'), 'przycisk otwiera okienko płatności');
  i = mk({ fields: { getTextInputValue: () => 'Revolut' } });
  await onOtherPayment(i, 'bot');
  const t = Object.values(g.tickets).at(-1);
  assert(t.form.payment === 'inne' && t.form.paymentOther === 'Revolut' && J(i.replies.at(-1)).includes('Ticket utworzony'), 'ticket z wpisaną płatnością');
  assert(J({ components: [ticketMessage(t, user)] }).includes('✏️ `Revolut`'), 'karta ticketu pokazuje wpisaną płatność');
  // Drugie wysłanie tego samego okienka nie tworzy drugiego ticketu.
  i = mk({ fields: { getTextInputValue: () => 'Revolut' } });
  await onOtherPayment(i, 'bot');
  assert(J(i.replies.at(-1)).includes('wygasł'), 'formularz użyty raz');

  // 4. „Zrealizowane”: płatność z ticketu zaznaczona, a vouch ma wpisaną płatność.
  const done = JSON.stringify(doneModal(t).toJSON());
  assert(done.includes('"label":"Revolut"') && /"value":"inne","emoji":\{[^}]*\},"default":true|"default":true[^}]*"value":"inne"|"value":"inne"[^}]*"default":true/.test(done), '„Zrealizowane” z zaznaczoną płatnością klienta');
  const blikTicket = { form: { payment: 'blik' } };
  assert(/"value":"blik"[^}]*"default":true|"default":true[^}]*"value":"blik"/.test(JSON.stringify(doneModal(blikTicket).toJSON())), 'BLIK zaznaczony');
  t.deal = { sellerId: 'staff', product: 'Bot', price: '50 PLN', payment: 'Revolut' };
  assert(repTemplate(t) === '+rep <@staff> Bot 50.00 PLN REVOLUT', `vouch z wpisaną płatnością (${repTemplate(t)})`);
  // Stary wzór z nawiasami (wysłany w tickecie przed zmianą) dalej przechodzi.
  assert(matchesTicketRep({ content: '+rep <@staff> Bot [ 50 PLN ] [ REVOLUT ]', mentions: { users: new Map() } }, t), 'stary wzór z nawiasami przyjmowany');
  assert(repPrice('49,9 zł') === '49.90 PLN' && repPrice('100') === '100.00 PLN' && repPrice('do ustalenia') === 'do ustalenia', 'cena w formacie 100.00 PLN');
  assert(JSON.stringify(vouchPanel(guild(GID), null).toJSON()).includes('+rep @dymiarz Bot pod exch 100.00 PLN BLIK'), 'panel z nowym przykładem');

  // 5. Ranga Klient: opinie tylko dla klientów (i adminów), rola z /setup.
  g.settings.clientRoleId = 'klient';
  g.settings.reviewChannelId = 'rev';
  const memberWith = (roles, admin = false) => ({ roles: { cache: new Set(roles) }, permissions: { has: () => admin } });
  const reviewI = (member) => mk({ member, client: { guilds: { cache: new Map() } }, isButton: () => true, isModalSubmit: () => false });
  let r = reviewI(memberWith([]));
  await onReviewOpen(r, GID);
  assert(!r.modal && J(r.replies.at(-1)).includes('tylko **klienci**') && J(r.replies.at(-1)).includes('<@&klient>'), 'bez rangi Klient - brak opinii');
  r = reviewI(memberWith(['klient']));
  await onReviewOpen(r, GID);
  assert(r.modal, 'klient może wystawić opinię');
  r = reviewI(memberWith([], true));
  await onReviewOpen(r, GID);
  assert(r.modal, 'admin może wystawić opinię');
  // Z DM (bez member): bot sprawdza rangę na serwerze.
  r = mk({ member: null, client: { guilds: { cache: new Map([[GID, { id: GID, roles: { cache: new Map() }, members: { fetch: async () => memberWith(['klient']) } }]]) } }, isButton: () => true, isModalSubmit: () => false });
  await onReviewOpen(r, GID);
  assert(r.modal, 'opinia z DM - ranga sprawdzona na serwerze');
  // „Zrealizowane” nadaje rangę Klient.
  const added = [];
  const fakeG = { id: GID, roles: { cache: new Map() }, members: { fetch: async (id) => ({ roles: { cache: new Set(), add: async (role) => added.push([id, role]) } }) } };
  assert((await giveClientRole({ guilds: { cache: new Map([[GID, fakeG]]) } }, GID, 'k1', 'test')) && added[0][0] === 'k1' && added[0][1] === 'klient', 'ranga Klient nadana');

  // 5b. Panele spoza bazy są odnajdywane na kanałach po tytule (najnowszy każdego rodzaju).
  g.panels = {};
  const botMsg = (id, title, at) => ({ id, author: { id: 'bot' }, createdTimestamp: at, components: [{ c: `## \`\`\`🎫 TanieBoty × ${title}\`\`\`` }] });
  const scanGuild = {
    id: GID,
    channels: {
      fetch: async () =>
        new Map([
          ['c1', { id: 'c1', isTextBased: () => true, messages: { fetch: async () => new Map([['m1', botMsg('m1', 'TICKETY', 1)], ['m2', botMsg('m2', 'TICKETY', 5)], ['x', { id: 'x', author: { id: 'human' }, components: [] }]]) } }],
          ['c2', { id: 'c2', isTextBased: () => true, messages: { fetch: async () => new Map([['m3', botMsg('m3', 'JAK NAPISAĆ VOUCHA?', 2)]]) } }],
        ]),
    },
  };
  const adopted = await adoptPanels({ user: { id: 'bot' } }, scanGuild);
  assert(adopted.length === 2 && g.panels.tickety.messageId === 'm2' && g.panels.vouch.channelId === 'c2', 'panele znalezione po tytule (najnowszy)');

  // 5c. Opinie i vouche odczytane z kanałów (po przeniesieniu bota bez bazy).
  const oldReview = { userId: '123456789012345678', product: 'bot', content: 'My i pomocny sprzedawca', ratings: { quality: 4, time: 4, service: 5 }, at: 1000 };
  const parsed = parseReviewCard({ id: 'r1', createdTimestamp: 1000, components: [reviewCard(oldReview, user).toJSON()] });
  assert(parsed && parsed.userId === '123456789012345678' && parsed.product === 'bot' && parsed.content === 'My i pomocny sprzedawca' && parsed.ratings.quality === 4 && parsed.ratings.service === 5, 'opinia odczytana z karty');
  g.reviews = [];
  g.stats.done = 0;
  g.stats.lc = 0;
  Object.assign(g.settings, { reviewChannelId: 'rev', lcChannelId: 'lcc' });
  const hist = {
    rev: [{ id: 'r1', author: { id: 'bot' }, createdTimestamp: 1000, components: [reviewCard(oldReview, user).toJSON()] }, { id: 'r0', author: { id: 'bot' }, components: [{ content: 'panel' }] }],
    lcc: [{ id: 'v1', content: '+rep <@1> Bot 50.00 PLN BLIK' }, { id: 'v2', content: '+REP <@1> X' }, { id: 'v3', content: 'hej' }],
  };
  const histClient = { user: { id: 'bot' }, channels: { fetch: async (id) => (hist[id] ? { id, messages: { fetch: async ({ before }) => (before ? new Map() : new Map(hist[id].map((m) => [m.id, m]))) } } : null) } };
  const rebuilt = await rebuildFromChannels(histClient, GID);
  assert(rebuilt.opinie === 1 && g.reviews.length === 1 && rebuilt.vouche === 2 && g.stats.done === 2 && g.stats.lc === 2, 'odbudowa opinii i liczby vouchy');
  assert((await rebuildFromChannels(histClient, GID)).opinie === 0 && g.reviews.length === 1, 'drugi raz bez duplikatów');

  // 6. /odswiez: panele, trwające konkursy i karty otwartych ticketów są edytowane (zakończone pomijane).
  const edits = [];
  const msgFor = (id) => ({ edit: async (p) => (edits.push([id, JSON.stringify(p.components[0].toJSON())]), {}) });
  const refreshClient = {
    user: { id: 'bot' },
    users: { fetch: async () => user },
    channels: { fetch: async (id) => ({ id, guild: { id: GID, memberCount: 10, iconURL: () => null }, messages: { fetch: async (mid) => msgFor(mid) } }) },
  };
  g.panels = { vouch: { channelId: 'lc', messageId: 'p1' } };
  g.giveaways = { gwA: { channelId: 'k', prize: 'Nitro', winners: 1, entrants: [], endsAt: Date.now() + 60000, hostId: 'h' }, gwB: { channelId: 'k', ended: true, entrants: [] } };
  const refreshed = await refreshAllMessages(refreshClient, GID);
  assert(refreshed.panele === 1 && refreshed.konkursy === 1 && refreshed.tickety >= 1 && edits.some(([id, j]) => id === 'p1' && j.includes('LEGIT CHECKA')) && !edits.some(([id]) => id === 'gwB'), '/odswiez odświeża panele, konkursy i tickety');

  delete store.guilds[GID];
  console.log('✅ Test płatności w zamówieniu bota: lista, „Inna” z okienkiem, Zrealizowane OK');
}

async function hostingTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test hostingu nie przeszedł: ${msg}`);
  };
  const J = (p) => JSON.stringify(p?.components?.[0]?.toJSON?.() ?? p);
  const GID = 'hosting-guild';
  const now = Date.now();
  const LTC = 'ltc1qtestaddressxxxxxxxxxxxxxxxxxxxxxxxxxx';
  const ETH = '0xAbCdEf0123456789aBcDeF0123456789AbCdEf01';
  const SOL = 'So1anaWa11etAddre55111111111111111111111111';
  const SOL_ATA = 'UsdcTokenAccount1111111111111111111111111111';

  const savedConfig = hostingConfig;
  const savedFetch = httpFetch;
  const savedDelay = hostingDelay;
  hostingConfig = {
    panelUrl: 'http://panel.test/',
    apiKey: 'ptla_test',
    clientApiKey: 'ptlc_test',
    eggs: { nodejs: { nest: 5, egg: 15 }, python: { nest: 5, egg: 16 }, java: { nest: 5, egg: 17 } },
    wallets: { ltc: LTC, eth: ETH, sol: SOL },
  };
  hostingDelay = async () => {};
  eggCache.clear();
  priceCache = { at: 0, data: {} };
  solTxCache.clear();
  solTokenAccounts = { at: 0, wallet: '', list: [] };
  solEndpoint = null;

  // ── Symulowany panel Pterodactyl ──
  const panel = { users: [], servers: [], calls: [], power: [] };
  let serverSeq = 100;
  const eggVars = {
    15: [{ env_variable: 'MAIN_FILE', default_value: 'index.js' }, { env_variable: 'NODE_PACKAGES', default_value: null }],
    16: [{ env_variable: 'PY_FILE', default_value: 'main.py' }, { env_variable: 'REQUIREMENTS_FILE', default_value: 'requirements.txt' }],
    17: [{ env_variable: 'JARFILE', default_value: 'bot.jar' }],
  };
  const serverAttrs = (s) => ({ ...s, limits: { ...s.limits }, feature_limits: { ...s.feature_limits } });
  function panelRoute(method, path, body) {
    panel.calls.push([method, path, body]);
    let m;
    if ((m = /^\/api\/application\/users\/external\/discord-(\w+)$/.exec(path))) {
      const u = panel.users.find((x) => x.external_id === `discord-${m[1]}`);
      return u ? [200, { attributes: u }] : [404, { errors: [{ detail: 'not found' }] }];
    }
    if ((m = /^\/api\/application\/users\?filter\[email\]=(.+)$/.exec(path))) {
      const email = decodeURIComponent(m[1]);
      return [200, { data: panel.users.filter((u) => u.email.toLowerCase().includes(email.toLowerCase())).map((u) => ({ attributes: u })) }];
    }
    if ((m = /^\/api\/application\/users\/(\d+)$/.exec(path))) {
      const u = panel.users.find((x) => x.id === Number(m[1]));
      if (!u) return [404, { errors: [{ detail: 'not found' }] }];
      if (method === 'PATCH') Object.assign(u, body);
      return [200, { attributes: u }];
    }
    if (method === 'POST' && path === '/api/application/users') {
      if (panel.users.some((u) => u.username === body.username)) return [422, { errors: [{ detail: 'The username has already been taken.' }] }];
      const u = { id: panel.users.length + 1, ...body };
      delete u.password;
      panel.users.push(u);
      return [201, { attributes: u }];
    }
    if ((m = /^\/api\/application\/nests\/5\/eggs\/(\d+)\?include=variables$/.exec(path))) {
      const id = Number(m[1]);
      return [
        200,
        {
          attributes: {
            id,
            docker_image: `ghcr.io/parkervcp/yolks:egg${id}`,
            startup: `start-${id}`,
            relationships: { variables: { data: eggVars[id].map((v) => ({ attributes: v })) } },
          },
        },
      ];
    }
    if (path === '/api/application/locations') return [200, { data: [{ attributes: { id: 1 } }] }];
    if (path === '/api/client') return [200, { data: [] }];
    if (path === '/api/application/nodes?per_page=100') return [200, { data: [{ attributes: { id: 1, name: 'Node1', public: true } }] }];
    if (path === '/api/application/nodes/1/allocations?per_page=500') return [200, { data: [{ attributes: { assigned: true } }, { attributes: { assigned: false } }] }];
    if ((m = /^\/api\/application\/servers\/external\/(.+)$/.exec(path))) {
      const s = panel.servers.find((x) => x.external_id === m[1]);
      return s ? [200, { attributes: serverAttrs(s) }] : [404, { errors: [{ detail: 'not found' }] }];
    }
    if (method === 'POST' && path === '/api/application/servers') {
      const s = {
        id: ++serverSeq,
        identifier: `id${serverSeq}`,
        external_id: body.external_id,
        name: body.name,
        user: body.user,
        egg: body.egg,
        docker_image: body.docker_image,
        environment: body.environment,
        limits: body.limits,
        feature_limits: body.feature_limits,
        allocation: 900 + serverSeq,
        suspended: false,
        deploy: body.deploy,
      };
      panel.servers.push(s);
      return [201, { attributes: serverAttrs(s) }];
    }
    if ((m = /^\/api\/application\/servers\/(\d+)(\/[a-z]+)?$/.exec(path))) {
      const s = panel.servers.find((x) => x.id === Number(m[1]));
      if (!s) return [404, { errors: [{ detail: 'not found' }] }];
      if (method === 'GET') return [200, { attributes: serverAttrs(s) }];
      if (m[2] === '/suspend') return (s.suspended = true), [204, null];
      if (m[2] === '/unsuspend') return (s.suspended = false), [204, null];
      if (m[2] === '/details') return Object.assign(s, { name: body.name, lastDetails: body }), [200, { attributes: serverAttrs(s) }];
      if (m[2] === '/build') {
        s.lastBuild = body;
        Object.assign(s.limits, { memory: body.memory, disk: body.disk, cpu: body.cpu });
        return [200, { attributes: serverAttrs(s) }];
      }
      if (method === 'DELETE') return (panel.servers = panel.servers.filter((x) => x !== s)), [204, null];
    }
    if ((m = /^\/api\/client\/servers\/(\w+)\/power$/.exec(path))) return panel.power.push([m[1], body.signal]), [204, null];
    return [500, { errors: [{ detail: `nieznana ścieżka ${method} ${path}` }] }];
  }

  // ── Symulowane blockchainy ──
  const chain = { coinbaseDown: false, geckoDown: true, ltcSpaceDown: false, solMainDown: false, ltcTip: 3_000_000, ltcTxs: [], ethTxs: [], ethInternal: [], ethTokens: [], ethBlock: 20_000_000, solSigs: {}, solTxs: {} };
  function chainRoute(url, init) {
    assert(init.headers?.['User-Agent'], 'nagłówek User-Agent');
    // Coinbase blokuje (jak CoinGecko na niektórych serwerach) → kursy z zapasowego źródła; potem Coinbase działa.
    if (url.startsWith('https://api.coinbase.com/')) {
      if (chain.coinbaseDown) return [403, '<HTML><TITLE>ERROR</TITLE>blocked</HTML>'];
      return [200, { data: { currency: 'PLN', rates: { LTC: String(1 / 400), ETH: String(1 / 12000), SOL: String(1 / 600), USDC: String(1 / 3.65), BTC: '0.000003' } } }];
    }
    if (url.startsWith('https://api.coingecko.com/')) {
      if (chain.geckoDown) return [403, '<!DOCTYPE HTML><HTML><TITLE>ERROR</TITLE></HTML>'];
      return [200, { litecoin: { pln: 400 }, ethereum: { pln: 12000 }, solana: { pln: 600 }, 'usd-coin': { pln: 3.65 } }];
    }
    if (url.startsWith('https://litecoinspace.org/') && chain.ltcSpaceDown) throw new Error('The operation was aborted due to timeout');
    if (url === `https://api.blockcypher.com/v1/ltc/main/addrs/${LTC}?limit=50`) {
      // Te same wpłaty w formacie BlockCypher (potwierdzone w txrefs, niepotwierdzone w unconfirmed_txrefs).
      const refs = chain.ltcTxs.flatMap((tx) =>
        tx.vout
          .map((v, n) => [v, n])
          .filter(([v]) => v.scriptpubkey_address === LTC)
          .map(([v, n]) => ({
            tx_hash: tx.txid,
            tx_input_n: -1,
            tx_output_n: n,
            value: v.value,
            confirmations: tx.status.confirmed ? chain.ltcTip - tx.status.block_height + 1 : 0,
            [tx.status.confirmed ? 'confirmed' : 'received']: new Date(tx.status.block_time ? tx.status.block_time * 1000 : Date.now()).toISOString(),
          })),
      );
      return [200, { address: LTC, txrefs: refs.filter((r) => r.confirmed), unconfirmed_txrefs: [...refs.filter((r) => r.received), { tx_hash: 'spend', tx_input_n: 0, tx_output_n: -1, value: 999, confirmations: 0 }] }];
    }
    if (url === 'https://litecoinspace.org/api/blocks/tip/height') return [200, chain.ltcTip];
    if (url === `https://litecoinspace.org/api/address/${LTC}/txs`) return [200, chain.ltcTxs];
    if (url.startsWith('https://eth.blockscout.com/api?') && chain.blockscoutDown) return [403, '<!DOCTYPE html><html><title>Just a moment...</title><style>*{box-sizing:border-box}</style></html>'];
    if (url.startsWith('https://eth.blockscout.com/api?') || url.startsWith('https://api.etherscan.io/v2/api?chainid=1&apikey=klucz-test&')) {
      const q = new URL(url).searchParams;
      assert(q.get('address') === ETH, 'ETH: zapytanie o właściwy adres');
      const list = { txlist: chain.ethTxs, txlistinternal: chain.ethInternal, tokentx: chain.ethTokens }[q.get('action')];
      return [200, list.length ? { status: '1', message: 'OK', result: list } : { status: '0', message: 'No transactions found', result: [] }];
    }
    if (url === 'https://ethereum-rpc.publicnode.com') return [200, { jsonrpc: '2.0', id: 1, result: `0x${chain.ethBlock.toString(16)}` }];
    if (url === 'https://api.mainnet-beta.solana.com' && chain.solMainDown) throw new TypeError('fetch failed');
    if (url === 'https://api.mainnet-beta.solana.com' || url === 'https://solana-rpc.publicnode.com') {
      const { method, params } = JSON.parse(init.body);
      if (method === 'getTokenAccountsByOwner') return [200, { result: { value: [{ pubkey: SOL_ATA }] } }];
      if (method === 'getSignaturesForAddress') return [200, { result: chain.solSigs[params[0]] ?? [] }];
      if (method === 'getTransaction') return [200, { result: chain.solTxs[params[0]] ?? null }];
    }
    return [500, 'nieznany adres'];
  }
  httpFetch = async (url, init = {}) => {
    const [status, body] = url.startsWith('http://panel.test/api/')
      ? panelRoute(init.method ?? 'GET', url.slice('http://panel.test'.length), init.body ? JSON.parse(init.body) : null)
      : chainRoute(url, init);
    if (url.startsWith('http://panel.test/')) assert(init.headers?.Authorization?.startsWith('Bearer ptl'), 'klucz API w nagłówku');
    return { ok: status < 400, status, text: async () => (body === null ? '' : typeof body === 'string' ? body : JSON.stringify(body)) };
  };

  // ── Symulowany Discord ──
  const dms = [];
  const dmEdits = [];
  const logs = [];
  const channelSends = [];
  const purchaseLogs = [];
  const mkUser = (id, username, dmOpen = true) => ({
    id,
    username,
    globalName: username,
    tag: username,
    displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png',
    send: async (p) => {
      if (!dmOpen) throw new Error('Cannot send messages to this user');
      dms.push([id, p]);
      return { id: `dm${dms.length}`, channelId: `dmch-${id}` };
    },
  });
  const users = { c1: mkUser('c1', 'Wojtek3509'), c2: mkUser('c2', 'klient2'), c3: mkUser('c3', 'x'), closed: mkUser('closed', 'zamkniete', false), c4: mkUser('c4', 'nowy4'), c5: mkUser('c5', 'klient5'), c6: mkUser('c6', 'klient6'), c7: mkUser('c7', 'klient7'), staff: mkUser('staff', 'staff') };
  const roleAdds = [];
  const fakeGuild = {
    id: GID,
    roles: { cache: { find: (fn) => [{ id: 'role-client', name: serverLayout.roles.client.name }].find(fn) } },
    members: { fetch: async (id) => ({ id, roles: { add: async (r) => roleAdds.push([id, r.id ?? r]) } }) },
  };
  const ticketChannel = {
    id: 'hticket',
    send: async (p) => (channelSends.push(p), { id: `tm${channelSends.length}` }),
    messages: { fetch: async () => ({ edit: async (p) => channelSends.push(['card', p]) }) },
  };
  const client = {
    user: { id: 'bot' },
    users: { fetch: async (id) => users[id] },
    guilds: { cache: { get: (id) => (id === GID ? fakeGuild : null) } },
    channels: {
      fetch: async (id) => {
        if (id === 'hlog') return { send: async (p) => logs.push(J(p)) };
        if (id === 'plog')
          return {
            send: async (p) => (purchaseLogs.push({ id: `pl${purchaseLogs.length}`, json: J(p), edits: 0 }), { id: `pl${purchaseLogs.length - 1}`, channelId: 'plog' }),
            messages: {
              fetch: async (mid) => {
                const entry = purchaseLogs.find((e) => e.id === mid);
                return entry && { edit: async (p) => Object.assign(entry, { json: J(p), edits: entry.edits + 1 }) };
              },
            },
          };
        if (id.startsWith('dmch-')) return { messages: { fetch: async (mid) => ({ edit: async (p) => dmEdits.push([mid, J(p)]) }) } };
        return null;
      },
    },
  };
  const g = guild(GID);
  Object.assign(g.settings, { staffRoleId: 'staff-role', ticketLogs: { hosting: 'hlog' }, lcChannelId: 'lc', purchaseLogChannelId: 'plog' });
  const interaction = (userId, extra = {}) => ({
    user: users[userId],
    client,
    guildId: GID,
    guild: fakeGuild,
    channelId: 'hticket',
    channel: ticketChannel,
    member: { permissions: { has: () => false }, roles: { cache: { has: (r) => userId === 'staff' && r === 'staff-role' } } },
    replies: [],
    reply(p) {
      this.replies.push(p);
      return Promise.resolve();
    },
    deferReply() {
      this.deferred = true;
      return Promise.resolve();
    },
    editReply(p) {
      this.replies.push(p);
      return Promise.resolve();
    },
    update(p) {
      this.replies.push(p);
      return Promise.resolve();
    },
    showModal(m) {
      this.modal = m;
      return Promise.resolve();
    },
    isButton: () => true,
    isModalSubmit: () => false,
    inGuild: () => true,
    ...extra,
  });
  const purchase = async (userId, form) => {
    const i = interaction(userId, {
      fields: {
        getStringSelectValues: (id) => (form[id] ? [form[id]] : []),
        getTextInputValue: (id) => form[id] ?? '',
      },
    });
    await onTicketForm(i, 'hosting');
    return i;
  };
  const lastOrder = (userId) => Object.values(g.hosting.orders).filter((o) => o.userId === userId).at(-1);
  const tick = () => processOrders(client, GID);

  try {
    // 1. Kwoty z unikalną końcówką.
    const ltcAmt = cryptoAmount('ltc', 5, 400, new Set());
    assert(ltcAmt.amount.startsWith('0.01250') && ltcAmt.amount.length === 10 && BigInt(ltcAmt.units) === BigInt(ltcAmt.shownUnits), `LTC: 5 zł / 400 zł = 0.0125 + końcówka (${ltcAmt.amount})`);
    const ethAmt = cryptoAmount('eth', 5, 12000, new Set());
    assert(ethAmt.amount.startsWith('0.00042') && BigInt(ethAmt.units) === BigInt(ethAmt.shownUnits) * 10n ** 10n, `ETH: 8 miejsc po przecinku, jednostki w wei (${ethAmt.amount})`);
    const usdcAmt = cryptoAmount('usdc_eth', 5, 3.65, new Set());
    assert(usdcAmt.amount.startsWith('1.370') && usdcAmt.amount.length === 8, `USDC: 1.37 + końcówka (${usdcAmt.amount})`);
    const taken = new Set(Array.from({ length: 998 }, (_, k) => 1_250_000 + k + 1));
    assert(cryptoAmount('ltc', 5, 400, taken).shownUnits === 1_250_999, 'zajęte końcówki są pomijane');
    assert(unitsToString(5, 8) === '0.00000005' && unitsToString(123456789, 8) === '1.23456789', 'zapis kwot');

    // Kursy: Coinbase (CoinGecko zablokowany jak na serwerze Wojtka), zapasowo CoinGecko, oba padnięte → błąd.
    let prices = await cryptoPricesPln();
    assert(Math.abs(prices.litecoin.pln - 400) < 1e-6 && Math.abs(prices['usd-coin'].pln - 3.65) < 1e-6, 'kursy z Coinbase');
    Object.assign(chain, { coinbaseDown: true, geckoDown: false });
    priceCache.at = 0;
    prices = await cryptoPricesPln();
    assert(prices.ethereum.pln === 12000, 'zapasowo kursy z CoinGecko');
    Object.assign(chain, { geckoDown: true });
    priceCache.at = 0;
    const noPrices = await cryptoPricesPln().catch((err) => err.message);
    assert(/Brak kursów/.test(noPrices) && noPrices.includes('HTTP 403: ERROR blocked'), `oba źródła padnięte → czytelny błąd (${noPrices})`);
    Object.assign(chain, { coinbaseDown: false });
    priceCache.at = 0;

    // 2. Walidacja formularza.
    const form = (extra) => ({ lang: 'nodejs', period: '1m', mode: 'auto', payment: 'ltc', email: 'jan@gmail.com', ...extra });
    assert(hostingFormError(form()) === null, 'poprawny formularz');
    assert(/krypto/i.test(hostingFormError(form({ payment: 'blik' }))), 'auto + BLIK → błąd');
    assert(/ręcznym/.test(hostingFormError(form({ lang: 'other' }))), 'inny język + auto → błąd');
    assert(hostingFormError(form({ lang: 'other', mode: 'manual', payment: 'blik' })) === null, 'inny język ręcznie OK');
    assert(/e-mail/.test(hostingFormError(form({ email: 'zly' }))), 'zły e-mail');
    assert(hostingFormError(form({ email: null, renew: '5', lang: 'other' })) === null, 'przedłużenie bez e-maila i dla innego języka');
    const modalJson = JSON.stringify(ticketModal('hosting').toJSON());
    assert(
      ['Język bota', 'Okres hostingu', 'Sposób zakupu', 'Automatyczny', 'Ręczny', 'USDC (sieć Solana)', 'BLIK', 'E-mail'].every((t) => modalJson.includes(t)) && !modalJson.includes('Nazwa serwera'),
      'formularz zakupu: język, okres, sposób, płatność, e-mail (bez nazwy)',
    );
    assert(ticketModal('hosting').toJSON().components.length === 5, 'formularz ma 5 pól (limit Discorda)');
    assert(cleanServerName('  Mój\u200b   bot\n ticketowy  ') === 'Mój bot ticketowy' && cleanServerName('   ') === null && cleanServerName('x'.repeat(60)).length === 40, 'czyszczenie nazwy serwera');
    assert(normalizeHostingForm({ pay: 'manual:usdc_sol' }).mode === 'manual' && normalizeHostingForm({ pay: 'auto:eth' }).payment === 'eth', 'płatność i sposób z jednego menu');
    assert(/z listy/.test(hostingFormError(normalizeHostingForm({ lang: 'nodejs', period: '1m', pay: 'auto:btc', email: 'a@b.pl' }))), 'nieznana płatność → błąd');

    // 3. Zakup automatyczny LTC: DM z kwotą → wpłata w mempoolu → 2 potwierdzenia → serwer.
    let i = await purchase('c1', form());
    let order = lastOrder('c1');
    assert(order?.status === 'waiting' && order.wallet === LTC && order.amount.startsWith('0.01250'), 'zamówienie LTC utworzone');
    assert(J(i.replies.at(-1)).includes('DM') && dms.length === 1 && J(dms[0][1]).includes(order.amount) && J(dms[0][1]).includes(LTC), 'DM z adresem i kwotą');
    assert(J(dms[0][1]).includes('api.qrserver.com'), 'kod QR adresu');
    i = await purchase('c1', form());
    assert(J(i.replies.at(-1)).includes('czekające na płatność'), 'drugie zamówienie przy oczekującym → błąd');

    const copy = interaction('c1', { customId: `hs:copy:${GID}:${order.id}:amt` });
    await routeHosting(copy);
    assert(copy.replies[0].content === order.amount, 'przycisk „Skopiuj kwotę” daje czysty tekst');

    chain.ltcTxs = [{ txid: 'ltcwrong', vout: [{ scriptpubkey_address: LTC, value: Number(order.units) + 1 }], status: { confirmed: false } }];
    await tick();
    assert(order.status === 'waiting', 'inna kwota nie jest zaliczana');
    const strayLogs = (tx) => logs.filter((l) => l.includes('NIEROZPOZNANA WPŁATA') && l.includes(tx));
    assert(strayLogs('ltcwrong').length === 1 && strayLogs('ltcwrong')[0].includes(order.id) && strayLogs('ltcwrong')[0].includes('za dużo o `0.00000001`'), `zła kwota → alert dla admina (${logs.at(-1)})`);
    await tick();
    assert(strayLogs('ltcwrong').length === 1, 'jeden alert na transakcję');
    chain.ltcTxs.push({ txid: 'ltcgood', vout: [{ scriptpubkey_address: 'ltc1qinny', value: 5 }, { scriptpubkey_address: LTC, value: Number(order.units) }], status: { confirmed: false } });
    await tick();
    assert(order.status === 'seen' && order.txid === 'ltcgood' && order.confirmations === 0, 'wpłata wykryta w mempoolu');
    assert(dmEdits.at(-1)[1].includes('Płatność wykryta') && dmEdits.at(-1)[1].includes('0/2'), 'DM: 0/2 potwierdzeń');
    chain.ltcTxs[1].status = { confirmed: true, block_height: chain.ltcTip, block_time: Math.floor(Date.now() / 1000) };
    chain.ltcSpaceDown = true; // litecoinspace.org nie odpowiada (jak na serwerze Wojtka) → BlockCypher
    await tick();
    assert(ltcSources[ltcSource].name === 'BlockCypher', 'LTC: przełączenie na BlockCypher');
    assert(order.status === 'seen' && order.confirmations === 1, '1 potwierdzenie → jeszcze czekamy');
    chain.ltcTip++;
    await tick();
    assert(order.status === 'done' && order.serverId, `2 potwierdzenia → serwer utworzony (${order.status} ${order.lastError ?? ''})`);
    const s1 = panel.servers.find((s) => s.id === order.serverId);
    assert(s1.name === 'Node.js • Wojtek3509', 'domyślna nazwa serwera: język • nazwa klienta');
    const log1 = purchaseLogs.find((e) => e.json.includes(order.id));
    assert(purchaseLogs.filter((e) => e.json.includes(order.id)).length === 1 && log1.edits >= 4, `jedna wiadomość w logach na zamówienie, aktualizowana (${log1?.edits})`);
    assert(
      ['Zrealizowane', `#${order.serverId}`, 'ltcgood', 'Wpłata wykryta', 'Potwierdzona', '<@c1>', 'kurs 400.00 zł'].every((t) => log1.json.includes(t)),
      'log: status, klient, kurs, tx i oś czasu',
    );
    assert(s1.limits.memory === 256 && s1.limits.disk === 1024 && s1.limits.cpu === 25 && s1.limits.swap === 0, 'limity 256 MB / 1 GB / 25%');
    assert(s1.egg === 15 && s1.docker_image === 'ghcr.io/parkervcp/yolks:egg15' && s1.environment.MAIN_FILE === 'index.js' && s1.environment.NODE_PACKAGES === '', 'jajko Node.js z domyślnymi zmiennymi');
    assert(s1.deploy.locations[0] === 1 && s1.external_id === `tb-${order.id}`, 'automatyczny port (deploy) i external_id');
    const u1 = panel.users.find((u) => u.external_id === 'discord-c1');
    assert(u1 && u1.username === 'wojtek3509' && u1.email === 'jan@gmail.com', 'konto w panelu: nazwa z Discorda, e-mail z formularza');
    const credentials = dms.find(([id, p]) => id === 'c1' && J(p).includes('HOSTING GOTOWY'));
    assert(credentials && J(credentials[1]).includes('jan@gmail.com') && /\|\|`[\w-]{16}`\|\|/.test(J(credentials[1])), 'DM z loginem i hasłem (pod spoilerem)');
    assert(logs.some((l) => l.includes('NOWY HOSTING') && l.includes('automatycznie') && l.includes('ltcgood')), 'log zakupu');
    assert(roleAdds.some(([id, r]) => id === 'c1' && r === 'role-client'), 'rola klienta');
    const rec1 = g.hosting.servers[order.serverId];
    assert(rec1 && Math.abs(rec1.expiresAt - (Date.now() + 31 * DAY)) < 60_000, 'ważny 31 dni');
    const serversBefore = panel.servers.length;
    await fulfilOrder(client, GID, { ...order, id: order.id, status: 'paid', attempts: 0 });
    assert(panel.servers.length === serversBefore, 'ponowna próba nie tworzy drugiego serwera (external_id)');

    // 4. ETH: wpłata przez transakcję wewnętrzną (giełda), potwierdzenia liczone z numeru bloku.
    await purchase('c2', form({ payment: 'eth', lang: 'python', email: 'k2@wp.pl' }));
    order = lastOrder('c2');
    const tsNow = String(Math.floor(Date.now() / 1000));
    chain.ethTxs = [{ hash: '0xnormal', to: ETH.toLowerCase(), value: '1', isError: '0', txreceipt_status: '1', confirmations: '50', timeStamp: tsNow, blockNumber: '1' }];
    chain.ethInternal = [{ hash: '0xinternal', to: ETH.toLowerCase(), value: order.units, isError: '0', timeStamp: tsNow, blockNumber: String(chain.ethBlock) }];
    await tick();
    assert(order.status === 'seen' && order.confirmations === 1 && order.txid === '0xinternal:internal', 'ETH wewnętrzna: 1 potwierdzenie');
    chain.ethBlock++;
    ethTip.at = 0;
    await tick();
    assert(order.status === 'done', 'ETH: 2 potwierdzenia → serwer');
    const s2 = panel.servers.find((s) => s.id === order.serverId);
    assert(s2.name === 'Python • klient2', 'domyślna nazwa serwera: język • nazwa klienta');
    assert(s2.egg === 16 && s2.environment.PY_FILE === 'main.py', 'jajko Python');

    // 5. USDC (Ethereum) przez tokentx.
    await purchase('c3', form({ payment: 'usdc_eth', lang: 'java', email: 'c3@o2.pl' }));
    order = lastOrder('c3');
    chain.ethTokens = [{ hash: '0xtoken', logIndex: '7', to: ETH.toLowerCase(), value: order.units, contractAddress: cryptoCoins.usdc_eth.token, confirmations: '3', timeStamp: tsNow }];
    await tick();
    assert(order.status === 'done' && order.txid === '0xtoken:7', 'USDC ERC-20 → serwer');
    assert(panel.users.find((u) => u.external_id === 'discord-c3').username === 'klientc3', 'za krótka nazwa → klient<id>');

    // 6. Solana: SOL (confirmed → finalized) i USDC na koncie tokenu.
    delete g.hosting.servers[order.serverId];
    await purchase('c3', form({ payment: 'sol', lang: 'java', email: 'c3@o2.pl' }));
    order = lastOrder('c3');
    const blockTime = Math.floor(Date.now() / 1000);
    chain.solSigs[SOL] = [{ signature: 'solsig1', err: null, blockTime, confirmationStatus: 'confirmed' }];
    chain.solTxs.solsig1 = {
      meta: { err: null, preBalances: [5_000_000_000, 1_000], postBalances: [4_990_000_000, 1_000 + Number(order.units)], preTokenBalances: [], postTokenBalances: [] },
      transaction: { message: { accountKeys: [{ pubkey: 'Payer111' }, { pubkey: SOL }] } },
    };
    await tick();
    assert(order.status === 'seen' && order.confirmations === 1, 'SOL confirmed → czekamy na finalized');
    // Publiczny serwer Solany przestaje odpowiadać (jak na serwerze Wojtka) → bot przełącza się na zapasowy.
    chain.solMainDown = true;
    const netErr = await getJson('https://api.mainnet-beta.solana.com').catch((err) => err.message);
    assert(netErr.startsWith('api.mainnet-beta.solana.com:'), `błąd sieci z adresem serwera (${netErr})`);
    chain.solSigs[SOL][0].confirmationStatus = 'finalized';
    await tick();
    assert(order.status === 'done', 'SOL finalized → serwer (istniejące konto w panelu)');
    assert(solEndpoint === 'https://solana-rpc.publicnode.com', `Solana: przełączenie na zapasowy serwer (${solEndpoint})`);
    assert(dms.filter(([id, p]) => id === 'c3' && J(p).includes('to samo, co do Twojego konta')).length === 1, 'istniejące konto: bez nowego hasła');

    await purchase('c2', form({ payment: 'usdc_sol', lang: 'nodejs' }));
    order = lastOrder('c2');
    chain.solSigs[SOL_ATA] = [{ signature: 'solsig2', err: null, blockTime, confirmationStatus: 'finalized' }];
    chain.solTxs.solsig2 = {
      meta: {
        err: null,
        preBalances: [1, 2],
        postBalances: [1, 2],
        preTokenBalances: [{ accountIndex: 1, mint: cryptoCoins.usdc_sol.token, owner: SOL, uiTokenAmount: { amount: '1000000' } }],
        postTokenBalances: [{ accountIndex: 1, mint: cryptoCoins.usdc_sol.token, owner: SOL, uiTokenAmount: { amount: String(1_000_000 + Number(order.units)) } }],
      },
      transaction: { message: { accountKeys: ['Payer222', SOL_ATA] } },
    };
    await tick();
    assert(order.status === 'done' && order.txid === 'solsig2:usdc', 'USDC (Solana) → serwer');

    // 7. Wygasłe i anulowane zamówienia, zamknięte DM.
    await purchase('c1', form({ payment: 'ltc' }));
    order = lastOrder('c1');
    order.expiresAt = Date.now() - 6 * 60_000;
    await tick();
    assert(order.status === 'expired' && dmEdits.at(-1)[1].includes('Czas na płatność minął'), 'zamówienie wygasa po 30 min (+5 min zapasu)');
    assert(purchaseLogs.find((e) => e.json.includes(order.id)).json.includes('Wygasło'), 'log: wygasło');
    await purchase('c1', form({ payment: 'sol' }));
    order = lastOrder('c1');
    const cancel = interaction('c1', { customId: `hs:cancel:${GID}:${order.id}` });
    await routeHosting(cancel);
    assert(order.status === 'cancelled' && J(cancel.replies[0]).includes('anulowane'), 'anulowanie zamówienia');
    assert(purchaseLogs.find((e) => e.json.includes(order.id)).json.includes('Anulowane przez klienta'), 'log: anulowane');
    const other = interaction('c2', { customId: `hs:cancel:${GID}:${order.id}` });
    await routeHosting(other);
    assert(J(other.replies[0]).includes('Nie znaleziono'), 'cudzego zamówienia nie można anulować');
    i = await purchase('closed', form({ email: 'z@z.pl' }));
    assert(J(i.replies.at(-1)).includes('wiadomości prywatnej') && lastOrder('closed').status === 'cancelled', 'zamknięte DM → zamówienie anulowane');
    // E-mail z kontem w panelu (połączonym z innym Discordem) → zakup przechodzi, serwer trafi na to konto.
    i = await purchase('c4', form({ email: 'jan@gmail.com' }));
    assert(lastOrder('c4')?.status === 'waiting' && !J(i.replies.at(-1)).includes('ma już konto'), 'e-mail z kontem w panelu → zakup dozwolony');
    lastOrder('c4').status = 'cancelled';

    // 7b. Zmiana nazwy serwera (przycisk w DM i w /moj-hosting).
    assert(J(credentials[1]).includes(`hs:rename:${GID}:${order.serverId ?? ''}`.split(':').slice(0, 3).join(':')), 'DM z danymi ma przycisk „Zmień nazwę”');
    const recRename = Object.values(g.hosting.servers).find((r) => r.userId === 'c1');
    const renameBtn = interaction('c1', { customId: `hs:rename:${GID}:${recRename.id}` });
    await routeHosting(renameBtn);
    assert(JSON.stringify(renameBtn.modal.toJSON()).includes('Node.js • Wojtek3509'), 'formularz nazwy z obecną nazwą');
    const renameSubmit = interaction('c1', {
      customId: `hs:renamesubmit:${GID}:${recRename.id}`,
      isButton: () => false,
      isModalSubmit: () => true,
      fields: { getTextInputValue: () => '  Bot  Sklepu  ' },
    });
    await routeHosting(renameSubmit);
    const renamed = panel.servers.find((s) => s.id === recRename.id);
    assert(recRename.name === 'Bot Sklepu' && renamed.name === 'Bot Sklepu' && renamed.lastDetails.user === renamed.user && renamed.lastDetails.external_id === renamed.external_id, 'nazwa zmieniona w panelu (właściciel i external_id bez zmian)');
    const renameStranger = interaction('c2', { customId: `hs:rename:${GID}:${recRename.id}` });
    await routeHosting(renameStranger);
    assert(!renameStranger.modal && J(renameStranger.replies[0]).includes('nie jest Twój'), 'cudzej nazwy nie można zmienić');

    // 8. Terminy: przypomnienia, blokada, powiadomienie o usunięciu.
    const dmCount = () => dms.filter(([id]) => id === 'c1').length;
    rec1.expiresAt = Date.now() + 2 * DAY;
    let before = dmCount();
    await checkExpirations(client, GID);
    assert(dmCount() === before + 1 && J(dms.at(-1)[1]).includes('WKRÓTCE WYGAŚNIE') && rec1.reminded.includes(3), `przypomnienie 3 dni przed (${dmCount() - before} ${J(dms.at(-1)[1]).slice(0, 200)} ${rec1.reminded})`);
    await checkExpirations(client, GID);
    assert(dmCount() === before + 1, 'przypomnienie tylko raz');
    rec1.expiresAt = Date.now() + 12 * 3600_000;
    await checkExpirations(client, GID);
    assert(dmCount() === before + 2 && rec1.reminded.includes(1), 'przypomnienie 1 dzień przed');
    rec1.expiresAt = Date.now() - 1000;
    await checkExpirations(client, GID);
    assert(rec1.suspended && panel.servers.find((s) => s.id === rec1.id).suspended, 'po terminie serwer zablokowany w panelu');
    assert(J(dms.at(-1)[1]).includes('ZABLOKOWANY') && J(dms.at(-1)[1]).includes(`hs:renew:${GID}:${rec1.id}`), 'DM o blokadzie z przyciskiem przedłużenia');
    assert(logs.some((l) => l.includes('HOSTING ZABLOKOWANY')), 'log blokady');
    rec1.suspendedAt = Date.now() - 8 * DAY;
    await checkExpirations(client, GID);
    assert(rec1.deleteNotified && logs.some((l) => l.includes('SERWER MOŻNA USUNĄĆ')), 'po 7 dniach: powiadomienie, że można usunąć');
    assert(panel.servers.some((s) => s.id === rec1.id), 'bot sam nie usuwa serwera');

    // 9. Przedłużenie automatyczne z DM: odblokowanie + start.
    const renewBtn = interaction('c1', { customId: `hs:renew:${GID}:${rec1.id}` });
    await routeHosting(renewBtn);
    assert(renewBtn.modal && JSON.stringify(renewBtn.modal.toJSON()).includes(`hs:renewsubmit:${GID}:${rec1.id}`), 'przycisk „Przedłuż” otwiera formularz');
    const renewSubmit = interaction('c1', {
      customId: `hs:renewsubmit:${GID}:${rec1.id}`,
      isButton: () => false,
      isModalSubmit: () => true,
      fields: { getStringSelectValues: (id) => [{ period: '3m', mode: 'auto', payment: 'ltc' }[id]] },
    });
    await routeHosting(renewSubmit);
    order = lastOrder('c1');
    assert(order.status === 'waiting' && order.renew === String(rec1.id) && order.pln === 14, 'zamówienie przedłużenia (3 miesiące, 14 zł)');
    chain.ltcTxs.push({ txid: 'ltcrenew', vout: [{ scriptpubkey_address: LTC, value: Number(order.units) }], status: { confirmed: true, block_height: chain.ltcTip - 1, block_time: blockTime } });
    await tick();
    assert(order.status === 'done', 'przedłużenie opłacone');
    assert(!rec1.suspended && !panel.servers.find((s) => s.id === rec1.id).suspended, 'serwer odblokowany');
    assert(Math.abs(rec1.expiresAt - (Date.now() + 93 * DAY)) < 60_000 && rec1.reminded.length === 0, '+93 dni od dziś');
    assert(panel.power.some(([id, sig]) => id === rec1.identifier && sig === 'start'), 'serwer uruchomiony po odblokowaniu');
    assert(J(dms.at(-1)[1]).includes('PRZEDŁUŻONY') && J(dms.at(-1)[1]).includes('uruchomiony'), 'DM o przedłużeniu');
    const stranger = interaction('c2', { customId: `hs:renew:${GID}:${rec1.id}` });
    await routeHosting(stranger);
    assert(!stranger.modal && J(stranger.replies[0]).includes('nie jest Twój'), 'cudzego serwera nie można przedłużyć');

    // 10. Zakup ręczny: staff klika „Potwierdź płatność” w tickecie.
    g.tickets.hticket = {
      channelId: 'hticket',
      guildId: GID,
      number: 50,
      type: 'hosting',
      userId: 'c2',
      openedAt: Date.now(),
      messageId: 'card',
      form: { lang: 'java', period: '12m', mode: 'manual', payment: 'blik', email: 'k2@wp.pl' },
    };
    const cardJson = J({ components: [ticketMessage(g.tickets.hticket, users.c2)] });
    assert(cardJson.includes('hs:confirm') && cardJson.includes('Potwierdź płatność i utwórz serwer'), 'karta ticketu z przyciskiem potwierdzenia');
    const blikJson = J({ components: [manualPaymentView(g.tickets.hticket.form)] });
    assert(blikJson.includes('Numer telefonu do BLIK poda właściciel') && !/\d{3} \d{3} \d{3}/.test(blikJson), 'BLIK: numer podaje właściciel w tickecie');
    assert(!Object.keys(hostingPayments).some((k) => ['przelew', 'revolut'].includes(k)) && !payments.przelew && !payments.revolut, 'bez przelewu i Revoluta');
    const byClient = interaction('c2', { customId: 'hs:confirm' });
    await routeHosting(byClient);
    assert(J(byClient.replies[0]).includes('Tylko admin'), 'klient nie potwierdzi sam');
    const confirm = interaction('staff', { customId: 'hs:confirm' });
    await routeHosting(confirm);
    const t = g.tickets.hticket;
    assert(t.hostingServerId && J(confirm.replies.at(-1)).includes('SERWER UTWORZONY'), `serwer z ticketu (${J(confirm.replies.at(-1)).slice(0, 300)})`);
    const s3 = panel.servers.find((s) => s.id === t.hostingServerId);
    assert(s3.egg === 17 && s3.environment.JARFILE === 'bot.jar' && s3.external_id === 'tb-t-hticket', 'jajko Java, external_id ticketu');
    assert(Math.abs(g.hosting.servers[s3.id].expiresAt - (Date.now() + 365 * DAY)) < 60_000, '1 rok = 365 dni');
    assert(t.deal.product === 'Hosting 1 rok' && t.deal.price === '50 zł' && t.deal.payment === 'blik' && t.awaitingRep, 'dane do voucha');
    assert(channelSends.some((p) => J(p).includes('+rep')), 'prośba o voucha w tickecie');
    assert(!J(channelSends.find((p) => p[0] === 'card')[1]).includes('hs:confirm'), 'przycisk potwierdzenia znika po utworzeniu');
    const again = interaction('staff', { customId: 'hs:confirm' });
    await routeHosting(again);
    assert(J(again.replies[0]).includes('już aktywny'), 'drugie potwierdzenie nic nie tworzy');

    // 11. /hosting limity, zablokuj, odblokuj, usun, lista, /moj-hosting.
    const cmd = (sub, opts = {}) =>
      interaction('staff', {
        options: {
          getSubcommand: () => sub,
          getInteger: (n) => opts[n] ?? null,
          getString: (n) => opts[n] ?? null,
          getUser: (n) => (opts[n] ? users[opts[n]] : null),
          getBoolean: (n) => opts[n] ?? null,
        },
      });
    let c = cmd('limity', { serwer: s3.id, ram: 512 });
    await commands.get('hosting').execute(c);
    assert(s3.lastBuild.memory === 512 && s3.lastBuild.disk === 1024 && s3.lastBuild.allocation === s3.allocation && s3.lastBuild.feature_limits.backups === 1, 'limity: RAM 512, reszta bez zmian');
    c = cmd('zablokuj', { serwer: s3.id });
    await commands.get('hosting').execute(c);
    assert(s3.suspended && g.hosting.servers[s3.id].suspended, '/hosting zablokuj');
    c = cmd('odblokuj', { serwer: s3.id });
    await commands.get('hosting').execute(c);
    assert(!s3.suspended && !g.hosting.servers[s3.id].suspended, '/hosting odblokuj');
    c = cmd('przedluz', { serwer: s3.id, dni: 10 });
    await commands.get('hosting').execute(c);
    assert(Math.abs(g.hosting.servers[s3.id].expiresAt - (Date.now() + 375 * DAY)) < 60_000, '/hosting przedluz dolicza do końca okresu');
    c = cmd('dodaj', { uzytkownik: 'c1', serwer: s2.id, dni: 5, jezyk: 'python' });
    await commands.get('hosting').execute(c);
    assert(g.hosting.servers[s2.id].userId === 'c1' && g.hosting.servers[s2.id].lang === 'python', '/hosting dodaj');
    c = cmd('usun', { serwer: s2.id, potwierdz: false });
    await commands.get('hosting').execute(c);
    assert(panel.servers.some((s) => s.id === s2.id), 'usunięcie bez potwierdzenia nic nie robi');
    c = cmd('usun', { serwer: s2.id, potwierdz: true });
    await commands.get('hosting').execute(c);
    assert(!panel.servers.some((s) => s.id === s2.id) && g.hosting.servers[s2.id].deleted, '/hosting usun');
    c = cmd('utworz', { uzytkownik: 'c2', jezyk: 'nodejs', okres: '1m', email: 'k2@wp.pl' });
    await commands.get('hosting').execute(c);
    assert(J(c.replies.at(-1)).includes('Utworzono serwer'), '/hosting utworz');
    // Kolejny hosting na ten sam e-mail dla osoby z innym Discordem → serwer na istniejącym koncie (bez zmiany połączenia).
    const janAccount = panel.users.find((u) => u.email === 'jan@gmail.com');
    const usersBefore = panel.users.length;
    c = cmd('utworz', { uzytkownik: 'c5', jezyk: 'nodejs', okres: '1m', email: 'JAN@gmail.com' });
    await commands.get('hosting').execute(c);
    assert(J(c.replies.at(-1)).includes('Utworzono serwer') && panel.users.length === usersBefore, 'ten sam e-mail → bez nowego konta');
    assert(panel.servers.at(-1).user === janAccount.id && janAccount.external_id === 'discord-c1', 'serwer na koncie z tym e-mailem, połączenie bez zmian');
    // Konto założone ręcznie (bez połączenia z Discordem) → serwer na nim i konto łączy się z klientem.
    panel.users.push({ id: 900, email: 'reczne@wp.pl', username: 'reczne', first_name: 'R', last_name: 'K', external_id: null });
    panel.users.push({ id: 901, email: 'xreczne@wp.pl', username: 'xreczne', first_name: 'X', last_name: 'K', external_id: null });
    c = cmd('utworz', { uzytkownik: 'c6', jezyk: 'python', okres: '1m', email: 'reczne@wp.pl' });
    await commands.get('hosting').execute(c);
    assert(panel.servers.at(-1).user === 900 && panel.users.find((u) => u.id === 900).external_id === 'discord-c6', 'ręczne konto połączone z klientem');
    assert(!panel.users.find((u) => u.id === 901).external_id, 'podobny e-mail (fragment) nie jest mylony');
    // Konto admina nigdy nie jest łączone z klientem.
    panel.users.push({ id: 902, email: 'admin@tanieboty.xyz', username: 'admin', first_name: 'A', last_name: 'A', external_id: null, root_admin: true });
    c = cmd('utworz', { uzytkownik: 'c7', jezyk: 'nodejs', okres: '1m', email: 'admin@tanieboty.xyz' });
    await commands.get('hosting').execute(c);
    assert(panel.servers.at(-1).user === 902 && !panel.users.find((u) => u.id === 902).external_id, 'konto admina bez połączenia');
    c = cmd('lista');
    await commands.get('hosting').execute(c);
    assert(J(c.replies[0]).includes('TanieBoty × SERWERY KLIENTÓW'), '/hosting lista');
    c = interaction('c1');
    await commands.get('moj-hosting').execute(c);
    assert(J(c.replies[0]).includes(`hs:renew:${GID}:${rec1.id}`) && J(c.replies[0]).includes(`hs:rename:${GID}:${rec1.id}`) && !J(c.replies[0]).includes(`#${s3.id}`), '/moj-hosting: tylko własne serwery, przedłuż i zmień nazwę');
    c = cmd('logi', { kanal: 'nowe-logi' });
    c.options.getChannel = () => ({ id: 'nowe-logi', toString: () => '<#nowe-logi>' });
    await commands.get('hosting').execute(c);
    assert(g.settings.purchaseLogChannelId === 'nowe-logi', '/hosting logi ustawia kanał');

    // 12. Błąd panelu → ponawianie, a potem powiadomienie admina.
    await purchase('c1', form({ payment: 'ltc', lang: 'java' }));
    order = lastOrder('c1');
    const savedEggs = hostingConfig.eggs;
    hostingConfig.eggs = { ...savedEggs, java: undefined };
    eggCache.clear();
    order.status = 'paid';
    order.txid = 'ltcx';
    await tick();
    assert(order.status === 'failed' && logs.at(-1).includes('NIE ZOSTAŁO ZREALIZOWANE') && logs.at(-1).includes('/hosting utworz'), 'brak jajka → admin dostaje powiadomienie');
    hostingConfig.eggs = savedEggs;

    // 12b. Spóźniona wpłata: zamówienie wygasło, klient zapłacił później → alert, bez tworzenia serwera.
    chain.ltcTxs = [];
    chain.ltcTip++;
    await purchase('c7', form({ email: 'pozny@gmail.com' }));
    order = lastOrder('c7');
    order.createdAt -= 60 * 60_000;
    order.expiresAt = Date.now() - 6 * 60_000;
    lastStrayScan.clear();
    await tick();
    assert(order.status === 'expired', 'zamówienie wygasło');
    const lateTx = (txid, value) => ({ txid, vout: [{ scriptpubkey_address: LTC, value }], status: { confirmed: true, block_height: chain.ltcTip, block_time: Math.floor(Date.now() / 1000) } });
    chain.ltcTxs = [lateTx('ltcpozna', Number(order.units)), lateTx('ltcpyl', 100)];
    await tick();
    assert(!strayLogs('ltcpozna').length, 'wygasłe zamówienia sprawdzane rzadziej (co 5 minut)');
    lastStrayScan.clear();
    const serversBeforeLate = panel.servers.length;
    await tick();
    assert(strayLogs('ltcpozna').length === 1 && strayLogs('ltcpozna')[0].includes('kwota się zgadza') && strayLogs('ltcpozna')[0].includes('pozny@gmail.com'), 'spóźniona wpłata → alert');
    assert(!strayLogs('ltcpyl').length, 'pył (poniżej 0,50 zł) bez alertu');
    assert(order.status === 'expired' && panel.servers.length === serversBeforeLate, 'spóźniona wpłata nie tworzy serwera sama');
    order.endedAt -= 7 * 3600_000;
    chain.ltcTxs.push(lateTx('ltcdawno', Number(order.units) + 5));
    lastStrayScan.clear();
    await tick();
    assert(strayLogs('ltcdawno').every((l) => !l.includes(order.id)), 'po 6 h od wygaśnięcia koniec sprawdzania');
    assert(insecurePanelUrl('http://194.92.50.117') && !insecurePanelUrl('https://panel.tanieboty.xyz') && !insecurePanelUrl('http://172.18.0.1'), 'ostrzeżenie o panelu bez https');

    // 12c. Blockscout zablokowany przez Cloudflare: bez klucza Etherscan zakup ETH wstrzymany, z kluczem działa.
    chain.blockscoutDown = true;
    adminAlertAt.clear();
    const ordersBefore = Object.keys(g.hosting.orders).length;
    for (let n = 0; n < 2; n++) {
      i = await purchase('c6', form({ payment: 'eth', email: 'eth@gmail.com' }));
      assert(J(i.replies.at(-1)).includes('chwilowo niedostępna'), `ETH nie działa → klient nie dostaje adresu (${J(i.replies.at(-1))})`);
    }
    assert(Object.keys(g.hosting.orders).length === ordersBefore, 'bez zamówienia, którego wpłaty bot nie zobaczy');
    const downLogs = () => logs.filter((l) => l.includes('NIE MOGĘ SPRAWDZIĆ WPŁAT ETH'));
    assert(downLogs().length === 1 && downLogs()[0].includes('blokada Cloudflare') && downLogs()[0].includes('etherscanApiKey'), `jeden alert dla admina (${downLogs()})`);
    const ethDiag = (await hostingDiagnostics()).find((l) => l.includes('ETH'));
    assert(ethDiag.startsWith('❌') && ethDiag.includes('etherscanApiKey') && !ethDiag.includes('box-sizing'), `/hosting test: czytelny błąd (${ethDiag})`);
    hostingConfig.etherscanApiKey = 'klucz-test';
    i = await purchase('c6', form({ payment: 'eth', email: 'eth@gmail.com' }));
    order = lastOrder('c6');
    assert(order?.status === 'waiting' && order.coin === 'eth', 'z kluczem Etherscan zakup ETH działa');
    // Limit 3 zapytań na sekundę: odstępy także przy równoczesnych sprawdzeniach, a przekroczenie = ponowna próba.
    const starts = [];
    const plainFetch = httpFetch;
    let limited = 1;
    hostingDelay = (ms) => new Promise((r) => setTimeout(r, ms / 10));
    httpFetch = async (url, init) => {
      if (!url.startsWith('https://api.etherscan.io/')) return plainFetch(url, init);
      starts.push(performance.now());
      if (limited-- > 0) return { ok: true, status: 200, text: async () => JSON.stringify({ status: '0', message: 'NOTOK', result: 'Max calls per sec rate limit reached (3/sec)' }) };
      return plainFetch(url, init);
    };
    await Promise.all([1, 2, 3].map(() => scanChain('eth', ETH, new Set(['eth', 'usdc_eth']), Date.now())));
    httpFetch = plainFetch;
    hostingDelay = async () => {};
    assert(starts.length === 10, `9 zapytań + 1 ponowione po limicie (${starts.length})`);
    assert(starts.slice(1).every((t, n) => t - starts[n] >= ETHERSCAN_GAP_MS / 10 - 2), `odstępy między zapytaniami (${starts.slice(1).map((t, n) => Math.round(t - starts[n]))})`);
    chain.ethTxs = [{ hash: '0xetherscan', to: ETH.toLowerCase(), value: order.units, isError: '0', txreceipt_status: '1', confirmations: '5', timeStamp: String(Math.floor(Date.now() / 1000)), blockNumber: '1' }];
    delete hostingConfig.etherscanApiKey;
    await tick();
    assert(order.status === 'waiting' && downLogs().length === 2 && downLogs()[1].includes('<@c6>'), 'sieć padła w trakcie zamówienia → alert z klientem');
    hostingConfig.etherscanApiKey = 'klucz-test';
    await tick();
    assert(order.status === 'done', 'wpłata wykryta przez Etherscan');
    delete hostingConfig.etherscanApiKey;
    chain.blockscoutDown = false;

    // 13. /hosting test.
    const diag = await hostingDiagnostics();
    assert(diag.length === 10 && diag.every((l) => l.startsWith('✅')), `diagnostyka: wszystko OK\n${diag.join('\n')}`);
  } finally {
    hostingConfig = savedConfig;
    httpFetch = savedFetch;
    hostingDelay = savedDelay;
    eggCache.clear();
    priceCache = { at: 0, data: {} };
    lastStrayScan.clear();
    adminAlertAt.clear();
    delete store.guilds[GID];
  }
  console.log('✅ Test hostingu: zakup krypto (LTC, ETH, USDC, SOL), nierozpoznane wpłaty, ręczny, terminy, blokada, przedłużenie, komendy OK');
}


async function shopTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Sklep: ${msg}`);
  };
  const g = {
    reviews: [
      { ratings: { quality: 5, time: 5, service: 5 } },
      { ratings: { quality: 5, time: 4, service: 5 } },
    ],
    stats: { done: 12 },
    legitVotes: { yes: 34, no: 0 },
    settings: { banners: {} },
  };
  const savedFetch = httpFetch;
  if (!process.env.TB_SHOP_ONLINE) httpFetch = async () => ({ ok: false });
  const preview = process.env.TB_SHOP_PREVIEW_DIR;
  uploadsBlockedAt = 0; // wcześniejszy test blokady plików
  const lib = await loadCanvas();
  for (const tab of Object.keys(shopTabs)) {
    const view = await shopView(g, tab);
    const json = JSON.stringify(view.components.map((c) => c.toJSON()));
    assert(json.includes('"custom_id":"sh:tab"'), `${tab}: menu zakładek`);
    assert(!/[–—]/.test(json + shopTabText(g, tab)), `${tab}: długi myślnik`);
    if (lib) {
      assert(view.files.length === 1 && json.includes(`attachment://sklep-${tab}.png`), `${tab}: obrazek`);
      const png = view.files[0].attachment;
      assert(png.subarray(1, 4).toString() === 'PNG', `${tab}: plik PNG`);
      if (preview) writeFileSync(join(preview, `sklep-${tab}.png`), png);
    } else {
      assert(!view.files.length && json.includes(shopTabs[tab].label), `${tab}: wersja tekstowa`);
    }
  }
  const actions = (tab) => JSON.stringify(shopActions[tab]().map((b) => b.toJSON()));
  assert(actions('boty').includes('tk:quick:bot') && actions('hosting').includes('tk:quick:hosting'), 'przyciski zakupu');
  assert(actions('kontakt').includes('tk:quick:question') && actions('opinie').includes('rev:open'), 'przyciski kontakt/opinie');
  for (const a of ['bot', 'hosting', 'question', 'partner']) assert(ticketTypes[a], `brak kategorii ticketu ${a}`);
  // Blokada plików: od razu wersja tekstowa.
  uploadsBlockedAt = Date.now();
  const blocked = await shopView(g, 'hosting');
  assert(!blocked.files.length && JSON.stringify(blocked.components[0].toJSON()).includes(hostingPlans[0][1]), 'tekst przy blokadzie plików');
  uploadsBlockedAt = 0;
  if (lib) {
    const file = join(bannerDir, bannerFiles.sklep);
    const existed = existsSync(file);
    assert((await writeShopBanner(shopBannerData)) && existsSync(file) && bannerUrl({ settings: { banners: {} } }, 'sklep') === 'attachment://baner-sklep.png', 'baner panelu');
    if (!existed) rmSync(file);
  }
  const panel = JSON.stringify(shopPanel(g, null).toJSON());
  assert(panel.includes('sh:open') && panel.includes('× SKLEP```'), 'panel');
  httpFetch = savedFetch;
  console.log(`✅ Test sklepu: zakładki, przyciski, panel${lib ? ', obrazki PNG' : ' (bez biblioteki: wersja tekstowa)'} OK`);
}


/** Każdy panel, widok i formularz: po podmianie nie zostaje żadne zwykłe emoji, które ma swój odpowiednik wśród własnych. */
/** Paczki, panel admina, sterowanie, licencje, vouchery i klucz przenoszenia na symulowanym panelu Pterodactyl. */
async function packagesTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test paczek nie przeszedł: ${msg}`);
  };
  const GID = '900000000000000001';
  const [ADMIN, JAN, OLA, NOWY] = ['11', '22', '33', '44'];
  const saved = { config: hostingConfig, fetch: httpFetch, delay: hostingDelay, dir: packagesDir };
  hostingConfig = { panelUrl: 'http://panel.test', apiKey: 'ptla_t', clientApiKey: 'ptlc_t', eggs: { nodejs: { nest: 5, egg: 15 } } };
  hostingDelay = async () => {};
  eggCache.clear();

  // Mały ZIP z podanymi plikami (bez kompresji) - paczki w teście nie zależą od plików na dysku.
  const zip = (names) => {
    const locals = [];
    const central = [];
    let offset = 0;
    for (const n of names) {
      const name = Buffer.from(n);
      const l = Buffer.alloc(30);
      l.writeUInt32LE(0x04034b50, 0);
      l.writeUInt16LE(name.length, 26);
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0);
      c.writeUInt16LE(name.length, 28);
      c.writeUInt32LE(offset, 42);
      locals.push(l, name);
      central.push(c, name);
      offset += 30 + name.length;
    }
    const cd = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(names.length, 10);
    end.writeUInt32LE(cd.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, cd, end]);
  };
  const tmp = join(dirname(fileURLToPath(import.meta.url)), 'data', `test-paczki-${process.pid}`);
  mkdirSync(tmp, { recursive: true });
  packagesDir = tmp;
  const put = (id, names, json = {}) => {
    writeFileSync(join(tmp, `${id}.zip`), zip(names));
    writeFileSync(join(tmp, `${id}.json`), JSON.stringify({ nazwa: `Bot ${id}`, emoji: '🔄', opis: 'Opis', funkcje: ['Tickety'], wersja: '1.0.0', ...json }));
  };
  put('exchange', ['index.js', 'package.json']);

  // Konto 1 = właściciel sklepu (jego clientApiKey).
  const panel = { users: [{ id: 1, email: 'szef@example.com', username: 'szef', root_admin: true }], servers: new Map(), files: new Map(), state: new Map(), power: [], decompressed: [], failWrite: 0, failDecompress: 0, failDetails: 0, installing: 2, nodeUploads: 0, subusers: [{ attributes: { uuid: 'sub1' } }] };
  let seq = 50;
  const gone = [404, { errors: [{ detail: 'not found' }] }];
  const panelRoute = (method, path, body, raw) => {
    let m;
    if ((m = /^\/api\/application\/users\/external\/discord-(\w+)$/.exec(path))) {
      const u = panel.users.find((x) => x.external_id === `discord-${m[1]}`);
      return u ? [200, { attributes: u }] : gone;
    }
    if (path === '/api/client/account') return [200, { attributes: { id: 1, admin: true, email: 'szef@example.com' } }];
    if (path.startsWith('/api/application/users?')) return [200, { data: [] }];
    if (path === '/api/application/users') return panel.users.push({ id: panel.users.length + 1, ...body }), [201, { attributes: panel.users.at(-1) }];
    if ((m = /^\/api\/application\/users\/(\d+)$/.exec(path))) return Object.assign(panel.users[m[1] - 1], body), [200, { attributes: panel.users[m[1] - 1] }];
    if (path.startsWith('/api/application/nests/')) return [200, { attributes: { id: 15, docker_image: 'img', startup: 'start', relationships: { variables: { data: [] } } } }];
    if (path === '/api/application/locations') return [200, { data: [{ attributes: { id: 1 } }] }];
    if ((m = /^\/api\/application\/servers\/external\/(.+)$/.exec(path))) {
      const s = [...panel.servers.values()].find((x) => x.external_id === m[1]);
      return s ? [200, { attributes: s }] : gone;
    }
    if (path === '/api/application/servers' && method === 'POST') {
      const s = { ...body, id: ++seq, identifier: `srv${seq}`, status: 'installing', container: { installed: 0 } };
      panel.servers.set(s.id, s);
      return [201, { attributes: s }];
    }
    if ((m = /^\/api\/application\/servers\/(\d+)(\/\w+)?$/.exec(path))) {
      const s = panel.servers.get(Number(m[1]));
      if (method === 'GET') {
        if (s.status === 'installing' && --panel.installing <= 0) Object.assign(s, { status: null, container: { installed: 1 } });
        return [200, { attributes: s }];
      }
      if (m[2] === '/details') {
        if (panel.failDetails-- > 0) return [500, { errors: [{ detail: 'awaria' }] }];
        return Object.assign(s, body), [200, { attributes: s }];
      }
      return [204, null];
    }
    if ((m = /^\/api\/client\/servers\/(\w+)(\/.*)$/.exec(path))) {
      const [, id, rest] = m;
      if (rest === '/resources') return [200, { attributes: { current_state: panel.state.get(id) ?? 'offline', resources: { memory_bytes: 104857600, uptime: 60000 } } }];
      if (rest === '/power') return panel.power.push([id, body.signal]), panel.state.set(id, body.signal === 'stop' ? 'offline' : 'running'), [204, null];
      if (rest.startsWith('/files/write')) {
        if (panel.failWrite-- > 0) return [500, { errors: [{ detail: 'awaria' }] }];
        panel.files.set(`${id}:${decodeURIComponent(rest.split('file=')[1])}`, raw);
        return [204, null];
      }
      if (rest.startsWith('/files/contents')) {
        const f = panel.files.get(`${id}:/config.json`);
        return f ? [200, String(f)] : gone;
      }
      if (rest === '/files/decompress') {
        if (panel.failDecompress-- > 0) return [500, { errors: [{ detail: 'uszkodzony plik' }] }];
        if (body.file === 'grafiki.zip') for (const [p, data] of readZipImages(panel.files.get(`${id}:/grafiki.zip`))) panel.files.set(`${id}:/${p}`, data);
        return panel.decompressed.push([id, body.file, Buffer.isBuffer(panel.files.get(`${id}:/${body.file}`))]), [204, null];
      }
      if (rest === '/files/delete') return body.files.forEach((n) => panel.files.delete(`${id}:${body.root.replace(/\/$/, '')}/${n}`)), [204, null];
      if (rest.startsWith('/files/list')) {
        const dir = `${id}:${decodeURIComponent(rest.split('directory=')[1])}/`;
        return [200, { data: [...panel.files.keys()].filter((k) => k.startsWith(dir)).map((k) => ({ attributes: { name: k.slice(dir.length) } })) }];
      }
      if (rest === '/files/upload') return [200, { attributes: { url: 'http://node.test/upload/file?token=x' } }];
      if (rest === '/users') return [200, { data: panel.subusers }];
      if (rest === '/users/sub1' && method === 'DELETE') return (panel.subusers = []), [204, null];
    }
    return [500, { errors: [{ detail: `nieznane ${method} ${path}` }] }];
  };
  const ALL_INTENTS = (1 << 12) | (1 << 14) | (1 << 18);
  const tokenA = `${'A'.repeat(24)}.abcdef.${'a'.repeat(27)}`;
  const tokenB = `${'B'.repeat(24)}.abcdef.${'b'.repeat(27)}`;
  const cdn = new Map();
  const discordApps = { [tokenA]: { id: '777', flags: ALL_INTENTS }, [tokenB]: { id: '778', flags: 0 } };
  httpFetch = async (url, init = {}) => {
    let out;
    if (url === 'https://discord.com/api/v10/applications/@me') {
      const bot = discordApps[init.headers.Authorization.replace('Bot ', '')];
      out = bot ? [200, bot] : [401, { message: '401: Unauthorized' }];
    } else if (url === 'https://discord.com/api/v10/users/@me') {
      out = discordApps[init.headers.Authorization.replace('Bot ', '')] ? ((panel.profile = JSON.parse(init.body)), [200, {}]) : [401, {}];
    } else if (url.startsWith('https://cdn.discordapp.com/')) {
      const data = cdn.get(url);
      return { ok: Boolean(data), status: data ? 200 : 404, arrayBuffer: async () => data };
    } else if (url.startsWith('http://node.test/')) {
      assert(init.body instanceof FormData && !init.headers.Authorization, 'przesyłanie przez węzeł bez klucza API');
      panel.nodeUploads++;
      out = [200, ''];
    } else {
      const path = url.slice('http://panel.test'.length);
      const json = init.headers['Content-Type'] === 'application/json' && typeof init.body === 'string';
      const key = path.startsWith('/api/client') ? 'ptlc_t' : 'ptla_t';
      assert(init.headers.Authorization === `Bearer ${key}`, `właściwy klucz API: ${path}`);
      out = panelRoute(init.method ?? 'GET', path, json ? JSON.parse(init.body) : null, init.body);
    }
    const [status, body] = out;
    return { ok: status < 400, status, text: async () => (body === null ? '' : typeof body === 'string' ? body : JSON.stringify(body)) };
  };

  // Symulowany Discord.
  const dms = [];
  const closedDm = new Set();
  const J = (c) => JSON.stringify(c?.toJSON?.() ?? c ?? null);
  const client = {
    token: `${'T'.repeat(24)}.abcdef.${'t'.repeat(27)}`,
    guilds: { cache: new Map() },
    channels: { fetch: async () => null },
    users: { fetch: async (id) => ({ id, username: `user${id}`, bot: id === '99', send: async (p) => (closedDm.has(id) ? Promise.reject(new Error('DM')) : (dms.push([id, J(p.components[0])]), {})) }) },
  };
  const run = async (customId, { user = ADMIN, admin = user === ADMIN, values, fields = {}, selects = {}, kind = values ? 'select' : 'button', dm = false, channelId = null, uploads = [] } = {}) => {
    const out = { shown: [], modal: null };
    const show = async (p) => void (out.shown.push(J(p.components[0])), (out.payload = p));
    const i = {
      customId, values, client, channelId, user: { id: user, username: `user${user}` },
      guildId: dm ? null : GID, guild: dm ? null : { id: GID },
      member: dm ? null : { permissions: { has: () => admin }, roles: { cache: new Set() } },
      inGuild: () => !dm, inCachedGuild: () => !dm, isRepliable: () => true,
      isButton: () => kind === 'button', isStringSelectMenu: () => kind === 'select', isUserSelectMenu: () => false, isAnySelectMenu: () => kind === 'select',
      isModalSubmit: () => kind === 'modal', isChatInputCommand: () => false, isAutocomplete: () => false, isContextMenuCommand: () => false, isMessageContextMenuCommand: () => false,
      isFromMessage: () => true,
      fields: { getTextInputValue: (k) => fields[k] ?? '', getStringSelectValues: (k) => selects[k], getUploadedFiles: () => new Map(uploads.map((u, n) => [String(n), u])) },
      deferReply: async () => {}, deferUpdate: async () => {}, reply: show, editReply: show, followUp: show, update: show,
      showModal: async (m) => (out.modal = J(m)),
    };
    await route(i);
    out.last = out.shown.at(-1) ?? '';
    return out;
  };
  const errorLog = console.error;
  const warnLog = console.warn;
  const plainLog = console.log;
  const logged = [];
  console.error = console.warn = console.log = (...a) => void logged.push(a.map(String).join(' '));
  try {
    const g = guild(GID);

    // 1. Pilnowanie zawartości paczki.
    assert(packageProblem('exchange') === null, 'dobra paczka');
    put('zla', ['index.js', 'config.json']);
    assert(packageProblem('zla').includes('config.json'), 'config.json w paczce blokuje sprzedaż');
    put('zla', ['index.js', 'data/db.json']);
    assert(packageProblem('zla').includes('data/db.json'), 'baza w paczce blokuje sprzedaż');
    put('zla', ['bot/index.js']);
    assert(packageProblem('zla').includes('index.js'), 'pliki w podfolderze');
    writeFileSync(join(tmp, 'zla.zip'), 'to nie zip');
    assert(packageProblem('zla').includes('ZIP'), 'uszkodzony plik');
    rmSync(join(tmp, 'zla.zip'));
    rmSync(join(tmp, 'zla.json'));
    assert(packageProblem('mcshop').includes('brak pliku') && packageProblem('custom'), 'brak pliku i bot na zamówienie');

    // 2. Panel admina tylko dla administratora.
    assert((await run('am:gen', { user: JAN })).last.includes('tylko dla administratorów') && (await run('am:dsubmit', { user: JAN, kind: 'modal' })).last.includes('tylko dla administratorów'), 'klient nie wejdzie do panelu admina');

    // 3. Generowanie: klient, paczka, okres → serwer z plikami, licencja, DM.
    await run('am:gen');
    await run('am:duser', { values: [JAN] });
    await run('am:dtarget', { values: ['p:exchange'] });
    const ready = await run('am:dplan', { values: ['1m'] });
    assert(ready.last.includes('Bot exchange') && !ready.last.includes('"disabled":true'), 'komplet wyborów odblokowuje przycisk');
    const form = (await run('am:dnext')).modal;
    assert(form.includes('am:dsubmit') && !form.includes('"email"'), 'gotowy bot: bez pytania o e-mail klienta');
    hostingDelay = () => new Promise((r) => setTimeout(r, 5));
    // Tło trafia na ten sam serwer w tej samej chwili - pliki i tak idą raz.
    const gen = run('am:dsubmit', { kind: 'modal', fields: { name: 'Exchange Janka' } });
    const poll = setInterval(() => resumeDeploys(client, GID).catch(() => {}), 1);
    const done = await gen;
    clearInterval(poll);
    hostingDelay = async () => {};
    assert(done.last.includes('GOTOWE'), `wynik generowania: ${done.last.slice(0, 300)}`);
    const rec = Object.values(g.hosting.servers)[0];
    const license = Object.values(g.licenses)[0];
    const srv = panel.servers.get(rec.id);
    assert(rec.userId === JAN && rec.package === 'exchange' && rec.deploy.status === 'done' && rec.license === license.id && license.serverId === rec.id, 'zapis serwera i licencji');
    assert(srv.name === 'Exchange Janka' && srv.limits.memory === PACKAGE_MEMORY && srv.description.includes(license.id), 'serwer w panelu');
    assert(panel.decompressed.length === 1 && panel.decompressed[0][2] && !panel.files.has(`${rec.identifier}:/paczka.zip`), `pliki wgrane dokładnie raz (${panel.decompressed.length})`);
    const cfg = () => JSON.parse(panel.files.get(`${rec.identifier}:/config.json`));
    assert(cfg().token === 'TUTAJ_WKLEJ_TOKEN', 'pusty config.json');
    assert(srv.user === 1 && panel.users.length === 1 && done.last.includes('szef@example.com'), 'serwer na koncie sklepu, bez zakładania konta klientowi');
    assert(!dms.length, 'klient nie dostaje żadnej wiadomości');
    assert(!panel.power.length, 'bot bez tokena nie jest uruchamiany');
    const janView = (await run('kl:bots', { user: JAN })).last;
    assert(janView.includes('Restart') && !janView.includes('Wpisz token') && !janView.includes('panel.test'), 'klient steruje botem, ale nie widzi linku do panelu');
    const adminView = (await run(`bt:pick:${GID}`, { values: [String(rec.id)] })).last;
    assert(adminView.includes('Wpisz token') && adminView.includes(`panel.test/server/${rec.identifier}`) && adminView.includes(`<@${JAN}>`), 'admin zarządza botem klienta i ma link do panelu');

    // Token: prosto do config.json, bez śladu w bazie i logach.
    const setToken = (fields, opts = {}) => run(`bt:tokensubmit:${GID}:${rec.id}`, { kind: 'modal', fields, ...opts });
    assert((await setToken({ token: tokenA }, { user: JAN })).last.includes('wpisuje administracja') && (await run(`bt:token:${GID}:${rec.id}`, { user: JAN })).modal === null && cfg().token === 'TUTAJ_WKLEJ_TOKEN', 'klient nie wpisze tokena, nawet starym przyciskiem');
    assert((await setToken({ token: tokenA }, { user: OLA })).last.includes('To nie jest Twój bot') && (await setToken({ token: tokenA }, { user: '77', admin: true, dm: true })).last.includes('To nie jest Twój bot'), 'obca osoba nie zmieni tokena');
    assert((await setToken({ token: 'haslo123' })).last.includes('nie wygląda na token') && (await setToken({ token: client.token })).last.includes('token bota TanieBoty') && (await setToken({ guildId: 'abc' })).last.includes('same cyfry') && (await setToken({})).last.includes('przynajmniej jedno') && (await setToken({ name: 'X' })).last.includes('Najpierw wpisz token'), 'złe dane');
    assert((await setToken({ token: `${'C'.repeat(24)}.abcdef.${'c'.repeat(27)}` })).last.includes('nie przyjmuje') && cfg().token === 'TUTAJ_WKLEJ_TOKEN' && !panel.power.length, 'token odrzucony przez Discord');
    const noIntents = (await setToken({ token: tokenB })).last;
    assert(noIntents.includes('Message Content Intent') && cfg().token === tokenB && !panel.power.length, 'brak intentów: zapis bez startu i podpowiedź');
    const okToken = (await setToken({ token: tokenA, guildId: '123456789012345678', name: 'Kantor' })).last;
    assert(cfg().token === tokenA && cfg().guildId === '123456789012345678' && cfg().nazwa === 'Kantor' && cfg().link === '' && okToken.includes('client_id=777') && panel.power.length === 1, 'token zapisany, bot uruchomiony, link zaproszenia');
    await setToken({ name: 'Kantor 2' });
    assert(cfg().token === tokenA && cfg().nazwa === 'Kantor 2', 'puste pola zostają bez zmian');
    assert(!JSON.stringify(store.guilds[GID]).includes(tokenA) && !logged.some((l) => l.includes(tokenA) || l.includes(tokenB)) && !okToken.includes(tokenA), 'token nie trafia do bazy, logów ani odpowiedzi');
    panel.power.length = 0;
    panel.state.clear();
    powerAt.clear();

    // 4. Awaria panelu: próba w tle, zapas przez węzeł, błąd widoczny u admina.
    panel.failDecompress = 1;
    await run('am:gen');
    await run('am:duser', { values: [OLA] });
    await run('am:dtarget', { values: ['p:exchange'] });
    await run('am:dplan', { values: ['test'] });
    await run('am:dsubmit', { kind: 'modal' });
    const olaRec = Object.values(g.hosting.servers).find((r) => r.userId === OLA);
    assert(panel.nodeUploads === 1 && olaRec.deploy.status === 'done', 'zapasowa droga przez węzeł');
    assert(Math.round((olaRec.expiresAt - Date.now()) / DAY) === TRIAL_DAYS, 'okres testowy');
    // Jedyne wiadomości do klienta gotowego bota: przypomnienie i blokada po terminie.
    await checkExpirations(client, GID);
    assert(!dms.length, 'test 3 dni nie wysyła przypomnienia od razu');
    const realEnd = olaRec.expiresAt;
    olaRec.expiresAt = Date.now() + 0.5 * DAY;
    await checkExpirations(client, GID);
    olaRec.expiresAt = Date.now() - 1;
    await checkExpirations(client, GID);
    assert(dms.length === 2 && dms.every(([id]) => id === OLA) && dms[0][1].includes('WKRÓTCE WYGAŚNIE') && dms[1][1].includes('ZABLOKOWANY'), 'DM przed końcem i po końcu hostingu');
    await activateHosting(client, GID, { userId: OLA, plan: '1m', renew: String(olaRec.id), payment: 'ltc', source: 'test' });
    assert(dms.length === 2 && !olaRec.suspended, 'przedłużenie bez wiadomości');
    olaRec.expiresAt = realEnd;
    dms.length = 0;
    panel.power.length = 0;
    panel.state.clear();
    olaRec.deploy = { status: 'pending', attempts: 0 };
    panel.failWrite = 1000;
    const downBefore = panel.decompressed.length;
    panel.failDecompress = 1000;
    for (let n = 0; n < 5; n++) await resumeDeploys(client, GID);
    assert(olaRec.deploy.status === 'error' && olaRec.deploy.attempts === 5 && panel.decompressed.length === downBefore, 'po 5 próbach błąd zamiast pętli');
    panel.failWrite = panel.failDecompress = 0;
    assert((await run('am:menu', { values: ['files'] })).last.includes('Wgraj pliki ponownie'), 'przycisk ponowienia');
    assert((await run('am:retry', { values: [String(olaRec.id)] })).last.includes('Pliki wgrane') && olaRec.deploy.status === 'done', 'ponowne wgranie');

    // 5. Sterowanie: tylko właściciel, także z DM, limit kliknięć, blokada.
    assert((await run(`bt:start:${GID}:${rec.id}`, { user: OLA, dm: true })).last.includes('To nie jest Twój bot') && !panel.power.length, 'cudzy bot nietykalny');
    assert((await run(`bt:start:${GID}:${rec.id}`, { user: JAN, dm: true })).last.includes('działa') && panel.power.length === 1, 'start z DM');
    assert((await run(`bt:stop:${GID}:${rec.id}`, { user: JAN })).last.includes('Poczekaj') && panel.power.length === 1, 'limit kliknięć');
    powerAt.clear();
    rec.suspended = true;
    assert((await run(`bt:start:${GID}:${rec.id}`, { user: JAN })).last.includes('Przedłuż') && panel.power.length === 1, 'zablokowany hosting nie wystartuje');
    rec.suspended = false;

    // 6. Voucher: raz na osobę, limit użyć, blokada zgadywania.
    await run('am:vsubmit', { kind: 'modal', fields: { days: '7', max: '1', code: 'swieta7' } });
    const until = rec.expiresAt;
    const use = (user, code, server) => run('kl:vouchersubmit', { user, kind: 'modal', fields: { code }, selects: { server: [String(server)] } });
    assert((await use(OLA, 'SWIETA7', rec.id)).last.includes('nie jest Twój serwer') && !g.vouchers.SWIETA7.usedBy.length, 'voucher na cudzy serwer');
    await Promise.all([use(JAN, ' swieta7 ', rec.id), use(JAN, 'SWIETA7', rec.id)]);
    assert(rec.expiresAt === until + 7 * DAY && g.vouchers.SWIETA7.usedBy.length === 1, 'dwa szybkie kliknięcia = dni dodane raz');
    assert((await use(OLA, 'SWIETA7', olaRec.id)).last.includes('wykorzystany'), 'limit użyć');
    for (let n = 0; n < 5; n++) await use(NOWY, `ZLY-${n}`, rec.id);
    assert((await use(NOWY, 'SWIETA7', rec.id)).last.includes('Za dużo'), 'blokada zgadywania kodów');
    assert((await run('am:vsubmit', { kind: 'modal', fields: { days: '-5', max: '1' } })).last.includes('same liczby') && (await run('am:vsubmit', { kind: 'modal', fields: { days: '5', max: '1', code: 'abc' } })).last.includes('co najmniej 5'), 'złe dane vouchera');

    // 7. Licencja: propozycja, odmowa przy awarii, przyjęcie z wyczyszczeniem tokena.
    panel.files.set(`${rec.identifier}:/config.json`, JSON.stringify({ token: 'STARY-TOKEN' }));
    assert((await run('li:pick', { user: OLA, values: [license.id] })).last.includes('Nie znaleziono'), 'cudza licencja');
    closedDm.add(NOWY);
    assert((await run(`li:to:${license.id}`, { user: JAN, values: [NOWY] })).last.includes('zablokowane') && !license.pending, 'nowy właściciel bez DM');
    closedDm.clear();
    await run(`li:to:${license.id}`, { user: JAN, values: [NOWY] });
    assert(license.userId === JAN && license.pending.to === NOWY && dms.at(-1)[0] === NOWY, 'do przyjęcia bot zostaje u właściciela');
    assert((await run(`li:accept:${GID}:${license.id}`, { user: OLA, dm: true })).last.includes('nieaktualna'), 'obca osoba nie przyjmie licencji');
    panel.failDetails = 1;
    await run(`li:accept:${GID}:${license.id}`, { user: NOWY, dm: true });
    assert(license.userId === JAN && rec.userId === JAN, 'awaria w trakcie: nic się nie zmienia');
    const moved = await run(`li:accept:${GID}:${license.id}`, { user: NOWY, dm: true });
    assert(!moved.modal && moved.last.includes('BOT JEST TWÓJ') && !moved.last.includes('panel.test') && license.userId === NOWY && rec.userId === NOWY && !license.pending, 'licencja i hosting u nowej osoby, bez konta w panelu');
    assert(srv.user === 1 && panel.users.length === 1 && srv.description.includes(`Discord ${NOWY}`) && srv.description.includes(license.id), 'serwer zostaje na koncie sklepu');
    assert(String(panel.files.get(`${rec.identifier}:/config.json`)).includes('STARY-TOKEN') && panel.subusers.length === 1, 'bot działa dalej bez zmian w plikach');
    assert(license.history.length === 1 && dms.at(-1)[0] === JAN, 'historia i DM do poprzedniego właściciela');

    // 8. Klucz przenoszenia: działa raz i tylko na innym koncie.
    const keyView = (await run('kl:keynew', { user: NOWY })).last;
    const key = /TBK(-[A-Z0-9]{4}){6}/.exec(keyView)[0];
    assert(!JSON.stringify(g.moveKeys).includes(key), 'w bazie tylko skrót klucza');
    codeAttempts.clear();
    const useKey = (user, k) => run('kl:keysubmit', { user, kind: 'modal', fields: { key: k } });
    assert((await useKey(NOWY, key)).last.includes('klucz tego konta'), 'nie na tym samym koncie');
    await useKey('55', key.toLowerCase());
    assert(rec.userId === '55' && license.userId === '55' && srv.user === 1 && !g.moveKeys[NOWY], 'wszystko na nowym koncie');
    assert((await useKey('66', key)).last.includes('nieprawidłowy') && rec.userId === '55', 'klucz działa raz');

    // 9. Historia i topka: ticket, krypto i legit check tego samego zakupu liczone raz.
    const now = Date.now();
    g.tickets.a = { channelId: 'a', userId: JAN, type: 'bot', result: 'done', closedAt: now, deal: { product: 'Bot', price: '100 zł' }, lcUrl: 'https://discord.com/channels/1/2/777' };
    g.tickets.b = { channelId: 'b', userId: JAN, type: 'bot', result: 'notdone', closedAt: now, deal: { product: 'Bot', price: '999' } };
    g.hosting.orders.o = { userId: OLA, status: 'done', plan: '1m', pln: 5, doneAt: now };
    g.sales = { 777: { userId: JAN, product: 'Bot', price: 100, at: now }, 778: { userId: OLA, product: 'Hosting', price: 5, at: now + 60_000 }, 779: { userId: OLA, product: 'Bot', price: 30, at: now } };
    const top = clientRanking(g);
    assert(top[0].userId === JAN && top[0].total === 100 && top[1].total === 35 && top[1].count === 2, `topka bez podwójnego liczenia (${JSON.stringify(top)})`);
    const vouch = (content) => parseVouch({ content, author: { id: '5' }, createdTimestamp: 1 });
    assert(vouch('+rep <@1> Bot pod exch 100.00 PLN BLIK').price === 100 && vouch('+rep <@1> Hosting [ 1 200,50 zł ] [ LTC ]').price === 1200.5 && vouch('+rep <@1> Hosting 5 zł BLIK').product === 'Hosting' && !vouch('siema 5 zł'), 'odczyt legit checków');

    // 10. Cena z panelu admina trafia do oferty i sklepu; ukryty bot znika.
    await run('am:pricesubmit:exchange', { kind: 'modal', fields: { price: '50' } });
    assert(J(botsPanel(g, null)).includes('50 zł') && shopData(g).bots[0][1] === '50 zł', 'cena w ofercie i w sklepie');
    await run('am:hide', { values: ['exchange'] });
    assert(!J(botsPanel(g, null)).includes('Bot exchange') && (await run('pk:buy:exchange', { user: JAN })).last.includes('nie ma już w ofercie'), 'ukryty bot');

    // 11. Nowa wersja paczki: token klienta zostaje, działający bot się restartuje.
    put('exchange', ['index.js', 'package.json'], { wersja: '1.1.0' });
    panel.files.set(`${rec.identifier}:/config.json`, 'TOKEN-KLIENTA');
    panel.state.set(rec.identifier, 'running');
    panel.state.set(olaRec.identifier, 'offline');
    panel.power.length = 0;
    assert(outdatedBots(g, 'exchange').length === 2 && (await run('am:update', { values: ['exchange'] })).last.includes('**2**'), 'aktualizacja dwóch botów');
    assert(panel.files.get(`${rec.identifier}:/config.json`) === 'TOKEN-KLIENTA' && JSON.stringify(panel.power) === JSON.stringify([[rec.identifier, 'restart']]) && !outdatedBots(g, 'exchange').length, 'token zostaje, wyłączony bot dalej wyłączony');

    // 12. Licencja dopisana ręcznie: tylko serwer tego klienta i tylko bez licencji.
    g.hosting.servers[900] = { ...olaRec, id: 900, name: 'Stary bot', package: undefined, license: undefined, deploy: undefined };
    assert((await run('am:luser', { values: [OLA] })).modal.includes('Stary bot'), 'okienko licencji');
    const grant = (server) => run(`am:lsubmit:${OLA}`, { kind: 'modal', fields: { name: 'Bot Community' }, selects: { server: [server] } });
    assert((await grant(String(rec.id))).last.includes('nie należy'), 'cudzy serwer');
    await grant('900');
    assert(licensesOf(g, OLA).some((l) => l.name === 'Bot Community' && l.serverId === 900) && (await grant('900')).last.includes('ma już licencję'), 'licencja dopisana raz');

    // 13. Sam hosting: konto klienta, dane na DM; licencja takiego serwera przechodzi z kontem w panelu.
    dms.length = 0;
    await run('am:gen');
    await run('am:duser', { values: [JAN] });
    await run('am:dtarget', { values: ['l:nodejs'] });
    await run('am:dplan', { values: ['1m'] });
    assert((await run('am:dnext')).modal.includes('"email"'), 'zwykły hosting pyta o e-mail');
    await run('am:dsubmit', { kind: 'modal', fields: { email: 'jan@example.com', name: 'Hosting Jana' } });
    const plain = Object.values(g.hosting.servers).find((r) => r.name === 'Hosting Jana');
    const plainSrv = panel.servers.get(plain.id);
    const janUser = panel.users.find((u) => u.external_id === `discord-${JAN}`);
    assert(plainSrv.user === janUser.id && plain.userId === JAN && dms.length === 1 && dms[0][0] === JAN && dms[0][1].includes('jan@example.com'), 'hosting na koncie klienta z danymi na DM');
    assert((await run(`bt:token:${GID}:${plain.id}`)).last.includes('w jego plikach'), 'zwykły hosting: token jest w plikach klienta');
    await run(`am:lsubmit:${JAN}`, { kind: 'modal', fields: { name: 'Bot Jana' }, selects: { server: [String(plain.id)] } });
    const own = licensesOf(g, JAN).find((l) => l.serverId === plain.id);
    assert(dms.length === 1, 'dopisanie licencji bez wiadomości');
    await run(`li:to:${own.id}`, { user: JAN, values: [OLA] });
    assert((await run(`li:accept:${GID}:${own.id}`, { user: OLA, dm: true })).modal?.includes('email'), 'nowa osoba bez konta podaje e-mail');
    await run(`li:acceptsubmit:${GID}:${own.id}`, { user: OLA, dm: true, kind: 'modal', fields: { email: 'ola@example.com' } });
    assert(plainSrv.user === panel.users.find((u) => u.external_id === `discord-${OLA}`).id && !panel.subusers.length, 'zwykły hosting przechodzi na konto nowej osoby');
    // Serwer dodany przez /hosting dodaj, który stoi na koncie sklepu: nikt nie może go przejąć w panelu.
    Object.assign(plainSrv, { user: 1 });
    await run(`li:to:${own.id}`, { user: OLA, values: [JAN] });
    await run(`li:accept:${GID}:${own.id}`, { user: JAN, dm: true });
    assert(plain.userId === JAN && plainSrv.user === 1, 'serwer z konta sklepu zostaje na koncie sklepu');

    // 14. /przywroc: paczka i licencja z opisu serwera.
    const back = guild('900000000000000002');
    assert(restoredPackage('900000000000000002', srv, '55').license === license.id && back.licenses[license.id].userId === '55', 'licencja odtworzona z panelu');

    // 15. Rozmiar widoków i przyciski (limity Discorda).
    for (const [name, v] of Object.entries(packageViewsForTest(guild('emoji-skan')))) {
      let chars = 0;
      const json = JSON.stringify(v.toJSON(), (k, x) => ((chars += k === 'content' ? x.length : 0), x));
      assert(chars <= 4000 && !/[—–]/.test(json), `${name}: ${chars} znaków, bez długich myślników`);
    }

    // 16. Oferta: zakup, wszystkie funkcje ze stronami i „Co przygotować” z formularzem.
    updateGuild(GID, (gg) => Object.assign(gg.settings, { packages: {}, categoryId: 'kategoria', maxOpen: 5 }));
    const long = (n) => Array.from({ length: 9 }, (_, k) => `Funkcja ${n}.${k} ${'x'.repeat(100)}`);
    put('exchange', ['index.js'], { grupy: [1, 2, 3, 4].map((n) => ({ nazwa: `Grupa ${n}`, emoji: '🎫', lista: long(n) })), przygotuj: [{ nazwa: 'Marka', emoji: '🏷️', lista: ['nazwa `serwera`'], pola: ['Nazwa serwera'] }], banery: ['konkurs'], emotki: ['arrow: strzałka'] });
    put('prosty', ['index.js']);
    const offer = await run('pk:show', { user: JAN, values: ['exchange'] });
    const total = featurePages(packageOf(guild(GID), 'exchange')).length;
    assert(total > 1 && ['Kliknij, aby zakupić tego bota!', `Wszystkie funkcje (${total} str.)`, 'Co przygotować', 'pk:buy:exchange', 'pk:all:exchange:1', 'pk:prep:exchange'].every((t) => offer.last.includes(t)) && !/portfolio/i.test(offer.last), 'przyciski pod opisem bota');
    assert((await run('pk:buy:exchange', { user: JAN })).modal?.includes('Bot exchange'), 'zakup otwiera formularz z nazwą bota');
    const all = [];
    for (let n = 1; n <= total; n++) all.push((await run(`pk:all:exchange:${n}`, { user: JAN })).last);
    assert([1, 2, 3, 4].every((n) => long(n).every((f) => all.join('').includes(f))) && all[0].includes(`strona 1 z ${total}`) && (await run('pk:all:exchange:99', { user: JAN })).last === all.at(-1) && (await run('pk:info:exchange', { user: JAN })).last === offer.last, 'wszystkie funkcje na stronach');
    const prep = await run('pk:prep:exchange', { user: JAN });
    const sheet = prep.payload.files[0];
    const sheetText = String(sheet.attachment);
    assert(sheet.name === 'formularz-exchange.txt' && prep.last.includes('attachment://formularz-exchange.txt') && prep.payload.flags === V2_EPHEMERAL && ['Nazwa serwera:', '[ ] konkurs', '[ ] arrow: strzałka', '- nazwa serwera\n', 'Nie wpisuj tu tokenów'].every((t) => sheetText.includes(t)), 'co przygotować: lista i formularz w pliku');
    const simple = (await run('pk:show', { user: JAN, values: ['prosty'] })).last;
    // Rodzaje: jeden wpis na panelu, wybór rodzaju, powrót, skok do modułu.
    put('sklepa', ['index.js'], { rodzina: 'shop', rodzaj: 'Mc', cena: '50 zł', dawneNazwy: ['Stary Sklep'], grupy: [1, 2, 3, 4].map((n) => ({ nazwa: `Grupa ${n}`, emoji: '🎫', skrot: [`Skrót ${n}`], lista: long(n) })) });
    writeFileSync(join(tmp, 'sklepb.json'), JSON.stringify({ nazwa: 'Bot sklepb', opis: 'Opis b', rodzina: 'shop', rodzaj: 'Nitro', cena: '60 zł', naZamowienie: true, funkcje: ['Katalog'], przygotuj: [{ nazwa: 'Marka', lista: ['nazwa'], pola: ['Nazwa'] }] }));
    const offerPanel = J(botsPanel(guild(GID), null));
    assert(offerPanel.includes('od 50 zł') && offerPanel.includes('Mc / Nitro') && offerPanel.includes('"value":"f:shop"') && !offerPanel.includes('"value":"sklepa"'), 'jeden wpis na panelu dla dwóch rodzajów');
    const kinds = (await run('pk:show', { user: JAN, values: ['f:shop'] })).last;
    assert(['pk:kind', 'Bot sklepa', 'Bot sklepb', 'na zamówienie', 'Opis b'].every((t) => kinds.includes(t)) && (await run('pk:kinds:shop', { user: JAN })).last === kinds, 'wybór rodzaju');
    const kindView = (await run('pk:kind', { user: JAN, values: ['sklepa'] })).last;
    assert(['pk:kinds:shop', '`Skrót 1`', '50 zł', 'pk:buy:sklepa'].every((t) => kindView.includes(t)) && !(await run('pk:info:exchange', { user: JAN })).last.includes('pk:kinds:'), 'opis rodzaju z powrotem do wyboru');
    const jump = (await run('pk:mod:sklepa', { user: JAN, values: ['3'] })).last;
    assert(jump.includes('Grupa 4') && jump.includes('Chcesz coś jeszcze?') && jump.includes('pk:mod:sklepa') && !(await run('pk:mod:sklepa', { user: JAN, values: ['0'] })).last.includes('Chcesz coś jeszcze?'), 'skok do modułu');
    updateGuild(GID, (gg) => (gg.settings.packages = { sklepb: { hidden: true } }));
    assert(J(botsPanel(guild(GID), null)).includes('"value":"sklepa"') && (await run('pk:kinds:shop', { user: JAN })).last.includes('nie ma już w ofercie') && !(await run('pk:info:sklepa', { user: JAN })).last.includes('pk:kinds:'), 'jeden widoczny rodzaj = zwykły wpis');
    updateGuild(GID, (gg) => (gg.settings.packages = {}));
    assert(ticketPackage(guild(GID), { type: 'bot', form: { desc: 'Bot sklepb (60 zł)' } }).id === 'sklepb' && !draftTargets(guild(GID)).some((t) => t.id === 'p:sklepb') && !J(filesView(guild(GID))).includes('Bot sklepb'), 'bot na zamówienie: lista tak, generator i pliki nie');
    assert(!simple.includes('pk:all:') && !simple.includes('pk:prep:') && (await run('pk:prep:prosty', { user: JAN })).last.includes('na tickecie') && (await run('pk:prep:brak', { user: JAN })).last.includes('nie ma już w ofercie'), 'paczka bez list i nieistniejąca');
    updateGuild(GID, (gg) => (gg.tickets.zakup = { channelId: 'zakup', guildId: GID, type: 'bot', userId: JAN, openedAt: Date.now(), form: { desc: 'Bot exchange (50 zł)\nCo jeszcze dodać: nic' } }));
    const card = J(ticketMessage(guild(GID).tickets.zakup, { displayAvatarURL: () => 'https://x.pl/a.png' }));
    const byStaff = await run('pk:prept', { channelId: 'zakup' });
    const byClient = await run('pk:prept', { user: JAN, channelId: 'zakup' });
    assert(card.includes('pk:prept') && byStaff.payload.flags === V2 && byStaff.payload.allowedMentions.users[0] === JAN && byStaff.last.includes(`<@${JAN}>`) && byStaff.payload.files[0].name === 'formularz-exchange.txt' && byClient.payload.flags === V2_EPHEMERAL && !byClient.payload.allowedMentions.users.length, 'przycisk w tickecie: administracja publicznie, klient u siebie');
    assert((await run('pk:prept', { user: JAN, channelId: 'inny' })).last.includes('tylko w tickecie') && ticketPackage(guild(GID), { type: 'bot', form: { desc: 'własny pomysł' } }).id === 'custom' && !ticketPackage(guild(GID), { type: 'pytanie', form: {} }), 'dobór listy do ticketu');

    // 16b. Grafiki z Discorda: nazwy, .zip, zmniejszanie, stare pliki, profil bota, blokady.
    put('exchange', ['index.js'], { banery: ['konkurs', 'legit-check'], emotki: ['arrow: strzałka', 'ltc: metoda', 'moneyRain: boost', 'blik'] });
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(60)]);
    const gif = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(300 * 1024)]);
    const up = (name, data) => (cdn.set(`https://cdn.discordapp.com/x/${name}`, data), { name, size: data.length, url: `https://cdn.discordapp.com/x/${name}` });
    const gfxRec = Object.assign(guild(GID).hosting.servers, { 990: { id: 990, identifier: 'gfx1', name: 'Bot z grafiką', userId: JAN, lang: 'nodejs', package: 'exchange', deploy: { status: 'done' }, expiresAt: Date.now() + DAY, suspended: false } })[990];
    const gfxId = `bt:gfxsubmit:${GID}:990`;
    const filesOf = () => [...panel.files.keys()].filter((k) => k.startsWith('gfx1:/')).map((k) => k.slice(6)).sort();
    assert(crc32(Buffer.from('123456789')) === 0xcbf43926 && readZipImages(makeZip([['a/ż.png', png]]))[0][0] === 'a/ż.png', 'własny ZIP');
    assert((await run(`bt:view:${GID}:990`, { user: ADMIN })).last.includes(`bt:gfx:${GID}:990`) && !(await run(`bt:view:${GID}:990`, { user: JAN })).last.includes('bt:gfx:') && (await run(`bt:gfx:${GID}:990`, { user: JAN })).last.includes('administracja') && (await run(gfxId, { user: JAN, kind: 'modal', uploads: [up('blik.png', png)] })).last.includes('administracja') && (await run(`bt:gfx:${GID}:990`)).modal.includes('"custom_id":"files"'), 'grafiki tylko dla administratora');
    panel.state.set('gfx1', 'running');
    panel.files.set('gfx1:/emotki/arrow.gif', gif);
    panel.files.set('gfx1:/banery/baner-konkurs (1).jpg', png);
    panel.files.set('gfx1:/config.json', JSON.stringify({ token: tokenA }));
    const pack = makeZip([['Grafiki/Emotki/Strzałka.png', png], ['Grafiki/Emotki/Litecoin (1).PNG', png], ['Grafiki/banery/Baner Konkurs.png', png], ['Grafiki/moneyrain.gif', gif], ['Grafiki/nieznane.png', png], ['__MACOSX/._arrow.png', png], ['czytaj.txt', png], ['Awatar.png', png], ['Grafiki/blik.png', Buffer.from('to nie obrazek, tylko tekst')]]);
    const powers = panel.power.length;
    const sent = await run(gfxId, { kind: 'modal', uploads: [up('grafiki.zip', pack)] });
    assert(filesOf().join() === 'banery/konkurs.png,config.json,emotki/arrow.png,emotki/ltc.png', `pliki po wgraniu: ${filesOf()}`);
    assert(['**2/4**', '**1/2**', '`moneyrain.gif`', '`nieznane.png`', '`blik.png`', '**awatar**', 'attachment://brakuje-exchange.txt'].every((t) => sent.last.includes(t)) && String(sent.payload.files[0].attachment).includes('[ ] moneyRain') && !sent.last.includes(tokenA), `wynik: ${sent.last}`);
    assert(panel.profile.avatar.startsWith('data:image/png;base64,') && !('banner' in panel.profile) && panel.power.length === powers + 1 && panel.power.at(-1).join() === 'gfx1,restart', 'awatar i restart');
    const phone = await run(gfxId, { kind: 'modal', fields: { names: 'blik, legit-check' }, uploads: [up('IMG_1.png', png), up('IMG_2.jpg', png)] });
    assert(filesOf().includes('emotki/blik.png') && filesOf().includes('banery/legit-check.png') && phone.last.includes('**3/4**') && phone.last.includes('**2/2**'), 'nazwy podane po kolei');
    const lib = await loadCanvas();
    if (lib) {
      const canvas = lib.createCanvas(700, 700);
      const px = canvas.getContext('2d');
      const noise = px.createImageData(700, 700);
      noise.data.set(randomBytes(noise.data.length)); // szum się nie kompresuje, więc plik jest duży
      px.putImageData(noise, 0, 0);
      const big = await canvas.encode('png');
      const small = await fitImage(big, 'png', 'emote');
      assert(big.length > gfxLimits.emote && small.resized && small.data.length <= gfxLimits.emote && imageType(small.data) === 'png', 'za duża emotka zmniejszona');
    }
    const locked = Buffer.from(makeZip([['arrow.png', png]]));
    locked.writeUInt16LE(1, locked.indexOf(Buffer.from([0x50, 0x4b, 1, 2])) + 8);
    const liar = Buffer.from(makeZip([['arrow.png', png]]));
    liar.writeUInt32LE(gfxLimits.unpacked + 1, liar.indexOf(Buffer.from([0x50, 0x4b, 1, 2])) + 24);
    for (const [data, words] of [[locked, 'hasło'], [liar, 'Za dużo'], [Buffer.from('PK\x03\x04 uszkodzony'), 'Nie mogę otworzyć']]) assert((await run(gfxId, { kind: 'modal', uploads: [up('zly.zip', data)] })).last.includes(words), `zły .zip: ${words}`);
    assert((await run(gfxId, { kind: 'modal', uploads: [{ name: 'a.png', size: 1, url: 'https://example.com/a.png' }] })).last.includes('nie ma w Discordzie'), 'pliki tylko z Discorda');
    const none = (await run(gfxId, { kind: 'modal', uploads: [up('cos.png', png)] })).last;
    assert(none.includes('NIC NIE WGRANO') && !gfxBusy.size, `nieznany plik niczego nie zmienia: ${none} ${gfxBusy.size}`);
    panel.failWrite = 1;
    const viaNode = panel.nodeUploads;
    await run(gfxId, { kind: 'modal', uploads: [up('blik.png', png)] });
    assert(panel.nodeUploads === viaNode + 1, 'zapasowa droga przez węzeł');
    delete guild(GID).hosting.servers[gfxRec.id];

    // 17. Prawdziwe pliki paczek: treść po podmianie emoji mieści się w limitach Discorda.
    packagesDir = saved.dir;
    for (const [name, v] of Object.entries(packageViewsForTest(guild('emoji-skan'))).filter(([n]) => /^(paczka|funkcje|przygotuj) /.test(n))) {
      let chars = 0;
      let parts = 0;
      JSON.stringify(swapToFit({ components: [JSON.parse(J(v))] }), (k, val) => ((chars += k === 'content' ? val.length : 0), (parts += val && typeof val === 'object' && typeof val.type === 'number' ? 1 : 0), val));
      assert(chars <= 4000 && parts <= 40 && !/[—–]|undefined/.test(J(v)), `${name}: ${chars} znaków, ${parts} elementów`);
    }
    for (const p of packagesOf(guild(GID))) if (!p.customOnly && !(p.groups.length && p.prepare.length && (p.onOrder || (p.banners.length && p.emotes.length)) && p.groups.every((s) => s.tags.length) && p.features.every((f) => f.length < 120))) throw new Error(`Test paczek: ${p.id}.json bez pełnej listy funkcji, rzeczy do przygotowania albo nazw plików`);
    packagesDir = tmp;
  } finally {
    console.error = errorLog;
    console.warn = warnLog;
    console.log = plainLog;
    hostingConfig = saved.config;
    httpFetch = saved.fetch;
    hostingDelay = saved.delay;
    packagesDir = saved.dir;
    rmSync(tmp, { recursive: true, force: true });
    for (const m of [adminDrafts, powerAt, codeAttempts, deploying]) m.clear();
    eggCache.clear();
    for (const id of [GID, '900000000000000002', 'emoji-skan']) delete store.guilds[id];
  }
  console.log('✅ Test paczek: generowanie, pliki, sterowanie, vouchery, licencje, klucz, sprzedaż, aktualizacje OK');
}

/** Wszystkie widoki paczek, panelu klienta i panelu admina (rozmiar i emoji sprawdzają testy). */
function packageViewsForTest(g) {
  const now = Date.now();
  const rec = { id: 7, identifier: 'abcd1234', name: 'Exchange Janka', userId: '2', lang: 'nodejs', package: 'exchange', license: 'TB-AAAA-BBBB', deploy: { status: 'done', version: '0' }, expiresAt: now + 5 * DAY, suspended: false };
  const license = { id: 'TB-AAAA-BBBB', userId: '2', package: 'exchange', name: 'Bot Exchange', serverId: 7, createdAt: now, pending: { to: '3', until: now + DAY } };
  g.hosting.servers[7] = rec;
  g.hosting.servers[8] = { ...rec, id: 8, name: 'Zepsuty', deploy: { status: 'error', error: 'HTTP 500' } };
  g.licenses[license.id] = license;
  g.sales.s1 = { userId: '2', product: 'Bot pod exch', price: 50, at: now };
  g.vouchers.KOD12 = { code: 'KOD12', days: 7, max: 1, usedBy: [], at: now, until: now + DAY };
  const views = {
    statystyki: clientStatsView(g, '2'), 'statystyki puste': clientStatsView(g, '9'), historia: clientHistoryView(g, '2'), topka: clientTopView(g, '2'),
    'lista botów': botListView('emoji-skan', [rec, { ...rec, id: 8, suspended: true }]), 'brak botów': noBotsView(),
    'licencje puste': licensesView('emoji-skan', '9'), licencje: licensesView('emoji-skan', '2'), 'przeniesienie licencji': licenseTransferView(license), 'oferta licencji': licenseOfferView('emoji-skan', license, '2'),
    'klucz brak': moveKeyView(g, '2'), 'klucz jest': moveKeyView({ ...g, moveKeys: { 2: { hash: 'x', at: now } } }, '2'),
    'generator pusty': draftView(g, { userId: null, target: null, plan: null }), generator: draftView(g, { userId: '2', target: 'l:nodejs', plan: '1m' }),
    ceny: pricesView(g), vouchery: vouchersView(g), sprzedaż: salesView(g), pliki: filesView(g),
    'form voucher': voucherModal([rec]), 'dopisanie licencji': licenseGrantView(), 'form dopisania': licenseGrantModal(g, '2'), 'form nowy voucher': voucherNewModal(), 'form generator': draftModal('p:exchange'), 'form generator hosting': draftModal('l:nodejs'), 'form token': tokenModal('1', rec), 'form grafiki': graphicsModal('1', rec),
    'wynik grafik': graphicsResult(rec, { ready: new Map(['a', 'b'].map((n) => [n, { kind: 'emote', name: n }])), unknown: Array(40).fill('x'.repeat(80)), tooBig: Array(20).fill('y'.repeat(80)), broken: Array(20).fill('z'.repeat(80)), resized: Array(30).fill('r'.repeat(60)), repeated: Array(30).fill('q'.repeat(60)) }, { emote: { total: 84, missing: ['blik'] }, banner: { total: 29, missing: [] } }, ['Bot się restartuje.']).components[0], 'lista serwerów admina': adminServersView('emoji-skan'), 'form licencja': acceptModal('1', 'TB-AAAA-BBBB'),
  };
  for (const e of offerEntries(g)) if (e.items) views[`rodzaje ${e.id}`] = familyView(e);
  for (const p of packagesOf(g)) {
    views[`paczka ${p.id}`] = packageView(p, Boolean(p.family));
    featurePages(p).forEach((_, n) => (views[`funkcje ${p.id} ${n + 1}`] = packageFeaturesView(p, n + 1)));
    if (p.prepare?.length) views[`przygotuj ${p.id}`] = packagePrepare(p, '2').components[0];
  }
  for (const state of [null, { state: 'running', memory: 90, uptime: 60_000 }, { state: 'offline', memory: 0, uptime: 0 }]) views[`sterowanie ${state?.state}`] = botControlView('emoji-skan', rec, state, 'Notatka');
  views['sterowanie admin'] = botControlView('emoji-skan', rec, null, null, true);
  views['sterowanie blokada'] = botControlView('emoji-skan', { ...rec, suspended: true }, null);
  return views;
}

function emojiCoverageTest() {
  const savedConfig = hostingConfig;
  const savedVerify = verifyConfig;
  hostingConfig = { ...hostingConfig, panelUrl: 'https://panel.test' };
  verifyConfig = { adres: 'https://weryfikacja.test' };
  const g = guild('emoji-skan');
  g.reviews.push({ number: 1, userId: '1', product: 'bot', content: 'ok', ratings: { quality: 5, time: 4, service: 5 }, at: Date.now() });
  const user = { id: '1', tag: 'u#1', username: 'u', displayAvatarURL: () => null, toString: () => '<@1>' };
  const views = {};
  for (const [k, f] of Object.entries(panelBuilders)) views[`panel ${k}`] = f(g, null);
  views['karta opinii'] = reviewCard(g.reviews[0], user);
  for (const [n, v] of hostingViewsForTest().entries()) views[`hosting ${n}`] = v;
  views['powiadomienie DM'] = summonView('1', '2', 'klient', '🎫 Ticket', 'tekst');
  Object.assign(views, packageViewsForTest(g));
  const member = { name: 'Jan', at: 2, first: 1, ip: 'a', country: 'PL', net: 'Orange', vpn: true, note: 'x', dead: false };
  const vf = { id: 'abc123', ownerId: '1', home: 'emoji-skan', kind: 'own', appId: '1', name: 'Bot', guildId: '1', guildName: 'Serwer', roleId: '1', roleName: 'Rola', backupGuildId: '2', backupName: 'Zapas', autoAdd: true, createdAt: 1, design: { title: 'T', text: 'O', color: '#00b0f4', logo: 'png', banner: null }, rules: { vpn: true, alts: false, minAge: 7, redirect: null }, blacklist: { users: { 175928847299117063: { at: 1 } }, ips: { abcdefgh: { at: 1, userId: '1' } }, countries: ['DE'], networks: ['Nord'] }, logs: { channelId: '1', webhook: null }, members: { 175928847299117063: member, 175928847299117064: { ...member, dead: true } }, events: Object.keys(eventWords).map((type) => ({ type, at: 1, userId: '1' })), daily: {} };
  for (const [k, v] of Object.entries(verifyViewsForTest(vf))) views[`weryfikacja ${k}`] = v;
  views['weryfikacja admin'] = verifyAdminView('emoji-skan');
  views['formularz opinii'] = reviewModal('1');
  for (const type of Object.keys(ticketTypes)) views[`formularz ${type}`] = ticketModal(type);
  views['formularz zrealizowane'] = doneModal();
  views['formularz niezrealizowane'] = notDoneModal();
  views['formularz zamknięcia'] = closeReasonModal();
  views['formularz inna płatność'] = otherPaymentModal('bot');
  // Tylko miejsca, w których Discord pokazuje własne emoji (treść, przyciski, opcje menu) - tytuły formularzy, etykiety i podpowiedzi zostają.
  const shown = new Set(['content', 'name']);
  Object.keys(botEmotes).forEach((name, n) => useBotEmote(name, `9${String(n).padStart(17, '0')}`));
  const left = [];
  const oldMarks = [];
  const tooLong = [];
  const walk = (node, name, key = '') => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n, name, key));
    if (!node || typeof node !== 'object') {
      if (typeof node !== 'string' || !shown.has(key)) return;
      const text = node.replace(/```[\s\S]*?```|`[^`\n]*`/g, '');
      for (const [e] of text.matchAll(/\p{Extended_Pictographic}/gu)) left.push(`${name}: ${e}`);
      if (text.includes('»')) oldMarks.push(name);
      return;
    }
    for (const [k, v] of Object.entries(node)) walk(v, name, node.type === 2 && k === 'label' ? 'label' : k);
  };
  for (const [name, view] of Object.entries(views)) {
    const json = typeof view.toJSON === 'function' ? view.toJSON() : view;
    // Formularze idą do Discorda jako odpowiedź { type: 9, data }.
    const sent = swapEmojiPayload(json.title !== undefined && json.custom_id ? { type: 9, data: json } : json);
    walk(sent, name);
    if (!fitsDiscord(shortEmojiNames({ components: [sent] }))) tooLong.push(`${name} (${textSize({ components: [sent] })})`);
  }
  for (const key of Object.values(botEmotes).flat()) delete swapLookup[key.replace(/️/g, '')];
  appEmoteIds.clear();
  delete store.guilds['emoji-skan'];
  hostingConfig = savedConfig;
  verifyConfig = savedVerify;
  if (left.length) throw new Error(`Zwykłe emoji zamiast własnych: ${[...new Set(left)].join(', ')}`);
  if (oldMarks.length) throw new Error(`Został znacznik „»”: ${[...new Set(oldMarks)].join(', ')}`);
  if (tooLong.length) throw new Error(`Z własnymi emoji za długie dla Discorda: ${tooLong.join(', ')}`);
  const rev = JSON.stringify(swapEmojiPayload({ type: 9, data: reviewModal('1').toJSON() }));
  if (!rev.includes('"name":"gwiazda"') || !rev.includes(`"id":"${customIdOf(emojiSwap['💻'] ?? '')}"`)) throw new Error('Formularz opinii bez własnych emoji');
  console.log(`✅ Test emoji: ${Object.keys(views).length} paneli, widoków i formularzy z własnymi emoji OK`);
}

async function botEmotesTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Emotki bota: ${msg}`);
  };
  const names = Object.keys(botEmotes);
  // Każda emotka ma plik w emotki/, który Discord przyjmie, i żadne emoji nie jest na dwóch listach.
  const noFile = names.filter((n) => !emoteFile(n));
  assert(!noFile.length, `brak plików: ${noFile.join(', ')}`);
  assert(names.every((n) => /^\w{2,32}$/.test(n) && readFileSync(emoteFile(n)).length <= 256 * 1024), 'nazwa i rozmiar do 256 KB');
  const all = [...Object.keys(emojiSwap), ...Object.values(botEmotes).flat()];
  assert(new Set(all).size === all.length, 'emoji na dwóch listach');
  // Aplikacja ma już „plus”, Discord odrzuca „dom”, reszta jest wgrywana.
  const sent = [];
  let broken = true;
  const list = new Map([['100', { id: '100', name: 'plus' }], ['101', { id: '101', name: 'moja' }]]);
  const manager = {
    fetch: async () => new Map(list),
    create: async ({ attachment, name }) => {
      if (broken && name === 'dom') throw new Error('Invalid Form Body\nimage: za dużo');
      assert(Buffer.isBuffer(attachment) && attachment.length > 500, `obrazek ${name}`);
      sent.push(name);
      const e = { id: String(200 + sent.length), name, animated: name === 'swiat' };
      list.set(e.id, e);
      return e;
    },
  };
  const edits = [];
  const message = { edit: async (payload) => edits.push(payload) };
  const channel = { guild: { iconURL: () => null }, messages: { fetch: async () => message } };
  const client = { application: { emojis: manager }, emojis: { cache: new Map([['1562879541993672764', {}]]) }, guilds: { cache: new Map([['emotki-test', { id: 'emotki-test' }]]) }, channels: { fetch: async () => channel }, user: { displayAvatarURL: () => null } };
  guild('emotki-test').panels = { regulamin: { channelId: '1', messageId: '2' }, tickety: { channelId: '1', messageId: '3' } };
  const quiet = [console.log, console.warn];
  const lines = [];
  console.log = console.warn = (...a) => lines.push(a.join(' '));
  const timer = globalThis.setTimeout;
  const waits = [];
  globalThis.setTimeout = (fn, ms) => (waits.push([fn, ms]), { unref() {} });
  try {
    assert(swapEmojiText('➕ nowy') === '➕ nowy', 'przed wgraniem zwykłe emoji');
    const first = await startBotEmotes(client);
    assert(first.added.length === names.length - 2 && first.failed.length === 1 && !sent.includes('plus') && !sent.includes('dom'), 'wgrane tylko brakujące');
    assert(swapEmojiText('➕ 🏠 🌍 ↩️ 🏳️ 🏳️‍🌈') === `<:plus:100> 🏠 <a:swiat:${[...list.values()].find((e) => e.name === 'swiat').id}> <:strzalkawlewo:${[...list.values()].find((e) => e.name === 'strzalkawlewo').id}> <:flaga:${[...list.values()].find((e) => e.name === 'flaga').id}> 🏳️‍🌈`, 'podłączone emotki, bez psucia złożonych emoji');
    assert(availableEmojiIds.has('100') && availableEmojiIds.has('101') && availableEmojiIds.has('1562879541993672764') && edits.length === 2, 'dostępne emotki i odświeżone panele');
    refreshEmojiIds(client);
    assert(availableEmojiIds.has('100'), 'zmiana emoji na serwerze nie gubi emotek bota');
    assert(waits.length === 1 && waits[0][1] === 600_000 && lines.some((l) => l.includes('dom (image: za dużo)')), 'ponowienie za 10 minut');
    broken = false;
    await waits[0][0]();
    assert(swapEmojiText('🏠').startsWith('<:dom:') && edits.length === 4 && lines.at(-1).includes(`wszystkie ${names.length} działają (wgrane teraz: 1)`), 'druga próba');
    const count = sent.length;
    await startBotEmotes(client);
    assert(sent.length === count && edits.length === 4 && waits.length === 1, 'kolejny start niczego nie wgrywa');
    list.clear();
    const none = await syncBotEmotes(client, join(emoteDir, 'nie-ma'));
    assert(none.missing.length === names.length && !none.added.length, 'brak folderu zgłoszony');
    // Długa wiadomość: najpierw krótsze kody, potem zwykły tekst. Limit Discorda nigdy nie jest przekroczony.
    const long = (n) => ({ data: { components: [{ type: 17, components: [{ type: 10, content: Array.from({ length: n }, () => point('x'.repeat(20))).join('\n') }] }] } });
    const size = (n) => textSize(swapToFit(long(n)));
    assert(size(10) === textSize(swapEmojiPayload(long(10))) && size(70) <= 4000 && JSON.stringify(swapToFit(long(70))).includes('<:tb:1562879541993672764> x'), 'skrócone kody w długiej wiadomości');
    assert(textSize(long(140)) <= 4000 && JSON.stringify(swapToFit(long(140))).includes('» × x'), 'bardzo długa wiadomość bez własnych emoji');
    assert(swapToFit({ content: `${point('a\n').repeat(60)}` }).content.includes('<:tb:') && swapToFit({ content: point('a') }).content.startsWith(rowMark), 'limit zwykłej wiadomości');
  } finally {
    [console.log, console.warn] = quiet;
    globalThis.setTimeout = timer;
    delete store.guilds['emotki-test'];
    for (const key of Object.values(botEmotes).flat()) delete swapLookup[key.replace(/️/g, '')];
    appEmoteIds.clear();
    availableEmojiIds = new Set();
  }
  console.log(`✅ Test emotek bota: ${names.length} plików, wgrywanie, ponowienie, znacznik linii i limit znaków OK`);
}

async function nameStyleTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Wygląd nicku: ${msg}`);
  };
  assert(parseColor('#00A8FC') === 43260 && parseColor('5865f2') === 5793266 && parseColor('zly') === null, 'kolory HEX');
  assert(hexColor(43260) === '#00A8FC', 'kolor do HEX');
  const style = { font_id: 1, effect_id: 2, colors: [43260, 5793266] };
  // Discord zapisuje styl na profilu serwerowym (członek bota), osobno dla każdego serwera.
  const saved = {};
  const calls = [];
  const accepting = {
    patch: async (route, { body }) => {
      calls.push(route);
      const g = /guilds\/(\d+)/.exec(route)?.[1];
      if (body.display_name_styles !== undefined && route.includes('/members/')) saved[g] = body.display_name_styles;
      return { user: { id: 'bot' } };
    },
    get: async (route) => (route.includes('/members/') ? { user: { id: 'bot', display_name_styles: saved[/guilds\/(\d+)/.exec(route)[1]] ?? null } } : { id: 'bot' }),
  };
  const res1 = await setBotNameStyle(accepting, style, ['111', '222']);
  assert(res1.ok && res1.results.every((r) => r.ok) && calls.length === 2 && calls.every((r) => /\/members\/(@|%40)me$/.test(r)), 'zapis na każdym serwerze');
  const ignoring = { patch: async () => ({}), get: async () => ({ id: 'bot' }) };
  const res = await setBotNameStyle(ignoring, style, ['111']);
  assert(!res.ok && /nie widzi/.test(res.note) && res.log.length > 0, 'zignorowany zapis = uczciwy komunikat, nie fałszywy sukces');
  const failing = { patch: async () => { throw Object.assign(new Error('Invalid Form Body'), { code: 50035 }); }, get: async () => ({ id: 'bot' }) };
  assert(!(await setBotNameStyle(failing, style, ['111'])).ok, 'odrzucony zapis');
  const json = JSON.stringify(commands.get('wyglad-nicku').data.toJSON());
  assert(json.includes('"gradient"') && json.includes('"off"'), 'komenda');
  console.log('✅ Test wyglądu nicku: zapis, sprawdzenie odczytem, kolory HEX OK');
}


async function restoreTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test /przywroc nie przeszedł: ${msg}`);
  };
  const GID = 'restore-guild';
  const savedConfig = hostingConfig;
  const savedFetch = httpFetch;
  const log = console.log;
  delete store.guilds[GID];
  try {
    // Serwer jak u Wojtka: nazwy z licznikami, inna kreska, dodatkowe kanały i zmieniona nazwa jednego kanału.
    let seq = 0;
    const history = {};
    const channels = new Map();
    const mk = (name, type, extra = {}) => {
      const ch = { id: `ch${++seq}`, name, type, isTextBased: () => type === ChannelType.GuildText, ...extra };
      if (type === ChannelType.GuildText) ch.messages = { fetch: async (q) => (typeof q === 'string' ? Promise.reject(new Error('Unknown Message')) : q.before ? new Map() : new Map((history[ch.id] ?? []).map((m) => [m.id, m]))) };
      channels.set(ch.id, ch);
      return ch;
    };
    const ids = {};
    for (const cat of serverLayout.categories) {
      ids[cat.name] = mk(serverLayout.categoryName(cat.emoji, cat.name), ChannelType.GuildCategory).id;
      for (const ch of cat.channels) {
        if (ch.name === 'boosty') continue; // brak kanału → na liście „nie znalazłem”
        const name = ch.counter ? counterNames[ch.counter].replace('{n}', '13') : `${ch.emoji} | ${ch.name}`;
        ids[ch.name ?? ch.counter] = mk(name, ch.mode === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText).id;
      }
    }
    const staffOw = { id: 'r-administracja', type: OverwriteType.Role, allow: { has: (p) => p === PermissionFlagsBits.ManageMessages } };
    const ticketCh = mk('kowalski', ChannelType.GuildText, { topic: '💻 Bot discord • kowalski (123456789012345678)', createdTimestamp: 5000, permissionOverwrites: { cache: new Map([['r-administracja', staffOw]]) } });
    mk('inny-kanal', ChannelType.GuildText, { topic: 'Zwykły opis (2024)' });
    const roles = new Map(['👑 Administracja', '🛡️ Admin', '💎 Klient', '✅ Zweryfikowany'].map((name) => [`r-${plainName(name)}`, { id: `r-${plainName(name)}`, name }]));

    // Logi hostingu dokładnie w takiej postaci, w jakiej są na Discordzie (po podmianie emoji).
    const onDiscord = (container) => swapEmojiPayload([container.toJSON()]);
    const rec = (id, days, extra = {}) => ({ id, name: `Bot: sklep ${id}`, userId: `10000000000000000${id}`, lang: 'python', expiresAt: Math.floor((Date.now() + days * DAY) / 1000) * 1000, ...extra });
    const logMsg = (id, at, content) => ({ id, author: { id: 'bot' }, createdTimestamp: at, components: onDiscord(notice(content)) });
    const extended = rec(1, 40);
    history[ids['logi-hosting']] = [
      logMsg('h3', 3000, [`### 🔁 ${x} Hosting przedłużony (+31 dni)`, recLine(extended), row('Płatność', 'LTC')].join('\n')),
      logMsg('h1', 1000, [`### 🆕 ${x} Nowy hosting`, recLine(rec(1, 9)), row('Pakiet', '1 miesiąc - 5 zł')].join('\n')),
      logMsg('h2', 2000, [`### ⛔ ${x} Hosting zablokowany (koniec okresu)`, recLine(rec(2, -2, { lang: 'nodejs' }))].join('\n')),
      logMsg('h4', 1500, `### 🗑️ ${x} Serwer usunięty\n${recLine(rec(9, 1))}`),
      { id: 'obcy', author: { id: 'ktos' }, createdTimestamp: 9000, components: onDiscord(notice(recLine(rec(1, 999)))) },
    ];
    const reviewer = { id: '123456789012345678', tag: 'k', username: 'k', displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' };
    history[ids.reviews] = [{ id: 'op1', author: { id: 'bot' }, createdTimestamp: 1, components: onDiscord(reviewCard({ userId: reviewer.id, product: 'bot', content: 'Super', ratings: { quality: 3, time: 5, service: 4 }, at: 1 }, reviewer)) }];
    history[ids.legitCheck] = [{ id: 'v1', author: { id: 'u' }, content: '+rep <@1> Bot 5.00 PLN BLIK' }, { id: 'v2', author: { id: 'u' }, content: '+rep <@1> Bot' }];
    history[ids.tickety] = [{ id: 'p1', author: { id: 'bot' }, createdTimestamp: 1, components: onDiscord(ticketsPanel(guild('restore-tmp'), null)) }];

    hostingConfig = { panelUrl: 'https://panel.test', apiKey: 'ptla_test' };
    const server = (id, extra = {}) => ({ attributes: { id, identifier: `id${id}`, name: `Bot: sklep ${id}`, user: 70 + id, suspended: id === 2, external_id: `tb-${id}`, created_at: '2026-11-20T10:00:00+00:00', relationships: { user: { attributes: { external_id: null } } }, ...extra } });
    httpFetch = async (url) => {
      const page = new URL(url).searchParams.get('page');
      assert(url.startsWith('https://panel.test/api/application/servers?'), `tylko odczyt listy serwerów (${url})`);
      const data = page === '1' ? [server(1), server(2)] : [server(3, { external_id: null, relationships: { user: { attributes: { external_id: 'discord-555' } } } }), server(4, { external_id: null, name: 'Bot właściciela' })];
      return { ok: true, status: 200, text: async () => JSON.stringify({ data, meta: { pagination: { total_pages: 2 } } }) };
    };
    const discordGuild = { id: GID, name: 'TanieBoty', channels: { fetch: async () => channels }, roles: { fetch: async () => roles, cache: roles } };
    const client = { user: { id: 'bot' }, guilds: { cache: new Map() }, users: { fetch: async () => null }, channels: { fetch: async (id) => channels.get(id) ?? null } };
    console.log = () => {};
    const res = await restoreDatabase(client, discordGuild);
    const again = await restoreDatabase(client, discordGuild);
    console.log = log;

    const g = guild(GID);
    const st = g.settings;
    assert(st.welcomeChannelId === ids.witamy && st.invitesChannelId === ids.zaproszenia && st.lcChannelId === ids.legitCheck && st.reviewChannelId === ids.reviews && st.purchaseLogChannelId === ids['logi-zakupy'], 'kanały po nazwach');
    assert(st.ticketCategories.hosting === ids['ZAMÓWIENIA HOSTINGU'] && st.ticketLogs.partner === ids['logi-współpraca'] && st.categoryId === ids['ZAMÓWIENIA BOTÓW'] && st.logChannelId === ids['logi-boty'], 'kategorie i logi ticketów');
    assert(Object.keys(serverLogTypes).every((k) => st.serverLogs[k]), 'logi serwera');
    assert(!st.boostChannelId && res.settings.missing.join() === 'boosty', `brakujący kanał zgłoszony (${res.settings.missing})`);
    assert(st.staffRoleId === 'r-administracja' && st.clientRoleId === 'r-klient' && st.rulesRoleId === 'r-zweryfikowany', 'role (obsługa po uprawnieniach w tickecie)');
    const t = g.tickets[ticketCh.id];
    assert(Object.keys(g.tickets).length === 1 && t.type === 'bot' && t.userId === '123456789012345678' && t.openedAt === 5000 && !t.closedAt, 'otwarty ticket z opisu kanału');
    assert(g.panels.tickety?.messageId === 'p1', 'panele');
    assert(g.reviews.length === 1 && g.reviews[0].ratings.quality === 3 && g.reviews[0].ratings.service === 4 && g.stats.done === 2, `opinie z własnymi gwiazdkami i legit checki (${JSON.stringify(g.reviews[0]?.ratings)})`);
    const s1 = g.hosting.servers[1];
    assert(s1.expiresAt === extended.expiresAt && s1.userId === '100000000000000001' && s1.lang === 'python' && s1.identifier === 'id1' && s1.pteroUserId === 71 && !s1.suspended, 'termin z najnowszego wpisu bota');
    assert(g.hosting.servers[2].suspended && g.hosting.servers[2].lang === 'nodejs' && !g.hosting.servers[9], 'zablokowany zostaje zablokowany, usunięty nie wraca');
    assert(res.hosting.unknown.length === 1 && res.hosting.unknown[0].id === 3 && res.hosting.unknown[0].userId === '555', 'serwer klienta bez terminu na liście, bot właściciela pominięty');
    assert(!again.settings.found.length && !again.settings.tickets.length && !again.hosting.restored.length && g.reviews.length === 1, 'drugi raz nic nie zmienia');
    const view = JSON.stringify(restoreView(res).toJSON());
    assert(view.includes('/hosting dodaj') && view.includes('boosty') && !/[\u2013\u2014]/.test(view), 'podsumowanie');
    console.log('✅ Test /przywroc: kanały, role, tickety, opinie i hosting klientów odtworzone OK');
  } finally {
    console.log = log;
    hostingConfig = savedConfig;
    httpFetch = savedFetch;
    delete store.guilds[GID];
    delete store.guilds['restore-tmp'];
  }
}


async function summonTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test /powiadom nie przeszedł: ${msg}`);
  };
  const GID = 'summon-guild';
  const g = guild(GID);
  g.settings.staffRoleId = 'staff';
  g.tickets.t1 = { channelId: 't1', type: 'bot', userId: '111111', openedAt: 1, form: {} };
  g.tickets.closed = { channelId: 'closed', type: 'bot', userId: '111111', openedAt: 1, closedAt: 2, form: {} };
  const dms = [];
  const pings = [];
  const run = async (channelId, { topic = null, staff = true, dmOpen = true, message = null } = {}) => {
    const i = {
      guildId: GID,
      channelId,
      channel: { topic, send: async (p) => pings.push([channelId, p]) },
      member: { permissions: { has: () => false }, roles: { cache: new Set(staff ? ['staff'] : []) } },
      client: { users: { fetch: async (id) => ({ id, username: 'klient', send: async (p) => (dmOpen ? dms.push([id, JSON.stringify(p.components[0].toJSON())]) : Promise.reject(new Error('Cannot send messages to this user'))) }) } },
      options: { getString: () => message },
      deferReply: async () => {},
      reply: async (p) => (i.out = JSON.stringify(p.components[0].toJSON())),
      editReply: async (p) => (i.out = JSON.stringify(p.components[0].toJSON())),
    };
    await commands.get('powiadom').execute(i);
    return i.out;
  };
  try {
    assert((await run('t1', { staff: false })).includes('Tylko admin') && !dms.length, 'klient nie może');
    assert((await run('t1', { message: 'Bot gotowy' })).includes('wysłane na DM'), 'wysłane');
    assert(dms.length === 1 && dms[0][0] === '111111' && dms[0][1].includes('JESTEŚ WZYWANY!') && dms[0][1].includes('Bot gotowy') && dms[0][1].includes(`https://discord.com/channels/${GID}/t1`), 'DM z dopiskiem i przyciskiem do ticketu');
    assert((await run('t1')).includes('przed chwilą') && dms.length === 1, 'najwyżej raz na minutę');
    // Stary ticket spoza bazy: klient z opisu kanału.
    await run('stary', { topic: '🖥️ Hosting bota discord • jan (222222)' });
    assert(dms.at(-1)[0] === '222222' && dms.at(-1)[1].includes('Hosting bota discord'), 'stary ticket spoza bazy');
    assert((await run('zwykly', { topic: 'Kanał ogólny' })).includes('otwartego ticketu') && (await run('closed')).includes('otwartego ticketu') && dms.length === 2, 'zwykły kanał i zamknięty ticket');
    lastSummon.clear();
    assert((await run('t1', { dmOpen: false })).includes('zablokowane') && pings.length === 1 && pings[0][1].allowedMentions.users[0] === '111111', 'zablokowane DM → ping w tickecie');
  } finally {
    lastSummon.clear();
    delete store.guilds[GID];
  }
  console.log('✅ Test /powiadom: DM do klienta, stare tickety, zablokowane DM OK');
}

/** Boty weryfikacji: prawdziwy serwer http na tym komputerze i udawany Discord. */
async function verifyBotsTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Test botów weryfikacji nie przeszedł: ${msg}`);
  };
  const saved = { config: verifyConfig, shared: verifyShared, keys: verifyKeys, keyFile: verifyKeyFile, fetch: httpFetch, delay: hostingDelay, dir: dataDir, warn: console.warn };
  const tmp = mkdtempSync(join(tmpdir(), 'tb-weryfikacja-'));
  dataDir = tmp;
  verifyKeys = null;
  verifyKeyFile = join(tmp, 'klucz-weryfikacji.json');
  verifyBots.clear();
  verifyHits.clear();
  hostingDelay = async () => {};
  const PROXY = 'k'.repeat(40);
  const SHARED = `${'S'.repeat(26)}.abcdef.${'s'.repeat(30)}`;
  const OWN = `${'O'.repeat(26)}.abcdef.${'o'.repeat(30)}`;
  verifyConfig = { adres: 'https://weryfikacja.test', kluczProxy: PROXY, token: SHARED, clientSecret: 'wspolny-sekret-1234567890', port: 1 };
  verifyShared = { appId: '700000000000000001', userId: '700000000000000001' };
  const [HOME, G1, G2, G3, G4, G5, OBCY] = Array.from({ length: 7 }, (_, n) => `80000000000000000${n}`);
  const [ANNA, OBCA, JAN, OLA, EWA, MLODY] = ['100000000000000001', '100000000000000002', '100000000000000003', '100000000000000004', '100000000000000005', String(BigInt(Date.now() - 2 * DAY - 1420070400000) << 22n)];
  const [ROLE, ADMINROLE, HIGH, BOTROLE] = ['600000000000000001', '600000000000000002', '600000000000000003', '600000000000000004'];

  // Udawany Discord: serwery, osoby, tokeny i zapis wszystkich zapytań.
  const calls = [];
  const inGuild = new Map([[JAN, new Set([G1])]]);
  const pullErrors = new Map();
  const deadRefresh = new Set();
  const appEmojis = [{ id: '910000000000000099', name: 'zakaz' }];
  let codeUser = JAN;
  let scope = 'identify guilds.join';
  let serial = 0;
  const reply = (status, data) => ({ ok: status < 300, status, text: async () => (data === null ? '' : JSON.stringify(data)) });
  const guildOf = (id) => ({
    id, name: `Serwer <${id.at(-1)}>`, icon: 'ikona', owner_id: id === OBCY ? OBCA : ANNA,
    roles: [
      { id, name: '@everyone', permissions: '1024', position: 0 },
      { id: ROLE, name: 'Zweryfikowany', permissions: '1024', position: 1 },
      { id: ADMINROLE, name: 'Admin', permissions: '8', position: 2 },
      { id: BOTROLE, name: 'Bot', permissions: String(VERIFY_PERMS), position: 5, managed: true },
      { id: HIGH, name: 'Wysoka', permissions: '0', position: 9 },
    ],
  });
  let ipReply = () => ({ proxy: 'no', isocode: 'PL', provider: 'Orange Polska', asn: 'AS5617' });
  httpFetch = async (url, init = {}) => {
    const u = new URL(url);
    if (u.hostname === 'proxycheck.io') {
      const ip = decodeURIComponent(u.pathname.split('/').at(-1));
      const data = ipReply(ip);
      if (!data) throw new Error('brak sieci');
      return reply(200, { status: 'ok', [ip]: data });
    }
    if (u.hostname === 'cdn.discordapp.com') return { ok: true, status: 200, arrayBuffer: async () => init.data ?? pngFile };
    assert(u.origin === 'https://discord.com', `nieznany host ${u.hostname}`);
    const path = u.pathname.replace('/api/v10', '');
    const body = init.body && init.headers['Content-Type'] === 'application/json' ? JSON.parse(init.body) : Object.fromEntries(new URLSearchParams(init.body ?? ''));
    calls.push({ method: init.method, path, body, auth: init.headers.Authorization, query: u.search });
    const auth = init.headers.Authorization ?? '';
    if (path === '/oauth2/token') {
      if (auth.endsWith(Buffer.from(':zly-sekret-1234567890').toString('base64').slice(-12))) return reply(401, { error: 'invalid_client' });
      if (body.grant_type === 'client_credentials') return reply(200, { access_token: 'cc' });
      if (body.grant_type === 'refresh_token' && deadRefresh.has(body.refresh_token)) return reply(400, { error: 'invalid_grant' });
      if (body.grant_type === 'authorization_code' && body.redirect_uri !== 'https://weryfikacja.test/oauth/callback') return reply(400, { error: 'invalid_grant' });
      serial++;
      return reply(200, { access_token: `dostep-${codeUser}-${serial}`, refresh_token: `odswiez-${codeUser}-${serial}`, expires_in: 604800, scope });
    }
    if (path === '/oauth2/token/revoke') return reply(200, {});
    if (path === '/users/@me') return auth.startsWith('Bearer') ? reply(200, { id: codeUser, username: `osoba${codeUser.slice(-2)}`, global_name: '<b>Ktoś</b> [x](y)', avatar: codeUser === EWA ? 'a'.repeat(32) : null }) : reply(200, { id: auth.includes(OWN) ? '700000000000000002' : '700000000000000009', username: 'MojBot' });
    if (path === '/applications/@me') return auth.includes('Z'.repeat(26)) ? reply(401, {}) : reply(200, { id: auth.includes(OWN) ? '700000000000000002' : '700000000000000009', name: 'MojBot', redirect_uris: [] });
    if (/^\/applications\/\d+\/emojis$/.test(path)) {
      if (init.method === 'GET') return reply(200, { items: appEmojis });
      appEmojis.push({ id: String(910000000000000000n + BigInt(appEmojis.length)), name: body.name });
      return reply(201, appEmojis.at(-1));
    }
    let m = /^\/guilds\/(\d+)$/.exec(path);
    if (m) return m[1] === G5 ? reply(403, { code: 50001 }) : reply(200, guildOf(m[1]));
    m = /^\/guilds\/(\d+)\/members\/(\d+)$/.exec(path);
    if (m && init.method === 'GET') {
      if (m[2].startsWith('7')) return reply(200, { user: { id: m[2] }, roles: [BOTROLE] });
      return reply(200, { user: { id: m[2] }, roles: [] });
    }
    if (m && init.method === 'PUT') {
      const err = pullErrors.get(m[2]);
      if (err) return reply(...err);
      const set = inGuild.get(m[2]) ?? inGuild.set(m[2], new Set()).get(m[2]);
      if (set.has(m[1])) return reply(204, null);
      set.add(m[1]);
      return reply(201, { user: { id: m[2] } });
    }
    m = /^\/guilds\/(\d+)\/members\/(\d+)\/roles\/(\d+)$/.exec(path);
    if (m) return inGuild.get(m[2])?.has(m[1]) ? reply(204, null) : reply(404, { code: 10007 });
    m = /^\/channels\/(\d+)$/.exec(path);
    if (m) return m[1] === '900000000000000009' ? reply(200, { id: m[1], guild_id: OBCY }) : reply(200, { id: m[1], guild_id: G1 });
    if (/^\/channels\/\d+\/messages$/.test(path)) return reply(200, { id: '990000000000000001' });
    if (path.startsWith('/webhooks/')) return reply(204, null);
    return reply(404, { code: 0 });
  };
  const pngFile = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);

  // Udawane kliknięcia. Zwraca ostatni pokazany widok jako tekst JSON.
  const act = async (userId, customId, { values, fields = {}, files = {}, select = {}, admin = false } = {}) => {
    const out = { modal: null, shown: null, errors: [] };
    const view = (p) => JSON.stringify(p.components.map((v) => v.toJSON()));
    const [, action, botId, arg] = customId.split(':');
    await routeVerify(
      {
        guildId: HOME, user: { id: userId }, member: { permissions: { has: () => admin } }, client: { token: 'token-tanieboty', channels: { fetch: async () => null }, users: { fetch: async () => null } }, guild: null, values, customId,
        deferReply: async () => {}, deferUpdate: async () => {},
        reply: async (p) => (p.content ? (out.content = p.content) : out.errors.push(view(p))), followUp: async (p) => out.errors.push(view(p)),
        editReply: async (p) => ((out.shown = view(p)), (out.files = p.files)),
        showModal: async (modal) => (out.modal = JSON.stringify(modal.toJSON())),
        fields: { getTextInputValue: (id) => fields[id] ?? '', getStringSelectValues: (id) => (select[id] ? [select[id]] : []), getUploadedFiles: (id) => ({ first: () => files[id] }) },
      },
      action, botId, arg,
    );
    out.error = out.errors.join('\n');
    return out;
  };

  let port;
  try {
    verifySecrets();
    assert((await act(ANNA, 'wf:new', { admin: true })).error.includes('strona nie działa'), 'strona wyłączona');
    port = await startVerifyServer(0, '127.0.0.1');
    assert(!(readFileSync(verifyKeyFile).length < 40) && (statSync(verifyKeyFile).mode & 0o077) === 0, 'plik klucza czyta tylko właściciel');
    // 1. Szyfrowanie: inne miejsce w bazie albo zmieniony bajt = nieczytelne.
    const sealed = seal('tajne', 'a:b:access');
    assert(unseal(sealed, 'a:b:access') === 'tajne' && unseal(sealed, 'a:c:access') === null, 'szyfr związany z rekordem');
    const raw = Buffer.from(sealed, 'base64url');
    raw[raw.length - 1] ^= 1;
    assert(unseal(raw.toString('base64url'), 'a:b:access') === null && unseal('', 'x') === null, 'zmieniony szyfr odrzucony');
    assert(ipScope('::ffff:1.2.3.4') === '1.2.3.4' && ipScope('2001:db8:1:2::5') === ipScope('2001:0db8:0001:0002:ffff::1') && ipScope('2001:db8:1:3::5') !== ipScope('2001:db8:1:2::5'), 'IPv6 do /64');

    // 2. Zakładanie bota: tylko administrator serwera, bezpieczna rola, bot na serwerze.
    const form = (guildId, role = ROLE, name = 'Mój bot') => ({ fields: { name, guild: guildId, role } });
    assert((await act(ANNA, 'wf:menu', { values: ['people'] })).shown.includes('Najpierw utwórz bota'), 'bez bota → tworzenie');
    assert((await act(OBCA, 'wf:newsubmit:shared', form(G1))).error.includes('Nie jesteś administratorem'), 'cudzy serwer odrzucony');
    assert((await act(ANNA, 'wf:newsubmit:shared', form(G5))).error.includes('nie ma na serwerze'), 'bota nie ma na serwerze');
    assert((await act(ANNA, 'wf:newsubmit:shared', form(G1, ADMINROLE))).error.includes('uprawnienia administracji'), 'rola z administratorem odrzucona');
    assert((await act(ANNA, 'wf:newsubmit:shared', form(G1, HIGH))).error.includes('wyżej niż'), 'rola nad botem odrzucona');
    assert((await act(ANNA, 'wf:newsubmit:shared', form(G1, BOTROLE))).error.includes('rola bota'), 'rola integracji odrzucona');
    assert((await act(ANNA, 'wf:newsubmit:shared', form('abc'))).error.includes('ID serwera'), 'złe ID');
    assert(verifyBots.size === 0, 'nieudane próby nic nie zapisują');
    const created = (await act(ANNA, 'wf:newsubmit:shared', form(G1))).shown;
    const bot = [...verifyBots.values()][0];
    assert(created.includes('Bot weryfikacji gotowy') && created.includes('discord.com/oauth2/authorize') && created.includes(`state=${bot.id}`), 'bot utworzony, link do autoryzacji od razu');
    const copied = new URL((await act(ANNA, `wf:copy:${bot.id}`)).content);
    assert(copied.origin + copied.pathname === 'https://discord.com/oauth2/authorize' && copied.searchParams.get('client_id') === verifyShared.appId && copied.searchParams.get('scope') === 'identify guilds.join' && copied.searchParams.get('redirect_uri') === 'https://weryfikacja.test/oauth/callback' && copied.searchParams.get('state') === bot.id && copied.href.length < 512, 'skopiowany link to autoryzacja Discorda');
    assert(!(await act(OBCA, `wf:copy:${bot.id}`)).content, 'cudzego linku nie da się skopiować z panelu');
    assert(bot.guildName === 'Serwer 1' && bot.ownerId === ANNA && bot.home === HOME, 'dane bota');

    // 3. Własny bot: token sprawdzony w Discordzie i zapisany tylko zaszyfrowany.
    verifyHits.clear();
    const own = (token, secret = 'dobry-sekret-1234567890') => ({ fields: { token, secret, guild: G2, role: '' } });
    assert((await act(ANNA, 'wf:newsubmit:own', own('zly'))).error.includes('nie wygląda na token'), 'zły format tokena');
    assert((await act(ANNA, 'wf:newsubmit:own', own(SHARED))).error.includes('token naszego bota'), 'token wspólnego bota odrzucony');
    assert((await act(ANNA, 'wf:newsubmit:own', own(`${'Z'.repeat(26)}.abcdef.${'z'.repeat(30)}`))).error.includes('nie przyjmuje tego tokena'), 'nieważny token');
    assert((await act(ANNA, 'wf:newsubmit:own', own(OWN, 'zly-sekret-1234567890'))).error.includes('Client Secret nie pasuje'), 'zły Client Secret');
    const made = await act(ANNA, 'wf:newsubmit:own', own(OWN));
    assert(made.shown.includes('oauth/callback') && !made.shown.includes(OWN), 'przypomnienie o Redirect, bez tokena');
    const ownBot = [...verifyBots.values()].find((o) => o.kind === 'own');
    assert(verifyToken(ownBot) === OWN && verifyClientSecret(ownBot) === 'dobry-sekret-1234567890', 'token da się odczytać');
    assert((await act(ANNA, `wf:tokensubmit:${ownBot.id}`, { fields: { token: `${'X'.repeat(26)}.abcdef.${'x'.repeat(30)}`, secret: 'dobry-sekret-1234567890' } })).error.includes('token innego bota'), 'token innej aplikacji odrzucony');

    // 4. Strona: klucz nginx, nagłówki, ucieczka HTML, logowanie.
    const get = (path, { ip = '203.0.113.10', key = PROXY, cookie, method = 'GET' } = {}) =>
      fetch(`http://127.0.0.1:${port}${path}`, { method, redirect: 'manual', headers: { ...(key ? { 'X-TB-Klucz': key } : {}), 'X-Real-IP': ip, ...(cookie ? { Cookie: cookie } : {}) } });
    bot.design.title = '<script>alert(1)</script>';
    let r = await get(`/w/${bot.id}`);
    let html = await r.text();
    assert(r.status === 200 && !html.includes('<script') && html.includes('&#60;script'), 'tytuł zabezpieczony przed HTML');
    const csp = r.headers.get('content-security-policy');
    assert(csp.includes("default-src 'none'") && csp.includes("frame-ancestors 'none'") && r.headers.get('strict-transport-security') && r.headers.get('cache-control') === 'no-store' && r.headers.get('referrer-policy') === 'no-referrer', 'nagłówki bezpieczeństwa');
    assert((await get(`/w/${bot.id}`, { key: null })).status === 403 && (await get(`/w/${bot.id}`, { key: 'zly' })).status === 403, 'bez klucza nginx strona nie działa');
    assert((await get('/zdrowie', { key: null })).status === 200 && (await get('/w/niematakiego')).status === 404 && (await get('/w/../../config.json')).status === 404 && (await get(`/w/${bot.id}`, { method: 'POST' })).status === 405, 'inne adresy');
    const privacy = await (await get('/prywatnosc')).text();
    assert(privacy.includes('adres IP') && privacy.includes('właściciel serwera'), 'prywatność mówi o adresie IP i o tym, kto go widzi');

    const login = async (who, { b = bot, mode = 'start', ip = '203.0.113.10', cookie, state } = {}) => {
      verifyHits.clear();
      codeUser = who;
      const s = await get(`/w/${b.id}/${mode}`, { ip });
      const to = new URL(s.headers.get('location'));
      const jar = s.headers.get('set-cookie').split(';')[0];
      const res = await get(`/oauth/callback?code=abc&state=${encodeURIComponent(state ?? to.searchParams.get('state'))}`, { ip, cookie: cookie ?? jar });
      return { status: res.status, html: await res.text(), to, jar, setCookie: s.headers.get('set-cookie') };
    };
    let l = await login(JAN);
    assert(l.status === 200 && l.html.includes('Gotowe') && !l.html.includes('<b>Ktoś'), 'weryfikacja przeszła');
    assert(l.to.searchParams.get('client_id') === verifyShared.appId && l.to.searchParams.get('scope') === 'identify guilds.join' && l.to.searchParams.get('redirect_uri') === 'https://weryfikacja.test/oauth/callback', 'adres logowania');
    assert(/^__Host-tbw=.*; Path=\/; Max-Age=600; Secure; HttpOnly; SameSite=Lax$/.test(l.setCookie), 'ciasteczko');
    assert(bot.members[JAN] && calls.some((q) => q.path === `/guilds/${G1}/members/${JAN}/roles/${ROLE}`), 'osoba zapisana, rola nadana');
    // Skopiowany link: powrót z Discorda bez ciasteczka i bez podpisu działa, ale tylko do weryfikacji.
    delete bot.members[JAN];
    const direct = await (await get(`/oauth/callback?code=abc&state=${bot.id}`)).text();
    assert(direct.includes('Gotowe') && !direct.includes('adres IP') && direct.includes('href="/prywatnosc"') && direct.includes(`/w/${bot.id}/cofnij`) && !direct.includes('Usuń moje dane') && bot.members[JAN], 'weryfikacja ze skopiowanego linku, linki do prywatności i cofnięcia autoryzacji');
    assert((await get('/oauth/callback?code=abc&state=niematakiego')).status === 400 && (await get(`/oauth/callback?state=${bot.id}&error=access_denied`)).status === 400, 'nieznany bot i brak zgody');
    // Ten sam state drugi raz, cudze ciasteczko, podrobiony i przeterminowany state.
    const used = l.to.searchParams.get('state');
    assert((await get(`/oauth/callback?code=abc&state=${used}`, { cookie: l.jar })).status === 400, 'state jest jednorazowy');
    assert((await login(OLA, { cookie: `__Host-tbw=${'x'.repeat(32)}` })).status === 400 && !bot.members[OLA], 'state z innej przeglądarki');
    const fresh = newState(bot.id, 'wejdz', 'c'.repeat(32));
    assert(readState(`${fresh}x`, 'c'.repeat(32)) === null && readState(fresh.replace(/^./, 'f'), 'c'.repeat(32)) === null && readState(fresh, null) === null, 'podrobiony state');
    const minutes = verifyRules.stateMinutes;
    verifyRules.stateMinutes = -1;
    assert(readState(newState(bot.id, 'wejdz', 'c'.repeat(32)), 'c'.repeat(32)) === null, 'przeterminowany state');
    verifyRules.stateMinutes = minutes;
    scope = 'identify';
    assert((await login(OLA)).status === 403 && !bot.members[OLA], 'bez zgody na dodawanie do serwera nie ma wpisu');
    scope = 'identify guilds.join';

    // 5. Na dysku nie ma tokenów ani adresów IP.
    flushVerify();
    const disk = readdirSync(verifyDir()).filter((f) => f.endsWith('.json')).map((f) => readFileSync(join(verifyDir(), f), 'utf8')).join('\n');
    assert(!/dostep-|odswiez-|203\.0\.113|dobry-sekret|O{26}/.test(disk) && disk.includes(JAN), 'pliki bez tokenów i IP');
    verifyBots.clear();
    loadVerifyBots();
    const again = verifyBots.get(bot.id);
    assert(verifyBots.size === 2 && (await memberAccess(again, JAN)).startsWith(`dostep-${JAN}`), 'po restarcie wszystko się wczytuje');
    verifyBots.set(bot.id, bot);

    // 6. Zabezpieczenia: każda odmowa nie zostawia tokena i cofa zgodę.
    const refused = async (who, word, options) => {
      calls.length = 0;
      ipInfoCache.clear();
      const res = await login(who, options);
      assert(res.status === 403 && !bot.members[who] && bot.events[0].type === 'no' && bot.events[0].reason.includes(word), `odmowa: ${word} (${bot.events[0].reason})`);
      assert(calls.some((q) => q.path === '/oauth2/token/revoke'), `zgoda cofnięta: ${word}`);
    };
    bot.rules.vpn = true;
    ipReply = () => ({ proxy: 'yes', type: 'VPN', isocode: 'NL', provider: 'NordVPN', asn: 'AS1' });
    await refused(OLA, 'VPN', { ip: '198.51.100.1' });
    bot.rules.vpn = false;
    await act(ANNA, `wf:blsubmit:${bot.id}`, { fields: { value: 'nordvpn' }, select: { kind: 'net' } });
    await refused(OLA, 'dostawca', { ip: '198.51.100.1' });
    await act(ANNA, `wf:bldel:${bot.id}`, { values: ['n|nordvpn'] });
    await act(ANNA, `wf:blsubmit:${bot.id}`, { fields: { value: 'Holandia' }, select: { kind: 'country' } });
    await refused(OLA, 'kraj', { ip: '198.51.100.1' });
    await act(ANNA, `wf:blremove:${bot.id}`, { fields: { value: 'nl' }, select: { kind: 'country' } });
    ipReply = () => ({ proxy: 'no', isocode: 'PL', provider: 'Orange Polska', asn: 'AS5617' });
    await act(ANNA, `wf:blsubmit:${bot.id}`, { fields: { value: '198.51.100.7' }, select: { kind: 'ip' } });
    await refused(OLA, 'adres IP', { ip: '198.51.100.7' });
    await act(ANNA, `wf:blsubmit:${bot.id}`, { fields: { value: OLA }, select: { kind: 'user' } });
    await refused(OLA, 'osoba', {});
    await act(ANNA, `wf:unblock:${bot.id}:${OLA}`);
    bot.rules.alts = true;
    await refused(OLA, 'drugie konto', { ip: '203.0.113.10' });
    bot.rules.alts = false;
    await act(ANNA, `wf:rulessubmit:${bot.id}`, { fields: { age: '14', redirect: 'https://discord.gg/abc' } });
    await refused(MLODY, 'młodsze', { ip: '198.51.100.9' });
    assert((await act(ANNA, `wf:rulessubmit:${bot.id}`, { fields: { age: '', redirect: 'https://zla-strona.pl' } })).error.includes('tylko do Discorda'), 'link tylko do Discorda');
    assert((await act(ANNA, `wf:blsubmit:${bot.id}`, { fields: { value: ANNA }, select: { kind: 'user' } })).error.includes('siebie'), 'nie można zablokować siebie');
    // Usługa od VPN nie odpowiada: osoba przechodzi, a wpis ma „nie sprawdzono”.
    ipReply = () => null;
    ipInfoCache.clear();
    bot.rules.vpn = true;
    console.warn = () => {};
    assert((await login(OLA, { ip: '198.51.100.20' })).status === 200 && bot.members[OLA].vpn === null, 'brak odpowiedzi o VPN nie blokuje');
    console.warn = saved.warn;
    bot.rules.vpn = false;
    ipReply = () => ({ proxy: 'no', isocode: 'DE', provider: 'Telekom', asn: 'AS3320' });
    ipInfoCache.clear();
    assert((await login(EWA, { ip: '198.51.100.30' })).status === 200 && inGuild.get(EWA).has(G1), 'osoba spoza serwera dodana z rolą');

    // 7. Pull: tylko na swój serwer, wyniki, odświeżenie i cofnięta zgoda.
    const finished = async () => {
      for (let n = 0; n < 200 && verifyPulls.size; n++) await new Promise((res) => setTimeout(res, 5));
      await new Promise((res) => setTimeout(res, 5));
    };
    const pull = (guildId, extra = {}, who = ANNA) => act(who, `wf:pullsubmit:${bot.id}`, { fields: { guild: guildId, ...extra } });
    assert((await pull(OBCY)).error.includes('Nie jesteś administratorem'), 'Pull na cudzy serwer odrzucony');
    assert((await pull(G2, {}, OBCA)).error.includes('nie należy do Ciebie'), 'cudzy bot niedostępny');
    assert(!verifyPulls.size && !calls.some((q) => q.path.startsWith(`/guilds/${OBCY}/members/`) && q.method === 'PUT'), 'nikt nie trafił na cudzy serwer');
    calls.length = 0;
    await pull(G2, { country: 'Niemcy' });
    await finished();
    assert(inGuild.get(EWA).has(G2) && !inGuild.get(JAN).has(G2) && calls.some((q) => q.method === 'PUT' && q.body.access_token?.startsWith(`dostep-${EWA}`)), 'Pull z filtrem kraju');
    bot.members[JAN].until = 0;
    deadRefresh.add(unseal(bot.members[JAN].refresh, memberPlace(bot, JAN, 'refresh')));
    pullErrors.set(OLA, [400, { code: 30001 }]);
    await pull(G2);
    await finished();
    assert(bot.members[JAN].dead && bot.events[0].type === 'pull' && bot.events[0].count === 0, 'cofnięta zgoda, limit serwerów i osoba już dodana');
    const people = JSON.stringify(verifyPeopleView(bot).toJSON());
    assert(people.includes(`💤 <@${JAN}>`) && people.split(`<@${JAN}>`)[1].split('\\n')[0].includes('• cofnięta zgoda •') && !people.includes('cofnięta zgoda • 🚫'), 'stan przy osobie, bez legendy');
    pullErrors.clear();
    bot.members[OLA].until = 0;
    codeUser = OLA;
    const before = bot.members[OLA].refresh;
    await pull(G3, { limit: '5' });
    await finished();
    assert(inGuild.get(OLA).has(G3) && bot.members[OLA].refresh !== before && bot.members[OLA].until > Date.now(), 'token odświeżony i zapisany');
    await pull(G4);
    await finished();
    assert((await pull(HOME)).error.includes('W tym tygodniu'), 'najwyżej 3 nowe serwery w tygodniu');
    assert((await act(ANNA, `wf:botsubmit:${bot.id}`, { fields: { guild: HOME, role: '', name: 'x' } })).error.includes('W tym tygodniu'), 'limitu nie da się obejść zmianą serwera');
    // Utrata uprawnień w trakcie kończy Pull, a nie bije dalej w Discorda.
    pullErrors.set(OLA, [403, { code: 50013 }]).set(EWA, [403, { code: 50013 }]);
    calls.length = 0;
    await pull(G2);
    await finished();
    assert(calls.filter((q) => q.method === 'PUT').length === 1, 'brak uprawnień zatrzymuje Pull');
    pullErrors.clear();
    // Zatrzymanie w trakcie.
    hostingDelay = async () => void act(ANNA, `wf:pullstop:${bot.id}`);
    await pull(G2);
    await finished();
    hostingDelay = async () => {};
    assert(!verifyPulls.size, 'Pull zatrzymany');
    // Ktoś przeszedł do innej części: wynik przychodzi osobno i nie zamienia mu ekranu.
    hostingDelay = async () => void (await act(ANNA, `wf:people:${bot.id}`));
    const away = await pull(G2);
    await finished();
    hostingDelay = async () => {};
    assert(away.errors.join().includes('PULL ZAKOŃCZONY') && !away.shown.includes('PULL ZAKOŃCZONY'), 'wynik Pulla osobno');

    // 8. Panel: tylko właściciel, kanały i webhook, obrazki, wiadomość na serwerze.
    for (const action of ['dash', 'people', 'pull', 'black', 'logs', 'page', 'rules', 'bot', 'links', 'del', 'delyes', 'logm', 'tokenm']) {
      const res = await act(OBCA, `wf:${action}:${bot.id}`, { admin: true });
      assert(res.error.includes('nie należy do Ciebie') && !res.shown && !res.modal, `obca osoba nie otworzy: ${action}`);
    }
    assert(verifyBots.has(bot.id), 'obca osoba nie usunie bota');
    assert((await act(ANNA, `wf:logsubmit:${bot.id}`, { fields: { channel: '900000000000000009' } })).error.includes('nie widzi takiego kanału'), 'kanał z cudzego serwera');
    assert((await act(ANNA, `wf:logsubmit:${bot.id}`, { fields: { webhook: 'https://zla.pl/api/webhooks/123456789012345678/abc' } })).error.includes('webhooka'), 'webhook tylko Discorda');
    const hook = `123456789012345678/${'w'.repeat(68)}`;
    calls.length = 0;
    await act(ANNA, `wf:logsubmit:${bot.id}`, { fields: { webhook: `https://discord.com/api/webhooks/${hook}` } });
    assert(calls.some((q) => q.path === `/webhooks/${hook}` && q.body.allowed_mentions.parse.length === 0) && !JSON.stringify(bot).includes('w'.repeat(68)), 'webhook działa i jest zaszyfrowany');
    const look = { fields: { title: 'Mój serwer', text: 'Opis', color: '#ff8800' } };
    await act(ANNA, `wf:looksubmit:${bot.id}`, { ...look, files: { logo: { size: 100, url: 'https://cdn.discordapp.com/attachments/1/2/logo.png' } } });
    r = await get(`/w/${bot.id}/logo`);
    assert(bot.design.logo === 'png' && r.status === 200 && r.headers.get('content-type') === 'image/png' && Buffer.from(await r.arrayBuffer()).equals(pngFile), 'logo z telefonu na stronie');
    assert((await act(ANNA, `wf:looksubmit:${bot.id}`, { ...look, files: { logo: { size: 100, url: 'https://zla.pl/logo.png' } } })).error.includes('nie ma w Discordzie'), 'obrazek tylko z Discorda');
    await act(ANNA, `wf:lookclear:${bot.id}`);
    assert((await get(`/w/${bot.id}/logo`)).status === 404 && bot.design.title === 'Mój serwer', 'usunięte obrazki');

    // 9. Każdy widok mieści się w limitach Discorda, także przy długich danych.
    for (let n = 0; n < 40; n++) {
      const id = String(200000000000000000n + BigInt(n));
      bot.members[id] = { name: 'N'.repeat(60), at: Date.now() - n * DAY, first: Date.now() - 90 * DAY, ip: 'taki-sam', addr: sealIp(bot, '2001:0db8:1111:2222:3333:4444:5555:6666'), country: 'PL', net: 'D'.repeat(80), vpn: true, note: 'n'.repeat(200) };
      bot.blacklist.users[id] = { at: 1 };
      bot.blacklist.ips[`skrot${n}`] = { at: 1, userId: id, addr: bot.members[id].addr };
      bot.blacklist.networks.push(`${n} ${'s'.repeat(55)}`);
      verifyEvent(bot, n % 3 ? 'ok' : 'no', { userId: id, name: 'N'.repeat(60), addr: bot.members[id].addr, reason: 'dostawca na blackliście' });
    }
    for (let n = 0; n < 90; n++) bot.daily[dayKey(Date.now() - n * DAY)] = { ok: (n * 7) % 23, no: n % 5, vpn: n % 3 };
    const views = { ...verifyViewsForTest(bot), admin: verifyAdminView(HOME) };
    for (const [name, section] of Object.entries({ dash: 'dash' })) views[name] = (await verifySection(ANNA, section, bot)).view;
    const count = (node) => (Array.isArray(node) ? node.reduce((n, v) => n + count(v), 0) : node && typeof node === 'object' ? (typeof node.type === 'number' ? 1 : 0) + Object.values(node).reduce((n, v) => n + (typeof v === 'object' ? count(v) : 0), 0) : 0);
    const chars = (node) => (Array.isArray(node) ? node.reduce((n, v) => n + chars(v), 0) : node && typeof node === 'object' ? (node.type === 10 ? node.content.length : 0) + Object.values(node).reduce((n, v) => n + (typeof v === 'object' ? chars(v) : 0), 0) : 0);
    for (const [name, v] of Object.entries(views)) {
      const json = v.toJSON();
      if (json.title !== undefined) {
        const fields = json.components.map((v) => [v.label.length, v.description?.length ?? 0, v.component.placeholder?.length ?? 0]);
        assert(json.title.length <= 45 && json.components.length <= 5 && fields.every(([a, b, d]) => a <= 45 && b <= 100 && d <= 100), `limity: ${name}`);
        continue;
      }
      assert(count(json) <= 40 && chars(json) <= 4000, `limity widoku ${name}: ${count(json)} elementów, ${chars(json)} znaków`);
      assert(!/[—–]/.test(JSON.stringify(json)), `długi myślnik w widoku ${name}`);
    }
    const chart = await act(ANNA, `wf:dash:${bot.id}:90`);
    if (await loadCanvas()) assert(chart.files.length === 1 && chart.shown.includes('attachment://wykres.png'), 'wykres');
    assert((await act(ANNA, `wf:findsubmit:${bot.id}`, { fields: { query: JAN } })).shown.includes('znaleziono: 1'), 'szukanie');
    // Adres IP widzi właściciel bota: karta, lista, szukanie, historia, blacklista. W logach dopiero po włączeniu.
    assert((await act(ANNA, `wf:person:${bot.id}`, { values: [JAN] })).shown.includes('`203.0.113.10`'), 'adres IP na karcie osoby');
    const byIp = (await act(ANNA, `wf:findsubmit:${bot.id}`, { fields: { query: '203.0.113.10' } })).shown;
    assert(byIp.includes('znaleziono: 1') && byIp.includes(JAN) && byIp.includes('`203.0.113.10`'), 'szukanie po adresie IP i adres na liście');
    assert((await act(ANNA, `wf:blockip:${bot.id}:${JAN}`)).shown && (await act(ANNA, `wf:black:${bot.id}`)).shown.includes('`203.0.113.10`'), 'adres IP na blackliście');
    await act(ANNA, `wf:unblock:${bot.id}:${JAN}`);
    const logText = async (who, ip) => {
      calls.length = 0;
      ipInfoCache.clear();
      await login(who, { ip });
      return JSON.stringify(calls.filter((q) => q.path.startsWith('/webhooks/')).map((q) => q.body));
    };
    const quiet = await logText(EWA, '198.51.100.30');
    await act(ANNA, `wf:logip:${bot.id}`);
    assert(quiet.includes(EWA) && !quiet.includes('198.51.100.30') && (await logText(EWA, '198.51.100.30')).includes('||`198.51.100.30`||'), 'adres IP w logach dopiero po włączeniu');
    assert((await act(ANNA, `wf:logs:${bot.id}`)).shown.includes('`198.51.100.30`'), 'adres IP w historii');
    // Karta logu: styl TanieBoty, link do profilu zamiast surowego <@id>, avatar, a webhook z with_components.
    const card = calls.find((q) => q.path.startsWith('/webhooks/'));
    const cardText = JSON.stringify(card.body);
    assert(card.query === '?with_components=true' && card.body.flags === V2 && !card.body.embeds && !card.body.content && card.body.components[0].type === 17, 'log jako karta, także przez webhook');
    assert(cardText.includes(`Weryfikacja ${x} PONOWNA WERYFIKACJA`) && cardText.includes(`(https://discord.com/users/${EWA})`) && !cardText.includes(`<@${EWA}>`) && cardText.includes(`avatars/${EWA}/${'a'.repeat(32)}.png`), 'osoba jako link z avatarem');
    assert(cardText.includes('» × **Kraj:**') && !/<a?:\w+:\d+>/.test(cardText) && textSize(card.body) < 2000, 'webhook ze zwykłymi znakami');
    assert(!JSON.stringify(bot).includes('198.51.100') && !JSON.stringify(verifyAdminView(HOME).toJSON()).includes('198.51.100'), 'adres IP w bazie zaszyfrowany, administracja go nie widzi');
    html = await (await get(`/w/${bot.id}`)).text();
    assert(html.includes('adres IP') && html.includes('Widzi je właściciel serwera'), 'strona mówi, że zapisuje adres IP');

    // 10. Osoba cofa autoryzację: tokeny skasowane i cofnięte w Discordzie, wpis z adresem IP zostaje u właściciela.
    calls.length = 0;
    l = await login(OLA, { mode: 'cofnij', ip: '198.51.100.20' });
    const off = bot.members[OLA];
    assert(l.status === 200 && l.html.includes('Autoryzacja cofnięta') && l.html.includes('wpis zostaje') && l.to.searchParams.get('scope') === 'identify', 'cofnięcie autoryzacji i uczciwy napis');
    assert(off?.dead && !off.access && !off.refresh && showIp(bot, off.addr) && bot.events[0].type === 'off' && calls.some((q) => q.path === '/oauth2/token/revoke' && q.body.token.startsWith('odswiez-')), 'tokeny skasowane, wpis zostaje');
    assert(!pullList(bot).includes(OLA) && (await memberAccess(bot, OLA)) === null, 'po cofnięciu nie da się dodać na serwer');
    assert((await login(OLA, { mode: 'cofnij' })).html.includes('Nie ma czego cofać'), 'drugie cofnięcie');
    assert((await login(OLA, { ip: '198.51.100.20' })).status === 200 && !bot.members[OLA].dead && bot.members[OLA].refresh, 'ponowna weryfikacja przywraca zgodę');
    // Właściciel usuwa wpis na prośbę osoby: znika też z historii. Po odmowie znajdzie ją po ID.
    await act(ANNA, `wf:forget:${bot.id}:${OLA}`);
    assert(!bot.members[OLA] && !JSON.stringify(bot.events).includes(OLA), 'usunięcie wpisu czyści historię');
    bot.blacklist.users[OLA] = { at: 1 };
    await login(OLA, { ip: '198.51.100.40' });
    delete bot.blacklist.users[OLA];
    assert(bot.events[0].type === 'no' && bot.events[0].userId === OLA && bot.events[0].addr, 'odmowa w historii');
    assert((await act(ANNA, `wf:findsubmit:${bot.id}`, { fields: { query: OLA } })).shown.includes(`wf:forget:${bot.id}:${OLA}`), 'osoba po odmowie do znalezienia po ID');
    await act(ANNA, `wf:forget:${bot.id}:${OLA}`);
    assert(!JSON.stringify(bot.events).includes(OLA) && !bot.events.some((e) => e.name === 'usunięta osoba' && e.addr), 'usunięcie śladów po odmowie');
    // Osoba zweryfikowana u dwóch właścicieli na wspólnym bocie: usunięcie u jednego nie psuje drugiego.
    await act(ANNA, 'wf:newsubmit:shared', form(G2, '', 'Drugi'));
    const second = [...verifyBots.values()].find((o) => o.name === 'Drugi');
    // Wspólny bot ma w logach emotki TanieBoty: brakujące kopiuje raz do swojej aplikacji.
    const sharedBefore = verifyShared;
    verifyShared ??= { appId: '700000000000000009' };
    await syncSharedEmotes();
    const uploads = calls.filter((q) => q.method === 'POST' && q.path.endsWith('/emojis'));
    assert(uploads.length === logEmotes.length && uploads.every((q) => /^data:image\/(png|gif);base64,.{40}/.test(q.body.image)) && sharedEmotes.size === logEmotes.length + 1 && sharedEmotes.get('🚫') === '<:zakaz:910000000000000099>', 'emotki skopiowane do wspólnego bota');
    calls.length = 0;
    await syncSharedEmotes();
    assert(calls.length === 1, 'drugi raz niczego nie wgrywa');
    second.logs.channelId = '900000000000000001';
    await login(EWA, { b: second, ip: '198.51.100.30' });
    const sharedLog = JSON.stringify(calls.find((q) => q.path === '/channels/900000000000000001/messages').body);
    assert(sharedLog.includes(`NOWA OSOBA`) && sharedLog.includes(`${sharedEmotes.get('» ×')} **Osoba:**`) && !sharedLog.includes('» ×') && sharedLog.includes('```✅ Weryfikacja'), 'log wspólnego bota z emotkami');
    // Webhook nie ma dostępu do emotek aplikacji, więc dostaje zwykłe znaki.
    second.logs = { ...second.logs, channelId: null, webhook: seal(`900000000000000001/${'w'.repeat(68)}`, `${second.id}:webhook`) };
    calls.length = 0;
    await login(EWA, { b: second, ip: '198.51.100.30' });
    const hookLog = JSON.stringify(calls.find((q) => q.path.startsWith('/webhooks/')).body);
    assert(hookLog.includes('» × **Osoba:**') && !hookLog.includes('<:'), 'webhook wspólnego bota bez emotek aplikacji');
    second.logs.webhook = null;
    verifyShared = sharedBefore;
    assert(fixBotName({ name: '1583779381887770636', guildName: 'Sklep' }).name === 'Weryfikacja Sklep' && fixBotName({ name: 'Mój 123', guildName: 'Sklep' }).name === 'Mój 123', 'ID w polu nazwy');
    calls.length = 0;
    await act(ANNA, `wf:forget:${second.id}:${EWA}`);
    assert(!second.members[EWA] && bot.members[EWA] && !calls.some((q) => q.path === '/oauth2/token/revoke'), 'zgoda zostaje, gdy korzysta z niej drugi bot');
    assert((await act(ANNA, 'wf:newsubmit:shared', form(G3))).error.includes('Masz już 3'), 'limit botów na osobę');

    // 11. Wyłącznik administracji, limit zapytań, kopia zapasowa, usunięcie bota.
    bot.suspended = true;
    assert((await get(`/w/${bot.id}`)).status === 404 && (await get(`/oauth/callback?code=abc&state=${bot.id}`)).status === 400 && (await act(ANNA, `wf:people:${bot.id}`)).error.includes('Administracja wyłączyła'), 'wyłączony bot');
    bot.suspended = false;
    verifyHits.clear();
    let blocked = 0;
    for (let n = 0; n < 65; n++) if ((await get(`/w/${bot.id}/start`, { ip: '192.0.2.50' })).status === 429) blocked++;
    assert(blocked === 5 && (await get(`/w/${bot.id}/start`, { ip: '192.0.2.51' })).status === 302, `limit logowań (${blocked})`);
    store.guilds[HOME] = guild(HOME);
    flush();
    const copy = backupStore();
    assert(existsSync(join(backupRoot(), copy, VERIFY_FOLDER, `${bot.id}.json`)) && !readdirSync(join(backupRoot(), copy)).some((f) => f.includes('klucz')), 'kopia zapasowa bez klucza');
    writeFileSync(join(verifyDir(), `${bot.id}.json`), '{"id":');
    const savedError = console.error;
    console.error = () => {};
    loadVerifyBots();
    console.error = savedError;
    dbProblems = [];
    assert(verifyBots.get(bot.id)?.members[EWA], 'uszkodzony plik wraca z kopii');
    calls.length = 0;
    await act(ANNA, `wf:delyes:${bot.id}`);
    flushVerify();
    await new Promise((res) => setTimeout(res, 20));
    assert(!verifyBots.has(bot.id) && !existsSync(join(verifyDir(), `${bot.id}.json`)) && calls.some((q) => q.path === '/oauth2/token/revoke'), 'usunięcie bota');

    // 12. Bez konfiguracji panel mówi, co się dzieje, a reszta bota działa.
    verifyConfig = {};
    assert((await act(OBCA, 'wf:new')).error.includes('w przygotowaniu') && (await act(ANNA, 'wf:new', { admin: true })).error.includes('adres'), 'brak konfiguracji');
    verifyConfig = { adres: 'http://weryfikacja.test', kluczProxy: PROXY };
    assert(verifyProblem().includes('https'), 'adres bez https odrzucony');
  } finally {
    await new Promise((res) => (verifyServer ? (verifyServer.closeAllConnections(), verifyServer.close(res)) : res()));
    clearTimeout(verifyTimer);
    verifyTimer = null;
    verifyDirty.clear();
    verifyBots.clear();
    verifyPulls.clear();
    verifyHits.clear();
    ipInfoCache.clear();
    delete store.guilds[HOME];
    [verifyConfig, verifyShared, verifyKeys, verifyKeyFile, httpFetch, hostingDelay, dataDir, console.warn, verifyServer] = [saved.config, saved.shared, saved.keys, saved.keyFile, saved.fetch, saved.delay, saved.dir, saved.warn, null];
    rmSync(tmp, { recursive: true, force: true });
  }
  console.log('✅ Test botów weryfikacji: szyfrowanie, logowanie, odmowy, Pull, uprawnienia, cofanie autoryzacji, limity OK');
}

/** Widoki i formularze modułu (limity Discorda i własne emoji). */
function verifyViewsForTest(bot) {
  const id = Object.keys(bot.members).at(-1);
  const views = {};
  for (const [name, build] of Object.entries(verifyViews)) if (name !== 'dash') views[name] = build(bot);
  for (const [name, build] of Object.entries(verifyModals)) views[`formularz ${name}`] = build(bot, id);
  return Object.assign(views, { person: verifyPersonView(bot, id), delete: verifyDeleteView(bot), mine: verifyMineView([bot], 'x'), new: verifyNewView('pull'), help: verifyHelpView(), 'formularz own': verifyNewModal('own'), 'formularz shared': verifyNewModal('shared') });
}

// ═══ START ═════════════════════════════════════════════════════════════


if (process.argv.includes('--check')) {
  await selfTest();
  await flowTest();
  await generatorTest();
  await registerTest();
  await welcomeTest();
  await autoLcTest();
  databaseTest();
  await verificationTest();
  await boostTest();
  await hostingTest();
  await antispamTest();
  await serverLogsTest();
  await uploadGuardTest();
  await botPaymentTest();
  await shopTest();
  emojiCoverageTest();
  await botEmotesTest();
  await nameStyleTest();
  await restoreTest();
  await summonTest();
  await packagesTest();
  await verifyBotsTest();
  process.exit(0);
}

// Token i ID serwera: config.json obok index.js albo zmienne środowiskowe (DISCORD_TOKEN, GUILD_ID).
const configFile = join(dirname(fileURLToPath(import.meta.url)), 'config.json');
const fileConfig = existsSync(configFile) ? JSON.parse(readFileSync(configFile, 'utf8')) : {};
const DISCORD_TOKEN = process.env.DISCORD_TOKEN || fileConfig.token;
const GUILD_ID = process.env.GUILD_ID || fileConfig.guildId;
hostingConfig = fileConfig.hosting ?? {};
verifyConfig = fileConfig.weryfikacja ?? {};
if (!DISCORD_TOKEN || DISCORD_TOKEN === 'TUTAJ_WKLEJ_TOKEN') {
  console.error('Brak tokena. Wpisz go w config.json w polu "token" (albo ustaw DISCORD_TOKEN).');
  process.exit(1);
}


/** Wszystkie własne emoji z ustawień bota (do sprawdzenia, czy bot ma do nich dostęp). */
function configuredEmojis() {
  const list = [];
  for (const [name, e] of Object.entries(tbEmoji)) list.push([`tbEmoji.${name}`, e]);
  for (const [name, e] of Object.entries(payEmoji)) list.push([`payEmoji.${name}`, e]);
  for (const [name, e] of Object.entries(legitEmojis)) list.push([`legitEmojis.${name}`, e]);
  return list.filter(([, e]) => customIdOf(e));
}

function refreshAvailableEmojis(client) {
  refreshEmojiIds(client);
  const missing = configuredEmojis().filter(([, e]) => !availableEmojiIds.has(customIdOf(e)));
  if (missing.length) {
    console.warn(`⚠️ Emoji niedostępne dla bota (usunięte albo z serwera, na którym bota nie ma) - bot je pomija: ${missing.map(([n, e]) => `${n} ${e}`).join(', ')}`);
  } else console.log(`😀 Własne emoji: wszystkie ${configuredEmojis().length} dostępne`);
  return missing;
}

async function onReady(ready) {
  console.log(`✅ Zalogowano jako ${ready.user.tag}`);
  refreshAvailableEmojis(ready);
  // W tle: pierwsze wgranie 33 emotek może chwilę potrwać.
  startBotEmotes(ready).catch((err) => console.error('⚠️ Emotki bota:', err.message));
  const missingBanners = Object.entries(bannerFiles).filter(([key]) => key !== 'sklep').map(([, f]) => f).filter((f) => !existsSync(join(bannerDir, f)) && !existsSync(join(bannerDir, f.replace(/\.jpg$/, '.png'))));
  if (missingBanners.length) {
    console.warn(`⚠️ Brak banerów w folderze grafiki (${bannerDir}): ${missingBanners.join(', ')} - panele będą bez zdjęć. Wgraj pliki baner-*.jpg do folderu „grafiki” obok index.js.`);
  } else console.log('🖼️ Banery: wszystkie na miejscu');
  // Ekran startowy sklepu (baner panelu /panel typ:sklep) rysujemy od nowa, żeby miał aktualne ceny.
  if (await writeShopBanner(shopBannerData)) console.log(canvasLib ? '🛒 Sklep: obrazki laptopa działają' : '🛒 Sklep: wersja tekstowa (stary baner zostaje)');
  console.log(`🔗 Link zaproszenia: ${inviteUrl(ready.user.id)}`);
  console.log(`🏠 Serwery: ${ready.guilds.cache.map((g) => `${g.name} (${g.id})`).join(', ') || 'brak - zaproś bota linkiem powyżej'}`);
  if (!messageContentOn) {
    console.warn('⚠️ „Message Content Intent” jest wyłączony - bot nie sprawdzi „+rep”, tylko oznaczenie sprzedawcy. Włącz go w Developer Portal → Bot.');
  }
  if (!membersIntentOn) {
    console.warn('⚠️ „Server Members Intent” jest wyłączony - powitania i zaproszenia nie działają. Włącz go w Developer Portal → Bot i zrestartuj bota.');
  }
  ready.user.setActivity({ name: `${brand.emoji} ${brand.name} • tanie boty Discord`, type: ActivityType.Custom });
  if (!loopsStarted) {
    loopsStarted = true;
    giveawayTicker(ready);
    counterLoop(ready);
    hostingLoop(ready);
    // Bez await: bazę wczytuje od razu, a na odpowiedź Discorda reszta bota nie czeka.
    startVerify().catch((err) => console.error('⚠️ Weryfikacja nie wystartowała:', err.message));
    backupLoop();
    // Uszkodzone pliki bazy znalezione przy starcie: informacja także na kanale logów (nie tylko w konsoli).
    for (const guildId of new Set(dbProblems.map((p) => p.guildId))) {
      const list = dbProblems.filter((p) => p.guildId === guildId);
      hostingLog(ready, isGuildFolder(guildId) ? guildId : (GUILD_ID ?? ready.guilds.cache.first()?.id), dbProblemView(list), colors.danger).catch(console.error);
    }
  }
  if (hostingReady()) {
    const coins = Object.keys(cryptoCoins).filter(walletFor);
    // Bez https klucz API panelu idzie otwartym tekstem. Adresy lokalne (ten sam serwer) są w porządku.
    if (insecurePanelUrl(panelUrl())) {
      console.warn(`⚠️ Hosting: panelUrl (${panelUrl()}) jest bez https - klucz API leci niezaszyfrowany. Wpisz w config.json adres https://… (np. https://panel.tanieboty.xyz).`);
    }
    console.log(`🖥️ Hosting: panel ${panelUrl()} • automatyczny zakup: ${coins.length ? coins.map((k) => cryptoCoins[k].label + (k.includes('_') ? `/${cryptoCoins[k].network.split(' ')[0]}` : '')).join(', ') : 'brak portfeli'}`);
  } else {
    console.warn('⚠️ Hosting: brak konfiguracji panelu (config.json → hosting) - działa tylko zakup ręczny bez tworzenia serwerów.');
  }

  for (const g of ready.guilds.cache.values()) {
    if (!Object.keys(store.guilds[g.id]?.settings ?? {}).some((k) => /ChannelId$|RoleId$|^categoryId$/.test(k))) {
      console.warn(`⚠️ ${g.name}: baza jest pusta (nowy serwer albo skasowany folder data). Jeśli bot już tu działał, użyj na Discordzie /przywroc. NIE używaj /generuj - kasuje wszystkie kanały.`);
    }
  }
  // Komendy rejestrujemy od razu - nie mogą czekać na pobieranie członków i zaproszeń (na dużym serwerze to trwa).
  let guildId = GUILD_ID;
  if (guildId === ready.user.id) {
    console.warn('⚠️ guildId to ID bota, a nie serwera. Kliknij PPM na ikonę serwera → „Kopiuj ID serwera”.');
    guildId = null;
  }
  const body = [...commands.values()].map((cmd) => cmd.data.toJSON());
  await registerCommands(new REST().setToken(DISCORD_TOKEN), ready.user.id, guildId, [...ready.guilds.cache.keys()], body).catch((err) =>
    console.error('Rejestracja komend nie powiodła się:', err.message),
  );

  // Nowy wygląd (np. emoji) od razu we wszystkich zapisanych panelach, konkursach i kartach ticketów.
  for (const g of ready.guilds.cache.values()) {
    if (!store.guilds[g.id]) continue;
    adoptPanels(ready, g)
      .catch(() => [])
      // Znaleziony panel „czy legit” → od razu policz reakcje ✅ i zaktualizuj nazwę kanału.
      .then(() => syncLegitVotes(ready).catch(() => {}))
      .then(() => updateCounters(ready).catch(() => {}))
      .then(() => refreshAllMessages(ready, g.id))
      .then((d) => console.log(`🔄 ${g.name}: odświeżono panele ${d.panele}, konkursy ${d.konkursy}, karty ticketów ${d.tickety}`))
      .catch((err) => console.warn('Odświeżanie wiadomości:', err.message));
  }
  // Zaproszenia i lista członków ładują się w tle - bot w tym czasie normalnie działa.
  for (const g of ready.guilds.cache.values()) prepareGuild(g).catch((err) => console.warn(`⚠️ ${g.name}: ${err.message}`));
}

/** Zaproszenia (kto kogo zaprosił) i lista członków (wykrywanie boostów). Z logiem czasu. */
async function prepareGuild(g) {
  const t0 = Date.now();
  const secs = () => ((Date.now() - t0) / 1000).toFixed(1);
  if (!guild(g.id).settings.welcomeChannelId) console.warn(`⚠️ ${g.name}: brak kanału powitań - ustaw: /setup kanaly powitania:#kanał`);
  if (!guild(g.id).settings.invitesChannelId) console.warn(`⚠️ ${g.name}: brak kanału zaproszeń - ustaw: /setup kanaly zaproszenia:#kanał`);
  if (!guild(g.id).settings.boostChannelId) console.warn(`⚠️ ${g.name}: brak kanału boostów - podziękowania za boosty są wyłączone (/setup kanaly boosty:#kanał).`);
  const invites = await cacheInvites(g);
  if (invites) console.log(`📩 ${g.name}: zaproszenia wczytane (${invites.size}) w ${secs()} s`);
  else console.warn(`⚠️ ${g.name}: bot nie ma uprawnienia „Zarządzanie serwerem”, więc nie ustali, kto kogo zaprosił.`);
  // Pełna lista członków w pamięci - dzięki temu bot widzi moment, w którym ktoś zaczyna boostować.
  if (membersIntentOn) {
    const members = await g.members.fetch({ time: 60_000 }).catch((err) => (console.warn(`⚠️ ${g.name}: nie pobrano listy członków (${err.message}).`), null));
    if (members) console.log(`👥 ${g.name}: lista członków wczytana (${members.size}) w ${secs()} s`);
  }
}

const isDisallowedIntents = (err) => err?.code === 4014 || /disallowed|privileged intent/i.test(String(err?.message));

// Kolejne próby logowania, gdy uprzywilejowane intenty nie są włączone w Developer Portal.
const intentAttempts = [
  { content: true, members: true },
  { content: false, members: true },
  { content: true, members: false },
  { content: false, members: false },
];

function start(attempt = 0) {
  const { content, members } = intentAttempts[attempt];
  messageContentOn = content;
  membersIntentOn = members;
  const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildInvites,
    // Logi: dziennik zdarzeń (bany, mute, role, zmiany na serwerze) i kanały głosowe. Nie wymagają włączania w Developer Portal.
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
    // Emoji serwera - bot wie, które własne emoji może wysłać.
    GatewayIntentBits.GuildExpressions,
  ];
  if (content) intents.push(GatewayIntentBits.MessageContent);
  if (members) intents.push(GatewayIntentBits.GuildMembers);
  botClient = new Client({ intents, partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User, Partials.GuildMember] });
  guardUploads(botClient.rest);
  customEmojiRequests(botClient.rest);

  botClient.once(Events.ClientReady, onReady);
  botClient.on(Events.InteractionCreate, onInteraction);
  botClient.on(Events.MessageCreate, (m) => onMessage(m).catch(console.error));
  botClient.on(Events.MessageReactionAdd, (r, u) => onLegitReaction(r, u, true).catch(console.error));
  botClient.on(Events.MessageReactionRemove, (r, u) => onLegitReaction(r, u, false).catch(console.error));
  botClient.on(Events.MessageReactionRemoveAll, (m) => onLegitReactionsCleared(m).catch(console.error));
  botClient.on(Events.MessageReactionRemoveEmoji, (r) => onLegitReactionsCleared(r.message).catch(console.error));
  botClient.on(Events.MessageDelete, (m) => {
    onMessageDeleted(m).catch(console.error);
    logMessageDelete(m).catch(console.error);
  });
  botClient.on(Events.MessageBulkDelete, async (msgs, channel) => {
    logBulkDelete(msgs, channel).catch(console.error);
    for (const m of msgs.values()) await onMessageDeleted(m).catch(console.error);
  });
  botClient.on(Events.MessageUpdate, (a, b) => logMessageUpdate(a, b).catch(console.error));
  botClient.on(Events.VoiceStateUpdate, (a, b) => logVoice(a, b).catch(console.error));
  botClient.on(Events.GuildAuditLogEntryCreate, (entry, g) => onAuditLogEntry(entry, g).catch(console.error));
  botClient.on(Events.ChannelDelete, (ch) => onChannelDeleted(ch).catch(console.error));
  botClient.on(Events.InviteCreate, (inv) => inviteCache.get(inv.guild?.id)?.set(inv.code, inv.uses ?? 0));
  botClient.on(Events.InviteDelete, (inv) => inviteCache.get(inv.guild?.id)?.delete(inv.code));
  botClient.on(Events.GuildCreate, (g) => cacheInvites(g));
  // Dodane albo usunięte emoji na serwerze - odświeżamy listę dostępnych.
  for (const ev of [Events.GuildEmojiCreate, Events.GuildEmojiDelete, Events.GuildEmojiUpdate]) botClient.on(ev, () => refreshEmojiIds(botClient));
  if (members) {
    botClient.on(Events.GuildMemberAdd, (m) => onMemberAdd(m).catch(console.error));
    botClient.on(Events.GuildMemberRemove, (m) => {
      onMemberRemove(m);
      logMemberLeave(m).catch(console.error);
    });
    botClient.on(Events.GuildMemberUpdate, (a, b) => {
      onMemberUpdate(a, b).catch(console.error);
      logMemberAvatar(a, b).catch(console.error);
    });
  }

  let switched = false;
  const fallback = () => {
    if (switched || attempt + 1 >= intentAttempts.length) return;
    switched = true;
    console.warn('⚠️ Część uprzywilejowanych intentów nie jest włączona w Developer Portal - próbuję uruchomić bota bez nich.');
    botClient.destroy();
    start(attempt + 1);
  };
  botClient.on(Events.ShardDisconnect, (ev) => ev?.code === 4014 && fallback());
  botClient.login(DISCORD_TOKEN).catch((err) => {
    if (isDisallowedIntents(err) || switched) return fallback();
    console.error('Logowanie nie powiodło się:', err.message);
    process.exit(1);
  });
}

// ─── Ochrona przed wyłączeniem bota ────────────────────────────────────
// Bez tego jeden nieobsłużony błąd (np. Discord chwilowo nie odpowie) zamyka cały proces, a Pterodactyl pokazuje Offline.
// Błąd trafia do konsoli z godziną, a bot działa dalej.
const crashLog = (kind) => (err) => console.error(`⚠️ [${new Date().toLocaleString('pl-PL')}] ${kind} - bot działa dalej:`, err?.stack ?? err);
process.on('unhandledRejection', crashLog('Nieobsłużony błąd (Promise)'));
process.on('uncaughtException', crashLog('Nieobsłużony wyjątek'));

// Pamięć: limit kontenera z panelu i zużycie co 30 minut - gdy bot znika bez błędu w konsoli, to zwykle brak RAM-u.
function memoryLimitMb() {
  for (const file of ['/sys/fs/cgroup/memory.max', '/sys/fs/cgroup/memory/memory.limit_in_bytes']) {
    try {
      const raw = readFileSync(file, 'utf8').trim();
      const bytes = Number(raw);
      if (raw !== 'max' && bytes > 0 && bytes < 2 ** 50) return Math.round(bytes / 1048576);
    } catch {}
  }
  return null;
}
const ramLimit = memoryLimitMb();
function logMemory(prefix = '🧠 RAM') {
  const used = Math.round(process.memoryUsage().rss / 1048576);
  const part = ramLimit ? ` z ${ramLimit} MB (${Math.round((used / ramLimit) * 100)}%)` : '';
  const warn = ramLimit && used / ramLimit > 0.85 ? ' ⚠️ blisko limitu - zwiększ Memory w panelu (Build Configuration)' : '';
  console.log(`${prefix}: ${used} MB${part}${warn}`);
}
setInterval(() => logMemory(), 30 * 60_000).unref();
logMemory('🧠 RAM na starcie');

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    flush();
    flushVerify();
    botClient?.destroy();
    process.exit(0);
  });
}

start();
