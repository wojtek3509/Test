// Water Shop™ Bot: powitania, zaproszenia, konkursy, „Czy legit”, cenniki, kalkulator, tickety zakupu, legit checki i dzienne LC (Components V2).
// Zaproszenie liczy się tylko wtedy, gdy konto osoby, która weszła, ma więcej niż miesiąc (30 dni).
// Uruchomienie: npm install && node index.js      (sprawdzenie offline: node index.js --check)
import 'dotenv/config';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActivityType,
  ChannelType,
  Client,
  Partials,
  ComponentType,
  ContainerBuilder, SeparatorSpacingSize,
  Events,
  GatewayIntentBits,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  REST,
  Routes,
  SeparatorBuilder,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
  parseEmoji,
} from 'discord.js';


// ═══ KONFIGURACJA MARKI ════════════════════════════════════════════════

const brand = {
  name: 'Water Shop™',
  titleEmoji: '🌊',
  vanityFallback: 'watershop',
};

// Emoji w panelach. Własne emoji wpisujesz jako '<:nazwa:id>' (animowane: '<a:nazwa:id>');
// bot musi być na serwerze z tym emoji. W tytułach (blok kodu) działają tylko zwykłe emoji.
// ─── Emotki Water Shop™ (folder emotki/: watershopNAZWA.png) ───────────
// Bot przy starcie sam wgrywa pliki z emotki/ do emotek aplikacji (Developer Portal → Emojis)
// i używa ich zamiast zwykłych emoji poniżej. Brak pliku = zostaje zwykłe emoji.
const EMOJI_DEFAULTS = {
  YES: '✅', NO: '❌', CLOSE: '❌', LOCK: '🔒', UNLOCK: '🔓', SETTINGS: '⚙️', ADD: '➕', REMOVE: '➖', BELL: '🔔', CLOSED: '🔐',
  ZAKUP: '💸', SPRZEDAZ: '💵', NAGRODA: '🎁', POMOC: '❗',
  BLIK: '📱', KODBLIK: '🔢', PSC: '🔴', PAYPAL: '🅿️', MYPSC: '🔵', LTC: '🪙',
  SPARKLE: '✨', SELLER: '🤝', CLIENT: '🛒', MONEY: '💸', CURRENCY: '💧', SERVER: '📦', METHOD: '🔎',
  COUNT: '🔢', AMOUNT: '💰', DATE: '🗓️', HEART: '💖',
  EDIT: '🛍️', PLUS50: '💵', DIAMOND: '💎', CALC: '💸',
  RULES1: '📘', RULES2: '📦', RULES3: '💳', RULES4: '📋', RULES5: '🛡️', WARNING: '⚠️',
  GIVEAWAY: '🎁', JOIN: '🎉', LIST: '📋', TROPHY: '🏆', TIMER: '⏰', PEOPLE: '👥', CROWN: '👑', TOP1: '🥇', TOP2: '🥈', TOP3: '🥉',
  HELLO: '👋', INVITE: '📩', PERSON: '👤', RULES: '📜', LOVE: '💙', LEFT: '🚪', CALENDAR: '📅', ALERT: '⚠️', PIN: '📌',
  TICKET: '✨', PAYMENT: '💸', OFFERS: '📌', QUESTION: '❓', WHEEL: '🎡', DICE: '🎲', URLOP: '🏖️', SEARCH: '🔎', PREV: '◀️', NEXT: '▶️',
};
const E = { ...EMOJI_DEFAULTS };
/** Emotki serwerów (z serwera Water Shop™ — bot musi na nim być). Reszta trybów i „INNE” — bez emotki. */
const SERVER_EMOJI = {
  anarchia: '<:gg:1540157490115776652>',
  minestar: '<:Minestar_Logo_V2_ac79ccf6d3:1515662764780294195>',
  pyk: '<:pyk:1558212113405714602>',
  donut: '<:DONUT:1508798755258892470>',
  strychamc: '<:strycha:1516956381104574609>',
  strycha: '<:strycha:1516956381104574609>',
};
/** Stopka regulaminu sprzedawców. */
const EXT_EMOJI = { footer: '<:watershop:1566078913455587380>', ana: '<:ana:1558212129960759346>' };
const cennikEmoji = (c) => c.emoji || SERVER_EMOJI[String(c.key).split('-')[0]] || null;
/** Emoji do przycisku / opcji listy (własne '<:n:id>' → obiekt). */
const em = (x) => (String(x).startsWith('<') ? parseEmoji(x) : x);

const emojis = {
  // Emotki Water Shop™
  arrow: '<a:watershopARROWBLUE:1478121224277197005>',   // fala — przed wierszami
  tak: '<a:watershopCHECKMARK:1436422962680168622>',      // Czy legit — TAK
  nie: '<a:watershopNIE:1479587846221463754>',            // Czy legit — NIE (przerwa 3 dni)
  // Zwykłe (do podmiany, gdy będą kolejne emotki Water Shop™)
  get hello() { return E.HELLO; },
  get alert() { return E.ALERT; },
  get rules() { return E.RULES; },
  get heart() { return E.LOVE; },
  drop: '💧',
  get mail() { return E.INVITE; },
  get search() { return E.METHOD; },
  get calendar() { return E.CALENDAR; },
  get no() { return E.NO; },
  get yes() { return E.YES; },
  get door() { return E.LEFT; },
  get person() { return E.PERSON; },
  get gift() { return E.GIVEAWAY; },
  get trophy() { return E.TROPHY; },
  get timer() { return E.TIMER; },
  get people() { return E.PEOPLE; },
  get pin() { return E.PIN; },
  get confetti() { return E.JOIN; },
  get list() { return E.LIST; },
  get crown() { return E.CROWN; },
};

// Pasek po lewej we wszystkich panelach — wodny niebieski.
const ACCENT = 0x2fa8ff;

// Minimalny wiek konta (w dniach), żeby zaproszenie się liczyło. Zmienisz: /zaproszenia-admin min-wiek.
const DEFAULT_MIN_ACCOUNT_DAYS = 30;
const MULTI_BURST = { count: 5, windowMs: 10 * 60_000 }; // tyle wejść z linku jednej osoby w tym czasie = podejrzane
const DAY_MS = 86_400_000;
const DEFAULT_DAILY_LC_CHANNEL = '1567212865557889284'; // kanał dzienne LC Water Shop™
const DEFAULT_INVITES_CHANNEL = '1442885873149415544'; // kanał info o zaproszeniach Water Shop™


// ═══ BAZA DANYCH (data/serwery/<ID serwera>.json) ═══════════════════════

const __dirname = dirname(fileURLToPath(import.meta.url));
const guildsDir = join(__dirname, 'data', 'serwery');
const kopieDir = join(__dirname, 'data', 'kopie'); // kopie baz: ostatnia.json (każdy zapis) + jedna na godzinę
const store = new Map();

const emptyInvites = () => ({ regular: 0, left: 0, fake: 0, bonus: 0 });
// Fałszywe (za młode konta) nie wchodzą do „regular”, więc nie są odejmowane drugi raz.
const inviteTotal = (s) => (s ? s.regular - s.left + s.bonus : 0);

function defaultGuild() {
  return {
    settings: {
      welcomeChannelId: null, invitesChannelId: DEFAULT_INVITES_CHANNEL,
      rulesChannelId: null, rulesUrl: null, autoroleId: null,
      minAccountDays: DEFAULT_MIN_ACCOUNT_DAYS,
      ownerRoleIds: [], verifyRoleId: null,
      ticketCategoryId: null, sellerRoleId: null, ticketLogsChannelId: null, nagrodyLogChannelId: null, zmianyChannelId: null, rozliczeniaChannelId: null, rozliczeniaLogChannelId: null, zawieszonyRoleId: null,
      ticketCategories: { zakup: null, sprzedaz: null, nagroda: null, pomoc: null, oczekujace: null }, // osobna kategoria na typ + „oczekujące” (przejęte)
      lcChannelId: null, dailyLcChannelId: DEFAULT_DAILY_LC_CHANNEL,
      urlopyChannelId: null, urlopyLogChannelId: null, urlopRoleId: null,
      czyLegit: { channelId: null, messageId: null }, // panel „Czy legit” (nowy albo podpięty stary)
    },
    invites: {}, // userId -> { regular, left, fake, bonus }
    joins: {},   // memberId -> { inviterId, vanity, code, fake, left, at, accountAt }
    limits: {},   // userId -> limit PLN (0 = NO LIMIT)
    urlopy: {},      // userId -> trwający urlop { from, to, dni, powod, hadSellerRole }
    urlopyHist: {},  // userId -> [{ from, to, dni, powod }] (raz w miesiącu)
    przejecia: {}, // userId -> ile ticketów naraz może mieć przejętych (domyślnie 1)
    tickets: {},  // channelId -> { number, userId, tryb, pln, waluta, metoda, claimedBy, status, … }
    dailyLc: {},  // 'RRRR-MM-DD' -> { count, amount, messageId }
    counters: { ticket: 0, lc: 0 },
    cenniki: startCenniki(),  // key -> { key, name, rate, rate50, unit, panel: { channelId, messageId } }
    panels: {},   // typ panelu -> { channelId, messageId, url } (gdzie wysłano /panel — do przycisków-linków)
    skup: { min: 20, procent: '40-70%', oferty: START_SKUP.map((o) => ({ ...o })) },
    procenty: {},    // klucz serwera z listy (cennik albo 'inne') -> % od zakupu (zmiany z panelu; reszta domyślna)
    rozliczenia: {}, // id -> { sellerId, amount, obrot, count, tickets[], dane, status, … }
    rozliczeniaBatches: {}, // id -> { ids[], at, dane, channelId, messageId }
    rozlTesty: {},   // /rozliczenia test (nie liczą się nigdzie)
    prowizje: {},    // metoda -> { fee, min } (zmiany z panelu administracji)
    warns: {},       // userId -> [{ id, by, reason, at }] (3/3 = utrata rang)
    upomnienia: {},  // userId -> [{ id, by, reason, at }]
    kolo: { used: {} },  // koło fortuny: userId -> wykorzystane obroty
    drop: { last: {}, statusSince: {} }, // statusSince: userId -> od kiedy ma .gg/watershop w statusie  // drop: userId -> czas ostatniego losowania // panel „Sprzedaj itemy”: oferty = [{ serwer, co, cena }]
    konkursy: {}, // messageId -> { prize, liczba, wymagania, endsAt, participants, winners, by, channelId, ended, endedAt }
  };
}

/** Cenniki ze screenów (start, gdy serwer nie ma jeszcze żadnego). */
const START_CENNIKI = [
  ['Anarchia Lifesteal', 10500, '10500', 11000, '11000', null],
  ['Anarchia Boxpvp', 9000, '9000', 9500, '9500', null],
  ['Pyk MC', 11000, '11000', 11500, '11500', null],
  ['Donut SMP', 10000000, '10M', 10000000, '10M', null],
  ['Minestar Lifesteal', 5000, '5000', 5500, '5500', null],
  ['Minestar Skypvp', 3.5, '3.5', 4, '4', 'odlamki'],
  ['Strychamc Lifesteal', 11000, '11000', 11500, '11500', null],
];
// Stałe oferty skupu (panel „Sprzedaj itemy”) — ze zrzutu cennika administracji.
const START_SKUP = [
  { serwer: 'Anarchia Lifesteal', co: '100 000$', cena: '6 zł' },
  { serwer: 'Anarchia Boxpvp', co: '25 000$', cena: '1 zł' },
  { serwer: 'Minestar Skypvp', co: '100 000$', cena: '5.5 zł' },
];
function startCenniki() {
  return Object.fromEntries(START_CENNIKI.map(([name, rate, rateText, rate50, rate50Text, unit]) => {
    const key = cennikKey(name);
    return [key, { key, name, rate, rateText, rate50, rate50Text, unit, emoji: null, updatedAt: null, panel: null }];
  }));
}

/** Baza z zapisanego pliku. Rzuca błąd, gdy plik jest uszkodzony. */
function parseGuild(text) {
  const saved = JSON.parse(text);
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('to nie jest baza serwera');
  const g = defaultGuild();
  Object.assign(g.settings, saved.settings ?? {});
  g.settings.czyLegit ??= { channelId: null, messageId: null };
  g.settings.dailyLcChannelId ??= DEFAULT_DAILY_LC_CHANNEL;
  g.settings.invitesChannelId ??= DEFAULT_INVITES_CHANNEL;
  g.invites = saved.invites ?? {};
  g.invitesResetAt = saved.invitesResetAt ?? 0;
  g.joins = saved.joins ?? {};
  g.konkursy = saved.konkursy ?? {};
  g.cenniki = saved.cenniki && Object.keys(saved.cenniki).length ? saved.cenniki : startCenniki();
  g.tickets = saved.tickets ?? {};
  g.limits = saved.limits ?? {};
  g.przejecia = saved.przejecia ?? {};
  g.urlopy = saved.urlopy ?? {};
  g.urlopyHist = saved.urlopyHist ?? {};
  g.dailyLc = saved.dailyLc ?? {};
  g.counters = { ticket: 0, lc: 0, ...(saved.counters ?? {}) };
  g.panels = saved.panels ?? {};
  g.skup = { ...g.skup, ...(saved.skup ?? {}) };
  if (!g.skup.oferty?.length) g.skup.oferty = START_SKUP.map((o) => ({ ...o }));
  for (const o of g.skup.oferty) if (o.serwer === 'Anarchia Boxpvp' && o.co === '10 000$' && o.cena === '1 zł') o.co = '25 000$'; // nowa stawka Box
  g.kolo = { used: {}, ...(saved.kolo ?? {}) };
  g.warns = saved.warns ?? {};
  g.prowizje = saved.prowizje ?? {};
  g.procenty = saved.procenty && !Array.isArray(saved.procenty) ? saved.procenty : {};
  g.rozliczenia = saved.rozliczenia ?? {};
  g.rozliczeniaBatches = saved.rozliczeniaBatches ?? {};
  g.rozlTesty = saved.rozlTesty ?? {}; // /rozliczenia test — osobno, nigdzie się nie liczą
  applyProwizje(g);
  g.upomnienia = saved.upomnienia ?? {};
  g.drop = { last: {}, statusSince: {}, ...(saved.drop ?? {}) };
  g.drop.statusSince ??= {};
  return g;
}

/** Kopie bazy od najnowszej: ostatnia.json, potem godzinowe. */
function kopieOf(id) {
  let files = [];
  try { files = readdirSync(join(kopieDir, id)); } catch { /* brak kopii */ }
  const hourly = files.filter((f) => /^\d{4}-\d\d-\d\dT\d\d\.json$/.test(f)).sort().reverse();
  return [...(files.includes('ostatnia.json') ? ['ostatnia.json'] : []), ...hourly];
}

function guild(id) {
  if (store.has(id)) return store.get(id);
  const file = join(guildsDir, `${id}.json`);
  let g = null;
  if (existsSync(file)) {
    const text = readFileSync(file, 'utf8'); // błąd odczytu dysku → wyjątek, nic nie nadpisujemy
    try { g = parseGuild(text); } catch (e) { g = recoverGuild(id, file, e); }
  }
  g ??= defaultGuild();
  store.set(id, g);
  return g;
}

/** Uszkodzona baza: plik odkładany na bok, wczytywana najnowsza dobra kopia. Zapisywanie działa dalej. */
function recoverGuild(id, file, err) {
  console.error(`⚠️ Baza: uszkodzony plik ${file} (${err.message}).`);
  let g = null;
  for (const f of kopieOf(id)) {
    try {
      g = parseGuild(readFileSync(join(kopieDir, id, f), 'utf8'));
      console.error(`✅ Baza: przywrócona z kopii ${f}.`);
      break;
    } catch (e) { console.error(`⚠️ Baza: kopia ${f} też jest uszkodzona (${e.message}).`); }
  }
  if (!g) console.error('❌ Baza: brak dobrej kopii — zaczynam od pustej. Nowe dane będą zapisywane.');
  if (!process.argv.includes('--check')) {
    const aside = `${file}.uszkodzony-${Date.now()}`;
    renameSync(file, aside);
    console.error(`   Uszkodzony plik zostaje w ${aside}.`);
    g ??= defaultGuild();
    writeGuild(id, g);
  }
  return g;
}

/** Zapis przez plik tymczasowy, z wypchnięciem na dysk — przerwany zapis nie psuje pliku. */
function writeAtomic(file, text) {
  const tmp = `${file}.tmp`;
  const fd = openSync(tmp, 'w');
  try { writeFileSync(fd, text); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(tmp, file);
}

const KOPIE_HOURS = 24; // tyle najnowszych kopii godzinowych zostaje…
const KOPIE_DAYS = 7;   // …oraz ostatnia kopia z każdego z tylu dni
function writeGuild(id, g) {
  mkdirSync(guildsDir, { recursive: true });
  const text = JSON.stringify(g, null, 2);
  writeAtomic(join(guildsDir, `${id}.json`), text);
  try {
    const dir = join(kopieDir, id);
    mkdirSync(dir, { recursive: true });
    writeAtomic(join(dir, 'ostatnia.json'), text);
    const hour = join(dir, `${new Date().toISOString().slice(0, 13)}.json`);
    if (existsSync(hour)) return;
    writeAtomic(hour, text);
    const days = new Set();
    kopieOf(id).filter((f) => f !== 'ostatnia.json').forEach((f, n) => {
      const day = f.slice(0, 10);
      const keep = n < KOPIE_HOURS || (!days.has(day) && days.size < KOPIE_DAYS);
      days.add(day);
      if (!keep) unlinkSync(join(dir, f));
    });
  } catch (e) { console.error('⚠️ Baza: kopia zapasowa nie zapisana:', e.message); }
}

function saveGuild(id) {
  const g = store.get(id);
  if (!g || process.argv.includes('--check')) return;
  writeGuild(id, g);
}

function updateGuild(id, fn) { const g = guild(id); fn(g); saveGuild(id); return g; }


// ═══ LOGIKA ZAPROSZEŃ ══════════════════════════════════════════════════

const accountAgeDays = (createdAt, now = Date.now()) => (now - createdAt) / DAY_MS;

/**
 * Liczniki zaproszeń zawsze przeliczane z listy wejść (g.joins) — ranking, /sprawdz i /zaproszenia pokazują to samo.
 * Bonus i data resetu zostają. Po /zaproszenia reset liczą się tylko wejścia po resecie.
 */
function recountInvites(g) {
  const old = g.invites ?? {};
  const next = {};
  for (const [id, st] of Object.entries(old)) if (st.bonus || st.resetAt) next[id] = { ...emptyInvites(), bonus: st.bonus ?? 0, ...(st.resetAt ? { resetAt: st.resetAt } : {}) };
  for (const [memberId, e] of Object.entries(g.joins ?? {})) {
    if (!e.inviterId || e.inviterId === memberId) continue;
    const resetAt = Math.max(old[e.inviterId]?.resetAt ?? 0, g.invitesResetAt ?? 0);
    if (e.at <= resetAt) continue;
    const st = (next[e.inviterId] ??= emptyInvites());
    if (old[e.inviterId]?.resetAt) st.resetAt = old[e.inviterId].resetAt;
    if (e.fake) st.fake++;
    else { st.regular++; if (e.left) st.left++; }
  }
  g.invites = next;
}

/**
 * Zapisuje wejście. found = { inviterId?, code?, vanity?, unknown? }.
 * Konto młodsze niż minAccountDays → zaproszenie „za młode konto” (nie liczy się).
 */
function applyJoin(g, memberId, found, accountCreatedAt, now = Date.now()) {
  const minDays = g.settings.minAccountDays ?? DEFAULT_MIN_ACCOUNT_DAYS;
  const fake = accountAgeDays(accountCreatedAt, now) < minDays || Boolean(found.multi);
  const inviterId = found.inviterId && found.inviterId !== memberId ? found.inviterId : null;
  g.joins[memberId] = {
    inviterId, vanity: Boolean(found.vanity), code: found.code ?? null,
    fake, multi: found.multi ?? null, left: false, at: now, accountAt: accountCreatedAt,
  };
  recountInvites(g);
  return g.joins[memberId];
}

/** Wyjście: zaproszenie, które się liczyło, przechodzi do „wyszło”. */
function applyLeave(g, memberId) {
  const entry = g.joins[memberId];
  if (!entry || entry.left) return entry ?? null;
  entry.left = true;
  recountInvites(g);
  return entry;
}

/** Ostatnie osoby zaproszone przez użytkownika. */
function invitedBy(g, inviterId, limit = 10) {
  const resetAt = Math.max(g.invites?.[inviterId]?.resetAt ?? 0, g.invitesResetAt ?? 0);
  return Object.entries(g.joins)
    .filter(([id, e]) => e.inviterId === inviterId && id !== inviterId && e.at > resetAt)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, limit);
}


// ═══ WIDOKI COMPONENTS V2 ══════════════════════════════════════════════

const V2 = MessageFlags.IsComponentsV2;
const V2_EPHEMERAL = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

const ts = (ms, fmt = 'R') => `<t:${Math.floor(ms / 1000)}:${fmt}>`;
const upper = (s) => String(s).toLocaleUpperCase('pl-PL');
const NAME = () => brand.name;
const code = (v) => `\`${String(v ?? '-').replace(/`/g, 'ˋ')}\``;
const isUrl = (s) => typeof s === 'string' && /^https?:\/\/\S+$/i.test(s);
const chRef = (id) => (id ? `<#${id}>` : '`brak`');
const roleRef = (id) => (id ? `<@&${id}>` : '`brak`');
const daysPl = (n) => `${n} ${n === 1 ? 'dzień' : 'dni'}`;

// Styl Water Shop™:   ## ```🌊 ・ Water Shop™ × Czy Jesteśmy Legit```
//                     > <fala> **Etykieta:** `wartość`
//                     -# 🌊 © 2026 Water Shop™
const title = (text, _emoji, big = false) => {
  const inner = `\`\`\`${brand.titleEmoji} ・ ${brand.name} × ${text}\`\`\``;
  return big ? `# **${inner}**` : `## ${inner}`;
};
const arrowRow = (label, value) => `> ${emojis.arrow} **${label}:** ${value}`;
const line = (emoji, text) => `> ${emoji} × ${text}`;
const footerText = (extra) => `-# ${brand.titleEmoji} © ${new Date().getFullYear()} ${brand.name}${extra ? ` × ${extra}` : ''}`;

/** Linia między częściami panelu: tytuł | treść | baner | stopka (kilka bloków tekstu pod rząd bez linii). */
function addSeparators(c) {
  const list = c.components ?? [];
  const group = (x, n) => {
    const t = x?.data?.type;
    if (t === ComponentType.Separator) return 'sep';
    if (n === 0 && t === ComponentType.TextDisplay && /^#{1,3} /.test(x.data.content ?? '')) return 'title';
    if (t === ComponentType.MediaGallery) return 'media';
    if (t === ComponentType.ActionRow) return 'actions';
    return 'text';
  };
  const out = [];
  list.forEach((x, n) => {
    const prevIdx = out.length - 1;
    if (prevIdx >= 0) {
      const prev = out[prevIdx];
      const pg = group(prev, prev === list[0] ? 0 : 1);
      const g = group(x, n);
      if (g !== 'sep' && pg !== 'sep' && g !== pg) out.push(new SeparatorBuilder().setDivider(true));
    }
    out.push(x);
  });
  list.splice(0, list.length, ...out);
}

/** Blok tekstu: string zostaje, [etykieta, wartość] → wiersz ze strzałką, null/false pomijane. */
function blockText(b) {
  if (b == null || b === false) return '';
  if (!Array.isArray(b)) return String(b);
  return b.filter((x) => x != null && x !== false && x !== '')
    .map((x) => (Array.isArray(x) ? arrowRow(x[0], x[1]) : x))
    .join('\n');
}

// bannerLast: przyciski nad banerem (jak w cennikach); footerExtra: dopisek w stopce.
function panel({ title: t, emoji, big = false, blocks = [], g = null, banner = null, rows = [], bannerLast = false, footerExtra = null }) {
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  if (t) c.addTextDisplayComponents((x) => x.setContent(title(t, emoji, big)));
  for (const b of blocks) {
    const text = blockText(b);
    if (text) c.addTextDisplayComponents((x) => x.setContent(text));
  }
  if (banner && !bannerLast) addBanner(c, g, banner);
  for (const r of rows) if (r?.length) c.addActionRowComponents((ar) => ar.setComponents(...r));
  if (banner && bannerLast) addBanner(c, g, banner);
  addSeparators(c);
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent(footerText(footerExtra)));
  return c;
}

const notice = (text) => new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents((t) => t.setContent(text));
const ok = (text) => notice(`### ${emojis.yes} × ${text}`);
const fail = (text) => notice(`### ${emojis.no} × ${text}`);


// ─── Banery (folder banery/ obok index.js) ─────────────────────────────
// Pliki: witamy.png, zaproszenia.png, konkurs.png, czy-legit.png, cenniki.png, kalkulator.png, regulamin.png, weryfikacja.png, tickety.png (też .jpg/.webp/.gif).

const bannerDir = join(__dirname, 'banery');
const BANNER_KEYS = ['witamy', 'zaproszenia', 'konkurs', 'czy-legit', 'cenniki', 'kalkulator', 'regulamin', 'weryfikacja', 'tickety', 'sprzedaj', 'metody', 'kolo-fortuny', 'drop', 'nagrody'];
const BANNER_RE = /^(?:baner[-_ ]?)?(.+?)(?:\s*\(\d+\))?\.(jpe?g|png|webp|gif)$/i;
const simplify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

function findBannerFile(key) {
  let files;
  try { files = readdirSync(bannerDir); } catch { return null; }
  for (const f of files) {
    const m = BANNER_RE.exec(f);
    if (m && simplify(m[1]) === simplify(key)) {
      return { path: join(bannerDir, f), name: `${key}.${m[2].toLowerCase().replace('jpeg', 'jpg')}` };
    }
  }
  return null;
}

function addBanner(c, g, key) {
  const file = findBannerFile(key);
  if (file) c.addMediaGalleryComponents((gal) => gal.addItems((it) => it.setURL(`attachment://${file.name}`)));
  return c;
}

function bannerAttachments(components) {
  const json = JSON.stringify(components.map((c) => (typeof c.toJSON === 'function' ? c.toJSON() : c)));
  const names = new Set([...json.matchAll(/attachment:\/\/([\w.-]+)/g)].map((m) => m[1]));
  const out = [];
  for (const name of names) {
    const file = findBannerFile(name.replace(/\.[a-z]+$/i, ''));
    if (file) out.push(new AttachmentBuilder(file.path, { name: file.name }));
  }
  return out;
}

/** Wiadomość V2 z dołączonymi banerami. Ping idzie jako osobny tekst nad panelem (V2 nie ma pola content). */
function v2(components, { ephemeral = false, content, ...rest } = {}) {
  const list = [].concat(components);
  if (content) list.unshift(new TextDisplayBuilder().setContent(content));
  return { components: list, files: bannerAttachments(list), flags: ephemeral ? V2_EPHEMERAL : V2, ...rest };
}

function bannerReport() {
  const found = BANNER_KEYS.filter((k) => findBannerFile(k));
  return found.length ? `banery: ${found.join(', ')}` : 'brak banerów w folderze banery/ (panele bez obrazka)';
}


// ─── Powitanie ────────────────────────────────────────────

function inviteInfo(g, member) {
  const entry = g.joins?.[member.id];
  if (!entry) return null;
  if (entry.vanity) return `-# ${emojis.search} × **Dołączyłeś** przez link **.gg/${member.guild.vanityURLCode ?? brand.vanityFallback}**`;
  if (entry.inviterId) {
    return `-# ${emojis.search} × **Zostałeś zaproszony** przez <@${entry.inviterId}>, który posiada **teraz** \`${inviteTotal(g.invites?.[entry.inviterId])}\` zaproszeń.`;
  }
  return null;
}

function welcomeView(member, g) {
  const s = g.settings;
  const rulesRef = s.rulesChannelId ? `<#${s.rulesChannelId}>` : (isUrl(s.rulesUrl) ? `[regulamin](${s.rulesUrl})` : null);
  return panel({
    title: 'Nowa Osoba', emoji: '👋', g, banner: 'witamy',
    blocks: [
      [
        `> ${emojis.hello} × **Hejka ${member}!** Miło Cię widzieć na **${NAME()}**. Jest nam **mega miło**, że wpadłeś. Rozgość się!`,
        `> -# ${emojis.alert}  **Przypominamy** — __nieprzestrzeganie__ regulaminu może skończyć się __wyrzuceniem__ z serwera!`,
      ],
      inviteInfo(g, member),
      [
        `> ${emojis.rules}  × **Sprawdź nasz regulamin${rulesRef ? ` (${rulesRef})` : ''}**`,
        '> Zanim zaczniesz __zakupy__ — **obczaj dokładnie regulamin**',
        `> ${emojis.heart} × **Dzięki, że jesteś!** Zawitałeś do nas jako **\`${member.guild.memberCount}\` użytkownik!**`,
      ],
    ],
  });
}

// ─── Anty-multi ───────────────────────────────────────────
/**
 * Czy wchodzące konto wygląda na multikonto zapraszającego? Zwraca powód albo null.
 * user/inviter: { id, avatar }. recentFromInviter = wejścia z jego linku w ostatnich 10 min.
 */
function detectMulti(user, inviter, recentFromInviter = 0) {
  if (!inviter) return null;
  if (user.avatar && inviter.avatar && user.avatar === inviter.avatar) return 'ten sam awatar co zapraszający';
  if (recentFromInviter + 1 >= MULTI_BURST.count) return `${recentFromInviter + 1} wejść z tego linku w ${MULTI_BURST.windowMs / 60_000} min`;
  return null;
}

/** Podejrzane cechy wejścia (anty-multi). */
function multiFlags(member, g, rejoin) {
  const entry = g.joins[member.id];
  const flags = [];
  if (!member.user.avatar) flags.push('domyślny awatar');
  if (Math.floor(accountAgeDays(member.user.createdTimestamp)) < (g.settings.minAccountDays ?? DEFAULT_MIN_ACCOUNT_DAYS)) flags.push('młode konto');
  if (rejoin) flags.push('ponowne wejście');
  return flags;
}

/** Log na kanale zaproszeń: kto wszedł, czyj link, czy się liczy. */
function inviteJoinView(member, g, found, flags = []) {
  const entry = g.joins[member.id];
  const minDays = g.settings.minAccountDays;
  const src = found.vanity
    ? `przez link **.gg/${member.guild.vanityURLCode ?? brand.vanityFallback}**`
    : entry?.inviterId
      ? `z zaproszenia od <@${entry.inviterId}>, który ma **teraz ${inviteTotal(g.invites[entry.inviterId])}** zaproszeń`
      : '*(nie udało się ustalić linku)*';
  const age = Math.floor(accountAgeDays(member.user.createdTimestamp));
  return panel({
    title: 'Zaproszenia', emoji: '📩', g, banner: 'zaproszenia',
    blocks: [
      line(emojis.mail, `${member} właśnie **zawitał/a** do nas ${src}.`),
      [
        ['Konto założone', `${ts(member.user.createdTimestamp, 'D')} (${daysPl(age)} temu)`],
        entry?.inviterId
          ? ['Zaproszenie', entry.fake ? `${emojis.no} **nie liczy się**` : `${emojis.yes} **liczy się**`]
          : null,
      ],
      entry?.inviterId && entry.multi
        ? `> ${emojis.alert} **Wykryto multikonto:** ${entry.multi} — zaproszenie się nie liczy.`
        : entry?.inviterId && entry.fake
          ? `-# ${emojis.no} Konto ma mniej niż ${daysPl(minDays)} — zaproszenie się nie liczy.`
          : null,
      flags.length ? `-# ${emojis.alert} Uwaga: ${flags.join(' · ')}` : null,
    ],
  });
}

function invitesView(user, g) {
  const st = g.invites[user.id] ?? emptyInvites();
  const recent = invitedBy(g, user.id).map(([id, e]) => {
    const status = e.fake ? `${emojis.no} za młode konto` : e.left ? `${emojis.door} wyszedł/a` : `${emojis.yes} liczy się`;
    return `> <@${id}> — ${status} · ${ts(e.at)}`;
  });
  return panel({
    title: 'Zaproszenia', emoji: '📩', g,
    blocks: [
      line(emojis.mail, `${user} posiada **${inviteTotal(st)}** zaproszeń`),
      [
        ['Prawdziwe', code(st.regular)],
        ['Wyszło', code(st.left)],
        ['Za młode konta', code(st.fake)],
        ['Bonus', code(st.bonus)],
      ],
      recent.length ? [`**${emojis.person} Ostatnio zaproszeni:**`, ...recent] : null,
      `-# Liczą się tylko konta starsze niż ${daysPl(g.settings.minAccountDays)}.`,
    ],
  });
}

/** /sprawdz zaproszenia — pełna lista osób zaproszonych przez użytkownika. */
const SPRAWDZ_PER_PAGE = 20;
function invitedListView(user, g, page = 0) {
  const st = g.invites[user.id] ?? emptyInvites();
  const all = invitedBy(g, user.id, Infinity);
  const pages = Math.max(1, Math.ceil(all.length / SPRAWDZ_PER_PAGE));
  page = Math.min(Math.max(0, page), pages - 1);
  const rows = all.slice(page * SPRAWDZ_PER_PAGE, (page + 1) * SPRAWDZ_PER_PAGE).map(([id, e], n) => {
    const status = e.multi ? `${emojis.alert} multikonto` : e.fake ? `${emojis.no} za młode konto` : e.left ? `${emojis.door} wyszedł/a` : `${emojis.yes} liczy się`;
    return `\`${String(page * SPRAWDZ_PER_PAGE + n + 1).padStart(2, '0')}\` <@${id}> — ${status} · ${ts(e.at)}`;
  });
  const c = panel({
    title: 'Zaproszeni', g,
    blocks: [
      line(emojis.mail, `${user} zaprosił/a **${all.length}** osób · liczy się **${inviteTotal(st)}**`),
      rows.length ? rows.join('\n') : '> *Nikogo jeszcze nie zaprosił/a.*',
      pages > 1 ? `-# Strona ${page + 1}/${pages}` : null,
    ],
  });
  if (pages > 1) {
    c.addActionRowComponents(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`zaproszeni:${user.id}:${page - 1}`).setEmoji(E.PREV).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
      new ButtonBuilder().setCustomId(`zaproszeni:${user.id}:${page + 1}`).setEmoji(E.NEXT).setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1),
    ));
  }
  return c;
}

const TOP_LIMIT = 25;
function invitesRanking(g) {
  const medals = [E.TOP1, E.TOP2, E.TOP3];
  const top = Object.entries(g.invites)
    .map(([id, s]) => [id, inviteTotal(s)])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_LIMIT);
  const list = top.length
    ? top.map(([id, n], idx) => `> **${medals[idx] ?? `${idx + 1}.`}** <@${id}> ${emojis.arrow} **${n}** zaproszeń`).join('\n')
    : '> *Brak danych.*';
  return panel({ title: 'Ranking Zaproszeń', emoji: '🏆', g, blocks: [list] });
}

function settingsView(g) {
  const s = g.settings;
  return panel({
    title: 'Ustawienia', emoji: '⚙️', g,
    blocks: [[
      ['Kanał powitań', chRef(s.welcomeChannelId)],
      ['Kanał zaproszeń', chRef(s.invitesChannelId)],
      ['Regulamin', s.rulesChannelId ? chRef(s.rulesChannelId) : (isUrl(s.rulesUrl) ? `[link](${s.rulesUrl})` : '`brak`')],
      ['Autorola', roleRef(s.autoroleId)],
      ['Rola weryfikacji', roleRef(s.verifyRoleId)],
      ['Ownerzy (cenniki)', ['właściciel serwera', ...(s.ownerRoleIds ?? []).map((r) => `<@&${r}>`)].join(', ')],
      ['Min. wiek konta', code(daysPl(s.minAccountDays))],
      ['Kategoria ticketów (domyślna)', chRef(s.ticketCategoryId)],
      ...Object.entries(TICKET_TYPES).map(([k, tt]) => [`Kategoria ${tt.title}`, chRef(s.ticketCategories?.[k] ?? s.ticketCategoryId)]),
      ['Kategoria oczekujące (przejęte)', chRef(s.ticketCategories?.oczekujace)],
      ...ZAKUP_RANGES.map((r) => [`Zakupy ${r.key} zł`, chRef(s.zakupKategorie?.[r.key])]),
      ['Urlopy (kanał / logi)', `${chRef(s.urlopyChannelId)} / ${chRef(s.urlopyLogChannelId)}`],
      ['Rola urlop', roleRef(s.urlopRoleId)],
      ['Rangi bonusów', BONUS_TIERS.map((b) => `${b.name} ${roleRef(s.bonusRoles?.[b.name] ?? DEFAULT_BONUS_ROLES[b.name])}`).join(' · ')],
      ['Logi ticketów', chRef(s.ticketLogsChannelId)],
      ['Logi wygranych (koło, drop)', chRef(s.nagrodyLogChannelId)],
      ['Ranga Status (drop bez wymagań)', roleRef(s.statusRoleId)],
      ['Owner mode (30 s dla ownerów)', s.ownerMode ? '`włączony`' : '`wyłączony`'],
      ['Kanał zmian (warny, upomnienia)', chRef(s.zmianyChannelId)],
      ['Rozliczenia (lista / logi)', `${chRef(s.rozliczeniaChannelId)} / ${chRef(s.rozliczeniaLogChannelId)}`],
      ['Rola zawieszony (rozliczenia)', roleRef(s.zawieszonyRoleId)],
      ['Realizatorzy', roleRef(s.sellerRoleId)],
      ['Kanał legit checków', `${chRef(s.lcChannelId)} · ostatni #${g.counters?.lc ?? 0}`],
      ['Kanał dzienne LC', chRef(s.dailyLcChannelId)],
      ['Czy legit', s.czyLegit?.messageId ? `<#${s.czyLegit.channelId}> \`${s.czyLegit.messageId}\`` : '`brak`'],
      ['Banery', code(BANNER_KEYS.filter((k) => findBannerFile(k)).join(', ') || 'brak')],
    ], '-# Podgląd powitania: `/powitania test`'],
  });
}


// ─── Konkursy (jak w PLN Exchange) ─────────────────────────────────────
// Po zakończeniu panel pokazuje dalej wszystko: nagrodę, liczbę zwycięzców, wymagania, organizatora i datę końca.

function konkursView(k, g) {
  const n = k.participants.length;
  const winnersList = k.winners?.length ? k.winners.map((id) => `<@${id}>`).join(', ') : '`brak uczestników`';
  const rows = [
    line(emojis.gift, `**Nagroda:** ${code(k.prize)}`),
    k.ended ? line(emojis.trophy, `**Zwycięzcy:** ${winnersList}`) : null,
    line(emojis.crown, `**Zwycięzców:** ${code(k.liczba)}`),
    k.ended
      ? line(emojis.timer, `**Zakończony:** ${ts(k.endedAt ?? k.endsAt, 'R')} (${ts(k.endedAt ?? k.endsAt, 'f')})`)
      : line(emojis.timer, `**Koniec:** ${ts(k.endsAt, 'R')} (${ts(k.endsAt, 'f')})`),
    line(emojis.people, `**Uczestnicy:** ${code(n)}`),
    k.wymagania ? line(emojis.pin, `**Wymagania:** ${k.wymagania}`) : null,
    k.by ? line(emojis.person, `**Organizator:** <@${k.by}>`) : null,
  ];
  const listBtn = new ButtonBuilder().setCustomId('konkurs:list').setLabel('Lista uczestników').setEmoji(emojis.list).setStyle(ButtonStyle.Secondary);
  const main = k.ended
    ? new ButtonBuilder().setCustomId('konkurs:done').setLabel('Zakończony').setEmoji(emojis.trophy).setStyle(ButtonStyle.Secondary).setDisabled(true)
    : new ButtonBuilder().setCustomId('konkurs:join').setLabel(`Dołącz · ${n}`).setEmoji(emojis.confetti).setStyle(ButtonStyle.Secondary);
  return panel({
    title: k.ended ? 'Konkurs Zakończony' : 'Konkurs', emoji: '🎁', big: true, g, banner: 'konkurs',
    blocks: [rows], rows: [[main, listBtn]],
  });
}

function konkursParticipantsView(k, g) {
  const list = k.participants;
  return panel({
    title: 'Uczestnicy', emoji: '📋', g,
    blocks: [
      [line(emojis.gift, `**Nagroda:** ${code(k.prize)}`), line(emojis.people, `**Uczestnicy:** ${code(list.length)}`)],
      list.length
        ? list.slice(0, 90).map((id) => `<@${id}>`).join(', ') + (list.length > 90 ? `\n-# …i ${list.length - 90} więcej` : '')
        : '> *Nikt jeszcze nie dołączył.*',
    ],
  });
}

function parseDuration(str) {
  const units = { d: DAY_MS, h: 3_600_000, m: 60_000, s: 1000 };
  let ms = 0;
  for (const m of String(str).matchAll(/(\d+)\s*([dhms])/gi)) ms += Number(m[1]) * units[m[2].toLowerCase()];
  if (!ms && /^\s*\d+\s*$/.test(String(str))) ms = Number(str) * 60_000;
  return ms;
}

/** Losuje zwycięzców. Przy rerollu najpierw spośród tych, którzy jeszcze nie wygrali. */
function drawWinners(pool, count, exclude = []) {
  let candidates = pool.filter((id) => !exclude.includes(id));
  if (candidates.length < Math.min(count, pool.length)) candidates = [...pool];
  const out = [];
  while (out.length < count && candidates.length) out.push(candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0]);
  return out;
}

const finishing = new Set();
/** Kończy konkurs: losuje, zmienia panel na „zakończony” (z wymaganiami itd.), pinguje zwycięzców. */
async function finishKonkurs(client, guildId, messageId, reroll = false) {
  const key = `${guildId}:${messageId}`;
  if (finishing.has(key)) return guild(guildId).konkursy[messageId] ?? null;
  finishing.add(key);
  try {
    const k = guild(guildId).konkursy[messageId];
    if (!k) return null;
    const winners = drawWinners(k.participants, k.liczba, reroll ? (k.winners ?? []) : []);
    const g = updateGuild(guildId, (x) => {
      Object.assign(x.konkursy[messageId], { ended: true, winners, endedAt: reroll ? (k.endedAt ?? Date.now()) : Date.now() });
    });
    const kk = g.konkursy[messageId];
    const ch = await client.channels.fetch(kk.channelId).catch(() => null);
    const msg = ch ? await ch.messages.fetch(messageId).catch(() => null) : null;
    await msg?.edit({ ...v2(konkursView(kk, g)), attachments: [] }).catch((e) => console.error('Konkurs (edycja panelu):', e.message));
    if (ch && winners.length) {
      await ch.send({
        content: `${emojis.confetti} ${reroll ? 'Nowe losowanie! ' : ''}Gratulacje ${winners.map((id) => `<@${id}>`).join(', ')}! ${winners.length === 1 ? 'Wygrywasz' : 'Wygrywacie'} **${kk.prize}**`,
        reply: msg ? { messageReference: messageId, failIfNotExists: false } : undefined,
        allowedMentions: { users: winners },
      }).catch(() => {});
    }
    return kk;
  } finally {
    finishing.delete(key);
  }
}

function latestKonkurs(g, ended) {
  return Object.entries(g.konkursy).filter(([, k]) => Boolean(k.ended) === ended).sort((a, b) => b[1].endsAt - a[1].endsAt)[0]?.[0] ?? null;
}

/** Co 15 s kończy konkursy, którym minął czas (też te, które minęły, gdy bot był wyłączony). */
function startKonkursTimer(client) {
  setInterval(() => {
    for (const [guildId, g] of store) {
      for (const [msgId, k] of Object.entries(g.konkursy ?? {})) {
        if (!k.ended && k.endsAt <= Date.now()) finishKonkurs(client, guildId, msgId).catch((e) => console.error('Konkurs:', e.message));
      }
    }
  }, 15_000);
}


// ─── Czy legit (reakcja NIE = przerwa 3 dni) ───────────────────────────

const CZY_LEGIT_TIMEOUT = 3 * DAY_MS;
const emojiId = (str) => /:(\d+)>$/.exec(str)?.[1] ?? null;
const TAK_ID = emojiId(emojis.tak);
const NIE_ID = emojiId(emojis.nie);
const isTakEmoji = (e) => Boolean((TAK_ID && e?.id === TAK_ID) || /checkmark$|^tak$/i.test(e?.name ?? '') || e?.name === '✅');
const isNieEmoji = (e) => Boolean((NIE_ID && e?.id === NIE_ID) || /^(watershop)?nie$/i.test(e?.name ?? '') || e?.name === '❌');
const isStaff = (member) => SUPER_IDS.has(member.id) || member.permissions.has(PermissionFlagsBits.ManageMessages) || member.permissions.has(PermissionFlagsBits.Administrator);

function czyLegitView(g) {
  return panel({
    title: 'Czy Jesteśmy Legit', g, banner: 'czy-legit',
    blocks: [
      [
        `> ${emojis.arrow} **Jeżeli uważasz**, że **jesteśmy legit** to zaznacz **reakcję** ${emojis.tak} pod tą wiadomością.`,
        `> ${emojis.arrow} **Jeżeli uważasz,** że **nie** jesteśmy legit to zaznacz reakcję ${emojis.nie} pod tą wiadomością.`,
      ],
      `${emojis.arrow} **Zaznaczenie** reakcji ${emojis.nie} bez dowodu **skutkuje natychmiastową** przerwą na 3 dni.`,
    ],
  });
}

function czyLegitDmView(g, until) {
  return panel({
    title: 'Przerwa 3 Dni', g,
    blocks: [[
      `> ${emojis.arrow} Zaznaczyłeś reakcję ${emojis.nie} na „Czy legit” bez dowodu — dostajesz **przerwę na 3 dni**.`,
      `> ${emojis.arrow} Przerwa kończy się ${ts(until, 'R')} (${ts(until, 'f')}). Masz dowód? Napisz do administracji.`,
    ]],
  });
}

/** Bot dodaje reakcje TAK i NIE (gdy emotki nie da się użyć — ✅ / ❌). */
async function addCzyLegitReactions(msg) {
  await msg.react(emojis.tak).catch(() => msg.react('✅').catch(() => {}));
  await msg.react(emojis.nie).catch(() => msg.react('❌').catch(() => {}));
}

const czyLegitCount = (msg) => {
  const r = msg.reactions?.cache?.find((x) => isTakEmoji(x.emoji));
  return Math.max(0, (r?.count ?? 0) - (r?.me ? 1 : 0));
};

/** Reakcja na panelu: TAK zostaje; NIE = reakcja usunięta + przerwa 3 dni (administracja bez przerwy); inne reakcje są usuwane. */
async function onCzyLegitReaction(reaction, user) {
  if (user.bot) return;
  if (reaction.partial) await reaction.fetch().catch(() => null);
  const msg = reaction.message;
  if (!msg?.guild) return;
  const g = guild(msg.guild.id);
  if (!g.settings.czyLegit?.messageId || g.settings.czyLegit.messageId !== msg.id) return;
  if (isTakEmoji(reaction.emoji)) return;
  await reaction.users.remove(user.id).catch(() => {});
  if (!isNieEmoji(reaction.emoji)) return;
  const member = await msg.guild.members.fetch(user.id).catch(() => null);
  if (!member || isStaff(member)) return;
  const until = Date.now() + CZY_LEGIT_TIMEOUT;
  const done = await member.timeout(CZY_LEGIT_TIMEOUT, 'Czy legit — reakcja NIE bez dowodu')
    .then(() => true)
    .catch((e) => { console.error(`Czy legit — przerwa dla ${user.tag} nie nadana (rola bota za nisko albo brak „Moderowanie członków”):`, e.message); return false; });
  if (!done) return;
  console.log(`⏳ Czy legit: ${user.tag} — przerwa 3 dni (reakcja NIE).`);
  await user.send(v2(czyLegitDmView(g, until))).catch(() => {});
}

// ─── Antyspam (pingi i zalewanie czatu) ────────────────────────────────
// Od razu: wiadomości usunięte + przerwa 1 dzień + wpis na kanale logów (bot robi go sam).
// Pomijani: administracja, ownerzy i boty. Realizatorzy są sprawdzani jak każdy. Pojedynczy ping i zwykła odpowiedź na wiadomość się nie liczą.
const SPAM = {
  pingWindow: 10_000, pingMessages: 3, pingMin: 2, // 3 wiadomości w 10 s, w każdej 2+ oznaczenia
  floodWindow: 7_000, floodMessages: 6,            // 6 wiadomości w 7 s
  timeout: DAY_MS,
};
const SPAM_LOG_NAME = 'antyspam-logi';
const spamRecent = new Map();  // serwer:osoba → ostatnie wiadomości { at, pings, msg }
const spamCaught = new Map();  // serwer:osoba → kiedy złapany (wiadomości, które jeszcze doszły, też znikają)

/** Kogo antyspam i antylink pomijają. Realizator z samym „Zarządzanie wiadomościami” nie jest administracją. */
function spamExempt(member, g) {
  if (isOwner(member, g) || member.permissions.has(PermissionFlagsBits.Administrator) || member.permissions.has(PermissionFlagsBits.ManageGuild)) return true;
  return isStaff(member) && !member.roles.cache.has(g.settings.sellerRoleId);
}

/** Powód ('ping' | 'flood') albo null. W ticketach liczą się tylko pingi (klient wysyła kody i zdjęcia seriami). */
function spamReason(list, now, inTicket) {
  const pinged = list.filter((x) => x.pings >= SPAM.pingMin && now - x.at < SPAM.pingWindow);
  if (pinged.length >= SPAM.pingMessages) return 'ping';
  if (!inTicket && list.filter((x) => now - x.at < SPAM.floodWindow).length >= SPAM.floodMessages) return 'flood';
  return null;
}

/** Ile osób i ról oznaczono (bez siebie, botów i osoby, na której wiadomość się odpowiada). */
function countPings(msg) {
  const replied = msg.mentions.repliedUser?.id;
  return [...msg.mentions.users.values()].filter((u) => !u.bot && u.id !== msg.author.id && u.id !== replied).length + msg.mentions.roles.size;
}

async function onSpamCheck(msg) {
  if (!msg.guild || msg.author.bot || msg.webhookId || msg.system) return;
  const g = guild(msg.guild.id);
  const now = Date.now();
  const key = `${msg.guild.id}:${msg.author.id}`;
  const inTicket = Boolean(g.tickets?.[msg.channelId]);
  if (!inTicket && now - (spamCaught.get(key) ?? 0) < 5_000) return void msg.delete().catch(() => {});
  const list = (spamRecent.get(key) ?? []).filter((x) => now - x.at < SPAM.pingWindow);
  // Wiadomości z ticketu zapamiętane bez „flood”, żeby nie liczyły się do czatu.
  if (!inTicket || countPings(msg)) list.push({ at: now, pings: countPings(msg), msg, inTicket });
  spamRecent.set(key, list);
  if (spamRecent.size > 500) for (const [k, l] of spamRecent) if (!l.length || now - l.at(-1).at > SPAM.pingWindow) spamRecent.delete(k);
  const reason = spamReason(list, now, inTicket);
  if (!reason) return;
  spamRecent.delete(key); // od razu — kolejna wiadomość nie odpala tego drugi raz
  const member = msg.member ?? await msg.guild.members.fetch(msg.author.id).catch(() => null);
  if (!member || spamExempt(member, g)) return;

  spamCaught.set(key, now);
  setTimeout(() => spamCaught.delete(key), 5_000).unref?.();
  // Najpierw przerwa (przestaje pisać), potem sprzątanie. W ticketach nic nie usuwamy.
  let error = null;
  const muted = await member.timeout(SPAM.timeout, reason === 'ping' ? 'Antyspam — pingowanie' : 'Antyspam — zalewanie czatu')
    .then(() => true).catch((e) => { error = e.message; console.error(`Antyspam — przerwa dla ${msg.author.tag} nie nadana (rola bota za nisko albo brak „Wysyłanie na przerwę”):`, e.message); return false; });
  const bad = list.filter((x) => !x.inTicket && (reason === 'flood' || x.pings >= SPAM.pingMin));
  for (const x of bad) x.msg.delete().catch((e) => { if (e.code !== 10008) console.error('Antyspam (usuwanie):', e.message); });
  console.log(`🛡️ Antyspam: ${msg.author.tag} — ${reason === 'ping' ? 'pingi' : 'zalewanie czatu'} → ${muted ? 'przerwa 1 dzień' : 'przerwa nie nadana'}`);
  const info = await msg.channel.send(v2(antyspamView(g, msg.author.id, reason, muted), { allowedMentions: { users: [msg.author.id] } }))
    .catch((e) => { console.error('Antyspam:', e.message); return null; });
  if (info) setTimeout(() => info.delete().catch(() => {}), 15_000);
  const logCh = await spamLogChannel(msg.guild);
  await logCh?.send(v2(antyspamLogView(g, { user: msg.author, channelId: msg.channelId, reason, list, removed: bad.length, until: now + SPAM.timeout, error }), { allowedMentions: { parse: [] } }))
    .catch((e) => console.error('Antyspam (log):', e.message));
}

/** Kanał logów antyspamu: zapamiętany, znaleziony po nazwie albo utworzony (widzą go ownerzy i administracja). */
const spamLogCreating = new Map();
async function spamLogChannel(dg) {
  const g = guild(dg.id);
  const saved = g.settings.antyspamLogChannelId && dg.channels.cache.get(g.settings.antyspamLogChannelId);
  if (saved) return saved;
  if (spamLogCreating.has(dg.id)) return spamLogCreating.get(dg.id); // dwie osoby naraz → jeden kanał
  const job = (async () => {
    const allow = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory];
    const parent = dg.channels.cache.get(g.settings.ticketLogsChannelId)?.parentId ?? undefined; // obok logów ticketów
    const ch = dg.channels.cache.find((c) => c.type === ChannelType.GuildText && c.name === SPAM_LOG_NAME)
      ?? await dg.channels.create({
        name: SPAM_LOG_NAME, type: ChannelType.GuildText, parent, reason: 'Logi antyspamu',
        permissionOverwrites: [
          { id: dg.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: dg.members.me.id, allow },
          ...(g.settings.ownerRoleIds ?? []).filter((id) => dg.roles.cache.has(id)).map((id) => ({ id, allow })),
        ],
      }).catch((e) => { console.error('Kanał logów antyspamu:', e.message); return null; });
    if (ch) updateGuild(dg.id, (x) => { x.settings.antyspamLogChannelId = ch.id; });
    return ch;
  })().finally(() => spamLogCreating.delete(dg.id));
  spamLogCreating.set(dg.id, job);
  return job;
}

function antyspamLogView(g, { user, channelId, reason, list, removed, until, error }) {
  return panel({ title: 'Antyspam', g, blocks: [[
    `> ${E.PERSON} **Użytkownik:** <@${user.id}> (${code(user.username)})`,
    `> ${emojis.arrow} **Powód:** ${code(reason === 'ping' ? `pingi — ${list.filter((x) => x.pings >= SPAM.pingMin).length} wiadomości po ${SPAM.pingMin}+ oznaczenia w ${SPAM.pingWindow / 1000} s` : `spam — ${list.filter((x) => list.at(-1).at - x.at < SPAM.floodWindow).length} wiadomości w ${SPAM.floodWindow / 1000} s`)}`,
    `> ${emojis.arrow} **Kanał:** <#${channelId}>`,
    `> ${emojis.arrow} **Usunięte wiadomości:** ${code(removed)}`,
    error ? `> ${E.WARNING} **Przerwa nie nadana:** ${code(error)}` : `> ${E.TIMER} **Przerwa do:** ${ts(until, 'f')} (${ts(until, 'R')})`,
  ]] });
}

function antyspamView(g, userId, reason, muted) {
  const what = reason === 'ping' ? 'nie pinguj tyle razy z rzędu' : 'nie wysyłaj tylu wiadomości naraz';
  return panel({ title: 'Antyspam', g, blocks: [[
    `> ${E.WARNING} <@${userId}>, **${what}**.`,
    muted ? `> ${emojis.arrow} Dostajesz **przerwę na 1 dzień**.` : null,
  ].filter(Boolean)] });
}


// ─── Antylink (zaproszenia na inne serwery) ─────────────────────────────
// Zaproszenie na inny serwer jest usuwane wszędzie, także w ticketach, po edycji i w przekazanych wiadomościach.
// Zaproszenia na ten serwer są dozwolone. Pomijani: administracja i ownerzy.
const HOMOGLYPHS = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', ѕ: 's', і: 'i', ԁ: 'd', ɡ: 'g', ı: 'i', ο: 'o', ν: 'v', ι: 'i', ⅾ: 'd', ց: 'g' };
/** Tekst bez sztuczek: ukryte znaki, ozdobne i podobne litery, %2E, gwiazdki i spoilery. Wielkość liter zostaje (kody ją rozróżniają). */
const plainText = (str) => String(str ?? '')
  .replace(/%([0-7][0-9a-f])/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '')
  .replace(/[^\x00-\x7f]/g, (ch) => HOMOGLYPHS[ch.toLowerCase()] ?? ch)
  .replace(/[*~|`<>]/g, '').replace(/\\/g, '/');
const DOT = String.raw`\s*(?:[.,•·。]|[(\[{]\s*(?:\.|dot|kropka)\s*[)\]}]|\s(?:dot|kropka)\s)\s*`;
const SLASH = String.raw`\s*(?:[/⁄∕]\s*)+`;
const INVITE_RES = [
  new RegExp(String.raw`discord(?:app)?${DOT}(?:gg|com${SLASH}invite)${SLASH}(?:invite${SLASH})?([\w-]{2,})`, 'gi'),
  new RegExp(String.raw`discord:${SLASH}\S*?invite/([\w-]{2,})`, 'gi'),
  new RegExp(String.raw`(?<![a-z0-9])\.\s*gg${SLASH}([\w-]{2,})`, 'gi'), // samo „.gg/kod”
];
// „discord gg kod” bez kropki i ukośnika — usuwane tylko, gdy taki serwer naprawdę istnieje.
const INVITE_WEAK = /discord\s*[.,]?\s*gg[\s/:]+([\w-]{2,})/gi;
const INVITE_SITES = new RegExp(String.raw`(?:dsc${DOT}gg|discord${DOT}(?:me|io|li)|invite${DOT}gg|disboard${DOT}org${SLASH}(?:[a-z]{2}${SLASH})?server|top${DOT}gg${SLASH}(?:[a-z]{2}${SLASH})?servers?|discord${DOT}com${SLASH}servers)${SLASH}([\w-]{2,})`, 'gi');

/** Zaproszenia w tekście: { sure: kody z linków, weak: możliwe kody, sites: linki przez inne strony }. */
function findInvites(raw) {
  const scan = (t) => ({
    sure: [...new Set(INVITE_RES.flatMap((re) => [...t.matchAll(re)].map((m) => m[1])))],
    weak: [...new Set([...t.matchAll(INVITE_WEAK)].map((m) => m[1]))],
    sites: [...t.matchAll(INVITE_SITES)].map((m) => m[0].replace(/\s+/g, '')),
  });
  const text = plainText(raw);
  const a = scan(text);
  if (a.sure.length || a.sites.length) return a;
  const b = scan(text.replace(/\s+/g, '')); // „d i s c o r d . g g / k o d”
  return { sure: b.sure, weak: a.weak, sites: b.sites };
}

const inviteLookup = new Map(); // kod → { at, guildId, name }
/** Serwer, na który prowadzi kod: { guildId, name }; null = nie wiadomo (wygasłe albo Discord nie odpowiada). */
async function lookupInvite(client, code) {
  const hit = inviteLookup.get(code);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit;
  const inv = await Promise.race([client.fetchInvite(code).catch(() => null), new Promise((res) => setTimeout(res, 3000, null))]);
  if (!inv) return null;
  const res = { at: Date.now(), guildId: inv.guild?.id ?? null, name: inv.guild?.name ?? 'grupa' };
  if (inviteLookup.size > 500) inviteLookup.clear();
  inviteLookup.set(code, res);
  return res;
}

/** Pierwsze zaproszenie na inny serwer w tekście ({ link, name }) albo null. */
async function foreignInvite(dg, client, text) {
  const { sure, weak, sites } = findInvites(text);
  if (sites.length) return { link: sites[0], name: null };
  const vanity = (dg.vanityURLCode ?? brand.vanityFallback).toLowerCase();
  const own = (code) => code.toLowerCase() === vanity || inviteCache.get(dg.id)?.has(code);
  const toCheck = [...sure.map((code) => [code, true]), ...weak.filter((c) => !sure.includes(c)).map((code) => [code, false])].filter(([code]) => !own(code));
  if (toCheck.length > 10) return { link: `discord.gg/${toCheck[0][0]}`, name: null };
  for (const [code, isSure] of toCheck) {
    const inv = await lookupInvite(client, code);
    if (inv ? inv.guildId !== dg.id : isSure) return { link: `discord.gg/${code}`, name: inv?.name ?? null };
  }
  return null;
}

/** Cały tekst wiadomości: treść, przekazana wiadomość, ankieta i adresy podglądów (np. skrócony link, który prowadzi do zaproszenia). */
const messageTexts = (msg) => [
  msg.content, msg.poll?.question?.text, ...[...(msg.poll?.answers?.values?.() ?? [])].map((a) => a.text), ...(msg.embeds ?? []).map((e) => e.url),
  ...[...(msg.messageSnapshots?.values?.() ?? [])].flatMap((m) => [m.content, ...(m.embeds ?? []).map((e) => e.url)]),
].filter(Boolean);

async function onLinkCheck(message) {
  const msg = message.partial ? await message.fetch().catch(() => null) : message;
  if (!msg?.guild || !msg.author || msg.author.bot || msg.webhookId || msg.system) return;
  const text = messageTexts(msg).join('\n');
  if (!text) return;
  const { sure, weak, sites } = findInvites(text);
  if (!sure.length && !weak.length && !sites.length) return;
  const g = guild(msg.guild.id);
  const member = msg.member ?? await msg.guild.members.fetch(msg.author.id).catch(() => null);
  if (member && spamExempt(member, g)) return;
  const found = await foreignInvite(msg.guild, msg.client, text);
  if (!found) return;
  const error = await msg.delete().then(() => null).catch((e) => (e.code === 10008 ? 'gone' : e.message));
  if (error === 'gone') return; // już usunięta (np. przez antyspam)
  if (error) console.error('Antylink (usuwanie):', error);
  console.log(`🛡️ Antylink: ${msg.author.tag} — ${found.link}`);
  const info = await msg.channel.send(v2(panel({ title: 'Antylink', g, blocks: [`> ${E.WARNING} <@${msg.author.id}>, **nie wysyłaj zaproszeń na inne serwery**.`] }), { allowedMentions: { users: [msg.author.id] } }))
    .catch((e) => { console.error('Antylink:', e.message); return null; });
  if (info) setTimeout(() => info.delete().catch(() => {}), 15_000);
  const logCh = await spamLogChannel(msg.guild);
  await logCh?.send(v2(antylinkLogView(g, msg.author, msg.channelId, found, error), { allowedMentions: { parse: [] } })).catch((e) => console.error('Antylink (log):', e.message));
}

function antylinkLogView(g, user, channelId, found, error) {
  return panel({ title: 'Antylink', g, blocks: [[
    `> ${E.PERSON} **Użytkownik:** <@${user.id}> (${code(user.username)})`,
    `> ${emojis.arrow} **Zaproszenie:** ${code(found.link.slice(0, 100))}${found.name ? ` — ${code(found.name)}` : ''}`,
    `> ${emojis.arrow} **Kanał:** <#${channelId}>`,
    error ? `> ${E.WARNING} **Wiadomość nie usunięta:** ${code(error)}` : `> ${emojis.arrow} **Wiadomość usunięta**`,
  ]] });
}


/** Link albo ID wiadomości → { channelId, messageId }. */
function parseMessageRef(str, fallbackChannelId) {
  const link = /channels\/(?:\d+|@me)\/(\d+)\/(\d+)/.exec(str ?? '');
  if (link) return { channelId: link[1], messageId: link[2] };
  const id = /^\s*(\d{15,25})\s*$/.exec(str ?? '');
  return id ? { channelId: fallbackChannelId, messageId: id[1] } : null;
}


// ─── Cenniki trybów + kalkulator walut ─────────────────────────────────
// Cennik: ile waluty z gry dostaje się za 1 PLN, osobna stawka dla zakupów od 50 PLN („Stawka 50+”).
// Kalkulator: „Ile otrzymam?” (PLN → waluta) i „Ile muszę dać?” (waluta → PLN), tryb wybierany w okienku.

const PROG_50 = 50; // od tej kwoty (PLN) obowiązuje stawka 50+
const MAX_CENNIKI = 25; // limit listy wyboru Discorda

const cennikKey = (name) => String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'tryb';

/** „16k”, „10 500”, „3,5”, „1.2m”, „200 K” → liczba (null gdy źle). */
function parseAmount(str) {
  const m = /^([\d\s.,]+)\s*(k{1,2}|m|mln)?\s*(zł|zl|pln|\$)?$/i.exec(String(str ?? '').trim());
  if (!m) return null;
  let raw = m[1].replace(/\s/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(raw) && !m[2]) raw = raw.replace(/[.,]/g, ''); // 10.500 / 10,500 = tysiące
  else raw = raw.replace(',', '.');
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  const mult = { k: 1e3, kk: 1e6, m: 1e6, mln: 1e6 }[(m[2] ?? '').toLowerCase()] ?? 1;
  return n * mult;
}

const fmtNum = (n) => Number(n).toLocaleString('pl-PL', { maximumFractionDigits: 2 }).replace(/\u00a0/g, ' ');
/** 210000 → „210k”, 1500000 → „1.5m”, 950 → „950”. */
const fmtShort = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(2)}m` : n >= 1e3 ? `${+(n / 1e3).toFixed(2)}k` : fmtNum(n));
const fmtGame = (n, unit) => {
  const short = fmtShort(n);
  const full = fmtNum(n);
  return `${full}${short !== full ? ` (${short})` : ''}${unit ? ` ${unit}` : ''}`;
};
const fmtPln = (n) => `${Number(n).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u00a0/g, ' ')} PLN`;
const rate50Of = (c) => (c.rate50 > 0 ? c.rate50 : c.rate);
// Stawka tak, jak ją wpisano (np. „16k”, „10500”), a gdy brak — skrót liczby.
const rateText = (c) => c.rateText || fmtShort(c.rate);
const rate50Text = (c) => (c.rate50 > 0 ? (c.rate50Text || fmtShort(c.rate50)) : rateText(c));

/** Ile waluty za `pln` PLN (od 50 PLN — stawka 50+). */
function receiveFor(c, pln, paid = pln) { // paid: kwota przed prowizją — to ona decyduje o stawce 50+
  const rate = paid >= PROG_50 ? rate50Of(c) : c.rate;
  return { amount: Math.round(pln * rate * 100) / 100, rate, plus50: paid >= PROG_50 && rate50Of(c) !== c.rate };
}

/** Najmniej PLN, żeby dostać `want` waluty (do 50 PLN zwykła stawka, od 50 PLN — 50+). Zaokrąglone w górę do grosza. */
function payFor(c, want) {
  const up = (x) => Math.ceil(x * 100 - 1e-6) / 100;
  const options = [];
  const normal = up(want / c.rate);
  if (normal < PROG_50) options.push({ pln: normal, rate: c.rate, plus50: false });
  const big = Math.max(PROG_50, up(want / rate50Of(c)));
  options.push({ pln: big, rate: rate50Of(c), plus50: rate50Of(c) !== c.rate });
  return options.sort((a, b) => a.pln - b.pln)[0];
}

/** Owner = właściciel serwera albo osoba z rolą ownera (`/ustawienia owner`). Tylko oni zmieniają cenniki. */
/** Osoby z pełnym dostępem (jak owner, do wszystkiego). */
const SUPER_IDS = new Set(['509900393241640960']);
const isOwner = (member, g) => SUPER_IDS.has(member.id) || member.guild?.ownerId === member.id
  || (g.settings.ownerRoleIds ?? []).some((r) => member.roles?.cache?.has(r));


function cennikView(c, g) {
  const unit = c.unit ? ` ${c.unit}` : '';
  const bonus = c.rate50 > c.rate ? Math.round((c.rate50 / c.rate - 1) * 1000) / 10 : 0;
  return panel({
    title: `Cennik ${c.name}`, g, banner: 'cenniki', bannerLast: true, footerExtra: `cennik ${c.name.toLowerCase()}`,
    blocks: [
      [
        `> ${emojis.arrow} **Tryb:** ${c.name}`,
        `> ${emojis.arrow} **Za 1 PLN otrzymasz:** ${code(`${rateText(c)}${unit}`)}`,
        `> ${emojis.arrow} **Za 1 PLN w zakupach od ${PROG_50} PLN:** ${code(`${rate50Text(c)}${unit}`)}${bonus ? ` · **+${String(bonus).replace('.', ',')}% więcej** ${E.DIAMOND}` : ''}`,
      ],
      `-# ${emojis.arrow} Cennik jest automatycznie odczytywany podczas tworzenia ticketa zakupu oraz przez kalkulator walut.${c.updatedAt ? ` Aktualizacja: ${ts(c.updatedAt, 'R')}.` : ''}`,
    ],
  });
}

/** Okienko z samą kwotą dla jednego trybu (przyciski na panelu cennika). */
function quickCalcModal(c, kind) {
  return new ModalBuilder().setCustomId(`calc:qform:${kind}:${c.key}`).setTitle(`${kind === 'send' ? 'Ile muszę dać?' : 'Ile otrzymam?'} — ${c.name}`.slice(0, 45)).addLabelComponents(
    new LabelBuilder().setLabel(kind === 'send' ? 'ILE WALUTY CHCESZ OTRZYMAĆ:' : 'ILE PLN CHCESZ WYDAĆ:')
      .setDescription(kind === 'send' ? 'Np. 200k, 1.5m, 4 (k = tysiąc, m = milion)' : 'Np. 20 albo 12,50')
      .setTextInputComponent(new TextInputBuilder().setCustomId('amount').setStyle(TextInputStyle.Short).setPlaceholder(kind === 'send' ? '200k' : '20').setMaxLength(20).setRequired(true)),
  );
}

function cennikListView(g) {
  const list = Object.values(g.cenniki);
  return panel({
    title: 'Cenniki', g, banner: 'cenniki',
    blocks: [
      list.length
        ? list.map((c) => {
          const unit = c.unit ? ` ${c.unit}` : '';
          return `> ${emojis.arrow} **${c.name}**${c.panel ? ` · <#${c.panel.channelId}>` : ''}\n> -# 1 PLN = ${code(`${rateText(c)}${unit}`)} · od ${PROG_50} PLN: ${code(`${rate50Text(c)}${unit}`)}`;
        }).join('\n')
        : '> *Brak cenników — `/cennik dodaj`.*',
      `-# ${emojis.arrow} Policz dokładnie na kanale kalkulatora albo przyciskiem pod cennikiem trybu.`,
    ],
  });
}

function kalkulatorView(g) {
  return panel({
    title: 'Kalkulator', g, banner: 'kalkulator',
    blocks: [
      `> 💸 × **Skorzystaj z naszego zaawansowanego kalkulatora i sprawdź już teraz:**`,
      [
        `> ${emojis.arrow} × Ile **otrzymasz** na wybranym trybie za daną kwotę`,
        `> ${emojis.arrow} × Ile **musisz dać** na wybranym trybie za daną kwotę`,
      ],
    ],
    rows: [[
      new ButtonBuilder().setCustomId('calc:receive').setLabel('Ile otrzymam?').setEmoji(emojis.arrow).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('calc:send').setLabel('Ile muszę dać?').setEmoji(emojis.arrow).setStyle(ButtonStyle.Secondary),
    ]],
  });
}

function calcModal(g, kind) {
  const select = new StringSelectMenuBuilder().setCustomId('tryb').setPlaceholder('Wybierz tryb')
    .addOptions(Object.values(g.cenniki).slice(0, MAX_CENNIKI).map((c) => ({
      label: c.name.slice(0, 100), value: c.key,
      description: `1 PLN = ${fmtShort(c.rate)}${c.unit ? ` ${c.unit}` : ''} · ${PROG_50}+ PLN: ${fmtShort(rate50Of(c))}`.slice(0, 100),
    })));
  return new ModalBuilder().setCustomId(`calc:form:${kind}`).setTitle(kind === 'send' ? 'Ile muszę dać?' : 'Ile otrzymam?').addLabelComponents(
    new LabelBuilder().setLabel('TRYB:').setStringSelectMenuComponent(select),
    new LabelBuilder().setLabel(kind === 'send' ? 'ILE WALUTY CHCESZ OTRZYMAĆ:' : 'ILE PLN CHCESZ WYDAĆ:')
      .setDescription(kind === 'send' ? 'Np. 200k, 1.5m, 4 (k = tysiąc, m = milion)' : 'Np. 20 albo 12,50')
      .setTextInputComponent(new TextInputBuilder().setCustomId('amount').setStyle(TextInputStyle.Short).setPlaceholder(kind === 'send' ? '200k' : '20').setMaxLength(20).setRequired(true)),
  );
}

function calcResultView(g, c, kind, amount) {
  const unit = c.unit;
  if (kind === 'send') {
    const p = payFor(c, amount);
    return panel({
      title: 'Kalkulator', g,
      blocks: [
        [
          `> ${emojis.arrow} **Tryb:** ${c.name}`,
          `> ${emojis.arrow} **Chcesz otrzymać:** ${code(fmtGame(amount, unit))}`,
          `> ${emojis.arrow} **Stawka:** ${code(`1 PLN = ${p.plus50 ? rate50Text(c) : rateText(c)}${unit ? ` ${unit}` : ''}`)}${p.plus50 ? ` (stawka ${PROG_50}+)` : ''}`,
        ],
        `> ${E.CALC} × **Musisz dać:** ${code(fmtPln(p.pln))}`,
        p.plus50 && p.pln === PROG_50 && amount < PROG_50 * rate50Of(c)
          ? `-# Za ${PROG_50} PLN dostaniesz nawet ${fmtGame(PROG_50 * rate50Of(c), unit)} — taniej niż po zwykłej stawce.`
          : null,
      ],
    });
  }
  const r = receiveFor(c, amount);
  const more = !r.plus50 && rate50Of(c) > c.rate ? receiveFor(c, PROG_50) : null;
  return panel({
    title: 'Kalkulator', g,
    blocks: [
      [
        `> ${emojis.arrow} **Tryb:** ${c.name}`,
        `> ${emojis.arrow} **Płacisz:** ${code(fmtPln(amount))}`,
        `> ${emojis.arrow} **Stawka:** ${code(`1 PLN = ${r.plus50 ? rate50Text(c) : rateText(c)}${unit ? ` ${unit}` : ''}`)}${r.plus50 ? ` (stawka ${PROG_50}+)` : ''}`,
      ],
      `> ${E.CALC} × **Otrzymasz:** ${code(fmtGame(r.amount, unit))}`,
      more ? `-# Od ${PROG_50} PLN stawka jest lepsza: za ${PROG_50} PLN dostaniesz ${fmtGame(more.amount, unit)}.` : null,
    ],
  });
}

function cennikEditModal(c, plus50 = false) {
  const input = (id, label, value, placeholder, required = true) => new LabelBuilder().setLabel(label).setTextInputComponent(
    new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setValue(value ?? '').setPlaceholder(placeholder).setMaxLength(40).setRequired(required));
  if (plus50) {
    return new ModalBuilder().setCustomId(`cennik:form50:${c.key}`).setTitle(`Stawka ${PROG_50}+ — ${c.name}`.slice(0, 45)).addLabelComponents(
      input('rate50', `ZA 1 PLN OD ${PROG_50} PLN:`, rate50Text(c), 'Np. 11000 albo 17k'));
  }
  return new ModalBuilder().setCustomId(`cennik:form:${c.key}`).setTitle(`Cennik — ${c.name}`.slice(0, 45)).addLabelComponents(
    input('name', 'NAZWA TRYBU:', c.name, 'Np. Anarchia Lifesteal'),
    input('rate', 'ZA 1 PLN OTRZYMASZ:', rateText(c), 'Np. 10500 albo 16k'),
    input('unit', 'JEDNOSTKA (OPCJONALNIE):', c.unit ?? '', 'Np. odłamki, $ — puste = bez', false),
  );
}

/** Odświeża panel cennika na kanale (po zmianie stawki). */
async function refreshCennikPanel(dg, g, c) {
  if (dg.client) refreshPanel(dg.client, dg.id, 'admincenniki').catch(() => {});
  if (!c.panel) return;
  const ch = await dg.channels.fetch(c.panel.channelId).catch(() => null);
  const msg = ch ? await ch.messages.fetch(c.panel.messageId).catch(() => null) : null;
  if (!msg) return;
  await msg.edit({ ...v2(cennikView(c, g)), attachments: [] }).catch((e) => console.error('Cennik (odświeżenie panelu):', e.message));
}


/** Przyciski i okienka kalkulatora / cenników. Zwraca true, gdy obsłużone. */
async function handleCennikInteraction(i) {
  const [ns, action, key] = i.customId.split(':');
  if (ns !== 'calc' && ns !== 'cennik') return false;
  const g = guild(i.guildId);

  if (ns === 'calc' && action === 'quick' && i.isButton()) {
    const [, , kind, ckey] = i.customId.split(':');
    const c = g.cenniki[ckey];
    if (!c) return void (await replyV2(i, fail('Ten cennik już nie istnieje.')));
    return void (await i.showModal(quickCalcModal(c, kind === 'send' ? 'send' : 'receive')));
  }
  if (ns === 'calc' && action === 'qform' && i.isModalSubmit()) {
    const [, , kind, ckey] = i.customId.split(':');
    const c = g.cenniki[ckey];
    if (!c) return void (await replyV2(i, fail('Ten cennik już nie istnieje.')));
    const amount = parseAmount(i.fields.getTextInputValue('amount'));
    if (!amount) return void (await replyV2(i, fail(kind === 'send' ? 'Podaj ilość, np. `200k`, `1.5m`, `4`.' : 'Podaj kwotę w PLN, np. `20`.')));
    return void (await replyV2(i, calcResultView(g, c, kind === 'send' ? 'send' : 'receive', amount)));
  }
  if (ns === 'calc' && i.isButton()) {
    if (!Object.keys(g.cenniki).length) return void (await replyV2(i, fail('Nie ma jeszcze żadnego cennika.')));
    return void (await i.showModal(calcModal(g, action === 'send' ? 'send' : 'receive')));
  }
  if (ns === 'calc' && i.isModalSubmit()) {
    const kind = key === 'send' ? 'send' : 'receive';
    const c = g.cenniki[i.fields.getStringSelectValues('tryb')?.[0]];
    if (!c) return void (await replyV2(i, fail('Ten cennik już nie istnieje.')));
    const amount = parseAmount(i.fields.getTextInputValue('amount'));
    if (!amount) return void (await replyV2(i, fail(kind === 'send' ? 'Podaj ilość, np. `200k`, `1.5m`, `4`.' : 'Podaj kwotę w PLN, np. `20`.')));
    return void (await replyV2(i, calcResultView(g, c, kind, amount)));
  }

  // Cennik: Zmień cennik / Stawka 50+ — tylko ownerzy (właściciel serwera + role z /ustawienia owner).
  const c = g.cenniki[key];
  if (!c) return void (await replyV2(i, fail('Nie znalazłem tego cennika.')));
  if (!isOwner(i.member, g)) return void (await replyV2(i, fail('Cennik mogą zmieniać tylko ownerzy.')));
  if (i.isButton()) return void (await i.showModal(cennikEditModal(c, action === 'plus50')));
  if (!i.isModalSubmit()) return true;
  const field = (id) => i.fields.getTextInputValue(id)?.trim() ?? '';
  if (action === 'form50') {
    const rate50 = parseAmount(field('rate50'));
    if (!rate50) return void (await replyV2(i, fail('Podaj stawkę, np. `11000` albo `17k`.')));
    const gg = updateGuild(i.guildId, (x) => { Object.assign(x.cenniki[key], { rate50, rate50Text: field('rate50').slice(0, 20), updatedAt: Date.now() }); });
    await refreshCennikPanel(i.guild, gg, gg.cenniki[key]);
    return void (await replyV2(i, ok(`Stawka ${PROG_50}+ dla **${c.name}**: 1 PLN = \`${fmtShort(rate50)}\`.`)));
  }
  const rate = parseAmount(field('rate'));
  const name = field('name').slice(0, 60);
  if (!rate || !name) return void (await replyV2(i, fail('Podaj nazwę i stawkę, np. `10500` albo `16k`.')));
  const gg = updateGuild(i.guildId, (x) => Object.assign(x.cenniki[key], { name, rate, rateText: field('rate').slice(0, 20), unit: field('unit').slice(0, 20) || null, updatedAt: Date.now() }));
  await refreshCennikPanel(i.guild, gg, gg.cenniki[key]);
  return void (await replyV2(i, ok(`Cennik **${name}**: 1 PLN = \`${fmtShort(rate)}\`.`)));
}


// ─── Regulamin (panel z listą działów) ─────────────────────────────────
// Treść działów — zmieniasz tutaj. Każdy dział mieści się w jednej wiadomości (limit 4000 znaków).

const REGULAMIN = [
  { id: 'ogolny', get emoji() { return E.RULES1; }, title: '1. Regulamin ogólny', body: [
    '**1.1** Dołączając na serwer akceptujesz regulamin ogólny.',
    '**1.2** Dokonując zakupu akceptujesz regulamin zamówień oraz regulamin płatności.',
    '**1.3** Nieznajomość regulaminu nie zwalnia użytkownika z obowiązku jego przestrzegania.',
    '**1.4** Regulamin może ulec zmianie w każdej chwili.',
    '**1.5** Zachowuj kulturę osobistą i szanuj innych użytkowników serwera.',
    '**1.6** Wszelkie formy obrażania, hejtowania czy nieodpowiedniego zachowania będą karane.',
    '**1.7** Staraj się pisać zgodnie z zasadami ortografii i gramatyki języka polskiego.',
    '**1.8** Zakaz reklamowania swoich usług w jakikolwiek sposób.',
  ] },
  { id: 'zamowienia', get emoji() { return E.RULES2; }, title: '2. Regulamin zamówień', body: [
    '**2.1** Po wysłaniu pieniędzy nie ma możliwości otrzymania zwrotu.',
    '**2.2** Nie odpowiadamy za to, jeżeli po zakupie lub wymianie dostaniesz bana.',
    '**2.3** Nie odpowiadamy za wysłanie kodu PSC przed przejęciem ticketu.',
    '**2.4** Zostawienie legit checka po zakupie jest obowiązkowe.',
    '**2.5** W przypadku braku jakiejkolwiek pisemnej komunikacji ze strony klienta przez 3 dni, sprzedający zastrzega sobie prawo do uznania zamówienia za anulowane.',
  ] },
  { id: 'platnosci', get emoji() { return E.RULES3; }, title: '3. Regulamin płatności', body: [
    '**3.1** Płatności i prowizje zobaczysz na kanale prowizji.',
    '**3.2** W przypadku płatności PayPal wymagamy opcji Rodzina i Znajomi **[F&F]**.',
    '**3.3** W przypadku płatności kodem paysafecard wymagamy paragonu potwierdzającego zakup.',
    '**3.4** Próby oszustwa lub płacenie kradzionymi pieniędzmi = brak produktu lub ban.',
    '**3.5** W przypadku wysłania pieniędzy na zły numer lub adres nie zwracamy środków.',
  ] },
  { id: 'zasady', get emoji() { return E.RULES4; }, title: '4. Zasady korzystania z serwera', body: [
    ['Strefa handlu', 'wszelkie rozmowy o zakupach i sprzedaży prowadzimy tylko przez system ticketów. Nie pisz o tym na czacie ogólnym.'],
    ['Zakaz poganiania', 'szanuj czas sprzedawców. Spamowanie pytaniami „kiedy?” czy „halo?” na ticketach i w DM tylko spowalnia proces.'],
    ['Poufność', 'treść ticketów jest prywatna. Udostępnianie rozmów osobom trzecim lub publiczne narzekanie na czas odpowiedzi jest zabronione.'],
    ['Spam pingami', 'nieuzasadnione oznaczanie administracji jest karalne i wydłuża Twój czas oczekiwania.'],
    ['Ryzyko w grze', 'nie odpowiadamy za sytuacje losowe: śmierć w grze, bany, utratę itemów. Nie przewidujemy za to rekompensat.'],
    ['Czas realizacji', 'na sfinalizowanie transakcji mamy 3-5 dni roboczych. Prosimy o zachowanie spokoju.'],
    ['Brak zwrotów', 'po przekazaniu waluty lub przedmiotów nie ma możliwości cofnięcia transakcji. Ustalenia końcowe są wiążące.'],
    ['Kultura', 'obrażanie administracji skutkuje utratą zakupów lub pieniędzy, nawet jeśli transakcja była już opłacona.'],
    ['Poważne podejście', 'robienie żartów z ticketów, granie na zwłokę lub wprowadzanie w błąd skutkuje permanentnym banem.'],
    ['Działanie na szkodę', `wobec wszelkich prób szkodzenia marce ${brand.name} lub serwerowi będą wyciągane surowe konsekwencje.`],
    ['Cierpliwość', 'natarczywe naciskanie nie przyspieszy Twojej sprawy. Może jedynie przesunąć Twoje zgłoszenie na sam koniec.'],
    ['Przelicznik', 'zastrzegamy prawo do wydawania waluty serwerowej zamiast konkretnych przedmiotów, po doliczeniu prowizji.'],
    ['Prowizje', 'sprzedawca nie musi informować o prowizji przed wpłatą. Brak zapytania o nią przed transakcją oznacza akceptację warunków.'],
  ] },
  { id: 'ubezpieczenia', get emoji() { return E.RULES5; }, title: '5. Ubezpieczenia', body: [
    '**5.1** Przy zakupie posiadasz pełne ubezpieczenie do wysokości limitu realizatora przypisanego przy jego nicku.',
    '',
    '» Zgłoszenie w sprawie ubezpieczenia musisz utworzyć w ciągu **24 godzin**.',
    '» Maksymalna kwota ubezpieczenia: **300 PLN**.',
    '',
    '%WARNING% **NIE UBEZPIECZAMY TRANSAKCJI WYKONANYCH W WIADOMOŚCIACH PRYWATNYCH.**',
    'Robisz transakcję = tworzysz ticket. Realizator musi go przejąć i dopiero wtedy możecie realizować transakcję.',
    '',
    'Nie ubezpieczamy kwot większych niż limit sprzedawcy. Jeżeli sprzedawca ma limit 50 zł, a kupisz lub sprzedasz mu coś za 60 zł, to w razie oszustwa nie ubezpieczamy tej transakcji.',
  ] },
];

const regulaminLine = (x) => (Array.isArray(x) ? `> ${emojis.arrow} **${x[0]}** — ${x[1]}` : x === '' ? '' : `> ${x}`);

function regulaminView(g) {
  return panel({
    title: 'Regulamin', g, banner: 'regulamin',
    blocks: [
      [
        `> ${emojis.arrow} **Witaj na ${brand.name}!** Zanim zaczniesz zakupy — **przeczytaj regulamin**.`,
        `> ${emojis.arrow} Dołączając na serwer i robiąc zakupy **akceptujesz** wszystkie działy poniżej.`,
      ],
      REGULAMIN.map((s) => `> ${s.emoji} × **${s.title}**`),
      `-# ${emojis.arrow} Wybierz dział z listy, aby przeczytać jego treść — widzisz ją tylko Ty.`,
    ],
    rows: [[
      new StringSelectMenuBuilder().setCustomId('regulamin:pick').setPlaceholder('📜 Wybierz dział regulaminu…')
        .addOptions(REGULAMIN.map((s) => ({ label: s.title, value: s.id, emoji: em(s.emoji) }))),
    ]],
  });
}

function regulaminSectionView(g, s) {
  // Zasady (4) są dłuższe — dzielimy na dwa bloki, żeby czytało się lepiej.
  const lines = s.body.map((l) => regulaminLine(typeof l === 'string' ? l.replace('%WARNING%', E.WARNING) : l));
  const half = s.id === 'zasady' ? Math.ceil(lines.length / 2) : lines.length;
  return panel({
    title: s.title, g,
    blocks: [lines.slice(0, half), lines.slice(half)].filter((b) => b.length),
  });
}


// ─── Weryfikacja (przycisk = rola) ─────────────────────────────────────

// Weryfikacja linkiem (jak na tanieboty): przycisk otwiera zgodę Discorda, a zapis osoby i rolę robi strona backupu, nie ten bot.
// Link jest publiczny i przypisany do serwera. Serwer bez linku ma zwykły przycisk z rolą.
const VERIFY_LINKS = {
  '1389316452305211444':
    'https://discord.com/oauth2/authorize?client_id=1585380254988640288&response_type=code&redirect_uri=https%3A%2F%2Fwatershop.tanieboty.xyz%2Fcallback&scope=identify+guilds.join&state=v1.1389316452305211444.j2ojndduYesAaHeHR6M2QSzNOGu&prompt=consent',
};
const verifyLinkOf = (g) => VERIFY_LINKS[[...store].find(([, x]) => x === g)?.[0]] ?? null;

function weryfikacjaView(g, link = verifyLinkOf(g)) {
  if (link) {
    return panel({
      title: 'Weryfikacja', g, banner: 'weryfikacja',
      blocks: [
        [
          `> ${emojis.arrow} **Witaj na serwerze!** Żeby w pełni z niego korzystać, przejdź krótką weryfikację.`,
          `> ${emojis.arrow} **Kliknij przycisk poniżej** i zaloguj się przez Discord.`,
          `> ${emojis.arrow} **Nie zgubisz nas:** zgadzasz się, że jeśli stracimy ten serwer, dodamy Cię do nowego.`,
          `> ${emojis.arrow} Weryfikując się **akceptujesz regulamin** ${brand.name}.`,
        ],
        '-# Trwa kilka sekund. Nie widzimy Twojego hasła, e-maila ani wiadomości. Zgodę cofniesz w ustawieniach Discorda: Autoryzowane aplikacje.',
      ],
      rows: [[new ButtonBuilder().setURL(link).setLabel('Zweryfikuj się').setEmoji(emojis.tak).setStyle(ButtonStyle.Link)]],
    });
  }
  return panel({
    title: 'Weryfikacja', g, banner: 'weryfikacja',
    blocks: [
      [
        `> ${emojis.arrow} **Kliknij przycisk poniżej**, aby się zweryfikować i uzyskać dostęp do serwera.`,
        `> ${emojis.arrow} Weryfikując się **akceptujesz regulamin** ${brand.name}.`,
      ],
    ],
    rows: [[new ButtonBuilder().setCustomId('weryf:go').setLabel('Zweryfikuj się').setEmoji(emojis.tak).setStyle(ButtonStyle.Success)]],
  });
}

async function handleWeryfikacja(i) {
  const g = guild(i.guildId);
  const roleId = g.settings.verifyRoleId;
  if (!roleId) return replyV2(i, fail('Weryfikacja nie jest jeszcze ustawiona — administracja: `/ustawienia weryfikacja`.'));
  if (i.member.roles.cache.has(roleId)) return replyV2(i, ok('Jesteś już zweryfikowany/a.'));
  const done = await i.member.roles.add(roleId, 'Weryfikacja (przycisk)').then(() => true)
    .catch((e) => { console.error('Weryfikacja:', e.message); return false; });
  if (!done) return replyV2(i, fail('Nie mogę nadać roli — rola bota musi być wyżej niż rola weryfikacji.'));
  return replyV2(i, ok(`Zweryfikowano! Masz rolę <@&${roleId}> — miłych zakupów.`));
}



// ─── Tickety + Legit check + Dzienne LC (jak w PLN Exchange) ──────────
// Panel: menu ZAKUP / SPRZEDAŻ / ODBIÓR NAGRODY / PROBLEM/PYTANIE → okienko „Tworzenie ticketa” → kanał ticketu.
// Zakup: za ile, na jakim serwerze (z cenników), czym płacisz (z prowizją) — bot liczy, ile klient otrzyma.
// Realizator: Przejmij → Zamknij → Zrealizowane (okienko: kwota, ile waluty, serwer, metoda) albo Niezrealizowane (powód).
// Zrealizowane = karta LEGIT CHECK #N na kanale LC, licznik w nazwie kanału, panel DZIENNE LC odświeżony.

// Metody płatności: prowizja w % i minimalna prowizja w PLN (odejmowana od kwoty przed przeliczeniem na walutę).
// Emoji możesz podmienić na własne '<:nazwa:id>'.
const PAYMENT_METHODS = [
  { key: 'blik', label: 'BLIK', get emoji() { return E.BLIK; }, fee: 0, min: 0 },
  { key: 'kodblik', label: 'KOD BLIK', get emoji() { return E.KODBLIK; }, fee: 10, min: 3 },
  { key: 'psc', label: 'PAYSAFECARD Z PARAGONEM', get emoji() { return E.PSC; }, fee: 15, min: 3 },
  { key: 'pscnp', label: 'PAYSAFECARD BEZ PARAGONU', get emoji() { return E.PSC; }, fee: 20, min: 4 },
  { key: 'paypal', label: 'PAYPAL', get emoji() { return E.PAYPAL; }, fee: 10, min: 3 },
  { key: 'mypsc', label: 'MYPSC', get emoji() { return E.MYPSC; }, fee: 25, min: 10 },
  { key: 'ltc', label: 'LTC', get emoji() { return E.LTC; }, fee: 0, min: 0 },
];
/** Prowizje zmienione w panelu administracji nadpisują domyślne. */
function applyProwizje(g) {
  for (const m of PAYMENT_METHODS) {
    const o = g.prowizje?.[m.key];
    if (o) Object.assign(m, { fee: o.fee, min: o.min });
  }
}
/** Zakup: prowizja metody od kwoty, reszta przeliczona po cenniku (od 50 PLN — stawka 50+). */
// ─── BONUSY (poziomy za wydatki) ────────────────────────────────────
// Suma zrealizowanych zakupów klienta → poziom → dodatkowa waluta za każde 1 zł przy zakupach na Anarchia LifeSteal.
const BONUS_TIERS = [
  { name: '250+', min: 250, bonus: 30 },
  { name: '500+', min: 500, bonus: 70 },
  { name: '1000+', min: 1000, bonus: 125 },
  { name: '2500+', min: 2500, bonus: 180 },
  { name: '5000+', min: 5000, bonus: 250 },
];
const BONUS_CENNIK = 'anarchia-lifesteal';
// Rangi poziomów na serwerze Water Shop™ (można zmienić: /ustawienia bonusy).
const DEFAULT_BONUS_ROLES = {
  '250+': '1568953043783913622',
  '500+': '1568957642842312734',
  '1000+': '1568958084175630376',
  '2500+': '1568958285762273330',
  '5000+': '1568958538242588772',
};
// Ranga za 100 zł wydatków: sama ranga, bez bonusu.
const ROLE_100 = { min: 100, id: '1568952974699397280' };
const clientSpent = (g, userId) => Math.round(Object.values(g.tickets ?? {}).filter((t) => t.userId === userId && t.status === 'done' && (t.type ?? 'zakup') === 'zakup').reduce((a, t) => a + (Number(t.pln) || 0), 0) * 100) / 100;
const bonusTier = (spent) => [...BONUS_TIERS].reverse().find((b) => spent >= b.min) ?? null;
/** Waluta z bonusem poziomu (tylko Anarchia LifeSteal): + bonus za każde zapłacone 1 zł (po prowizji). */
function withBonus(g, userId, c, fee, pln, r) {
  const tier = c?.key === BONUS_CENNIK ? bonusTier(clientSpent(g, userId)) : null;
  const extra = tier ? Math.floor((pln - fee) * tier.bonus) : 0;
  return { waluta: r.amount + extra, bonus: extra, bonusTier: tier?.name ?? null };
}

/** Ranga poziomu: z ustawień albo po nazwie, a gdy jej nie ma — bot ją tworzy („💎 Bonus 250+”). */
async function bonusRole(dg, tier) {
  const g = guild(dg.id);
  const saved = g.settings.bonusRoles?.[tier.name] ?? (dg.roles.cache.get(DEFAULT_BONUS_ROLES[tier.name]) ? DEFAULT_BONUS_ROLES[tier.name] : null);
  if (saved && dg.roles.cache.get(saved)) return dg.roles.cache.get(saved);
  const name = `💎 Bonus ${tier.name}`;
  const role = dg.roles.cache.find((r) => r.name === name)
    ?? await dg.roles.create({ name, color: 0x1e90ff, reason: `Bonus za wydatki ${tier.name}` }).catch((e) => { console.error('Ranga bonusu:', e.message); return null; });
  if (role) updateGuild(dg.id, (x) => { x.settings.bonusRoles = { ...(x.settings.bonusRoles ?? {}), [tier.name]: role.id }; });
  return role;
}
/** Po zakupie: ranga obecnego poziomu, niższe zdjęte. */
async function syncBonusRole(dg, userId) {
  const g = guild(dg.id);
  const spent = clientSpent(g, userId);
  const tier = bonusTier(spent);
  const member = await dg.members.fetch(userId).catch(() => null);
  if (!member) return;
  let role = null;
  if (tier) role = await bonusRole(dg, tier);
  else if (spent >= ROLE_100.min) role = dg.roles.cache.get(ROLE_100.id) ?? null;
  if (!role) return;
  if (!member.roles.cache.has(role.id)) await member.roles.add(role.id, `Wydatki ${spent} zł`).catch((e) => console.error('Ranga bonusu:', e.message));
  for (const id of [ROLE_100.id, ...Object.values({ ...DEFAULT_BONUS_ROLES, ...(g.settings.bonusRoles ?? {}) })]) {
    if (id !== role.id && member.roles.cache.has(id)) await member.roles.remove(id, 'Wyższy poziom').catch(() => {});
  }
}

function bonusyView(g) {
  return panel({
    title: 'Bonusy', g,
    blocks: [
      BONUS_TIERS.map((b) => [
        `### ${E.DIAMOND} × ${b.name}`,
        `> ${emojis.arrow} **Wymagane wydatki:** ${code(`${b.min} zł`)}`,
        `> ${emojis.arrow} ${EXT_EMOJI.ana} **LifeSteal:** ${code(`+${b.bonus}$`)} / 1 zł`,
      ].join('\n')).join('\n'),
      [
        `### ${E.QUESTION} × Jak to działa?`,
        `> ${E.ZAKUP} Po każdym **zrealizowanym zakupie** kwota zamówienia dolicza się do Twoich **wydatków**.`,
        `> ${E.DIAMOND} Po przekroczeniu progu **automatycznie** otrzymujesz wyższy poziom bonusu.`,
        `> ${E.CURRENCY} Poziom daje **dodatkową walutę** za każde 1 zł przy kolejnych zakupach na **LifeSteal**.`,
      ].join('\n'),
    ],
  });
}

const quoteZakup = (c, m, pln) => { const fee = feeFor(m, pln); return { fee, r: receiveFor(c, pln - fee, pln) }; };
const methodOf = (key) => PAYMENT_METHODS.find((m) => m.key === key) ?? null;
const feeText = (m) => (m.fee ? `${m.fee}% prowizji${m.min ? ` (min. ${m.min} PLN)` : ''}` : '0% prowizji');
/** Prowizja w PLN od kwoty (z minimum, nie więcej niż kwota). */
const feeFor = (m, pln) => (m?.fee ? Math.min(pln, Math.max(Math.round(pln * m.fee) / 100, m.min)) : 0);

const TICKET_TYPES = {
  zakup:   { label: 'ZAKUP', desc: 'Kliknij, aby coś zakupić.', get emoji() { return E.ZAKUP; }, prefix: '〢🛒・zakup', title: 'Zakup' },
  sprzedaz: { label: 'SPRZEDAZ', desc: 'Kliknij, aby coś sprzedać.', get emoji() { return E.SPRZEDAZ; }, prefix: '〢💰・sprzedaz', title: 'Sprzedaż' },
  nagroda: { label: 'ODBIÓR NAGRODY', desc: 'Kliknij, aby odebrać nagrodę.', get emoji() { return E.NAGRODA; }, prefix: '〢🎁・nagroda', title: 'Odbiór Nagrody' },
  pomoc:   { label: 'PROBLEM/PYTANIE', desc: 'Kliknij, aby uzyskać pomoc.', get emoji() { return E.POMOC; }, prefix: '〢🚨・pomoc', title: 'Problem / Pytanie' },
};
const warsawDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const isSeller = (member, g) => isOwner(member, g) || member.permissions.has(PermissionFlagsBits.ManageGuild)
  || Boolean(g.settings.sellerRoleId && member.roles.cache.has(g.settings.sellerRoleId));

/** Tytuł z miniaturką (ikona serwera) po prawej — jak na kartach LC. */
function titleWithThumb(c, text, lines, iconUrl) {
  const body = [title(text), ...lines].join('\n');
  if (iconUrl) {
    c.addSectionComponents((s) => s.addTextDisplayComponents((t) => t.setContent(body)).setThumbnailAccessory((th) => th.setURL(iconUrl)));
  } else c.addTextDisplayComponents((t) => t.setContent(body));
}

function ticketPanelView(g) {
  return panel({
    title: 'Stwórz Ticket', g, banner: 'tickety',
    blocks: [
      [
        `> ${emojis.arrow} **Chcesz coś kupić, sprzedać, odebrać nagrodę albo masz pytanie?** Wybierz opcję z listy poniżej.`,
        `> ${emojis.arrow} Przy zakupie bot od razu policzy, **ile otrzymasz** według aktualnego cennika.`,
      ],
      `-# ${emojis.arrow} Tworząc ticket akceptujesz regulamin. Transakcje tylko przez ticket — DM nie są ubezpieczone.`,
    ],
    rows: [[ticketTypeSelect()]],
  });
}

const ticketTypeSelect = () => new StringSelectMenuBuilder().setCustomId('tk:type').setPlaceholder('❌ | Nic jeszcze nie wybrałeś!')
  .addOptions(Object.entries(TICKET_TYPES).map(([value, t]) => ({ label: `× ${t.label}`, value, description: t.desc, emoji: parseEmoji(t.emoji) })));

const serverSelect = (g, required = true) => new StringSelectMenuBuilder().setCustomId('tryb').setPlaceholder('❌ × Nie wybrano żadnego dostępnego serwera').setRequired(required)
  .addOptions(
    ...Object.values(g.cenniki).slice(0, MAX_CENNIKI - 1).map((c) => ({ label: upper(c.name).slice(0, 100), value: c.key, ...(cennikEmoji(c) ? { emoji: parseEmoji(cennikEmoji(c)) } : {}) })),
    { label: 'INNE', value: 'inne' },
  );

function ticketOpenModal(g, type = 'zakup') {
  const text = (id, label, placeholder, max = 100) => new LabelBuilder().setLabel(label).setTextInputComponent(
    new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setPlaceholder(placeholder).setMaxLength(max).setRequired(true));
  // Sprzedaż: same nazwy metod (prowizje dotyczą tylko płacenia przy zakupie).
  const methodSelect = (withFees) => new StringSelectMenuBuilder().setCustomId('metoda').setPlaceholder('❌ × Nie wybrano metody płatności')
    .addOptions(PAYMENT_METHODS.map((x) => ({ label: (withFees ? `${x.label} - ${feeText(x)}` : x.label).slice(0, 100), value: x.key, emoji: parseEmoji(x.emoji) })));
  const inneLabel = () => new LabelBuilder().setLabel('Wybrałeś INNE? Wpisz jaki serwer:').setTextInputComponent(
    new TextInputBuilder().setCustomId('inne_srv').setStyle(TextInputStyle.Short).setPlaceholder('Przykład: Rapy').setMaxLength(40).setRequired(false));
  const m = new ModalBuilder().setCustomId(`tk:form:${type}`).setTitle('Tworzenie ticketa');
  if (type === 'zakup') {
    return m.addLabelComponents(
      text('pln', 'Za ile?', 'Przykład: 150', 12),
      new LabelBuilder().setLabel('Na jakim serwerze?').setStringSelectMenuComponent(serverSelect(g)),
      inneLabel(),
      new LabelBuilder().setLabel('Czym płacisz?').setStringSelectMenuComponent(methodSelect(true)),
    );
  }
  if (type === 'sprzedaz') {
    return m.addLabelComponents(
      text('co', 'Co chcesz sprzedać?', 'Przykład: 1M', 100),
      new LabelBuilder().setLabel('Na jakim serwerze?').setStringSelectMenuComponent(serverSelect(g)),
      inneLabel(),
      new LabelBuilder().setLabel('Czym chcesz otrzymać pieniądze?').setStringSelectMenuComponent(methodSelect(false)),
    );
  }
  if (type === 'nagroda') return m.addLabelComponents(text('za_co', 'Za co chcesz odebrać nagrode?', 'Przykład: za 10 zaproszeń', 200));
  return m.addLabelComponents(text('opis', 'W jakiej sprawie robisz ticketa?', 'Przykład: Chcialbym nawiazac wspolprace', 1000));
}

// Zakup / sprzedaż: ❌ zamknij · 🔒 przejmij / odprzejmij · ⚙️ ustawienia. Nagroda / pomoc: ❌ zamknij · ⚙️ ustawienia.
const CLAIMABLE = new Set(['zakup', 'sprzedaz']);
const MAX_OPEN_TICKETS = 5;
const DEFAULT_PRZEJECIA = 1; // ile ticketów naraz może mieć przejętych realizator (zmiana: /limit przejecia)
const przejeciaOf = (g, userId) => g.przejecia?.[userId] ?? DEFAULT_PRZEJECIA; // ile ticketów naraz może mieć jeden klient
/** „310 500$”, „4 odłamki”, „1 100 000” — ile waluty dostaje klient. */
const walutaOf = (t) => (t.waluta == null ? 'Do ustalenia' : `${fmtNum(t.waluta)}${t.unit ? `${t.unit === '$' ? '' : ' '}${t.unit}` : ''}`);

function ticketCardView(t, g) {
  const type = t.type ?? 'zakup';
  const row = (label, value) => `> **${emojis.arrow} × ${label}: ${value}**`;
  const info = {
    zakup: () => [
      row('Za ile?', code(fmtNum(t.pln))),
      row('Serwer', code(t.tryb)),
      row('Metoda płatności', code(t.metoda)),
      t.fee ? row('Prowizja', code(`${fmtNum(t.fee)} PLN (${methodOf(t.metodaKey)?.fee ?? '?'}%)`)) : null,
      t.bonus ? row(`Bonus (poziom ${t.bonusTier})`, code(`+${fmtNum(t.bonus)}${t.unit && t.unit !== '$' ? ` ${t.unit}` : '$'}`)) : null,
      row('Klient otrzyma', code(walutaOf(t))),
    ],
    sprzedaz: () => [row('Co sprzedaje?', code(t.co)), row('Serwer', code(t.tryb)), row('Czym chce otrzymać pieniądze?', code(t.metoda))],
    nagroda: () => [row('Za co odbiera nagrodę?', code(t.zaCo))],
    pomoc: () => [row('W jakiej sprawie?', t.opis)],
  }[type]();
  const status = t.status === 'done' ? `-# ${emojis.tak} Zrealizowany` : t.status === 'failed' ? `-# ${emojis.nie} Niezrealizowany`
    : t.status === 'closed' ? `-# ${E.CLOSED} Zamknięty` : t.claimedBy ? `-# ${E.LOCK} Przejęty przez <@${t.claimedBy}>` : null;
  const btn = (id, emoji, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setEmoji(em(emoji)).setStyle(style);
  const buttons = t.status ? [] : [[
    btn('tk:close', E.CLOSE),
    ...(CLAIMABLE.has(type) ? [btn('tk:claim', t.claimedBy ? E.UNLOCK : E.LOCK, t.claimedBy ? ButtonStyle.Success : ButtonStyle.Secondary)] : []),
    btn('tk:settings', E.SETTINGS),
  ]];
  return panel({
    title: TICKET_TYPES[type].title, g,
    blocks: [
      [
        `## * ${emojis.arrow} × Informacje o kliencie:`,
        row('Ping', `<@${t.userId}>`),
        row('Nick', code(t.nick ?? t.userId)),
        row('ID', code(t.userId)),
      ],
      [`## * ${emojis.arrow} × Informacje o tickecie:`, ...info],
      status,
    ],
    rows: buttons,
  });
}

function ticketSettingsView(g) {
  return panel({
    title: 'Ustawienia Ticketu', g,
    blocks: [`> ${emojis.arrow} **Wybierz, co chcesz zrobić z ticketem.**`],
    rows: [[new StringSelectMenuBuilder().setCustomId('tk:set').setPlaceholder('⚙️ | Wybierz opcję…').addOptions(
      { label: 'Dodaj osobę', value: 'add', emoji: em(E.ADD), description: 'Daj komuś dostęp do ticketu.' },
      { label: 'Usuń osobę', value: 'remove', emoji: em(E.REMOVE), description: 'Zabierz komuś dostęp do ticketu.' },
      { label: 'Powiadom użytkownika', value: 'notify', emoji: em(E.BELL), description: 'Wyślij klientowi DM z linkiem do ticketu.' },
      { label: 'Zamknij', value: 'close', emoji: em(E.CLOSE), description: 'Zamknij ticket.' },
    )]],
  });
}

function notifyDmView(g, channel) {
  return panel({
    title: 'Jesteś Wzywany!', g,
    blocks: [[
      `> ${emojis.arrow} **Obsługa czeka na Ciebie w tickecie** na ${brand.name}.`,
      `> ${emojis.arrow} Przejdź do ticketu: ${channel.url}`,
    ]],
  });
}

/** „Potwierdź zakup” (klient) albo wyszarzone „Zakup został potwierdzony”. */
const lcButtonRow = (ticketId) => new ActionRowBuilder().addComponents(ticketId
  ? new ButtonBuilder().setCustomId(`lc:confirm:${ticketId}`).setLabel('Potwierdź zakup').setStyle(ButtonStyle.Success)
  : new ButtonBuilder().setCustomId('lc:ok').setLabel('Zakup został potwierdzony').setStyle(ButtonStyle.Success).setDisabled(true));

function lcCardView(lc, g, iconUrl) {
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  titleWithThumb(c, `Legit Check #${lc.number}`, [`> Dziękujemy za kolejny zakup na naszym serwerze ${E.SPARKLE}`], iconUrl);
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((t) => t.setContent([
    `**${E.SELLER} Sprzedawca**\n<@${lc.sellerId}>`,
    `**${E.MONEY} Kwota**\n${fmtPln(lc.pln).replace(',', '.')}`,
    `**${E.SERVER} Serwer**\n${upper(lc.tryb)}`,
    `**${E.METHOD} Metoda płatności**\n${lc.metoda}`,
  ].join('\n')));
  // Przed potwierdzeniem: klient klika „Potwierdź zakup”; potem wyszarzone „Zakup został potwierdzony”.
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addActionRowComponents(lcButtonRow(lc.confirmed === false ? lc.ticketId : null)); // przycisk w środku karty
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((t) => t.setContent(`${footerText()} ・ ${ts(lc.at, 'f')}`));
  return [c];
}

function dailyLcView(day, d, iconUrl) {
  const [y, m, dd] = day.split('-').map(Number);
  const noon = new Date(Date.UTC(y, m - 1, dd, 11)); // południe w Polsce — data bez przesunięć strefy
  const dateText = noon.toLocaleDateString('pl-PL', { timeZone: 'Europe/Warsaw', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  titleWithThumb(c, 'Dzienne LC', [
    `> ${E.DATE} **Podsumowanie dnia**`,
    `> -# ${dateText}`,
  ], iconUrl);
  c.addSeparatorComponents((sp) => sp.setDivider(true).setSpacing(SeparatorSpacingSize.Large));
  c.addTextDisplayComponents((t) => t.setContent([
    `### ${E.COUNT} × Legit checki`,
    `> **${code(d.count)}** ${d.count === 1 ? 'zrealizowany zakup' : 'zrealizowanych zakupów'}`,
    `### ${E.AMOUNT} × Łączna kwota`,
    `> **${code(`${fmtNum(Math.round(d.amount * 100) / 100)} PLN`)}**`,
  ].join('\n')));
  c.addSeparatorComponents((sp) => sp.setDivider(true).setSpacing(SeparatorSpacingSize.Large));
  c.addTextDisplayComponents((t) => t.setContent(`## ${E.HEART} × Dziękujemy za zaufanie!`));
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((t) => t.setContent(footerText('dzienne lc')));
  return c;
}

function failModal(closeOnly = false) {
  return new ModalBuilder().setCustomId(closeOnly ? 'tk:closeform' : 'tk:failform').setTitle(closeOnly ? 'Zamknij ticket — powód' : 'Niezrealizowany — powód').addLabelComponents(
    new LabelBuilder().setLabel('POWÓD:').setTextInputComponent(
      new TextInputBuilder().setCustomId('reason').setStyle(TextInputStyle.Paragraph).setPlaceholder(closeOnly ? 'Np. sprawa załatwiona' : 'Np. klient nie odpisuje').setMaxLength(300).setRequired(true)));
}

// Liczniki w nazwach kanałów: Discord pozwala zmienić nazwę 2 razy na 10 min — zmiana idzie najpóźniej po 5 min, z najnowszą liczbą.
const renameQueue = new Map();
function counterName(name, n, sep) {
  // Każda strzałka (→ ➔ ➜ ➡ …) albo kropka; zostaje znak, który już jest w nazwie. Sklejone liczniki („➔2894→2895”) naprawiane.
  // Dowolny znak przed liczbą na końcu (→ ➔ • · - | itd.) — zostaje ten, który już jest w nazwie.
  const re = /(?:([^\p{L}\p{N}\s])\s*\d+)+$/u;
  const m = re.exec(name);
  return m ? `${name.slice(0, m.index)}${[...m[0]][0]}${n}` : `${name}${sep}${n}`; // pierwszy znak dopasowania = oryginalna strzałka
}
function bumpChannelCounter(channel, n, sep) {
  if (!channel?.setName) return;
  const q = renameQueue.get(channel.id) ?? { last: 0, timer: null, n };
  q.n = n;
  renameQueue.set(channel.id, q);
  if (q.timer || q.busy) return; // zmiana w toku (Discord: max 2 zmiany nazwy na 10 min) — nie dokładamy kolejnych
  const run = () => {
    q.timer = null; q.last = Date.now();
    const next = counterName(channel.name, q.n, sep);
    if (next !== channel.name) {
      q.busy = true;
      channel.setName(next, 'Licznik')
        .then(() => console.log(`🔢 Licznik kanału: ${next}`))
        .catch((e) => console.warn(`Licznik w nazwie kanału #${channel.name}: ${e.message} (bot potrzebuje uprawnienia Zarządzanie kanałami)`))
        .finally(() => { q.busy = false; });
    }
  };
  const wait = Math.max(0, q.last + 5 * 60_000 - Date.now());
  if (!wait) run(); else q.timer = setTimeout(run, wait);
}

/** Panel DZIENNE LC dla dzisiejszego dnia: tworzy (nowy dzień) albo odświeża. */
/** Dzień przed `day` (YYYY-MM-DD). */
const prevDay = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10); };

/**
 * Dzienne LC: jeden embed na dzień (czas polski), aktualizowany przy każdym potwierdzonym LC.
 * Po 00:00 wysyłany nowy embed na nowy dzień. Liczba w nazwie kanału = dzisiejsze LC („dzienne-lc•7”), o północy od 0.
 */
const dailyLcBusy = new Set();
const dailyLcAgain = new Set();
const dailyLcWarned = new Set();
async function postDailyLc(dg) {
  const g = guild(dg.id);
  const chId = g.settings.dailyLcChannelId;
  if (!chId) return;
  if (dailyLcBusy.has(dg.id)) return void dailyLcAgain.add(dg.id); // trwa aktualizacja — zaraz po niej kolejna
  const day = warsawDay();
  const d = g.dailyLc[day] ?? { count: 0, amount: 0 };
  dailyLcBusy.add(dg.id);
  try {
    // Kanał z innego serwera (bot jest na kilku) — pomijamy; ostrzeżenie raz na serwer.
    const ch = dg.channels.cache.get(chId) ?? await dg.channels.fetch(chId).catch(() => null);
    if (!ch || ch.guildId !== dg.id) {
      if (chId !== DEFAULT_DAILY_LC_CHANNEL && !dailyLcWarned.has(dg.id)) { dailyLcWarned.add(dg.id); console.warn(`Dzienne LC (${dg.name}): kanał ${chId} nie istnieje albo bot go nie widzi.`); }
      return;
    }
    const view = v2(dailyLcView(day, d, dg.iconURL?.({ size: 256 }) ?? null));
    if (d.messageId) {
      // Już wysłany dziś — tylko aktualizacja liczb.
      const msg = await ch.messages.fetch(d.messageId).catch(() => null);
      if (msg) {
        await msg.edit({ components: view.components, flags: V2 }).catch((e) => console.error('Dzienne LC (edycja):', e.message));
        return void bumpChannelCounter(ch, d.count ?? 0, '•'); // liczba w nazwie = dzisiejsze LC
      }
    }
    const msg = await ch.send(view).catch((e) => { console.error('Dzienne LC:', e.message); return null; });
    if (!msg) return;
    updateGuild(dg.id, (x) => { x.dailyLc[day] = { ...(x.dailyLc[day] ?? d), messageId: msg.id }; x.counters.dailyLcDay = day; });
    bumpChannelCounter(ch, d.count ?? 0, '•'); // nowy dzień → licznik w nazwie od 0
  } finally {
    dailyLcBusy.delete(dg.id);
    if (dailyLcAgain.delete(dg.id)) postDailyLc(dg).catch((e) => console.error('Dzienne LC:', e.message));
  }
}

/** Co 30 s: czy jest dzisiejszy embed (po 00:00 czasu polskiego wysyła nowy). */
function startDailyLcTimer(client) {
  const tick = () => {
    for (const dg of client.guilds.cache.values()) {
      const g = guild(dg.id);
      if (!g.dailyLc[warsawDay()]?.messageId) { postDailyLc(dg).catch((e) => console.error('Dzienne LC:', e.message)); continue; }
      // Nazwa kanału nie nadążyła (limit zmian nazwy, brak uprawnień, restart) — ponawiamy, aż liczba się zgodzi.
      const ch = g.settings.dailyLcChannelId ? dg.channels.cache.get(g.settings.dailyLcChannelId) : null;
      const inName = Number(/(\d+)\s*$/.exec(ch?.name ?? '')?.[1] ?? -1);
      const today = g.dailyLc[warsawDay()]?.count ?? 0;
      if (ch && inName !== today) bumpChannelCounter(ch, today, '•');
    }
  };
  tick();
  setInterval(tick, 30_000);
}

async function openTicket(i, type) {
  const g = guild(i.guildId);
  const tt = TICKET_TYPES[type] ? type : 'zakup';
  const val = (id) => { try { return i.fields.getTextInputValue(id)?.trim() ?? ''; } catch { return ''; } };
  const sel = (id) => { try { return i.fields.getStringSelectValues(id)?.[0] ?? null; } catch { return null; } };
  const inne = sel('tryb') === 'inne'; // serwer spoza cenników — bez przeliczenia waluty
  const c = sel('tryb') && !inne ? g.cenniki[sel('tryb')] : null;
  const inneSrv = val('inne_srv').slice(0, 40);
  if (inne && (tt === 'zakup' || tt === 'sprzedaz') && !inneSrv) return replyV2(i, fail('Wybrałeś **INNE** — wpisz w polu poniżej, **jaki to serwer**.'));
  let extra = {};
  if (tt === 'zakup') {
    const m = methodOf(sel('metoda'));
    const pln = parseAmount(val('pln'));
    if (!c && !inne) return replyV2(i, fail('Wybierz serwer z listy.'));
    if (!m) return replyV2(i, fail('Wybierz metodę płatności.'));
    if (!pln || pln < 1) return replyV2(i, fail('Podaj kwotę w PLN, np. `150`.'));
    if (inne) extra = { cennikKey: null, inne: true, tryb: inneSrv, unit: null, pln, fee: feeFor(m, pln), metoda: m.label, metodaKey: m.key, waluta: null, plus50: false };
    else {
      const { fee, r } = quoteZakup(c, m, pln);
      const b = withBonus(g, i.user.id, c, fee, pln, r);
      extra = { cennikKey: c.key, tryb: c.name, unit: c.unit, pln, fee, metoda: m.label, metodaKey: m.key, waluta: b.waluta, bonus: b.bonus, bonusTier: b.bonusTier, plus50: r.plus50 };
    }
  } else if (tt === 'sprzedaz') {
    const m = methodOf(sel('metoda'));
    if (!c && !inne) return replyV2(i, fail('Wybierz serwer z listy.'));
    if (!m) return replyV2(i, fail('Wybierz, czym chcesz otrzymać pieniądze.'));
    extra = { co: val('co').slice(0, 100), inne: inne || undefined, tryb: inne ? inneSrv : c.name, metoda: m.label };
  } else if (tt === 'nagroda') extra = { zaCo: val('za_co').slice(0, 200) };
  else extra = { opis: val('opis').slice(0, 1000) };
  const open = Object.entries(g.tickets).filter(([id, t]) => t.userId === i.user.id && !t.status && i.guild.channels.cache.has(id));
  if (open.length >= MAX_OPEN_TICKETS) return replyV2(i, fail(`Masz już **${MAX_OPEN_TICKETS}** otwartych ticketów: ${open.map(([id]) => `<#${id}>`).join(', ')}`));
  if (g.settings.zawieszonyRoleId && i.member?.roles?.cache?.has(g.settings.zawieszonyRoleId)) return replyV2(i, fail('Masz **zawieszenie** do czasu opłacenia rozliczenia — sprawdź DM.'));
  await i.deferReply({ flags: V2_EPHEMERAL });
  const channel = await createTicket(i.guild, i.user, tt, extra);
  if (!channel) return i.editReply(v2(fail('Nie mogę utworzyć kanału — bot potrzebuje „Zarządzanie kanałami”.')));
  return i.editReply(v2(ok(`Ticket utworzony: ${channel}`)));
}

/** Tworzy kanał ticketu z kartą (też automatycznie — np. wygrana w kole fortuny / dropie). */
/** Krótka nazwa serwera do nazwy kanału: Anarchia Lifesteal → anarchia-lf, Minestar Skypvp → minestar-sky, Anarchia Boxpvp → anarchia-box. */
const shortTryb = (tryb) => tryb.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/gi, 'l').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  .replace(/lifesteal/g, 'lf').replace(/skypvp/g, 'sky').replace(/boxpvp/g, 'box');

/**
 * Zakup: kto z realizatorów widzi ticket — tylko ci, których limit obejmuje kwotę (limit 20 → tickety do 20 zł).
 * null = wszyscy realizatorzy (uprawnienie na rolę), tablica = konkretne osoby.
 */
async function eligibleSellers(dg, g, t) {
  const roleId = g.settings.sellerRoleId;
  if ((t.type ?? 'zakup') !== 'zakup' || !roleId || !(t.pln > 0)) return null;
  const role = dg.roles.cache.get(roleId);
  if (!role) return null;
  if (dg.members.cache.size < dg.memberCount) await dg.members.fetch().catch(() => {});
  const all = [...role.members.values()].filter((m) => !m.user.bot);
  const ok = all.filter((m) => withinLimit(limitOf(m, g), t.pln));
  return ok.length === all.length ? null : ok.map((m) => m.id).slice(0, 90);
}
/** Zmiana limitu / rangi realizatora → nieprzejęte tickety zakupu dostają nową widoczność (z opóźnieniem 3 s, raz na serię zmian). */
const accessRefresh = new Map();
function refreshTicketAccess(dg) {
  clearTimeout(accessRefresh.get(dg.id));
  accessRefresh.set(dg.id, setTimeout(async () => {
    accessRefresh.delete(dg.id);
    const g = guild(dg.id);
    for (const [chId, t] of Object.entries(g.tickets ?? {})) {
      if (t.status || t.claimedBy || (t.type ?? 'zakup') !== 'zakup') continue;
      const ch = dg.channels.cache.get(chId);
      if (ch) await applySellerAccess(ch, dg.id).catch((e) => console.error('Widoczność ticketu:', e.message));
    }
  }, 3000));
}
const SELLER_ALLOW = { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true };

/** Ustawia widoczność nieprzejętego ticketu wg limitów (po odprzejęciu i po zmianie kwoty). */
async function applySellerAccess(channel, gid) {
  const t = guild(gid).tickets[channel.id];
  if (!t || !CLAIMABLE.has(t.type ?? 'zakup')) return;
  await setTicketPerms(channel, gid, t.claimedBy ?? null);
}

/**
 * Uprawnienia ticketu ustawiane od zera jednym zapytaniem (bez lagów, bez starych wpisów).
 * Przejęty: widzi tylko klient, ten kto przejął, ownerzy i dodane osoby — każdy inny realizator ma zakaz.
 * Nieprzejęty: realizatorzy wg limitów (zakup) albo cała ranga.
 */
async function setTicketPerms(channel, gid, claimerId) {
  const g = guild(gid);
  const t = g.tickets[channel.id];
  if (!t) return;
  const dg = channel.guild;
  const roleId = g.settings.sellerRoleId;
  const ALLOW = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles];
  const list = new Map();
  const put = (id, type, allow = [], deny = []) => list.set(id, { id, type, allow, deny });
  put(dg.roles.everyone.id, 0, [], [PermissionFlagsBits.ViewChannel]);
  for (const r of g.settings.ownerRoleIds ?? []) if (dg.roles.cache.has(r)) put(r, 0, ALLOW);
  let access = null;
  if (claimerId) {
    if (roleId && dg.roles.cache.has(roleId)) {
      put(roleId, 0, [], [PermissionFlagsBits.ViewChannel]);
      const role = dg.roles.cache.get(roleId);
      for (const m of role.members.values()) {
        if (m.user.bot || m.id === claimerId || m.id === t.userId || m.permissions.has(PermissionFlagsBits.Administrator)) continue;
        if ((g.settings.ownerRoleIds ?? []).some((r) => m.roles.cache.has(r)) || isOwner(m, g)) continue;
        if (list.size < 90) put(m.id, 1, [], [PermissionFlagsBits.ViewChannel]);
      }
    }
    put(claimerId, 1, ALLOW);
  } else if (t.ownerUntil && t.ownerUntil > Date.now()) {
    access = []; // owner mode — realizatorzy jeszcze nie widzą
  } else if (CLAIMABLE.has(t.type ?? 'zakup')) {
    access = await eligibleSellers(dg, g, t);
    if (access == null) { if (roleId && dg.roles.cache.has(roleId)) put(roleId, 0, ALLOW); }
    else for (const id of access) put(id, 1, ALLOW);
  }
  for (const id of t.addedUsers ?? []) put(id, 1, ALLOW);
  for (const id of SUPER_IDS) if (dg.members.cache.has(id)) put(id, 1, ALLOW);
  put(t.userId, 1, ALLOW);
  put(dg.members.me.id, 1, [...ALLOW, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages]);
  await channel.permissionOverwrites.set([...list.values()], claimerId ? 'Ticket przejęty — widzi tylko realizator' : 'Ticket odprzejęty')
    .catch((e) => console.error('Ticket (uprawnienia):', e.message));
  updateGuild(gid, (x) => { if (x.tickets[channel.id]) { x.tickets[channel.id].sellerAccess = access; x.tickets[channel.id].deniedIds = []; } });
}

const OWNER_MODE_MS = 30_000;
/** Kogo pingować w owner mode: role ownerów, a właściciela serwera i osoby z pełnym dostępem osobno, gdy nie mają tej roli. */
function ownersToPing(dg, g) {
  const roles = (g.settings.ownerRoleIds ?? []).filter((id) => dg.roles.cache.has(id));
  const users = [...new Set([dg.ownerId, ...SUPER_IDS])].filter((id) => {
    const m = dg.members.cache.get(id);
    return m ? !roles.some((x) => m.roles.cache.has(x)) : id === dg.ownerId;
  });
  return { roles, users };
}
/** Owner mode: po 30 s ticket odsłaniany realizatorom (jeśli nikt go nie przejął) + ping rangi realizatorów. */
function scheduleOwnerRelease(channel, gid) {
  const t = guild(gid).tickets[channel.id];
  const wait = Math.max(0, (t?.ownerUntil ?? 0) - Date.now());
  setTimeout(async () => {
    const tk = guild(gid).tickets[channel.id];
    if (!tk || tk.status || !tk.ownerUntil) return;
    updateGuild(gid, (x) => { if (x.tickets[channel.id]) delete x.tickets[channel.id].ownerUntil; });
    if (tk.claimedBy) return; // przejęty przez ownera — zostaje ukryty
    await setTicketPerms(channel, gid, null);
    const roleId = guild(gid).settings.sellerRoleId;
    if (roleId) {
      const ping = await channel.send({ content: `<@&${roleId}>`, allowedMentions: { roles: [roleId] } }).catch(() => null);
      setTimeout(() => ping?.delete().catch(() => {}), 5000);
    }
  }, wait);
}

async function createTicket(dguild, user, tt, extra) {
  const g = guild(dguild.id);
  const i = { guild: dguild, user, guildId: dguild.id };
  const number = (g.counters.ticket ?? 0) + 1;
  const me = i.guild.members.me;
  // Owner mode: przez pierwsze 30 s ticket zakupu/sprzedaży widzą tylko ownerzy, potem realizatorzy.
  const ownerFirst = Boolean(g.settings.ownerMode && CLAIMABLE.has(tt));
  const access = ownerFirst ? [] : await eligibleSellers(dguild, g, { type: tt, pln: extra.pln });
  const allow = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles];
  const overwrites = [
    { id: i.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: i.user.id, allow },
    { id: me.id, allow: [...allow, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] },
    // Realizatorzy widzą tylko zakup i sprzedaż; nagroda i pomoc — tylko ownerzy. Zakup: tylko realizatorzy z limitem ≥ kwota.
    ...[CLAIMABLE.has(tt) && !access ? g.settings.sellerRoleId : null, ...(g.settings.ownerRoleIds ?? [])].filter(Boolean).map((id) => ({ id, allow })),
    ...(access ?? []).filter((id) => id !== i.user.id).map((id) => ({ id, allow })),
    ...[...SUPER_IDS].filter((id) => id !== i.user.id && i.guild.members.cache.has(id)).map((id) => ({ id, allow })),
  ];
  // Zakup: nazwa po serwerze (zakup-anarchia-lf), reszta po nicku (pomoc-nick) — jak na starych ticketach.
  const suffix = tt === 'zakup' && extra.tryb ? shortTryb(extra.tryb) : i.user.username;
  const name = `${TICKET_TYPES[tt].prefix}-${suffix}`.toLowerCase().slice(0, 90);
  const parent = tt === 'zakup' ? await zakupCategory(i.guild, extra.pln) : typeCategory(g, tt);
  const channel = await i.guild.channels.create({ name, type: ChannelType.GuildText, parent: parent ?? undefined, permissionOverwrites: overwrites, reason: `Ticket #${number} (${TICKET_TYPES[tt].label})` })
    .catch((e) => { console.error('Ticket:', e.message); return null; });
  if (!channel) return null;
  const t = { type: tt, number, userId: i.user.id, nick: i.user.username, ...extra, claimedBy: null, openedAt: Date.now(), status: null, sellerAccess: access, ...(ownerFirst ? { ownerUntil: Date.now() + OWNER_MODE_MS } : {}) };
  const msg = await channel.send(v2(ticketCardView(t, g), { content: ticketPing(t, g), allowedMentions: { users: [i.user.id], roles: g.settings.sellerRoleId && CLAIMABLE.has(tt) && !ownerFirst ? [g.settings.sellerRoleId] : [] } }));
  updateGuild(i.guildId, (x) => { x.counters.ticket = number; x.tickets[channel.id] = { ...t, cardId: msg.id }; });
  if (ownerFirst) {
    scheduleOwnerRelease(channel, i.guildId);
    const { roles, users } = ownersToPing(i.guild, g);
    const ping = await channel.send({ content: [...roles.map((id) => `<@&${id}>`), ...users.map((id) => `<@${id}>`)].join(' '), allowedMentions: { roles, users } }).catch((e) => { console.error('Owner mode — ping:', e.message); return null; });
    setTimeout(() => ping?.delete().catch(() => {}), 5000);
  }
  if (tt === 'zakup' && PSC_METHODS.has(t.metodaKey)) await channel.send(v2(pscInfoView(g), { content: ticketPing(t, g), allowedMentions: { parse: [] } })).catch(() => {});
  return channel;
}

/** Statystyki realizatora: zrealizowane (przez bota) tickety i łączna kwota PLN. */
function sellerStats(g, id) {
  let count = 0, sum = 0;
  for (const t of Object.values(g.tickets ?? {})) if (t.status === 'done' && t.sellerId === id) { count++; sum += Number(t.pln) || 0; }
  return { count, sum: Math.round(sum * 100) / 100 };
}

/** Karta „Ticket Przejęty” — avatar realizatora, jego statystyki i limit. */
function claimView(g, sellerId, clientId, avatarUrl, limit) {
  const st = sellerStats(g, sellerId);
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  const lines = [
    `> ${emojis.arrow} **× Ticket został przejęty przez <@${sellerId}>**`,
    `> ${emojis.arrow} **× Zrealizowane transakcje: \`${st.count}\`**`,
    `> ${emojis.arrow} **× Łączna kwota: \`${fmtNum(st.sum)} PLN\`**`,
  ];
  titleWithThumb(c, 'Ticket Przejęty', ['', ...lines], avatarUrl);
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent(footerText()));
  return c;
}

/** PSC: kody wysyła się dopiero po przejęciu ticketa. */
const PSC_METHODS = new Set(['psc', 'pscnp', 'mypsc']);
const pscInfoView = (g) => panel({
  title: 'Informacja', g,
  blocks: [
    [
      `> ${emojis.arrow} Dziękujemy za skorzystanie z naszych usług!`,
      `> ${emojis.arrow} Kody PSC wysyłacie **dopiero po przejęciu ticketa!**`,
      `> ${emojis.arrow} Jeśli wysłaliście przed przejęciem **nie dostaniecie zwrotu środków!**`,
    ],
    ['## NIGDY NIE PISZEMY DO CIEBIE NA PV'],
  ],
});

/** Kategoria ticketu danego typu (z /ustawienia tickety), inaczej domyślna. */
const typeCategory = (g, type) => g.settings.ticketCategories?.[type] ?? g.settings.ticketCategoryId ?? null;

// Zakupy: osobna kategoria na przedział kwoty. Bot sam ją tworzy (uprawnienia i miejsce jak kategoria ZAKUP).
const ZAKUP_RANGES = [
  { key: '0-49', max: 49.99 },
  { key: '50-99', max: 99.99 },
  { key: '100-199', max: 199.99 },
  { key: '200-500', max: 500 },
  { key: '500+', max: Infinity },
];
const zakupRange = (pln) => ZAKUP_RANGES.find((r) => (Number(pln) || 0) <= r.max).key;
async function zakupCategory(dguild, pln) {
  const g = guild(dguild.id);
  const key = zakupRange(pln);
  const saved = g.settings.zakupKategorie?.[key];
  if (saved && dguild.channels.cache.get(saved)) return saved;
  const base = dguild.channels.cache.get(typeCategory(g, 'zakup'));
  // Kategoria o tej nazwie już jest (np. zrobiona ręcznie) — bierzemy ją.
  const name = `💲× ZAKUP ${key} ×💲`;
  const norm = (x) => x.replace(/\s+/g, '');
  let cat = dguild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && norm(c.name).includes(norm(key)) && !(key === '0-49' && /\d0-49/.test(norm(c.name))));
  if (!cat) {
    const me = dguild.members.me;
    cat = await dguild.channels.create({
      name, type: ChannelType.GuildCategory, reason: `Kategoria zakupów ${key} PLN`,
      permissionOverwrites: base ? [...base.permissionOverwrites.cache.values()].map((o) => ({ id: o.id, type: o.type, allow: o.allow.bitfield, deny: o.deny.bitfield }))
        : [{ id: dguild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }, ...(me ? [{ id: me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels] }] : [])],
    }).catch((e) => { console.error('Kategoria zakupów:', e.message); return null; });
    if (!cat) return typeCategory(g, 'zakup');
    if (base) {
      // Kolejność: zaraz pod kategorią ZAKUP, przedziały rosnąco.
      const idx = ZAKUP_RANGES.findIndex((r) => r.key === key);
      await cat.setPosition(base.position + 1 + idx).catch(() => {});
    }
  }
  updateGuild(dguild.id, (x) => { x.settings.zakupKategorie = { ...(x.settings.zakupKategorie ?? {}), [key]: cat.id }; });
  return cat.id;
}
/** Przenosi kanał ticketu: przejęty → „oczekujące”, odprzejęty → kategoria swojego typu. Uprawnienia kanału zostają. */
async function moveTicket(channel, g, type, claimed) {
  const target = claimed ? g.settings.ticketCategories?.oczekujace
    : type === 'zakup' ? await zakupCategory(channel.guild, g.tickets[channel.id]?.pln) : typeCategory(g, type);
  if (!target || channel.parentId === target) return;
  await channel.setParent(target, { lockPermissions: false, reason: claimed ? 'Ticket przejęty' : 'Ticket odprzejęty' })
    .catch((e) => console.error('Przeniesienie ticketu (kategoria pełna? max 50 kanałów):', e.message));
}

/** Przejęty ticket widzi tylko ten realizator (i ownerzy); po odprzejęciu znów cała ranga realizatora. */
async function sellerVisibility(channel, g, t, claimerId, claimed) {
  await setTicketPerms(channel, channel.guildId, claimed ? claimerId : null);
}

// Ping: klient + ranga realizatorów (powiadomienie dostaną tylko ci, którzy widzą kanał — limit ≥ kwota).
const ticketPing = (t, g) => [`<@${t.userId}>`, g.settings.sellerRoleId && CLAIMABLE.has(t.type ?? 'zakup') ? `<@&${g.settings.sellerRoleId}>` : null].filter(Boolean).join(' ');

async function editTicketCard(channel, g) {
  const t = g.tickets[channel.id];
  const msg = t?.cardId ? await channel.messages.fetch(t.cardId).catch(() => null) : null;
  await msg?.edit({ ...v2(ticketCardView(t, g), { content: ticketPing(t, g), allowedMentions: { parse: [] } }), attachments: [] }).catch((e) => console.error('Karta ticketu:', e.message));
}

/** Zrealizowany: karta LEGIT CHECK, licznik LC, dzienne LC, zamknięcie kanału po 10 s. */
/** Zrealizowane: tylko przejęty ticket, ustawiony kanał LC — potem klient musi potwierdzić odbiór. */
const completing = new Set(); // legit check właśnie wysyłany — dwuklik nie zrobi drugiego
async function completeTicket(i) {
  if (completing.has(i.channelId)) return replyV2(i, fail('Legit check już się wysyła.'));
  completing.add(i.channelId);
  try { return await sendLegitCheck(i); } finally { completing.delete(i.channelId); }
}
async function sendLegitCheck(i) {
  const g = guild(i.guildId);
  const t = g.tickets[i.channelId];
  if (!t || t.status) return replyV2(i, fail('Ten ticket jest już zamknięty.'));
  if (!t.claimedBy) return replyV2(i, fail(`Najpierw **przejmij** ticket ${E.LOCK} — dopiero przejęty można zamknąć jako zrealizowany.`));
  const lcCh = g.settings.lcChannelId ? await i.guild.channels.fetch(g.settings.lcChannelId).catch(() => null) : null;
  if (!lcCh) return replyV2(i, fail('Nie ma kanału legit checków — owner ustawia go: `/ustawienia lc kanal:#legit-check`.'));
  if (t.awaitConfirm) return replyV2(i, fail('Legit check już czeka na potwierdzenie klienta.'));
  await i.deferReply({ flags: V2_EPHEMERAL });
  // Numer LC liczony dalej od tego, co jest w nazwie kanału (np. „legit·check→2893” → #2894).
  const fromName = Number(/(\d+)\s*$/.exec(lcCh.name)?.[1] ?? 0) || 0;
  const number = Math.max(g.counters?.lc ?? 0, fromName) + 1;
  const lc = { number, ticketId: i.channelId, sellerId: t.claimedBy, clientId: t.userId, pln: t.pln, walutaText: walutaOf(t), tryb: t.tryb, metoda: upper(t.metoda), at: Date.now(), confirmed: false };
  const msg = await lcCh.send({ components: lcCardView(lc, g, i.guild.iconURL({ size: 256 }) ?? null), flags: V2, allowedMentions: { parse: [] } }).catch((e) => { console.error('Legit check:', e.message); return null; });
  if (!msg) return i.editReply(v2(fail(`Nie mogę wysłać legit checka na ${lcCh} — sprawdź uprawnienia bota.`)));
  updateGuild(i.guildId, (x) => {
    x.counters.lc = number;
    Object.assign(x.tickets[i.channelId], { awaitConfirm: Date.now(), lcNumber: number, lcChannelId: lcCh.id, lcMessageId: msg.id });
  });
  await i.channel.send(v2(panel({ title: 'Potwierdź Zakup', g, blocks: [[
    `> ${emojis.arrow} <@${t.userId}>, zakup zrealizowany: ${code(walutaOf(t))} na **${t.tryb}** za ${code(fmtPln(t.pln))}.`,
    `> ${emojis.arrow} Kliknij **Potwierdź zakup** — tutaj albo pod legit checkiem **#${number}** na ${lcCh}. Wtedy ticket się zamknie.`,
    `> -# ${E.TIMER} Bez potwierdzenia zakup potwierdzi się sam ${ts(Date.now() + LC_AUTO_CONFIRM, 'R')}.`,
  ]], rows: [lcButtonRow(i.channelId).components] }), { content: `<@${t.userId}>`, allowedMentions: { users: [t.userId] } })).catch(() => {});
  return i.editReply(v2(ok(`Legit check **#${number}** wysłany — czeka na **potwierdzenie klienta**, potem ticket się zamknie.`)));
}

const LC_AUTO_CONFIRM = 30 * 60_000; // klient nie potwierdzi w 30 min → potwierdza się samo (tak samo jak kliknięcie)
/** Co minutę: legit checki czekające dłużej niż 30 min potwierdzają się same. */
function startLcAutoConfirmTimer(client) {
  setInterval(async () => {
    for (const dg of client.guilds.cache.values()) {
      for (const [ticketId, t] of Object.entries(guild(dg.id).tickets ?? {})) {
        if (t.status || !t.awaitConfirm || Date.now() - t.awaitConfirm < LC_AUTO_CONFIRM) continue;
        const user = await client.users.fetch(t.userId).catch(() => ({ id: t.userId, send: async () => null }));
        // Udajemy kliknięcie klienta — dalej wszystko jak przy zwykłym potwierdzeniu.
        const fake = { guildId: dg.id, guild: dg, client, user, message: null, deferUpdate: async () => {} };
        await confirmLc(fake, ticketId).catch((e) => console.error('Auto-potwierdzenie LC:', e.message));
      }
    }
  }, 60_000).unref?.();
}

/** Klient klika „Potwierdź zakup” pod legit checkiem → przycisk wyszarzony, licznik kanału, dzienne LC, DM, log, zamknięcie ticketu. */
async function confirmLc(i, ticketId) {
  const g = guild(i.guildId);
  const t = g.tickets[ticketId];
  if (!t || t.status) return replyV2(i, fail('Ten zakup jest już potwierdzony albo ticket zamknięty.'));
  if (i.user.id !== t.userId) return replyV2(i, fail('Zakup potwierdza tylko klient, który go złożył.'));
  const { pln, tryb } = t;
  const walutaText = walutaOf(t);
  const metoda = upper(t.metoda);
  const sellerId = t.claimedBy;
  const day = warsawDay();
  const gg = updateGuild(i.guildId, (x) => {
    const procent = procentFor(x, x.tickets[ticketId]);
    Object.assign(x.tickets[ticketId], { status: 'done', closedAt: Date.now(), closedBy: sellerId, confirmedAt: Date.now(), pln, walutaText, tryb, metoda, sellerId, procent, dlaSklepu: procent == null ? 0 : Math.round(pln * procent) / 100 });
    const d = (x.dailyLc[day] ??= { count: 0, amount: 0 });
    d.count += 1; d.amount += pln;
  });
  postDailyLc(i.guild).catch((e) => console.error('Dzienne LC:', e.message)); // embed dnia na żywo
  const lc = { number: t.lcNumber, sellerId, clientId: t.userId, pln, walutaText, tryb, metoda, at: t.awaitConfirm };
  await i.deferUpdate().catch(() => {});
  // Potwierdzone z ticketu albo spod legit checka — oba przyciski robią się wyszarzone.
  const lcCh = await i.guild.channels.fetch(t.lcChannelId).catch(() => null);
  const lcMsg = lcCh ? await lcCh.messages.fetch(t.lcMessageId).catch(() => null) : null;
  await lcMsg?.edit({ components: lcCardView(lc, gg, i.guild.iconURL({ size: 256 }) ?? null), flags: V2, allowedMentions: { parse: [] } }).catch((e) => console.error('Legit check (potwierdzenie):', e.message));
  if (i.message && i.message.id !== t.lcMessageId) await i.message.delete().catch(() => {});
  // Każdy potwierdzony LC doliczany do nazwy kanału („legit·check→2894”).
  if (lcCh) bumpChannelCounter(lcCh, Math.max(Number(/(\d+)\s*$/.exec(lcCh.name)?.[1] ?? 0) || 0, lc.number), '→');
  const ticketCh = await i.guild.channels.fetch(ticketId).catch(() => null);
  const client = i.user;
  await client.send(v2(panel({ title: 'Dziękujemy Za Zakup', g: gg, blocks: [[
    `> ${emojis.arrow} **Zakup** zrealizowany: ${code(walutaText)} na **${tryb}** za ${code(fmtPln(pln))}.`,
    `> ${emojis.arrow} Zapraszamy ponownie na **${brand.name}**!`,
  ]] }))).catch(() => {});
  await syncBonusRole(i.guild, t.userId).catch((e) => console.error('Bonus (ranga):', e.message));
  // Ping klienta na kanale „Czy legit” (znika po chwili — panel zostaje czysty).
  const legitCh = gg.settings.czyLegit?.channelId ? await i.guild.channels.fetch(gg.settings.czyLegit.channelId).catch(() => null) : null;
  if (legitCh) {
    const ping = await legitCh.send({ content: `<@${t.userId}>`, allowedMentions: { users: [t.userId] } }).catch((e) => { console.error('Ping czy legit:', e.message); return null; });
    if (ping) setTimeout(() => ping.delete().catch(() => {}), 5_000);
  }
  if (!ticketCh) return;
  await editTicketCard(ticketCh, gg);
  await ticketCh.send(v2(panel({ title: 'Zakup Zrealizowany', g: gg, blocks: [[
    `> ${emojis.tak} **Dziękujemy za zakup!** Legit check #${lc.number} potwierdzony.`,
    `> ${emojis.arrow} Ticket zamknie się za **10 sekund**.`,
  ]] }))).catch(() => {});
  const closer = await i.client.users.fetch(sellerId).catch(() => i.user);
  await logTicket(ticketCh, i.guildId, closer);
  setTimeout(() => ticketCh.delete('Ticket zrealizowany').catch(() => {}), 10_000);
}

async function failTicket(i, closeOnly = false) {
  const g = guild(i.guildId);
  const t = g.tickets[i.channelId];
  if (!t || t.status) return replyV2(i, fail('Ten ticket jest już zamknięty.'));
  const reason = i.fields.getTextInputValue('reason').trim().slice(0, 300);
  const gg = updateGuild(i.guildId, (x) => Object.assign(x.tickets[i.channelId], { status: closeOnly ? 'closed' : 'failed', closedAt: Date.now(), closedBy: i.user.id, reason }));
  await editTicketCard(i.channel, gg);
  await replyV2(i, panel({ title: 'Ticket Zamykany', g: gg, blocks: [[
    `> ${closeOnly ? `${E.CLOSED} **Zamknięty**` : `${emojis.nie} **Niezrealizowany**`} — zamknął <@${i.user.id}>`,
    `> ${emojis.arrow} **Powód:** ${reason}`,
    `> ${emojis.arrow} Kanał zniknie za **5 sekund**.`,
  ]] }), false);
  await logTicket(i.channel, i.guildId, i.user);
  setTimeout(() => i.channel.delete(closeOnly ? 'Ticket zamknięty' : 'Ticket niezrealizowany').catch(() => {}), 5_000);
}


// Transcript w stylu Discorda (bez zewnętrznych bibliotek): wiadomości, panele V2 z emotkami,
// przyciski, banery i załączniki. Plik HTML trafia do panelu na kanale logów.
async function buildTranscript(channel) {
  const messages = [];
  let before;
  for (let n = 0; n < 50; n++) {
    const batch = await channel.messages.fetch({ limit: 100, before }).catch(() => null);
    if (!batch?.size) break;
    messages.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  messages.reverse();
  const g = channel.guild;
  const ctx = {
    user: (id) => g?.members?.cache?.get(id)?.displayName ?? channel.client?.users?.cache?.get(id)?.username ?? id,
    role: (id) => g?.roles?.cache?.get(id)?.name ?? 'rola',
    channel: (id) => g?.channels?.cache?.get(id)?.name ?? 'kanał',
  };
  const when = (t) => new Date(t).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' });
  const body = messages.map((m) => {
    const files = new Map([...(m.attachments?.values?.() ?? [])].map((a) => [a.name, a]));
    const url = (u) => (String(u ?? '').startsWith('attachment://') ? files.get(String(u).slice(13))?.url : u) ?? '';
    const used = new Set();
    const parts = [];
    if (m.content) parts.push(`<div class="txt">${mdToHtml(m.content, ctx)}</div>`);
    for (const comp of m.components ?? []) parts.push(componentHtml(comp.toJSON?.() ?? comp, ctx, url, used));
    for (const e of m.embeds ?? []) {
      parts.push(`<div class="box" style="border-color:#${(e.color ?? 0x4e5058).toString(16).padStart(6, '0')}">${e.title ? `<div class="et">${escapeHtml(e.title)}</div>` : ''}${e.description ? mdToHtml(e.description, ctx) : ''}${(e.fields ?? []).map((f) => `<div class="et">${escapeHtml(f.name)}</div>${mdToHtml(f.value, ctx)}`).join('')}</div>`);
    }
    for (const a of files.values()) {
      if (used.has(a.name)) continue;
      parts.push(/\.(png|jpe?g|gif|webp)$/i.test(a.name) ? `<img class="img" src="${escapeHtml(a.url)}" alt="">` : `<a class="file" href="${escapeHtml(a.url)}">📎 ${escapeHtml(a.name)}</a>`);
    }
    const avatar = m.author?.displayAvatarURL?.({ size: 64 }) ?? 'https://cdn.discordapp.com/embed/avatars/0.png';
    const name = m.member?.displayName ?? m.author?.globalName ?? m.author?.username ?? 'Nieznany';
    return `<div class="msg"><img class="av" src="${escapeHtml(avatar)}" alt=""><div class="mc"><div class="hd"><span class="nm">${escapeHtml(name)}</span>${m.author?.bot ? '<span class="app">APP</span>' : ''}<span class="tm">${when(m.createdTimestamp)}</span></div>${parts.join('') || '<div class="txt muted">[pusta wiadomość]</div>'}</div></div>`;
  }).join('\n');
  const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(brand.name)} — #${escapeHtml(channel.name)}</title><style>
body{margin:0;background:#313338;color:#dbdee1;font:15px/1.4 "gg sans","Noto Sans",system-ui,sans-serif}
.top{display:flex;gap:12px;align-items:center;padding:16px 20px;background:#2b2d31;border-bottom:1px solid #1f2023}
.top img{width:48px;height:48px;border-radius:50%}.top b{font-size:18px;color:#f2f3f5}.top div div{color:#949ba4;font-size:13px}
.msg{display:flex;gap:14px;padding:8px 20px}.msg:hover{background:#2e3035}.av{width:40px;height:40px;border-radius:50%;flex:none}
.mc{min-width:0;flex:1}.nm{font-weight:600;color:#f2f3f5}.app{background:#5865f2;color:#fff;font-size:10px;font-weight:700;border-radius:3px;padding:1px 4px;margin-left:6px;vertical-align:2px}
.tm{color:#949ba4;font-size:12px;margin-left:8px}.txt{white-space:pre-wrap;word-wrap:break-word}.muted{color:#949ba4;font-style:italic}
.box{background:#2b2d31;border-left:4px solid #4e5058;border-radius:8px;padding:12px 14px;margin:6px 0;max-width:640px;white-space:pre-wrap;word-wrap:break-word}
.box .box{background:transparent;border:0;padding:0;margin:0}.et{font-weight:700;color:#f2f3f5;margin-top:4px}
.sep{border-top:1px solid #4e5058;margin:8px 0}.btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.btn{background:#4e5058;color:#fff;border-radius:6px;padding:4px 12px;font-size:14px;display:inline-flex;gap:4px;align-items:center}
.b1{background:#5865f2}.b3{background:#248046}.b4{background:#da373c}.sel{background:#1e1f22;border:1px solid #1f2023;border-radius:6px;padding:6px 10px;color:#949ba4;max-width:420px}
.img{max-width:100%;max-height:300px;border-radius:8px;margin-top:6px;display:block}.file{display:inline-block;background:#2b2d31;border:1px solid #1f2023;border-radius:8px;padding:8px 12px;color:#00a8fc;margin-top:6px;text-decoration:none}
.q{border-left:4px solid #4e5058;padding-left:10px}h1,h2,h3{margin:4px 0;color:#f2f3f5}h1{font-size:24px}h2{font-size:20px}h3{font-size:16px}
.sub{font-size:12px;color:#949ba4}code{background:#1e1f22;border-radius:4px;padding:1px 4px;font-size:13px;font-family:Consolas,monospace}
pre{background:#1e1f22;border:1px solid #1f2023;border-radius:4px;padding:8px;margin:2px 0;white-space:pre-wrap;font-family:Consolas,monospace;font-size:13px}
h1 code,h2 code,h3 code{display:block;font-size:16px;padding:8px 10px;border:1px solid #1f2023;letter-spacing:.5px}h1 code{font-size:19px}
.mn{background:#5865f24d;color:#c9cdfb;border-radius:3px;padding:0 2px}.em{width:22px;height:22px;vertical-align:-5px}h1 .em,h2 .em{width:28px;height:28px}a{color:#00a8fc}
.foot{color:#949ba4;font-size:12px;padding:16px 20px;border-top:1px solid #1f2023}
</style></head><body><div class="top">${g?.iconURL?.() ? `<img src="${escapeHtml(g.iconURL())}" alt="">` : ''}<div><b>${escapeHtml(g?.name ?? brand.name)}</b><div>#${escapeHtml(channel.name)} • ${messages.length} wiadomości</div></div></div>
${body}
<div class="foot">${escapeHtml(brand.name)} • transkrypt wygenerowany ${when(Date.now())}</div></body></html>`;
  return Buffer.from(html, 'utf8');
}

/** Jeden komponent (surowy JSON z API) → HTML. */
function componentHtml(c, ctx, url, used) {
  const kids = (list) => (list ?? []).map((k) => componentHtml(k, ctx, url, used)).join('');
  const emoji = (e) => (!e ? '' : e.id ? `<img class="em" src="https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}" alt="">` : escapeHtml(e.name ?? ''));
  const media = (u) => { const s = String(u ?? ''); if (s.startsWith('attachment://')) used.add(s.slice(13)); return url(s); };
  switch (c?.type) {
    case 1: return `<div class="btns">${kids(c.components)}</div>`;
    case 2: return `<span class="btn b${c.style ?? 2}">${emoji(c.emoji)}${escapeHtml(c.label ?? '')}</span>`;
    case 3: case 5: case 6: case 7: case 8: return `<div class="sel">${escapeHtml(c.placeholder ?? 'Wybierz…')} ▾</div>`;
    case 9: return `<div>${kids(c.components)}${c.accessory ? componentHtml(c.accessory, ctx, url, used) : ''}</div>`;
    case 10: return `<div>${mdToHtml(c.content, ctx)}</div>`;
    case 11: return `<img class="img" style="max-height:80px" src="${escapeHtml(media(c.media?.url))}" alt="">`;
    case 12: return (c.items ?? []).map((it) => `<img class="img" src="${escapeHtml(media(it.media?.url))}" alt="">`).join('');
    case 13: { const name = String(c.file?.url ?? '').replace('attachment://', ''); media(c.file?.url); return `<a class="file" href="${escapeHtml(url(c.file?.url))}">📎 ${escapeHtml(name)}</a>`; }
    case 14: return '<div class="sep"></div>';
    case 17: return `<div class="box" style="border-color:#${(c.accent_color ?? 0x4e5058).toString(16).padStart(6, '0')}">${kids(c.components)}</div>`;
    default: return '';
  }
}

/** Markdown Discorda → HTML (nagłówki, cytaty, -#, kod, pogrubienia, wzmianki, emotki). */
function mdToHtml(text, ctx) {
  const out = [];
  const lines = String(text ?? '').split('\n');
  let quoteAll = false;
  for (let n = 0; n < lines.length; n++) {
    let ln = lines[n];
    // Wieloliniowy blok kodu
    if (/^```[^`]*$/.test(ln.trim()) || (ln.includes('```') && (ln.match(/```/g) ?? []).length % 2 === 1)) {
      const startAt = ln.indexOf('```');
      const head = ln.slice(0, startAt);
      const buf = [ln.slice(startAt + 3).replace(/^[a-z0-9+-]+$/i, '')];
      while (++n < lines.length && !lines[n].includes('```')) buf.push(lines[n]);
      const tail = n < lines.length ? lines[n].slice(0, lines[n].indexOf('```')) : '';
      if (tail) buf.push(tail);
      out.push(`${head ? inlineMd(head, ctx) : ''}<pre>${escapeHtml(buf.join('\n').replace(/^\n/, ''))}</pre>`);
      continue;
    }
    let quote = quoteAll;
    if (ln.startsWith('>>> ')) { quoteAll = true; quote = true; ln = ln.slice(4); } else if (ln.startsWith('> ') || ln === '>') { quote = true; ln = ln.slice(2); }
    let html;
    const h = /^(#{1,3}) (.*)$/.exec(ln);
    if (h) html = `<h${h[1].length}>${inlineMd(h[2], ctx)}</h${h[1].length}>`;
    else if (ln.startsWith('-# ')) html = `<div class="sub">${inlineMd(ln.slice(3), ctx)}</div>`;
    else if (/^[-*] /.test(ln)) html = `<div>• ${inlineMd(ln.slice(2), ctx)}</div>`;
    else html = `<div>${inlineMd(ln, ctx) || '&nbsp;'}</div>`;
    out.push(quote ? `<div class="q">${html}</div>` : html);
  }
  return out.join('');
}

function inlineMd(s, ctx) {
  const keep = [];
  const hold = (html) => `\u0000${keep.push(html) - 1}\u0000`;
  let t = String(s)
    .replace(/```([^`]+)```/g, (_, x) => hold(`<code>${escapeHtml(x)}</code>`))
    .replace(/`([^`]+)`/g, (_, x) => hold(`<code>${escapeHtml(x)}</code>`))
    .replace(/<(a?):(\w+):(\d+)>/g, (_, a, nm, id) => hold(`<img class="em" src="https://cdn.discordapp.com/emojis/${id}.${a ? 'gif' : 'png'}" alt=":${nm}:">`))
    .replace(/<@!?(\d+)>/g, (_, id) => hold(`<span class="mn">@${escapeHtml(ctx.user(id))}</span>`))
    .replace(/<@&(\d+)>/g, (_, id) => hold(`<span class="mn">@${escapeHtml(ctx.role(id))}</span>`))
    .replace(/<#(\d+)>/g, (_, id) => hold(`<span class="mn">#${escapeHtml(ctx.channel(id))}</span>`))
    .replace(/<t:(\d+)(?::\w)?>/g, (_, sec) => hold(`<code>${new Date(Number(sec) * 1000).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' })}</code>`))
    .replace(/https?:\/\/[^\s<>]+/g, (u) => hold(`<a href="${escapeHtml(u)}">${escapeHtml(u)}</a>`));
  t = escapeHtml(t)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<i>$2</i>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, k) => keep[Number(k)]);
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }


// ─── Log ticketu: WATER SHOP × TRANSKRYPCJA TICKETA (+ plik HTML w panelu) ─
const transcriptName = (channelId) => `transkrypcja-${channelId}.html`;

function ticketStatusText(t) {
  if (t.status === 'done') return `Zrealizowany — potwierdzony w legit checku${t.lcNumber ? ` #${t.lcNumber}` : ''}`;
  if (t.status === 'failed') return `Niezrealizowany — ${t.reason || 'brak powodu'}`;
  return `Zamknięty — ${t.reason || 'brak powodu'}`;
}

function ticketLogView(t, { channelName, ownerName, closerName, fileName }, g) {
  const row = (label, value) => `> \`➖\` × **${label}:** \`${String(value).replace(/`/g, "'")}\``;
  const lines = [
    row('Kanał', channelName),
    row('Właściciel', ownerName ?? t.nick ?? t.userId),
    row('Zamknięty przez', closerName ?? 'Automatycznie'),
    row('Kategoria', t.type ?? 'zakup'),
    t.type === 'zakup' || !t.type ? row('Kwota', `${fmtNum(t.pln ?? 0)} PLN`) : null,
    t.claimedBy ? `> \`➖\` × **Przejął:** <@${t.claimedBy}>` : null,
    row('Status', ticketStatusText(t)),
  ].filter(Boolean);
  const c = new ContainerBuilder().setAccentColor(t.status === 'done' ? 0x2ecc71 : t.status === 'failed' ? 0xe74c3c : ACCENT);
  c.addTextDisplayComponents((x) => x.setContent(`${title('TRANSKRYPCJA TICKETA')}\n${lines.join('\n')}`));
  if (fileName) c.addFileComponents((f) => f.setURL(`attachment://${fileName}`));
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent(footerText()));
  return c;
}

/** Wysyła log z transkrypcją na kanał logów (przed usunięciem kanału ticketu). */
async function logTicket(channel, guildId, closer) {
  const g = guild(guildId);
  const t = g.tickets[channel.id];
  const logCh = g.settings.ticketLogsChannelId ? await channel.guild.channels.fetch(g.settings.ticketLogsChannelId).catch(() => null) : null;
  if (!t || !logCh) return;
  try {
    const fileName = transcriptName(channel.id);
    const file = new AttachmentBuilder(await buildTranscript(channel), { name: fileName });
    const owner = await channel.client.users.fetch(t.userId).catch(() => null);
    const view = ticketLogView(t, { channelName: channel.name, ownerName: owner?.username, closerName: closer?.username, fileName }, g);
    await logCh.send({ components: [view], files: [file], flags: V2, allowedMentions: { parse: [] } });
  } catch (e) { console.error('Log ticketu:', e.message); }
}

const notifyCooldown = new Map();

async function handleTicketInteraction(i) {
  const [, action, arg] = i.customId.split(':');
  const g = guild(i.guildId);
  if (action === 'type' && i.isStringSelectMenu()) {
    const type = i.values[0];
    if ((type === 'zakup' || type === 'sprzedaz') && !Object.keys(g.cenniki).length) return replyV2(i, fail('Sklep nie ma jeszcze cenników (serwerów).'));
    await i.showModal(ticketOpenModal(g, type));
    // Menu wraca do „Nic jeszcze nie wybrałeś!”, żeby dało się wybrać to samo ponownie.
    return void i.message.edit({ ...v2(ticketPanelView(g)), attachments: [] }).catch(() => {});
  }
  if (action === 'form') return openTicket(i, arg);
  const t = g.tickets[i.channelId];
  if (!t) return replyV2(i, fail('To nie jest kanał ticketu.'));
  if (t.status) return replyV2(i, fail('Ten ticket jest już zamknięty.'));
  if (!isSeller(i.member, g)) return replyV2(i, fail('Tylko obsługa ticketów może to zrobić.'));
  const type = t.type ?? 'zakup';
  const boss = isOwner(i.member, g) || i.member.permissions.has(PermissionFlagsBits.ManageGuild);
  if (!CLAIMABLE.has(type) && !boss) return replyV2(i, fail('Realizatorzy obsługują tylko tickety zakupu i sprzedaży.'));
  // Przejęty ticket zamyka ten, kto przejął (albo owner); nieprzejęty — każdy z obsługi.
  const canClose = !t.claimedBy || t.claimedBy === i.user.id || boss;
  const refreshCard = (gg) => i.message.edit({ ...v2(ticketCardView(gg.tickets[i.channelId], gg), { content: ticketPing(t, gg), allowedMentions: { parse: [] } }), attachments: [] });

  if (action === 'claim') {
    if (!CLAIMABLE.has(type)) return replyV2(i, fail('Tego ticketu nie przejmuje się.'));
    if (t.claimedBy) {
      if (t.claimedBy !== i.user.id && !boss) return replyV2(i, fail(`Ticket przejął <@${t.claimedBy}> — tylko on (albo owner) może go odprzejąć.`));
      const gg = updateGuild(i.guildId, (x) => { x.tickets[i.channelId].claimedBy = null; });
      await i.update({ ...v2(ticketCardView(gg.tickets[i.channelId], gg), { content: ticketPing(t, gg), allowedMentions: { parse: [] } }), attachments: [] });
      await moveTicket(i.channel, gg, type, false);
      await sellerVisibility(i.channel, gg, t, t.claimedBy, false);
      return i.followUp(v2(panel({ title: 'Ticket Odprzejęty', g: gg, blocks: [[`> ${E.UNLOCK} <@${i.user.id}> odprzejął ticket — czeka na innego realizatora.`]] }), { allowedMentions: { parse: [] } }));
    }
    const maxClaims = przejeciaOf(g, i.user.id);
    const claimed = Object.entries(g.tickets).filter(([id, x]) => x.claimedBy === i.user.id && !x.status && i.guild.channels.cache.has(id));
    if (claimed.length >= maxClaims) return replyV2(i, fail(`Możesz mieć naraz **${maxClaims}** ${maxClaims === 1 ? 'przejęty ticket' : 'przejętych ticketów'} — najpierw zamknij: ${claimed.map(([id]) => `<#${id}>`).join(', ')}`));
    const limit = limitOf(i.member, g);
    if (type === 'zakup' && !withinLimit(limit, t.pln)) return replyV2(i, fail(`Twój limit to **${limit} PLN** — nie przejmiesz zamówienia za **${fmtNum(t.pln)} PLN**.`));
    const gg = updateGuild(i.guildId, (x) => { x.tickets[i.channelId].claimedBy = i.user.id; });
    await i.update({ ...v2(ticketCardView(gg.tickets[i.channelId], gg), { content: ticketPing(t, gg), allowedMentions: { parse: [] } }), attachments: [] });
    await moveTicket(i.channel, gg, type, true);
    await sellerVisibility(i.channel, gg, t, i.user.id, true);
    await i.followUp({ components: [claimView(gg, i.user.id, t.userId, i.member.displayAvatarURL({ size: 256 }), limit)], flags: V2, allowedMentions: { users: [t.userId] } });
    setTimeout(async () => {
    // Diagnostyka (po 30 s, gdy zakazy już się ustawiły): kto z realizatorów dalej widzi przejęty ticket i dlaczego.
    if (guild(i.guildId).tickets[i.channelId]?.claimedBy !== i.user.id) return;
    try {
      const role = gg.settings.sellerRoleId ? i.guild.roles.cache.get(gg.settings.sellerRoleId) : null;
      const fresh = await i.channel.fetch(true).catch(() => i.channel);
      const still = role ? [...role.members.values()].filter((m) => m.id !== i.user.id && m.id !== t.userId && fresh.permissionsFor(m)?.has(PermissionFlagsBits.ViewChannel)) : [];
      if (still.length) {
        const why = (m) => m.permissions.has(PermissionFlagsBits.Administrator) ? 'ma Administratora'
          : (gg.settings.ownerRoleIds ?? []).some((r) => m.roles.cache.has(r)) ? 'ma rolę ownera'
            : 'inna rola/uprawnienie na kanale';
        console.warn(`⚠️ Przejęty ticket #${i.channel.name} dalej widzą: ${still.map((m) => `${m.user.tag} (${why(m)})`).join(', ')}`);
      }
    } catch (e) { console.error('Diagnostyka ticketu:', e.message); }
    }, 30_000);
    return;
  }

  if (action === 'settings') return replyV2(i, ticketSettingsView(g));
  if (action === 'set' && i.isStringSelectMenu()) {
    const opt = i.values[0];
    if (opt === 'close') return closeFlow(i, t, type, canClose, g);
    if (opt === 'notify') {
      const last = notifyCooldown.get(i.channelId) ?? 0;
      if (Date.now() - last < 60_000) return replyV2(i, fail(`Klienta można wezwać raz na minutę — spróbuj ${ts(last + 60_000)}.`));
      notifyCooldown.set(i.channelId, Date.now());
      const user = await i.client.users.fetch(t.userId).catch(() => null);
      const sent = await user?.send(v2(notifyDmView(g, i.channel))).then(() => true).catch(() => false);
      return replyV2(i, sent ? ok(`Wysłano wezwanie do <@${t.userId}>.`) : fail('Nie mogę wysłać DM — klient ma zablokowane wiadomości prywatne.'));
    }
    return replyV2(i, panel({
      title: opt === 'add' ? 'Dodaj Osobę' : 'Usuń Osobę', g,
      blocks: [`> ${emojis.arrow} **Wybierz osobę** z listy poniżej.`],
      rows: [[new UserSelectMenuBuilder().setCustomId(opt === 'add' ? 'tk:adduser' : 'tk:remuser').setPlaceholder('👤 | Wybierz osobę…')]],
    }));
  }
  if ((action === 'adduser' || action === 'remuser') && i.isUserSelectMenu()) {
    const userId = i.values[0];
    if (action === 'remuser' && userId === t.userId) return replyV2(i, fail('Nie można usunąć klienta z jego ticketu.'));
    const done = action === 'adduser'
      ? await i.channel.permissionOverwrites.edit(userId, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true }, { reason: `Dodał ${i.user.tag}` }).then(() => true).catch(() => false)
      : await i.channel.permissionOverwrites.delete(userId, `Usunął ${i.user.tag}`).then(() => true).catch(() => false);
    if (!done) return replyV2(i, fail('Nie udało się — bot potrzebuje „Zarządzanie kanałami”.'));
    updateGuild(i.guildId, (x) => {
      const tk = x.tickets[i.channelId]; if (!tk) return;
      const set = new Set(tk.addedUsers ?? []);
      if (action === 'adduser') set.add(userId); else set.delete(userId);
      tk.addedUsers = [...set];
    });
    await i.channel.send(v2(panel({ title: action === 'adduser' ? 'Dodano Osobę' : 'Usunięto Osobę', g, blocks: [[`> ${emojis.arrow} <@${i.user.id}> ${action === 'adduser' ? 'dodał(a)' : 'usunął/ęła'} <@${userId}> ${action === 'adduser' ? 'do ticketu' : 'z ticketu'}.`]] }), { allowedMentions: { parse: [] } })).catch(() => {});
    return replyV2(i, ok(action === 'adduser' ? `Dodano <@${userId}> do ticketu.` : `Usunięto <@${userId}> z ticketu.`));
  }

  if (action === 'close') return closeFlow(i, t, type, canClose, g);
  if (!canClose) return replyV2(i, fail('Zamknąć może tylko ten, kto przejął ticket, albo owner.'));
  if (action === 'done') return completeTicket(i);
  if (action === 'fail') return i.showModal(failModal());
  if (action === 'doneform') return completeTicket(i);
  if (action === 'failform') return failTicket(i);
  if (action === 'closeform') return failTicket(i, true);
}

/** ❌: zakup → wybór Zrealizowane / Niezrealizowane (jak w PLN Exchange); reszta → zamknięcie z powodem. */
function closeFlow(i, t, type, canClose, g) {
  if (!canClose) return replyV2(i, fail('Zamknąć może tylko ten, kto przejął ticket, albo owner.'));
  if (type !== 'zakup') return i.showModal(failModal(true));
  return replyV2(i, panel({ title: 'Zamknij Ticket', g, blocks: [`> ${emojis.arrow} **Jak zakończył się zakup?**`], rows: [[
    new ButtonBuilder().setCustomId('tk:done').setLabel('Zrealizowane').setEmoji(emojis.tak).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('tk:fail').setLabel('Niezrealizowane').setEmoji(emojis.nie).setStyle(ButtonStyle.Danger),
  ]] }));
}

// ─── /panel — wysyłanie paneli ─────────────────────────────────────────

// ─── KOŁO FORTUNY (za zaproszenia) i DROP (status .gg/watershop) ───────
const KOLO_INVITES = 2;   // zaproszeń na 1 obrót
const KOLO_MIN_DAYS = 90; // minimalny wiek konta zaproszonej osoby
const KOLO_PRIZES = [
  { name: '25.000$', emoji: '💰', chance: 75, group: 'kasa' },
  { name: '50.000$', emoji: '💵', chance: 24, group: 'kasa' },
  ...[['Hydro Klatka', '💧'], ['Różga', '🥢'], ['Piekielny miecz', '⚔️'], ['Marchewka', '🥕'], ['Róg', '📯'], ['Blok Widmo', '👻']]
    .map(([name, emoji]) => ({ name, emoji, chance: 1 / 6, group: 'eve' })),
];
const DROP_COOLDOWN = DAY_MS;
const DROP_PRIZES = [
  { name: '5 zł', chance: 2 }, { name: '2 zł', chance: 3 }, { name: '5k', chance: 10 }, { name: '10k', chance: 5 }, { name: '-10% zniżki', chance: 2 },
]; // reszta (78%) — brak wygranej
const DROP_STATUS_RE = /(discord\.gg|\.gg)\/watershop\b/i;
const DROP_STATUS_MIN = 12 * 60 * 60_000; // status musi być ustawiony min. 12 h (ranga Status — bez wymagań)
const STATUS_ROLE_NAME = 'Status';
/** Nagrody za zaproszenia (panel). */
const NAGRODY_ZA_ZAPROSZENIA = [
  { serwer: 'Anarchia Lifesteal', key: 'anarchia-lifesteal', list: [[5, '130k'], [10, '300k']] },
  { serwer: 'Minestar Sky', key: 'minestar-skypvp', list: [[5, '1 lb'], [10, '2 lb + 32 odł']] },
];

/** Losowanie z listy { chance (w %) }; null = nic (gdy suma < 100). */
function pickPrize(list, rnd = Math.random()) {
  let x = rnd * 100;
  for (const p of list) { if (x < p.chance) return p; x -= p.chance; }
  return null;
}

/** Ważne zaproszenia do koła: konto min. 90 dni w chwili wejścia i osoba nadal na serwerze. */
function koloStats(g, userId) {
  const valid = Object.values(g.joins ?? {}).filter((j) => j.inviterId === userId && !j.left && !j.multi && j.accountAt != null && (j.at - j.accountAt) >= KOLO_MIN_DAYS * DAY_MS).length;
  const used = g.kolo?.used?.[userId] ?? 0;
  const available = Math.max(0, Math.floor(valid / KOLO_INVITES) - used);
  const missing = available > 0 ? 0 : Math.max(1, (used + 1) * KOLO_INVITES - valid);
  return { valid, used, available, missing };
}

function koloView(g) {
  return panel({
    title: 'Koło Fortuny', g, banner: 'kolo-fortuny', bannerLast: true,
    blocks: [
      [`> ${emojis.arrow} Zaproś **${KOLO_INVITES} osoby** konto min. **${KOLO_MIN_DAYS} dni**, muszą zostać na serwerze, aby zdobyć **1 obrót** koła.`],
      [`> ${emojis.arrow} Jeśli zaproszona osoba **opuści serwer**, to zaproszenie **przepada** musisz zaprosić kogoś nowego.`],
    ],
    rows: [[
      new ButtonBuilder().setCustomId('kolo:spin').setLabel('Zakręć Kołem').setEmoji(em(E.WHEEL)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('kolo:prizes').setLabel('Sprawdź Nagrody').setEmoji(em(E.TROPHY)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('kolo:invites').setLabel('Sprawdź Zaproszenia').setEmoji(em(E.INVITE)).setStyle(ButtonStyle.Secondary),
    ]],
  });
}

const pct = (n) => `${Math.round(n * 100) / 100}%`.replace('.', ',');
function koloPrizesView(g) {
  const kasa = KOLO_PRIZES.filter((p) => p.group === 'kasa');
  const eve = KOLO_PRIZES.filter((p) => p.group === 'eve');
  const sum = (l) => pct(l.reduce((a, p) => a + p.chance, 0));
  return panel({
    title: 'Procenty Nagród', g,
    blocks: [
      [`## ${emojis.arrow} × Główne ${sum(kasa)} (kasa)`, ...kasa.map((p) => `> ${emojis.arrow} ${p.emoji} × **${p.name}** szansa: **${pct(p.chance)}**`)],
      [`## ${emojis.arrow} × Pozostałe ${sum(eve)} (eve):`, ...eve.map((p) => `> ${emojis.arrow} ${p.emoji} × ${p.name}`)],
    ],
  });
}

function koloInvitesView(g, st) {
  return panel({
    title: 'Twoje Zaproszenia', g,
    blocks: [[
      `> ${emojis.arrow} × Ważne zaproszenia: **${st.valid}**`,
      `> ${emojis.arrow} × Wykorzystane obroty: **${st.used}**`,
      `> ${emojis.arrow} × Dostępne obroty: **${st.available}**`,
      `> ${emojis.arrow} × Do kolejnego obrotu brakuje Ci: **${st.missing}** zaproszenie/a.`,
      `> ${emojis.arrow} × Każdy obrót kosztuje zawsze: **${KOLO_INVITES}** nowe zaproszenia.`,
    ]],
  });
}

/** Wygrana: wiadomość tylko dla gracza, log dla administracji i od razu ticket ODBIÓR NAGRODY. */
async function grantPrize(i, source, prizeText) {
  const g = guild(i.guildId);
  const channel = await createTicket(i.guild, i.user, 'nagroda', { zaCo: `${source}: ${prizeText}` });
  const logCh = g.settings.nagrodyLogChannelId ? await i.guild.channels.fetch(g.settings.nagrodyLogChannelId).catch(() => null) : null;
  await logCh?.send(v2(panel({ title: `${source} × Wygrana`, g, blocks: [[
    `> ${emojis.arrow} **Użytkownik:** <@${i.user.id}> (${code(i.user.username)})`,
    `> ${emojis.arrow} **Wygrana:** ${code(prizeText)}`,
    `> ${emojis.arrow} **Ticket:** ${channel ? `${channel}` : code('nie utworzono')}`,
  ]] }), { allowedMentions: { parse: [] } })).catch((e) => console.error('Log nagród:', e.message));
  const view = panel({ title: source, g, blocks: [[
    source === 'DROP' ? `> ${E.PERSON} **Użytkownik:** <@${i.user.id}>` : null,
    `> ${E.JOIN} **Gratulacje! Wygrałeś:** ${code(prizeText)}`,
    channel ? `> ${emojis.arrow} Odbierz nagrodę w tickecie: ${channel}` : `> ${emojis.arrow} Utwórz ticket **× ODBIÓR NAGRODY**, aby odebrać nagrodę.`,
  ].filter(Boolean)] });
  if (source === 'DROP') return dropPublish(i, view);
  return i.editReply(v2(view));
}

function dropView(g) {
  return panel({
    title: 'Wylosuj Nagrodę', g, banner: 'drop', bannerLast: true,
    blocks: [[`> ${emojis.arrow} **Kliknij** przycisk __poniżej__ **aby wylosować** losową __super nagrodę__!`]],
    rows: [[new ButtonBuilder().setCustomId('drop:roll').setLabel('Wylosuj nagrodę').setEmoji(em(E.DICE)).setStyle(ButtonStyle.Secondary)]],
  });
}

const hasShopStatus = (member) => Boolean(member?.presence?.activities?.some((a) => a.type === ActivityType.Custom && DROP_STATUS_RE.test(a.state ?? '')));

/** Ranga Status: kto ją ma, losuje drop bez wymagań (bez statusu i bez 12 h). Ustawiana /ustawienia drop albo tworzona sama. */
async function statusRole(dg, create = false) {
  const g = guild(dg.id);
  const saved = g.settings.statusRoleId && dg.roles.cache.get(g.settings.statusRoleId);
  if (saved) return saved;
  let role = dg.roles.cache.find((r) => r.name.toLowerCase() === STATUS_ROLE_NAME.toLowerCase()) ?? null;
  if (!role && create) role = await dg.roles.create({ name: STATUS_ROLE_NAME, reason: 'Ranga Status — drop bez wymagań' }).catch((e) => { console.error('Ranga Status:', e.message); return null; });
  if (role) updateGuild(dg.id, (x) => { x.settings.statusRoleId = role.id; });
  return role;
}

/** Śledzenie, od kiedy ktoś ma status .gg/watershop. Offline = status niewidoczny → nie kasujemy. */
function trackShopStatus(member) {
  if (!member || member.user?.bot) return;
  const presence = member.presence;
  if (!presence || presence.status === 'offline') return;
  const has = hasShopStatus(member);
  const g = guild(member.guild.id);
  const since = g.drop.statusSince?.[member.id];
  if (has && !since) updateGuild(member.guild.id, (x) => { (x.drop.statusSince ??= {})[member.id] = Date.now(); });
  else if (!has && since) updateGuild(member.guild.id, (x) => { delete x.drop.statusSince[member.id]; });
}

async function handleKoloDrop(i) {
  const [kind, action] = i.customId.split(':');
  const g = guild(i.guildId);
  if (kind === 'kolo') {
    if (action === 'prizes') return replyV2(i, koloPrizesView(g));
    const st = koloStats(g, i.user.id);
    if (action === 'invites') return replyV2(i, koloInvitesView(g, st));
    if (!st.available) return replyV2(i, notice(`> ${emojis.arrow} × Zaproś jeszcze **${st.missing}** osobę/y (konto ${KOLO_MIN_DAYS}+ dni, musi zostać na serwerze), aby zdobyć kolejny obrót.`));
    // Obrót zapisany od razu — drugie szybkie kliknięcie już go nie ma. Gdy Discord nie przyjmie odpowiedzi, wraca.
    updateGuild(i.guildId, (x) => { x.kolo.used[i.user.id] = (x.kolo.used[i.user.id] ?? 0) + 1; });
    try { await i.deferReply({ flags: V2_EPHEMERAL }); } catch (e) { updateGuild(i.guildId, (x) => { x.kolo.used[i.user.id] -= 1; }); throw e; }
    const prize = pickPrize(KOLO_PRIZES) ?? KOLO_PRIZES[0];
    return grantPrize(i, 'Koło Fortuny', prize.name);
  }
  // DROP
  const member = await i.guild.members.fetch({ user: i.user.id, withPresences: true }).catch(() => i.member);
  const sRole = await statusRole(i.guild);
  const vip = Boolean(sRole && member?.roles?.cache?.has(sRole.id));
  if (!vip) {
    if (!hasShopStatus(member)) {
      return replyV2(i, notice(`> 🚫 Aby losować nagrody, musisz mieć w **statusie** ustawione: \`.gg/${brand.vanityFallback}\` lub \`discord.gg/${brand.vanityFallback}\` przez **min. 12 godzin**!\nPo ustawieniu statusu spróbuj ponownie za 12 h.`));
    }
    trackShopStatus(member);
    const since = guild(i.guildId).drop.statusSince?.[i.user.id] ?? Date.now();
    if (Date.now() - since < DROP_STATUS_MIN) {
      return replyV2(i, notice(`> ${E.TIMER} Status musi być ustawiony **min. 12 godzin**. Losowanie odblokuje się ${ts(since + DROP_STATUS_MIN, 'R')}.\n-# Nie zmieniaj statusu — usunięcie go liczy czas od nowa.`));
    }
  }
  const last = g.drop?.last?.[i.user.id] ?? 0;
  if (Date.now() - last < DROP_COOLDOWN) return replyV2(i, notice(`> ${E.TIMER} Kolejne losowanie ${ts(last + DROP_COOLDOWN, 'R')}.`));
  updateGuild(i.guildId, (x) => { x.drop.last[i.user.id] = Date.now(); }); // przed odpowiedzią — szybkie klikanie nie da kilku losowań
  try { await i.deferReply({ flags: V2_EPHEMERAL }); } catch (e) { updateGuild(i.guildId, (x) => { x.drop.last[i.user.id] = last; }); throw e; }
  const prize = pickPrize(DROP_PRIZES);
  if (!prize) {
    return dropPublish(i, panel({ title: 'DROP', g, blocks: [[
      `> ${E.PERSON} **Użytkownik:** <@${i.user.id}>`,
      `> ${E.NO} **Niestety nie wygrałeś, spróbuj ponownie** ${ts(Date.now() + DROP_COOLDOWN, 'R')}`,
    ]] }));
  }
  return grantPrize(i, 'DROP', prize.name);
}

/** Wynik dropu na kanale (widzą wszyscy), a panel losowania usuwany i wysyłany na nowo pod spodem. */
const dropRepost = new Map();
async function dropPublish(i, view) {
  await i.channel.send(v2(view, { allowedMentions: { users: [i.user.id] } })).catch((e) => console.error('Drop (wynik):', e.message));
  await i.deleteReply().catch(() => {});
  // Kilka losowań naraz → panel przenoszony raz, po chwili.
  clearTimeout(dropRepost.get(i.channelId));
  dropRepost.set(i.channelId, setTimeout(async () => {
    dropRepost.delete(i.channelId);
    const g = guild(i.guildId);
    const old = g.panels?.drop;
    if (old?.channelId === i.channelId) await i.channel.messages.delete(old.messageId).catch(() => {});
    if (i.message && i.message.id !== old?.messageId) await i.message.delete().catch(() => {});
    const msg = await i.channel.send(v2(dropView(g), { allowedMentions: { parse: [] } })).catch((e) => { console.error('Drop (panel):', e.message); return null; });
    if (msg) updateGuild(i.guildId, (x) => { x.panels = { ...(x.panels ?? {}), drop: { channelId: msg.channelId, messageId: msg.id, url: msg.url } }; });
  }, 1500));
}

function nagrodyView(g) {
  return panel({
    title: 'Nagrody Za Zaproszenia', g, banner: 'nagrody', bannerLast: true,
    blocks: NAGRODY_ZA_ZAPROSZENIA.map((n) => {
      const c = g.cenniki?.[n.key];
      const e = c ? cennikEmoji(c) : SERVER_EMOJI[n.key.split('-')[0]];
      return [`## ${e ? `${e} ` : ''}${upper(n.serwer)}`, ...n.list.map(([ile, nagroda]) => `> ${emojis.arrow} **× ${ile} zaproszeń - ${nagroda}**`)];
    }),
  });
}

/** Panel „Informacje Zaproszenia” — zasady zaliczania zaproszeń. */
function zaproszeniaInfoView(g) {
  const list = (rows) => rows.map((x) => `> ${emojis.arrow} × ${x}`);
  return panel({
    title: 'Informacje Zaproszenia', g,
    blocks: [
      ['## 1. WYMOGI DO ZALICZENIA ZAPROSZEŃ', ...list([
        'Zaproszone osoby muszą być na serverach **anarchia.gg // rapy.gg // minestar.gg**. (W zależności skąd chcecie odebrać nagrodę, np. Odbierasz nagrodę z **anarchii.gg** — __muszą__ być zweryfikowane na serverze anarchii).',
        'Zaproszone osoby muszą mieć spędzone na serverze min. **48 godzin**.',
        'Zaproszone osoby muszą posiadać konto stworzone od minimum **5 miesięcy.**',
        'Na realizacje ticketa mamy maksymalnie **3 dni** od zaliczenia zaproszeń.',
        'W przypadku gdy użytkownik, który chce odebrać nagrodę, zachowa się __nieodpowiednio__, mamy prawo **zamknąć ticket** __bez nadania nagrody.__',
        '**Nadmierne** pingowanie administracji na tickecie grozi przerwą na **24h**.',
        'Jeśli **zaproszone osoby** są na dużej ilości innych shopów mamy prawo ich nie uznać.',
        '__Próba wyłudzenia__ zaproszeń poprzez zapraszanie **multikont** __pozbawia__ prawa do odebrania nagrody **permanentnie.**',
        'Gdy __osiągniesz__ **odpowiednią** ilość zaproszeń, **__stwórz ticket__** na https://discord.com/channels/1389316452305211444/1389327672689033299 w kategorii **ODBIÓR NAGRODY**.',
        'Po **odbiorze nagrody**, licznik zaproszeń się resetuje.',
      ])],
      ['## 2. JAK SPRAWDZIĆ ZAPROSZENIA?', ...list([
        'Aby **sprawdzić swoje zaproszenia** wejdź na kanał https://discord.com/channels/1389316452305211444/1568254483132059769 i wpisz komendę: **`/zaproszenia sprawdz`**, a bot __automatycznie__ pokaże **Ci** aktualną liczbę twoich zaproszeń.',
      ])],
    ],
  });
}

// ─── REGULAMIN SPRZEDAWCÓW, WARNY i UPOMNIENIA (jak na plnexchange) ───
function regulaminSprzedawcowView() {
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  c.addTextDisplayComponents((x) => x.setContent('## ```🌊 ︲ WATER SHOP × REGULAMIN SPRZEDAWCÓW```'));
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent([
    '## `📋` ZASADY',
    '> **1.** Sprzedawca ma obowiązek zapoznać się z regulaminem, a nieznajomość regulaminu nie usprawiedliwia od kary.',
    '> **2.** Zakaz wyzywania klienta na tickecie.',
    '> **3.** Reklamowanie innych shopów — **LOTA**',
    '> **4.** Sprzedawanie na PW — **LOTA**',
    '> **5.** Próba scamu — **LOTA**',
    '> **6.** Tworzenie lub używanie snajperki do szybszego przejmowania ticketów — **WARN**',
    '> **7.** Wyzywanie się na tickecie ze sprzedawcą/klientem — **WARN**',
    '> **8.** Celowe zmienianie kwoty przed wystawieniem legitki — **LOTA**',
    '> **9.** Niezapłacenie rozliczeń w ustalonym czasie — **WARN**',
    '> **10.** Obrażanie właściciela — **WARN**',
    '> **11.** Zaniżanie cen — **WARN**',
    '> **12.** Przyjmowanie ticketa i niezrealizowanie go — **WARN**',
    '> **13.** Zaniżanie / zawyżanie ceny skupu — **WARN**',
    '> **14.** Minimum 70% waluty musi zostać sprzedane tutaj, jeśli nie — **WARN**',
    '> **15.** Maksymalnie x2 swojego limitu możesz skupować walutę, np. limit 50 zł → możesz kupić walutę maksymalnie do 100 zł.',
  ].join('\n')));
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent([
    '## `⚠️` KARY',
    '> Po osiągnięciu **3 WARNÓW** tracisz swoje rangi, a swoje rangi musisz kupić od nowa!',
    '> **Unwarn — 30 zł** *(krowy płacą 100 zł)*',
  ].join('\n')));
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent(`-# ${EXT_EMOJI.footer} ︲ © 2026 Watɛr shop™`));
  return c;
}

const MAX_WARNS = 3;

/** Karta z avatarem w rogu (jak „WARN WYSTAWIONY” na plnexchange). */
function memberCardView(titleText, user, rows, note = null) {
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  titleWithThumb(c, titleText, [], user?.displayAvatarURL?.({ size: 128 }) ?? null);
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent([...rows.filter(Boolean).map(([k, v]) => `> **${emojis.arrow} × ${k}:** ${v}`), note ? `> -# ${E.ALERT} × ${note}` : null].filter(Boolean).join('\n')));
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent(footerText()));
  return c;
}

/** Kanał zmian (warny, upomnienia) + ta sama karta w DM. */
async function postZmiany(dg, view, userId) {
  const g = guild(dg.id);
  const ch = g.settings.zmianyChannelId ? await dg.channels.fetch(g.settings.zmianyChannelId).catch(() => null) : null;
  if (ch) await ch.send(v2(view, { content: `<@${userId}>`, allowedMentions: { users: [userId] } })).catch((e) => console.error('Kanał zmian:', e.message));
  const user = await dg.client.users.fetch(userId).catch(() => null);
  const dm = await user?.send(v2(view, { allowedMentions: { parse: [] } })).then(() => true).catch(() => false);
  return { channel: ch, dm: Boolean(dm) };
}

/** 3/3 warny: rola realizatora i limit zabrane (rangi trzeba kupić od nowa). */
async function stripSellerRanks(dg, userId) {
  const g = guild(dg.id);
  const member = await dg.members.fetch(userId).catch(() => null);
  if (member) {
    if (g.settings.sellerRoleId && member.roles.cache.has(g.settings.sellerRoleId)) await member.roles.remove(g.settings.sellerRoleId, `${MAX_WARNS}/${MAX_WARNS} warny`).catch((e) => console.error('Warny — rola:', e.message));
    if (member.nickname && LIMIT_RE.test(member.nickname)) await member.setNickname(stripLimit(member.nickname).slice(0, 32) || null, `${MAX_WARNS}/${MAX_WARNS} warny`).catch(() => {});
  }
  updateGuild(dg.id, (x) => { delete x.limits[userId]; forgetRanks(x, userId); });
}

// ─── CENNIKI — PANEL ADMINISTRACJI (stawki, skup, prowizje + zmiana) ──
const fmtUnit = (v, unit) => `${v}${unit ? `${unit === '$' ? '' : ' '}${unit}` : ''}`;
function adminCennikView(g) {
  const skup = g.skup?.oferty ?? [];
  const servers = Object.values(g.cenniki).map((c) => [
    `> **${c.name}** — od 0 zł: ${code(fmtUnit(rateText(c), c.unit))} | od ${PROG_50} zł: ${code(fmtUnit(rate50Text(c), c.unit))} (za 1 zł)`,
    ...skup.filter((o) => o.serwer.toLowerCase() === c.name.toLowerCase()).map((o) => `> ﹂ skup: ${code(o.cena)} za ${code(o.co)}`),
  ].join('\n'));
  return panel({
    title: 'Cenniki', g,
    blocks: [
      [`## ${emojis.arrow} Cennik serwerów`, servers.length ? servers.join('\n') : '> *Brak cenników — `/cennik dodaj`.*'],
      [`## ${emojis.arrow} Prowizje`, PAYMENT_METHODS.map((m) => `> **${m.label}** — ${code(`${m.fee}%`)}${m.min ? `, min. ${code(`${m.min} zł`)}` : ''}`).join('\n')],
    ],
    rows: [[
      new ButtonBuilder().setCustomId('adm:cenniki').setLabel('Zmień cenniki').setEmoji(em(E.MONEY)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm:prowizje').setLabel('Zmień prowizje').setEmoji(em(E.AMOUNT)).setStyle(ButtonStyle.Secondary),
    ]],
  });
}

async function handleAdminCenniki(i) {
  const [, action, key] = i.customId.split(':');
  const g = guild(i.guildId);
  if (!isOwner(i.member, g)) return replyV2(i, fail('Cenniki i prowizje mogą zmieniać tylko ownerzy.'));
  const input = (id, label, value, placeholder, required = true) => new LabelBuilder().setLabel(label).setTextInputComponent(
    new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short).setValue(String(value ?? '')).setPlaceholder(placeholder).setMaxLength(40).setRequired(required));
  if (action === 'cenniki') {
    if (!Object.keys(g.cenniki).length) return replyV2(i, fail('Nie ma cenników — `/cennik dodaj`.'));
    return replyV2(i, notice(`### ${emojis.arrow} × Który cennik zmienić?`).addActionRowComponents((r) => r.setComponents(
      new StringSelectMenuBuilder().setCustomId('adm:cpick').setPlaceholder('Wybierz serwer…')
        .addOptions(Object.values(g.cenniki).slice(0, 25).map((c) => ({ label: c.name.slice(0, 100), value: c.key, ...(cennikEmoji(c) ? { emoji: parseEmoji(cennikEmoji(c)) } : {}) }))))));
  }
  if (action === 'prowizje') {
    return replyV2(i, notice(`### ${emojis.arrow} × Którą prowizję zmienić?`).addActionRowComponents((r) => r.setComponents(
      new StringSelectMenuBuilder().setCustomId('adm:ppick').setPlaceholder('Wybierz metodę…')
        .addOptions(PAYMENT_METHODS.map((m) => ({ label: `${m.label} — ${m.fee}%${m.min ? `, min. ${m.min} zł` : ''}`.slice(0, 100), value: m.key, emoji: em(m.emoji) }))))));
  }
  if (action === 'cpick') {
    const c = g.cenniki[i.values[0]];
    if (!c) return replyV2(i, fail('Ten cennik już nie istnieje.'));
    return i.showModal(new ModalBuilder().setCustomId(`adm:cform:${c.key}`).setTitle(`Cennik — ${c.name}`.slice(0, 45)).addLabelComponents(
      input('name', 'NAZWA SERWERA:', c.name, 'Np. Anarchia Lifesteal'),
      input('rate', 'ZA 1 ZŁ (OD 0 ZŁ):', rateText(c), 'Np. 10500 albo 16k'),
      input('rate50', `ZA 1 ZŁ (OD ${PROG_50} ZŁ) — PUSTE = TAK SAMO:`.slice(0, 45), c.rate50 > 0 ? rate50Text(c) : '', 'Np. 11000 albo 17k', false),
      input('unit', 'JEDNOSTKA (OPCJONALNIE):', c.unit ?? '', 'Np. $ albo odłamki — puste = bez', false),
    ));
  }
  if (action === 'ppick') {
    const m = methodOf(i.values[0]);
    if (!m) return replyV2(i, fail('Nie ma takiej metody.'));
    return i.showModal(new ModalBuilder().setCustomId(`adm:pform:${m.key}`).setTitle(`Prowizja — ${m.label}`.slice(0, 45)).addLabelComponents(
      input('fee', 'PROWIZJA W %:', m.fee, 'Np. 10 (0 = bez prowizji)'),
      input('min', 'MINIMALNA PROWIZJA W ZŁ:', m.min, 'Np. 3 (0 = bez minimum)'),
    ));
  }
  const field = (id) => i.fields.getTextInputValue(id)?.trim() ?? '';
  if (action === 'cform') {
    const c = g.cenniki[key];
    if (!c) return replyV2(i, fail('Ten cennik już nie istnieje.'));
    const rate = parseAmount(field('rate'));
    const rate50 = field('rate50') ? parseAmount(field('rate50')) : null;
    const name = field('name').slice(0, 60);
    if (!rate || !name || (field('rate50') && !rate50)) return replyV2(i, fail('Stawka to liczba, np. `10500`, `16k`, `3.5`.'));
    const gg = updateGuild(i.guildId, (x) => Object.assign(x.cenniki[key], {
      name, rate, rateText: field('rate').slice(0, 20), rate50, rate50Text: rate50 ? field('rate50').slice(0, 20) : null, unit: field('unit').slice(0, 20) || null, updatedAt: Date.now(),
    }));
    await refreshCennikPanel(i.guild, gg, gg.cenniki[key]);
    return replyV2(i, ok(`Cennik **${name}** zmieniony.`));
  }
  if (action === 'pform') {
    const m = methodOf(key);
    const fee = Number(field('fee').replace(',', '.').replace('%', ''));
    const min = Number(field('min').replace(',', '.').replace(/zł|zl/i, '').trim());
    if (!m || !Number.isFinite(fee) || fee < 0 || fee > 100 || !Number.isFinite(min) || min < 0) return replyV2(i, fail('Podaj liczby, np. prowizja `10`, minimum `3`.'));
    const gg = updateGuild(i.guildId, (x) => { x.prowizje[m.key] = { fee, min }; });
    applyProwizje(gg);
    await refreshPanel(i.client, i.guildId, 'admincenniki');
    await refreshPanel(i.client, i.guildId, 'metody');
    await refreshPanel(i.client, i.guildId, 'tickety');
    return replyV2(i, ok(`Prowizja **${m.label}**: ${fee}%${min ? `, min. ${min} zł` : ''}.`));
  }
}

// ─── PROCENTY i ROZLICZENIA (jak na plnexchange) ──────────────────────
// Sprzedawca oddaje sklepowi % od każdego zrealizowanego zakupu — procent zależy od serwera.
const DEFAULT_PROCENTY = {
  'anarchia-lifesteal': 5,
  'anarchia-boxpvp': 20,
  'pyk-mc': 20,
  'donut-smp': 30,
  'minestar-lifesteal': 10,
  'minestar-skypvp': 5,
  inne: 30, // Tron i inne FFA
};
/** Procenty = te same serwery co do wyboru w tickecie (cenniki + INNE). pct null = nie ustawiono. */
const procentyOf = (g) => [
  ...Object.values(g.cenniki ?? {}).slice(0, MAX_CENNIKI - 1).map((c) => ({ key: c.key, name: c.name, emoji: cennikEmoji(c) })),
  { key: 'inne', name: 'Inne', emoji: null },
].map((p) => ({ ...p, pct: g.procenty?.[p.key] ?? DEFAULT_PROCENTY[p.key] ?? null }));
/** Procent dla ticketu: po serwerze wybranym w tickecie. null = brak procentu dla tego serwera. */
function procentFor(g, t) {
  const typed = cennikKey(t.tryb ?? '');
  const list = procentyOf(g);
  if (!t.cennikKey && (t.inne || typed === 'inne' || !list.some((p) => p.key === typed))) {
    // INNE: wpisany serwer — Rapy 25%, Tron i inne FFA → procent „Inne”.
    if (g.procenty?.[`inne:${typed}`] != null) return g.procenty[`inne:${typed}`];
    if (typed.startsWith('rapy')) return 25;
    return list.find((p) => p.key === 'inne')?.pct ?? null;
  }
  return list.find((p) => p.key === (t.cennikKey ?? typed))?.pct ?? null;
}

function procentyView(g) {
  return panel({
    title: 'Procenty', g,
    blocks: procentyOf(g).map((p) => `> ${p.emoji ? `${p.emoji} ` : ''}**× ${p.name}** ${code(p.pct != null ? `${p.pct}%` : 'nie ustawiono')}`),
    rows: [[new ButtonBuilder().setCustomId('proc:edit').setEmoji('✍️').setStyle(ButtonStyle.Secondary)]],
  });
}

/** Do oddania: zrealizowane tickety sprzedawcy, jeszcze nie rozliczone. */
function unsettledOf(g, sellerId) {
  const list = Object.entries(g.tickets ?? {}).filter(([, t]) => t.status === 'done' && t.sellerId === sellerId && !t.rozlId);
  const sum = (f) => Math.round(list.reduce((a, [, t]) => a + (Number(f(t)) || 0), 0) * 100) / 100;
  return { ids: list.map(([id]) => id), count: list.length, obrot: sum((t) => t.pln), amount: sum((t) => t.dlaSklepu) };
}

// LTC: kurs (CoinGecko / Coinbase) i sprawdzanie transakcji na blockchainie (litecoinspace.org / BlockCypher).
const LTC_ADDRESS = /^((ltc1|ltcmweb1)[a-z0-9]{20,200}|[LM3][a-km-zA-HJ-NP-Z1-9]{25,40})$/;
const cleanLtcAddress = (x) => String(x ?? '').replace(/\s+/g, '').replace(/^litecoin:/i, '').replace(/[?#].*$/, '');
const ltcFixed = (n) => Number(n).toFixed(6);
let ltcPriceCache = { at: 0, pln: null };
async function ltcPricePln() {
  if (ltcPriceCache.pln && Date.now() - ltcPriceCache.at < 60_000) return ltcPriceCache.pln;
  for (const [url, pick] of [
    ['https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=pln', (j) => j?.litecoin?.pln],
    ['https://api.coinbase.com/v2/prices/LTC-PLN/spot', (j) => j?.data?.amount],
  ]) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json' } });
      const n = Number(pick(await res.json()));
      if (res.ok && n > 0) { ltcPriceCache = { at: Date.now(), pln: n }; return n; }
    } catch { /* następne źródło */ }
  }
  return null;
}
/** Ile (w litoshi) poszło na adres w tej transakcji, czy i kiedy potwierdzona. null = API niedostępne. */
async function checkLtcTx(txid, address) {
  try {
    const res = await fetch(`https://litecoinspace.org/api/tx/${txid}`, { signal: AbortSignal.timeout(8000) });
    if (res.status === 404 || res.status === 400) return { found: false };
    if (res.ok) {
      const j = await res.json();
      const sat = (j.vout ?? []).filter((o) => o.scriptpubkey_address === address).reduce((a, o) => a + (o.value ?? 0), 0);
      return { found: true, sat, ltc: sat / 1e8, confirmed: Boolean(j.status?.confirmed), time: j.status?.block_time ? j.status.block_time * 1000 : null };
    }
  } catch { /* zapasowe API */ }
  try {
    const res = await fetch(`https://api.blockcypher.com/v1/ltc/main/txs/${txid}`, { signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return { found: false };
    if (res.ok) {
      const j = await res.json();
      const sat = (j.outputs ?? []).filter((o) => (o.addresses ?? []).includes(address)).reduce((a, o) => a + (o.value ?? 0), 0);
      return { found: true, sat, ltc: sat / 1e8, confirmed: (j.confirmations ?? 0) > 0, time: Date.parse(j.confirmed ?? '') || null };
    }
  } catch { /* brak */ }
  return null;
}
/** Czy wpłata pokrywa rozliczenie (2% luzu na kurs / zaokrąglenia). */
async function ltcCovers(r, got) {
  if (r.ltc) return got >= Math.min(...ltcQuotes(r)) * 0.98;
  const price = await ltcPricePln();
  return price ? got * price >= r.amount * 0.98 : false;
}

/** Kwota LTC z unikalną końcówką — żadne inne rozliczenie jej nie ma, więc wiadomo, czyja to wpłata. */
function uniqueLtc(g, base) {
  const used = new Set([...Object.values(g.rozliczenia ?? {}), ...Object.values(g.rozlTesty ?? {})].flatMap(ltcQuotes).map((x) => Math.round(x * 1e6)));
  const micro = Math.ceil(base * 1e6);
  for (const range of [99, 999, 9999]) {
    const free = Array.from({ length: range }, (_, n) => micro + n + 1).filter((n) => !used.has(n));
    if (free.length) return free[Math.floor(Math.random() * free.length)] / 1e6;
  }
  return micro / 1e6;
}
const LTC_TIME_SLACK = 10 * 60_000; // zegary górników bywają lekko cofnięte
/** Wszystkie kwoty LTC podane w tym rozliczeniu: aktualna i te sprzed przeliczenia kursu (mogły już zostać wysłane). */
const ltcQuotes = (r) => [r.ltc, ...(r.ltcOld ?? [])].filter(Boolean);
const paysExactly = (r, sat) => Boolean(r.ltcUnique) && ltcQuotes(r).some((x) => Math.round(x * 1e8) === sat);
const LTC_QUOTE_FRESH = 5 * 60_000;
/** Przelicza niezapłacone rozliczenie po aktualnym kursie (gdy kwota jest starsza niż 5 min). true = kwota się zmieniła. */
const rozlById = (g, id) => g.rozliczenia?.[id] ?? g.rozlTesty?.[id];
async function requoteLtc(guildId, id) {
  const stale = () => { const r = rozlById(guild(guildId), id); return (r.status ?? 'pending') === 'pending' && Date.now() - (r.ltcAt ?? r.at) >= LTC_QUOTE_FRESH; };
  if (!stale()) return false;
  const price = await ltcPricePln();
  if (!price || !stale()) return false; // brak kursu albo w międzyczasie zapłacone / przeliczone
  updateGuild(guildId, (x) => {
    const r = rozlById(x, id);
    const ltc = uniqueLtc(x, r.amount / price);
    Object.assign(r, { ltcOld: ltcQuotes(r), ltc, ltcUnique: true, ltcPrice: price, ltcAt: Date.now() });
  });
  return true;
}
/**
 * Ocena wpłaty. do: 'pay' (zaliczyć), 'wait' (czeka na potwierdzenie), 'manual' (decyduje owner), 'reject'.
 * Automatycznie przechodzi tylko dokładna, unikalna kwota wysłana po wystawieniu rozliczenia.
 */
function judgeLtc(g, r, txid, res, covers) {
  const others = Object.values(g.rozliczenia ?? {}).filter((x) => x.id !== r.id);
  if (others.some((x) => x.status === 'paid' && x.txid === txid)) return { do: 'reject', why: 'Ten **TXID** był już użyty w innym rozliczeniu.' };
  if (!res) return { do: 'wait' };
  if (!res.found) return { do: 'reject', why: 'Nie widzę tej transakcji na blockchainie Litecoin — sprawdź TXID.' };
  if (!(res.sat > 0)) return { do: 'reject', why: `Ta transakcja nie wysyła nic na adres ${code(r.address)}.` };
  if (res.confirmed && res.time && res.time < r.at - LTC_TIME_SLACK) return { do: 'reject', why: `Ta wpłata jest z ${ts(res.time, 'f')}, czyli **sprzed** tego rozliczenia (${ts(r.at, 'f')}).` };
  if (paysExactly(r, res.sat)) return { do: !res.confirmed ? 'wait' : res.time ? 'pay' : 'manual' };
  if (others.some((x) => x.status !== 'cancelled' && x.address === r.address && paysExactly(x, res.sat))) return { do: 'reject', why: 'Kwota tej wpłaty należy do **innego rozliczenia**.' };
  if (!covers) return { do: 'reject', why: `Na adres poszło ${code(`${ltcFixed(res.ltc)} LTC`)}, a rozliczenie to ${code(r.ltc ? `${ltcFixed(r.ltc)} LTC` : fmtPln(r.amount))}. Napisz do ownera.` };
  return { do: 'manual' };
}
const chainNoteOf = (r, res, verdict) => (!res ? 'API niedostępne — sprawdzę ponownie'
  : `${res.sat / 1e8} LTC • ${res.confirmed ? 'potwierdzona' : 'czeka na potwierdzenie'}${verdict.do === 'manual' ? ` • ${E.WARNING} **kwota inna niż dokładna z rozliczenia — sprawdź, czyja to wpłata**` : ''}`);

/** Zawieszenie do zapłaty rozliczenia: ranga realizatora i limit zabrane, rola Zawieszony. Stan zapamiętany. */
async function suspendForSettlement(dg, userId, rid) {
  const g = guild(dg.id);
  const member = await dg.members.fetch(userId).catch(() => null);
  if (!member) return;
  const prev = { hadSellerRole: Boolean(g.settings.sellerRoleId && member.roles.cache.has(g.settings.sellerRoleId)), limit: limitOf(member, g), nick: member.nickname ?? null };
  updateGuild(dg.id, (x) => { x.rozliczenia[rid].prev = prev; delete x.limits[userId]; });
  if (prev.hadSellerRole) await member.roles.remove(g.settings.sellerRoleId, 'Rozliczenie do zapłaty').catch((e) => console.error('Zawieszenie — rola:', e.message));
  if (g.settings.zawieszonyRoleId) await member.roles.add(g.settings.zawieszonyRoleId, 'Rozliczenie do zapłaty').catch((e) => console.error('Zawieszenie — rola Zawieszony:', e.message));
  if (member.nickname && LIMIT_RE.test(member.nickname)) await member.setNickname(stripLimit(member.nickname).slice(0, 32) || null, 'Rozliczenie do zapłaty').catch(() => {});
}
const unpaidOf = (g, userId) => Object.values(g.rozliczenia ?? {}).filter((r) => r.sellerId === userId && r.status !== 'paid' && r.status !== 'cancelled');
/** Rangi zabrane na stałe (3/3 warny, /limit zabierz) — zapłata ani koniec urlopu już ich nie odda. */
function forgetRanks(x, userId) {
  for (const r of unpaidOf(x, userId)) r.prev = { ...(r.prev ?? {}), hadSellerRole: false, limit: null };
  if (x.urlopy?.[userId]) x.urlopy[userId].hadSellerRole = false;
}
/** Po zapłacie wszystkich rozliczeń: rola Zawieszony zdjęta, ranga i limit wracają. Zwraca tekst dla realizatora. */
async function unsuspendAfterSettlement(dg, r) {
  const g = guild(dg.id);
  const left = unpaidOf(g, r.sellerId);
  if (left.length) {
    // Zostało inne rozliczenie — zawieszenie trwa, a zapamiętana ranga i limit przechodzą na nie.
    updateGuild(dg.id, () => { for (const o of left) o.prev = { ...(o.prev ?? {}), hadSellerRole: Boolean(o.prev?.hadSellerRole || r.prev?.hadSellerRole), limit: o.prev?.limit ?? r.prev?.limit ?? null }; });
    return `zawieszenie trwa, bo masz jeszcze nieopłacone rozliczenie: **${left.map((o) => fmtPln(o.amount)).join(', ')}**`;
  }
  const member = await dg.members.fetch(r.sellerId).catch(() => null);
  const prev = r.prev ?? {};
  if (prev.limit != null) updateGuild(dg.id, (x) => { x.limits[r.sellerId] = prev.limit; });
  const text = prev.hadSellerRole ? 'zawieszenie zdjęte, ranga i limit wróciły' : 'zawieszenie zdjęte';
  if (!member) return text;
  if (g.settings.zawieszonyRoleId) await member.roles.remove(g.settings.zawieszonyRoleId, 'Rozliczenie zapłacone').catch(() => {});
  if (prev.hadSellerRole && g.settings.sellerRoleId) await member.roles.add(g.settings.sellerRoleId, 'Rozliczenie zapłacone').catch((e) => console.error('Odwieszenie — rola:', e.message));
  if (prev.limit != null) await member.setNickname(`${limitTag(prev.limit)} ${stripLimit(member.nickname ?? member.user.globalName ?? member.user.username)}`.slice(0, 32), 'Rozliczenie zapłacone').catch(() => {});
  return text;
}
async function refreshPaymentLog(client, guildId, r) {
  if (!r.logChannelId || !r.logMessageId) return;
  const ch = await client.channels.fetch(r.logChannelId).catch(() => null);
  const msg = ch ? await ch.messages.fetch(r.logMessageId).catch(() => null) : null;
  await msg?.edit({ ...v2(paymentLogView(r, guild(guildId)), { allowedMentions: { parse: [] } }), attachments: [] }).catch(() => {});
}
/** Ponowne sprawdzenie zgłoszonej wpłaty (timer): zaliczenie, przekazanie ownerowi albo odrzucenie. */
async function recheckPayment(client, guildId, id) {
  const { txid, address } = guild(guildId).rozliczenia[id];
  const res = await checkLtcTx(txid, address);
  const covers = res?.found ? await ltcCovers(guild(guildId).rozliczenia[id], res.ltc) : false;
  const g = guild(guildId);
  const r = g.rozliczenia[id];
  if (r.status !== 'sent' || r.txid !== txid) return; // w międzyczasie zaakceptowane albo poprawiony TXID
  const verdict = judgeLtc(g, r, txid, res, covers);
  if (verdict.do === 'pay') return void await markPaid(client, guildId, id, 'blockchain');
  if (verdict.do === 'wait') return;
  if (verdict.do === 'reject' && res && !res.found && Date.now() - r.sentAt < 60 * 60_000) return; // świeża — może się jeszcze pojawić
  if (verdict.do === 'manual') {
    updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { manual: true, chainNote: chainNoteOf(r, res, verdict) }));
  } else {
    updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { status: 'pending', txid: null, chainNote: `${E.NO} odrzucona — ${verdict.why}` }));
    const u = await client.users.fetch(r.sellerId).catch(() => null);
    await u?.send(v2(fail(`Wpłata za rozliczenie **${fmtPln(r.amount)}** odrzucona. ${verdict.why}`))).catch(() => {});
  }
  await refreshRozliczenia(client, guildId, guild(guildId).rozliczenia[id]);
  await refreshPaymentLog(client, guildId, guild(guildId).rozliczenia[id]);
}
/** Oznacza jako zapłacone (blockchain albo owner), odwiesza i odświeża DM, listę i log. */
async function markPaid(client, guildId, id, by) {
  if (guild(guildId).rozliczenia[id]?.status === 'paid') return guild(guildId).rozliczenia[id];
  const gg = updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { status: 'paid', acceptedBy: by, acceptedAt: Date.now() }));
  const r = gg.rozliczenia[id];
  const dg = client.guilds.cache.get(guildId);
  const text = (dg && await unsuspendAfterSettlement(dg, r)) || 'zawieszenie zdjęte';
  updateGuild(guildId, () => { r.paidText = text; });
  await refreshRozliczenia(client, guildId, r);
  await refreshPaymentLog(client, guildId, r);
  const u = await client.users.fetch(r.sellerId).catch(() => null);
  await u?.send(v2(ok(`Twoja wpłata **${fmtPln(r.amount)}** została **potwierdzona** — ${text}. Dzięki!`))).catch(() => {});
  return r;
}
/** Co 2 min: wysłane (z TXID) rozliczenia sprawdzane na blockchainie, aż transakcja się potwierdzi. */
function startRozliczeniaTimer(client) {
  setInterval(async () => {
    for (const dg of client.guilds.cache.values()) {
      for (const r of Object.values(guild(dg.id).rozliczenia ?? {})) {
        // Auto-warn: nie zapłacone (nawet nie wysłane) 24 h od rozesłania rozliczeń.
        if ((r.status ?? 'pending') === 'pending' && !r.autoWarned && Date.now() - r.at >= ROZL_WARN_AFTER) {
          updateGuild(dg.id, (x) => { x.rozliczenia[r.id].autoWarned = Date.now(); });
          await giveWarn(dg, r.sellerId, 'auto', `Nie zapłacone rozliczenie ${fmtPln(r.amount)} w 24 h`).catch((e) => console.error('Auto-warn:', e.message));
          continue;
        }
        if (r.status !== 'sent' || !r.txid || r.manual) continue;
        await recheckPayment(client, dg.id, r.id).catch((e) => console.error('Rozliczenia (blockchain):', e.message));
      }
    }
  }, 120_000).unref?.();
}

/** Zarobki: wszyscy realizatorzy (ranga realizatora + kto ma nierozliczone zakupy), bez ownerów. */
async function zarobkiRows(dg) {
  const g = guild(dg.id);
  const members = await dg.members.fetch().catch(() => dg.members.cache);
  const ids = new Set(Object.values(g.tickets).filter((t) => t.status === 'done' && t.sellerId && !t.rozlId).map((t) => t.sellerId));
  if (g.settings.sellerRoleId) for (const m of members.values()) if (m.roles.cache.has(g.settings.sellerRoleId)) ids.add(m.id);
  for (const id of Object.keys(g.urlopy ?? {})) ids.add(id);
  return [...ids].filter((id) => { const m = members.get(id); return !(m && isOwner(m, g)) && !m?.user?.bot; })
    .map((id) => { const u = unsettledOf(g, id); return { id, obrot: u.obrot, count: u.count, amount: Math.max(u.amount, MIN_ROZLICZENIE) }; })
    .sort((a, b) => b.amount - a.amount || b.obrot - a.obrot || b.count - a.count);
}
const ZAROBKI_PER_PAGE = 20;
function zarobkiView(g, rows, page) {
  const pages = Math.max(1, Math.ceil(rows.length / ZAROBKI_PER_PAGE));
  page = Math.min(Math.max(0, page), pages - 1);
  const total = Math.round(rows.reduce((a, r) => a + r.amount, 0) * 100) / 100;
  const slice = rows.slice(page * ZAROBKI_PER_PAGE, (page + 1) * ZAROBKI_PER_PAGE);
  const zl = (n) => Number(n).toFixed(2);
  return panel({
    title: 'Zarobki', g,
    blocks: [[
      `> **${emojis.arrow} ×** Realizatorzy **${rows.length}** · łącznie do oddania **\`${zl(total)} zł\`** · **${page + 1}/${pages}**`,
      ...(slice.length ? slice.map((r, n) => `\`${String(page * ZAROBKI_PER_PAGE + n + 1).padStart(2, '0')}\` · <@${r.id}> · **${zl(r.obrot)}** zł · do oddania **\`${zl(r.amount)} zł\`** · **${r.count}** zak.`) : ['> *Brak realizatorów.*']),
    ]],
    rows: pages > 1 ? [[
      new ButtonBuilder().setCustomId(`zarobki:${page - 1}`).setEmoji(em(E.PREV)).setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
      new ButtonBuilder().setCustomId(`zarobki:${page + 1}`).setEmoji(em(E.NEXT)).setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1),
    ]] : [],
  });
}

const MIN_ROZLICZENIE = 5; // najmniej do oddania w rozliczeniu (zł), nawet gdy z procentów wychodzi mniej
const ROZL_WARN_AFTER = DAY_MS; // nieopłacone 24 h po wysłaniu → automatyczny warn

/** Warn (jak /warn): zapis, karta na kanale zmian + DM, przy 3/3 rangi zabrane. */
async function giveWarn(dg, userId, byId, reason) {
  const gg = updateGuild(dg.id, (x) => { (x.warns[userId] ??= []).push({ id: Date.now().toString(36), by: byId, reason, at: Date.now() }); });
  const n = gg.warns[userId].length;
  if (n >= MAX_WARNS) await stripSellerRanks(dg, userId);
  const user = await dg.client.users.fetch(userId).catch(() => null);
  await postZmiany(dg, memberCardView('Warn Wystawiony', user, [
    ['Użytkownik', `<@${userId}>`], ['Warny', code(`${n}/${MAX_WARNS}`)], ['Powód', code(reason)], ['Wystawiony przez', byId === 'auto' ? code('automatycznie') : `<@${byId}>`],
  ], n >= MAX_WARNS ? `**${MAX_WARNS}/${MAX_WARNS} warny** — rangi zabrane, trzeba je kupić od nowa.` : null), userId);
  return n;
}

const RZ_STATUS = {
  cancelled: () => `${E.NO} **anulowane**`,
  pending: () => `${E.NO} **nie zapłacone**`,
  sent: () => `${E.TIMER} **wysłane** — czeka na potwierdzenie w blockchainie`,
  paid: () => `${E.YES} **zapłacone**`,
};
const rzStatus = (r) => (r.status === 'sent' && r.manual ? `${E.TIMER} **wysłane** — czeka na ownera` : RZ_STATUS[r.status ?? 'pending']());
function settlementView(r, g, { forLog = false } = {}) {
  const status = r.status ?? 'pending';
  return panel({
    title: 'Rozliczenie', g,
    blocks: [[
      r.test ? `> ${E.WARNING} **TO JEST TEST** — nic nie musisz płacić, nie dostajesz zawieszenia ani warna.` : null,
      forLog ? `> ${emojis.arrow} **Sprzedawca:** <@${r.sellerId}>` : status === 'cancelled' ? `> ${emojis.arrow} **Nie płać tego rozliczenia** — wysłane drugi raz przez pomyłkę.` : `> ${emojis.arrow} **Hej <@${r.sellerId}>!** Masz nowe **rozliczenie** do opłacenia.`,
      `> ${emojis.arrow} **Zrealizowane zakupy:** ${code(r.count)} na łączną kwotę ${code(fmtPln(r.obrot))}`,
      `> ${emojis.arrow} **Do oddania (procenty od serwerów):** **${code(fmtPln(r.amount))}**${r.procentAmount != null && r.procentAmount < r.amount ? ` • minimum ${fmtPln(MIN_ROZLICZENIE)} (z procentów: ${fmtPln(r.procentAmount)})` : ''}`,
      !forLog && status === 'pending' ? `> ${E.WARNING} **Termin:** ${ts(r.at + ROZL_WARN_AFTER, 'f')} (${ts(r.at + ROZL_WARN_AFTER, 'R')}) — po terminie **automatyczny warn**.` : null,
      r.ltc ? `> ${E.LTC} **Kwota LTC:** **${code(`${ltcFixed(r.ltc)} LTC`)}** • kurs ${code(`1 LTC = ${fmtPln(r.ltcPrice)}`)} z ${ts(r.ltcAt ?? r.at, 't')}${!forLog && status === 'pending' ? `\n> ${emojis.arrow} Płacisz później? Kliknij **Skopiuj kwotę LTC** — bot przeliczy ją po aktualnym kursie.` : ''}${r.ltcUnique && !forLog ? `\n> ${E.WARNING} Wyślij **dokładnie tyle** — końcówka jest tylko Twoja, po niej bot pozna wpłatę. Prowizję sieci dolicz osobno.` : ''}` : `> ${E.LTC} **Kwota LTC:** ${code('kurs niedostępny')} — wyślij równowartość **${code(fmtPln(r.amount))}**`,
      `> ${E.LTC} **Adres LTC:** ${code(r.address)}`,
      `> ${emojis.arrow} **Status:** ${rzStatus(r)}${r.txid ? ` • TXID ${code(`${r.txid.slice(0, 10)}…`)}` : ''}`,
      `> -# ${forLog ? `Wysłano ${ts(r.at, 'f')}.` : status === 'cancelled' ? 'Rozliczenie **anulowane**.' : status === 'paid' ? 'Rozliczenie **zapłacone** — zawieszenie zdjęte, dziękujemy!' : 'Do czasu zapłaty masz **zawieszenie** (bez rangi i limitu). Po wysłaniu LTC kliknij **Wysłane** i wpisz **TXID** — bot sam sprawdzi wpłatę na blockchainie.'}`,
    ]],
    rows: forLog || status === 'paid' || status === 'cancelled' ? [] : [[
      new ButtonBuilder().setCustomId(`rozl:dane:${r.guildId}:${r.id}`).setLabel('Skopiuj adres').setEmoji(em(E.PAYMENT)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`rozl:amt:${r.guildId}:${r.id}`).setLabel('Skopiuj kwotę LTC').setEmoji(em(E.LTC)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`rozl:sent:${r.guildId}:${r.id}`).setLabel(status === 'sent' ? 'Popraw TXID' : 'Wysłane').setEmoji(em(E.YES)).setStyle(ButtonStyle.Success),
    ]],
  });
}

/** Discord: max 4000 znaków tekstu w jednej wiadomości. Tnie wiersze na kawałki, które się mieszczą. */
function textPages(rows, max) {
  const pages = [[]]; let len = 0;
  for (const row of rows) {
    if (len + row.length + 1 > max && pages.at(-1).length) { pages.push([]); len = 0; }
    pages.at(-1).push(row); len += row.length + 1;
  }
  return pages.map((x) => x.join('\n'));
}
const ROZL_LIST_MAX = 3000; // reszta limitu zostaje na nagłówek i stopkę
function rozliczeniaRows(rows) {
  const full = rows.map((r, n) => `\`${String(n + 1).padStart(2, '0')}\` · <@${r.sellerId}> · **${fmtPln(r.amount)}** · ${rzStatus(r)}${r.dm === false && (r.status ?? 'pending') === 'pending' ? ' · DM zablokowane — zgłoś przyciskiem' : ''}`).join('\n');
  if (full.length <= ROZL_LIST_MAX) return full || '> Brak rozliczeń.';
  // Dużo osób: status raz nad grupą, żeby zmieścili się wszyscy.
  const lines = ['pending', 'sent', 'paid'].flatMap((st) => {
    const part = rows.filter((r) => (r.status ?? 'pending') === st);
    return part.length ? [`${RZ_STATUS[st]()} (${part.length})`, ...part.map((r) => `<@${r.sellerId}> · **${fmtPln(r.amount)}**${st === 'pending' && r.dm === false ? ' · brak DM' : ''}`)] : [];
  });
  const [first, ...rest] = textPages(lines, ROZL_LIST_MAX);
  return rest.length ? `${first}\n-# …i ${rest.join('\n').split('\n').filter((x) => x.startsWith('<@')).length} więcej` : first;
}
function rozliczeniaListView(g, batch) {
  const rows = batch.ids.map((rid) => g.rozliczenia?.[rid]).filter(Boolean).sort((a, b) => b.amount - a.amount);
  const paid = rows.filter((r) => r.status === 'paid');
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const left = rows.filter((r) => r.status !== 'paid').reduce((a, r) => a + r.amount, 0);
  const all = rows.length > 0 && paid.length === rows.length;
  return panel({
    title: 'Rozliczenia', g,
    blocks: [
      [
        `> **${emojis.arrow} ×** Rozliczenie z ${ts(batch.at, 'f')} · zapłaciło **${paid.length}/${rows.length}**`,
        `> **${emojis.arrow} ×** Do zapłaty łącznie ${code(fmtPln(total))} · zostało ${code(fmtPln(left))}`,
        `> -# Adres LTC: ${code(batch.address ?? '-')} · kwotę w LTC każdy ma w DM. Kto zapłaci (potwierdzenie na blockchainie) — dostaje ✅ i wraca mu ranga z limitem.`,
      ],
      rozliczeniaRows(rows),
    ],
    rows: [[new ButtonBuilder().setCustomId(`rozl:report:${batch.guildId}:${batch.id}`).setLabel(all ? 'Wszyscy zapłacili' : 'Wysłałem — wpisz TXID')
      .setEmoji(em(E.MONEY)).setStyle(all ? ButtonStyle.Secondary : ButtonStyle.Success).setDisabled(all)]],
  });
}

function paymentLogView(r, g) {
  const paid = r.status === 'paid';
  return panel({
    title: paid ? 'Wpłata Zaakceptowana' : 'Wpłata Do Akceptacji', g,
    blocks: [[
      `> ${emojis.arrow} **Sprzedawca:** <@${r.sellerId}>`,
      `> ${emojis.arrow} **Kwota:** **${code(fmtPln(r.amount))}**`,
      r.ltc ? `> ${emojis.arrow} **Kwota LTC:** ${code(`${ltcFixed(r.ltc)} LTC`)}` : null,
      `> ${emojis.arrow} **TXID:** ${r.txid ? `[${r.txid.slice(0, 16)}…](https://litecoinspace.org/tx/${r.txid})` : code('-')}`,
      r.chainNote ? `> ${emojis.arrow} **Blockchain:** ${r.chainNote}` : null,
      r.sentAt ? `> ${emojis.arrow} **Zgłoszono:** ${ts(r.sentAt, 'f')}` : `> ${emojis.arrow} **Płatność:** poza botem — zaakceptowana komendą`,
      paid ? `> ${emojis.arrow} **Potwierdził:** ${r.acceptedBy === 'blockchain' ? code('blockchain (automatycznie)') : `<@${r.acceptedBy}>`} • ${ts(r.acceptedAt, 'f')}` : r.status === 'pending' ? '> -# Wpłata odrzucona — sprzedawca musi podać poprawny TXID.'
        : r.manual ? '> -# Bot **nie** zaliczy jej sam. Sprawdź transakcję i kliknij **Akceptuj**, jeśli się zgadza.'
          : '> -# Bot sprawdza transakcję co 2 min i sam ją zaakceptuje po potwierdzeniu. Coś nie tak? **Owner** może kliknąć **Akceptuj.**',
    ]],
    rows: paid ? [] : [[new ButtonBuilder().setCustomId(`rozl:accept:${r.guildId}:${r.id}`).setLabel('Akceptuj').setEmoji(em(E.YES)).setStyle(ButtonStyle.Success)]],
  });
}

const potwierdzenieModal = (guildId, rid) => new ModalBuilder().setCustomId(`rozl:form:${guildId}:${rid}`).setTitle('Potrzebne informacje.').addLabelComponents(
  new LabelBuilder().setLabel('TXID TRANSAKCJI:').setDescription('Identyfikator transakcji LTC z portfela (64 znaki) albo link z eksploratora.')
    .setTextInputComponent(new TextInputBuilder().setCustomId('txt').setStyle(TextInputStyle.Short).setMinLength(10).setMaxLength(200).setRequired(true)));

async function refreshRozliczenia(client, guildId, r) {
  const g = guild(guildId);
  if (r.dmChannelId && r.dmMessageId) {
    const ch = await client.channels.fetch(r.dmChannelId).catch(() => null);
    const msg = ch ? await ch.messages.fetch(r.dmMessageId).catch(() => null) : null;
    await msg?.edit({ ...v2(settlementView(r, g)), attachments: [] }).catch(() => {});
  }
  const b = g.rozliczeniaBatches?.[r.batchId];
  if (b?.messageId && r.status !== 'cancelled') { // anulowanych nie ma na liście
    const ch = await client.channels.fetch(b.channelId).catch(() => null);
    const msg = ch ? await ch.messages.fetch(b.messageId).catch(() => null) : null;
    await msg?.edit({ ...v2(rozliczeniaListView(g, b), { allowedMentions: { parse: [] } }), attachments: [] }).catch(() => {});
  }
}

// ─── /rozliczenia napraw: rozliczenia wysłane kilka razy albo usunięta lista ───
const ROZL_DUP_GAP = 6 * 60 * 60_000;  // wysłania w odstępie do 6 h = ta sama pomyłka
const ROZL_RESEND_AFTER = 60 * 60_000; // kolejne wysłanie najwcześniej po godzinie
const rozlBusy = new Set();            // serwery, na których rozliczenia właśnie się wysyłają / naprawiają

/**
 * Plan naprawy: { sends, rows, sig } albo null, gdy nie ma rozliczeń. Każdej osobie zostaje jedno rozliczenie
 * (największa kwota; przy równych to już zapłacone, potem pierwsze). Zapłaconych i zgłoszonych nie anulujemy.
 */
function planRepair(g) {
  const groups = new Map();
  for (const r of Object.values(g.rozliczenia ?? {})) if (r.status !== 'cancelled') groups.set(r.batchId, [...(groups.get(r.batchId) ?? []), r]);
  const all = [...groups].map(([id, list]) => ({ id, list, at: Math.min(...list.map((r) => r.at)) })).sort((a, b) => b.at - a.at);
  if (!all.length) return null;
  const sends = [all[0]];
  while (all[sends.length] && sends.at(-1).at - all[sends.length].at <= ROZL_DUP_GAP) sends.push(all[sends.length]);
  sends.reverse(); // od pierwszego
  const rank = (r) => ({ paid: 2, sent: 1 })[r.status] ?? 0;
  const bySeller = new Map();
  for (const r of sends.flatMap((x) => x.list)) bySeller.set(r.sellerId, [...(bySeller.get(r.sellerId) ?? []), r]);
  const rows = [...bySeller.values()].map((list) => {
    const [keep, ...rest] = [...list].sort((a, b) => b.amount - a.amount || rank(b) - rank(a) || a.at - b.at);
    return { keep, cancel: rest.filter((r) => rank(r) === 0), extra: rest.filter((r) => rank(r) > 0) };
  }).sort((a, b) => b.keep.amount - a.keep.amount);
  const sig = createHash('sha1').update(rows.flatMap((x) => [x.keep.id, ...x.cancel.map((c) => `-${c.id}`)]).join()).digest('hex').slice(0, 12);
  return { sends, rows, sig };
}

/** Osoby z planu naprawy — tyle wiadomości, ile trzeba. */
function repairPeopleViews(g, plan) {
  const st = { pending: 'nie zapłacone', sent: 'wysłane', paid: 'zapłacone' };
  const rows = plan.rows.map((x) => `<@${x.keep.sellerId}> zostaje **${fmtPln(x.keep.amount)}** (${st[x.keep.status ?? 'pending']})${x.cancel.length ? ` · anulowane ${x.cancel.map((c) => fmtPln(c.amount)).join(', ')}` : ''}${x.extra.length ? ` · ⚠️ drugie ${x.extra.map((c) => `${fmtPln(c.amount)} ${st[c.status]}`).join(', ')}` : ''}`);
  return textPages(rows, ROZL_LIST_MAX).map((text, n, all) => panel({ title: all.length > 1 ? `Kto Ile Płaci ${n + 1}/${all.length}` : 'Kto Ile Płaci', g, blocks: [text] }));
}
/** Podgląd: najpierw osoby, na końcu podsumowanie z przyciskiem. */
async function sendRepairPreview(i, g, plan) {
  const views = [...repairPeopleViews(g, plan), repairView(g, i.guildId, plan)];
  await i.editReply({ ...v2(views[0], { allowedMentions: { parse: [] } }), attachments: [] });
  for (const view of views.slice(1)) await i.followUp(v2(view, { ephemeral: true, allowedMentions: { parse: [] } }));
}

function repairView(g, gid, plan) {
  const sum = (l) => fmtPln(l.reduce((a, r) => a + r.amount, 0));
  const cancel = plan.rows.flatMap((x) => x.cancel);
  const extra = plan.rows.flatMap((x) => x.extra);
  return panel({
    title: 'Naprawa Rozliczeń', g,
    blocks: [
      plan.sends.map((x, n) => `> ${emojis.arrow} **${n + 1}. wysłanie** ${ts(x.at, 'f')}: **${x.list.length}** osób, ${code(sum(x.list))}`).join('\n'),
      [
        `> ${emojis.arrow} **Zostaje:** ${plan.rows.length} rozliczeń na ${code(sum(plan.rows.map((x) => x.keep)))}`,
        `> ${emojis.arrow} **Do anulowania:** ${cancel.length ? `${cancel.length} na ${code(sum(cancel))}` : code('nic')}`,
        extra.length ? `> ${E.WARNING} Rozliczeń zapłaconych albo zgłoszonych nie anuluję — te **${extra.length}** sprawdź ręcznie.` : null,
        '-# Po kliknięciu lista pojawi się na kanale rozliczeń od nowa. Nic się nie zmieni, dopóki nie klikniesz.',
      ],
    ],
    rows: [[new ButtonBuilder().setCustomId(`rozl:napraw:${gid}:${plan.sig}`).setLabel(cancel.length ? 'Anuluj podwójne i wyślij listę' : 'Wyślij listę od nowa').setEmoji(em(E.YES)).setStyle(ButtonStyle.Success)]],
  });
}

/** Odpowiedź po długiej pracy: Discord przyjmuje ją tylko przez 15 min od komendy, potem idzie na DM. */
async function replyLate(i, view) {
  try { return await i.editReply({ ...v2(view), attachments: [] }); } catch (e) {
    if (![50027, 10015, 10008, 10062].includes(e.code)) throw e;
    return i.user.send(v2(view)).catch(() => console.log('Rozliczenia: praca skończona, ale odpowiedź nie doszła (minęło 15 min, DM zablokowane).'));
  }
}

async function confirmRepair(i, gid, sig) {
  const g = guild(gid);
  if (!i.inGuild() || i.guildId !== gid || !isOwner(i.member, g)) return replyV2(i, fail('Rozliczenia robią tylko ownerzy.'));
  if (rozlBusy.has(gid)) return replyV2(i, fail('Rozliczenia właśnie się wysyłają albo naprawiają — poczekaj chwilę.'));
  rozlBusy.add(gid);
  try {
    await i.deferUpdate();
    const plan = planRepair(g);
    if (!plan) return i.editReply(v2(fail('Nie ma żadnych rozliczeń.')));
    if (plan.sig !== sig) return await sendRepairPreview(i, g, plan); // w międzyczasie ktoś zapłacił — pokaż jeszcze raz
    await i.editReply({ ...v2(notice(`### ${E.TIMER} × Naprawiam rozliczenia…\n> Przy wielu osobach może to potrwać kilkanaście minut. **Nie klikaj drugi raz** i nie restartuj bota — napiszę, gdy skończę.`)), attachments: [] });
    return await replyLate(i, ok(await applyRepair(i.guild, plan, i.user.id)));
  } finally { rozlBusy.delete(gid); }
}

/** Anuluje podwójne, zdejmuje warny za nie, łączy resztę w jedną listę i wysyła ją na kanał. Zwraca podsumowanie. */
async function applyRepair(dg, plan, byId) {
  const client = dg.client;
  const pairs = plan.rows.flatMap((x) => x.cancel.map((c) => [c, x.keep]));
  const check = new Set(); let warnsOff = 0;
  const main = plan.sends[0].id;
  const oldBatches = plan.sends.map((x) => guild(dg.id).rozliczeniaBatches[x.id]).filter(Boolean).map((b) => ({ ...b }));
  const g = updateGuild(dg.id, (x) => {
    for (const [c, keep] of pairs) {
      Object.assign(x.rozliczenia[c.id], { status: 'cancelled', cancelledBy: byId, cancelledAt: Date.now() });
      // Zakupy: te z zostawionego rozliczenia idą do niego, pozostałe wracają do następnego rozliczenia.
      for (const tid of c.tickets ?? []) {
        const t = x.tickets[tid];
        if (!t) continue;
        if (keep.tickets?.includes(tid)) t.rozlId = keep.id; else if (t.rozlId === c.id) delete t.rozlId;
      }
      if (c.autoWarned) {
        const list = x.warns[c.sellerId] ?? [];
        const at = list.findIndex((w) => w.by === 'auto' && Math.abs(w.at - c.autoWarned) < 5000 && w.reason.includes(fmtPln(c.amount)));
        if (at >= 0) { if (list.length >= MAX_WARNS) check.add(c.sellerId); list.splice(at, 1); warnsOff++; }
      }
    }
    const kept = plan.rows.flatMap((r) => [r.keep, ...r.extra]);
    for (const r of kept) x.rozliczenia[r.id].batchId = main;
    for (const s of plan.sends) if (s.id !== main) delete x.rozliczeniaBatches[s.id];
    x.rozliczeniaBatches[main] = { ...(x.rozliczeniaBatches[main] ?? {}), id: main, guildId: dg.id, ids: kept.map((r) => r.id), at: plan.sends[0].at, dane: kept[0].dane, address: kept[0].address, messageId: null };
  });
  // Zostaje tylko jedna, nowa lista.
  for (const b of oldBatches) {
    if (!b.messageId) continue;
    const ch = await client.channels.fetch(b.channelId).catch(() => null);
    await ch?.messages.delete(b.messageId).catch(() => {});
  }
  const listCh = g.settings.rozliczeniaChannelId ? await dg.channels.fetch(g.settings.rozliczeniaChannelId).catch(() => null) : null;
  const msg = await listCh?.send(v2(rozliczeniaListView(g, g.rozliczeniaBatches[main]), { allowedMentions: { parse: [] } })).catch((e) => { console.error('Lista rozliczeń:', e.message); return null; });
  if (msg) updateGuild(dg.id, (x) => Object.assign(x.rozliczeniaBatches[main], { channelId: listCh.id, messageId: msg.id }));
  for (const [c, keep] of pairs) {
    await unsuspendAfterSettlement(dg, c); // zapamiętana ranga i limit przechodzą na zostawione rozliczenie (albo wracają, gdy już zapłacone)
    await refreshRozliczenia(client, dg.id, c);
    const u = await client.users.fetch(c.sellerId).catch(() => null);
    await u?.send(v2(notice(`### ${E.WARNING} × Rozliczenie na **${fmtPln(c.amount)}** anulowane — wysłało się drugi raz przez pomyłkę.\n> ${keep.status === 'paid' ? 'Twoje rozliczenie jest już zapłacone, nic więcej nie płać.' : `Do zapłaty masz tylko **${fmtPln(keep.amount)}**${keep.ltc ? ` (${code(`${ltcFixed(keep.ltc)} LTC`)})` : ''}.`}`))).catch(() => {});
  }
  return [
    `Naprawione: anulowane **${pairs.length}**, zostaje **${plan.rows.length}** rozliczeń.`,
    msg ? `Lista: ${msg.url}` : 'Listy nie wysłałem — ustaw kanał `/ustawienia rozliczenia kanal:` i wpisz `/rozliczenia napraw` jeszcze raz.',
    warnsOff ? `Zdjęte automatyczne warny za podwójne: **${warnsOff}**.` : null,
    check.size ? `${E.WARNING} Mieli 3/3 warny, sprawdź im rangę i limit: ${[...check].slice(0, 80).map((id) => `<@${id}>`).join(', ')}` : null,
  ].filter(Boolean).join('\n');
}

/** Akceptacja z komendy: ktoś zapłacił inaczej (BLIK, gotówka, LTC bez TXID). Zwraca tekst dla ownera. */
async function acceptByCommand(client, guildId, id, byId) {
  const before = guild(guildId).rozliczenia[id];
  if (!before || before.status === 'cancelled') return fail('To rozliczenie jest **anulowane**.');
  if (before.status === 'paid') return fail('To rozliczenie jest już **zaakceptowane.**');
  const r = await markPaid(client, guildId, id, byId);
  const g = guild(guildId);
  const logId = g.settings.rozliczeniaLogChannelId;
  if (logId && !r.logMessageId) {
    const ch = await client.channels.fetch(logId).catch(() => null);
    const msg = await ch?.send(v2(paymentLogView(r, g), { allowedMentions: { parse: [] } })).catch((e) => { console.error('Log rozliczeń:', e.message); return null; });
    if (msg) updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { logChannelId: msg.channelId, logMessageId: msg.id }));
  }
  const left = unpaidOf(g, r.sellerId);
  return ok(`Rozliczenie <@${r.sellerId}> na **${fmtPln(r.amount)}** zaakceptowane${left.length ? `.\n> ${E.WARNING} Ma jeszcze niezapłacone: **${left.map((o) => fmtPln(o.amount)).join(', ')}**, więc zawieszenie trwa. Jeśli to podwójne, wpisz \`/rozliczenia napraw\`.` : ` — ${r.paidText}.`}`);
}
async function handleRozl(i) {
  const [, action, guildId, id] = i.customId.split(':');
  const g = guild(guildId);
  if (action === 'report') {
    const b = g.rozliczeniaBatches?.[id];
    const r = b?.ids.map((rid) => g.rozliczenia?.[rid]).find((x) => x?.sellerId === i.user.id);
    if (!r) return replyV2(i, fail('Nie masz rozliczenia na tej liście.'));
    if (r.status === 'paid') return replyV2(i, ok('Twoje rozliczenie jest już **zaakceptowane.**'));
    return i.showModal(potwierdzenieModal(guildId, r.id));
  }
  if (action === 'napraw') return confirmRepair(i, guildId, id);
  const r = rozlById(g, id);
  if (!r) return replyV2(i, fail('Nie znalazłem tego rozliczenia.'));
  if (r.status === 'cancelled') return replyV2(i, fail('To rozliczenie jest **anulowane** (wysłane drugi raz przez pomyłkę) — nic za nie nie płać.'));
  if (action === 'dane') return i.reply({ content: r.address, flags: MessageFlags.Ephemeral });
  if (action === 'amt') {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const changed = await requoteLtc(guildId, id);
    const now = rozlById(guild(guildId), id);
    await i.editReply({ content: now.ltc ? ltcFixed(now.ltc) : now.amount.toFixed(2) });
    if (changed) await refreshRozliczenia(i.client, guildId, now);
    return;
  }
  if (action === 'sent') {
    if (i.user.id !== r.sellerId) return replyV2(i, fail('To nie Twoje rozliczenie.'));
    if (r.status === 'paid') return replyV2(i, ok('Twoje rozliczenie jest już **zaakceptowane.**'));
    return i.showModal(potwierdzenieModal(guildId, id));
  }
  if (action === 'form' && i.isModalSubmit()) {
    if (i.user.id !== r.sellerId) return replyV2(i, fail('To nie Twoje rozliczenie.'));
    if (r.status === 'paid') return replyV2(i, ok('Twoje rozliczenie jest już **zaakceptowane.**'));
    const txid = /[0-9a-f]{64}/i.exec(i.fields.getTextInputValue('txt') ?? '')?.[0]?.toLowerCase();
    if (!txid) return replyV2(i, fail('To nie wygląda na **TXID** — 64 znaki (0-9, a-f) z portfela albo link z eksploratora.'));
    await i.deferReply({ flags: V2_EPHEMERAL });
    const res = await checkLtcTx(txid, r.address);
    const covers = res?.found ? await ltcCovers(r, res.ltc) : false;
    if (r.test) {
      // Test: ta sama ocena wpłaty co naprawdę, ale nic się nie zapisuje.
      const t = judgeLtc(guild(guildId), r, txid, res, covers);
      return i.editReply(v2(t.do === 'pay' ? ok('**TEST:** kwota i adres się zgadzają, transakcja potwierdzona — prawdziwe rozliczenie byłoby teraz **zapłacone**.')
        : t.do === 'wait' ? ok(`**TEST:** ${res ? 'kwota i adres się zgadzają, transakcja czeka na **potwierdzenie** w sieci. Wpisz ten sam TXID jeszcze raz za parę minut.' : 'nie mogę teraz połączyć się z blockchainem — spróbuj za chwilę.'}`)
          : t.do === 'manual' ? ok('**TEST:** wpłata doszła, ale nie da się jej zaliczyć automatycznie (np. kwota nie jest **dokładnie** taka jak w rozliczeniu) — musiałby ją zaakceptować **owner**.')
            : fail(`**TEST:** wpłata odrzucona. ${t.why}`)));
    }
    if (guild(guildId).rozliczenia[id].status === 'cancelled') return i.editReply(v2(fail('To rozliczenie zostało właśnie **anulowane** — nic za nie nie płać.')));
    if (guild(guildId).rozliczenia[id].status === 'paid') return i.editReply(v2(ok('Twoje rozliczenie jest już **zaakceptowane.**')));
    const verdict = judgeLtc(guild(guildId), r, txid, res, covers);
    if (verdict.do === 'reject') return i.editReply(v2(fail(verdict.why)));
    const gg = updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { status: 'sent', txid, sentAt: Date.now(), manual: verdict.do === 'manual', chainNote: chainNoteOf(r, res, verdict) }));
    // Dokładna, potwierdzona kwota zaliczana od razu — zanim ktoś inny poda ten sam TXID.
    if (verdict.do === 'pay') await markPaid(i.client, guildId, id, 'blockchain');
    const dg = i.client.guilds.cache.get(guildId);
    // Bez kanału logów karta z „Akceptuj” idzie na kanał listy (klika tylko owner).
    const logId = gg.settings.rozliczeniaLogChannelId ?? gg.settings.rozliczeniaChannelId;
    const logCh = dg && logId ? await dg.channels.fetch(logId).catch(() => null) : null;
    const logMsg = await logCh?.send(v2(paymentLogView(gg.rozliczenia[id], gg), { allowedMentions: { parse: [] } })).catch((e) => { console.error('Log rozliczeń:', e.message); return null; });
    if (logMsg) updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { logChannelId: logMsg.channelId, logMessageId: logMsg.id }));
    if (verdict.do === 'pay') {
      return i.editReply(v2(ok(`Wpłata **potwierdzona na blockchainie** — ${guild(guildId).rozliczenia[id].paidText ?? 'zawieszenie zdjęte'}.`)));
    }
    await refreshRozliczenia(i.client, guildId, guild(guildId).rozliczenia[id]);
    if (verdict.do === 'manual') return i.editReply(v2(ok('Zgłoszone, ale kwota nie jest **dokładnie** taka jak w rozliczeniu, więc wpłatę musi sprawdzić i zaakceptować **owner**.')));
    return i.editReply(v2(ok(`Zgłoszone! ${res ? 'Transakcja jest w sieci — czeka na **potwierdzenie**.' : 'Nie mogę teraz połączyć się z blockchainem.'} Bot sprawdza co 2 min i sam zdejmie zawieszenie.`)));
  }
  if (action === 'cmdacc' && !r.test) {
    if (!i.inGuild() || i.guildId !== guildId || !isOwner(i.member, g)) return replyV2(i, fail('Wpłaty akceptują tylko **ownerzy.**'));
    await i.deferUpdate();
    return i.editReply({ ...v2(await acceptByCommand(i.client, guildId, id, i.user.id)), attachments: [] });
  }
  if (action === 'accept' && !r.test) {
    if (!i.inGuild() || !isOwner(i.member, g)) return replyV2(i, fail('Wpłaty akceptują tylko **ownerzy.**'));
    if (r.status === 'paid') return replyV2(i, fail(`Już zaakceptowane przez <@${r.acceptedBy}>.`));
    if (r.txid && Object.values(g.rozliczenia).some((x) => x.id !== id && x.status === 'paid' && x.txid === r.txid)) return replyV2(i, fail('Ten **TXID** zaliczono już w innym rozliczeniu.'));
    await i.deferUpdate();
    await markPaid(i.client, guildId, id, i.user.id);
  }
}

async function handleProcenty(i) {
  const g = guild(i.guildId);
  if (!isOwner(i.member, g)) return replyV2(i, fail('Procenty zmieniają tylko ownerzy.'));
  if (i.isButton()) {
    return i.showModal(new ModalBuilder().setCustomId('proc:form').setTitle('Procenty').addLabelComponents(
      new LabelBuilder().setLabel('SERWER:').setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId('srv').setPlaceholder('Wybierz serwer')
        .addOptions(procentyOf(g).map((p) => ({ label: `${upper(p.name)} — ${p.pct != null ? `${p.pct}%` : 'nie ustawiono'}`.slice(0, 100), value: p.key, ...(p.emoji ? { emoji: parseEmoji(p.emoji) } : {}) })))),
      new LabelBuilder().setLabel('PROCENT:').setTextInputComponent(
        new TextInputBuilder().setCustomId('pct').setStyle(TextInputStyle.Short).setPlaceholder('Np. 5').setMaxLength(6).setRequired(true)),
    ));
  }
  const key = i.fields.getStringSelectValues('srv')?.[0];
  const p = procentyOf(g).find((x) => x.key === key);
  if (!p) return replyV2(i, fail('Wybierz serwer z listy.'));
  const pct = Number((i.fields.getTextInputValue('pct') ?? '').trim().replace('%', '').replace(',', '.'));
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return replyV2(i, fail('Procent to liczba 0–100, np. `5`.'));
  updateGuild(i.guildId, (x) => { x.procenty = { ...(x.procenty ?? {}), [key]: pct }; });
  const name = p.name;
  await refreshPanel(i.client, i.guildId, 'procenty');
  return replyV2(i, ok(`**${name}**: ${pct}%.`));
}

/** Przycisk-link do kanału z panelem (wysłanym przez /panel). Brak panelu → brak przycisku. */
const panelLink = (g, typ, label, emoji) => (g.panels?.[typ]?.url
  ? new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(g.panels[typ].url).setLabel(label).setEmoji(em(emoji))
  : null);

/** „Sprzedaj itemy” — skup od klientów: zasady, jak sprzedać, stałe oferty, linki do ticketów i metod płatności. */
function skupView(g) {
  const sk = g.skup ?? { min: 20, procent: '40-70%', oferty: [] };
  const groups = new Map();
  for (const o of sk.oferty ?? []) {
    if (!groups.has(o.serwer)) groups.set(o.serwer, []);
    groups.get(o.serwer).push(o);
  }
  const emojiOf = (name) => { const c = Object.values(g.cenniki ?? {}).find((x) => x.name.toLowerCase() === name.toLowerCase()); return (c && cennikEmoji(c)) || null; };
  const oferty = groups.size
    ? [...groups].map(([serwer, list]) => [`> ### ${emojiOf(serwer) ? `${emojiOf(serwer)} ` : ''}${upper(serwer)}`, ...list.map((o) => `> ${emojis.arrow} **× ${o.co}** » \`${o.cena}\``)].join('\n'))
    : ['> *Brak stałych ofert — napisz w tickecie, co masz, a wycenimy.*'];
  const rows = [[panelLink(g, 'tickety', 'Stwórz ticket', E.TICKET), panelLink(g, 'metody', 'Metody płatności', E.PAYMENT)].filter(Boolean)];
  return panel({
    title: 'Sprzedaj Itemy', g, banner: 'sprzedaj', bannerLast: true,
    blocks: [
      [
        `> ${emojis.arrow} **× Skupujemy itemy oraz walutę od wartości min. \`${sk.min} zł\`**`,
        `> ${emojis.arrow} **× Płacimy \`${sk.procent}\` ceny, za którą sprzedajemy.**`,
      ],
      [
        `### ${E.QUESTION} × Jak sprzedać?`,
        `> ${emojis.arrow} × Stwórz ticket **× SPRZEDAZ**${g.panels?.tickety ? ` na <#${g.panels.tickety.channelId}>` : ''}.`,
        `> ${emojis.arrow} × Wypełnij formularz: **co** sprzedajesz, **gdzie** i **czym** chcesz dostać pieniądze.`,
        `> ${emojis.arrow} × Po dogadaniu się i przekazaniu itemów — **otrzymujesz pieniądze** w wybrany sposób.`,
        `> ${emojis.arrow} × Ile to trwa? Zazwyczaj **do godziny**.`,
      ],
      [`## ${E.OFFERS} × Stałe oferty`, ...oferty].join('\n\n'),
    ],
    rows,
  });
}

/** Metody płatności z prowizjami (do zakupu). */
function metodyView(g) {
  return panel({
    title: 'Metody Płatności', g, banner: 'metody',
    blocks: [
      `> ${emojis.arrow} **Przy zakupie płacisz jedną z metod poniżej.** Prowizja jest odejmowana od kwoty, a bot sam liczy, ile otrzymasz.`,
      PAYMENT_METHODS.map((m) => `> ${m.emoji} **× ${m.label}** » \`${m.fee ? `${m.fee}%${m.min ? ` (min. ${m.min} zł)` : ''}` : 'bez prowizji'}\``).join('\n'),
      `-# ${emojis.arrow} Przy sprzedaży wybierasz metodę, którą chcesz otrzymać pieniądze — bez prowizji.`,
    ],
    rows: [[panelLink(g, 'tickety', 'Stwórz ticket', E.TICKET)].filter(Boolean)],
  });
}

async function refreshPanel(client, guildId, typ) {
  const g = guild(guildId);
  const p = g.panels?.[typ];
  if (!p || !PANELS[typ]) return;
  const ch = await client.channels.fetch(p.channelId).catch(() => null);
  const msg = await ch?.messages.fetch(p.messageId).catch(() => null);
  await msg?.edit({ ...v2(PANELS[typ].view(g), { allowedMentions: { parse: [] } }), attachments: [] }).catch((e) => console.error(`Panel ${typ}:`, e.message));
}

// ─── URLOPY (jak na plnexchange) ──────────────────────────────────────
// Raz w miesiącu, max 7 dni, zgłaszane tylko w poniedziałki (czas polski). Na urlopie: ranga realizatora zdjęta, rola Urlop.
const URLOP_MAX_DNI = 7;
const warsawMonth = (t = Date.now()) => warsawDay(new Date(t)).slice(0, 7);
const isWarsawMonday = (t = Date.now()) => new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Warsaw', weekday: 'short' }).format(new Date(t)) === 'Mon';
const dniTxt = (n) => `${n} ${n === 1 ? 'dzień' : 'dni'}`;
/** Urlop wzięty w tym miesiącu (liczy się miesiąc startu). */
const urlopThisMonth = (g, userId, now = Date.now()) => (g.urlopyHist?.[userId] ?? []).find((u) => warsawMonth(u.from) === warsawMonth(now)) ?? null;

async function urlopRole(dg) {
  const g = guild(dg.id);
  const byId = g.settings.urlopRoleId ? dg.roles.cache.get(g.settings.urlopRoleId) : null;
  if (byId) return byId;
  const found = dg.roles.cache.find((r) => /urlop/i.test(r.name))
    ?? await dg.roles.create({ name: '🏖️ Urlop', color: 0xf1c40f, hoist: true, reason: 'Rola urlopu' }).catch((e) => { console.error('Rola Urlop:', e.message); return null; });
  if (found) updateGuild(dg.id, (x) => { x.settings.urlopRoleId = found.id; });
  return found;
}
/** Kanał urlopów (dla sprzedawców) + logi urlopów (dla administracji). */
async function postUrlop(dg, view) {
  const g = guild(dg.id);
  for (const id of [g.settings.urlopyChannelId, g.settings.urlopyLogChannelId].filter(Boolean)) {
    const ch = await dg.channels.fetch(id).catch(() => null);
    await ch?.send(v2(view, { allowedMentions: { parse: [] } })).catch((e) => console.error('Urlopy:', e.message));
  }
}

function urlopPanelView(g) {
  return panel({
    title: 'Urlop', g,
    blocks: [[
      `> ${E.CALENDAR} **Wybierz z listy,** co chcesz zrobić z **urlopem:**`,
      `> ${E.SEARCH} **Sprawdź urlop** — czy możesz wziąć urlop w tym miesiącu.`,
      `> ${E.URLOP} **Zgłoś urlop** — ile dni (max **${URLOP_MAX_DNI}**) i powód.`,
      `> ${E.UNLOCK} **Zakończ urlop** — wracasz wcześniej, ranga realizatora wraca.`,
    ], `-# ${E.ALERT} × Urlop **raz w miesiącu**, max **${URLOP_MAX_DNI} dni**, zgłaszany **tylko w poniedziałki**.`],
    rows: [[new StringSelectMenuBuilder().setCustomId('urlop:menu').setPlaceholder('❌ | Nie wybrałeś żadnej opcji...').addOptions(
      { label: 'Sprawdź urlop', value: 'info', emoji: em(E.SEARCH) },
      { label: 'Zgłoś urlop', value: 'start', emoji: em(E.URLOP) },
      { label: 'Zakończ urlop', value: 'end', emoji: em(E.UNLOCK) },
    )]],
  });
}
const urlopModal = () => new ModalBuilder().setCustomId('urlop:form').setTitle('Potrzebne informacje.').addLabelComponents(
  new LabelBuilder().setLabel(`ILE DNI (MAX ${URLOP_MAX_DNI}):`).setTextInputComponent(new TextInputBuilder().setCustomId('dni').setStyle(TextInputStyle.Short).setPlaceholder('Przykład: 3').setMaxLength(1).setRequired(true)),
  new LabelBuilder().setLabel('POWÓD:').setTextInputComponent(new TextInputBuilder().setCustomId('powod').setStyle(TextInputStyle.Paragraph).setMaxLength(300).setRequired(true)),
);

/** Kiedy można zgłosić urlop — null = teraz można. */
function urlopBlock(g, userId, now = Date.now()) {
  const cur = g.urlopy?.[userId];
  if (cur && cur.to > now) return `Jesteś już na urlopie do ${ts(cur.to, 'f')}.`;
  if (urlopThisMonth(g, userId, now)) return 'W tym miesiącu wziąłeś już urlop — następny od **1. dnia kolejnego miesiąca** (w poniedziałek).';
  if (!isWarsawMonday(now)) return 'Urlop zgłasza się **tylko w poniedziałki**.';
  return null;
}

async function handleUrlop(i) {
  const g = guild(i.guildId);
  const action = i.isStringSelectMenu() ? i.values[0] : i.customId.split(':')[1];
  if (!isSeller(i.member, g) && !g.urlopy?.[i.user.id]) return replyV2(i, fail('Urlop biorą tylko realizatorzy.'));
  if (i.isStringSelectMenu()) i.message.edit({ ...v2(urlopPanelView(g)), attachments: [] }).catch(() => {}); // menu wraca do pustego
  if (action === 'info') {
    const cur = g.urlopy?.[i.user.id];
    const block = urlopBlock(g, i.user.id);
    const taken = urlopThisMonth(g, i.user.id);
    return replyV2(i, panel({ title: 'Twój Urlop', g, blocks: [[
      `> ${E.CALENDAR} **Status:** ${cur && cur.to > Date.now() ? `na urlopie do ${ts(cur.to, 'f')} (${ts(cur.to, 'R')})` : code('nie jesteś na urlopie')}`,
      `> ${E.DATE} **W tym miesiącu:** ${taken ? `wzięty (${dniTxt(taken.dni)}, od ${ts(taken.from, 'd')})` : code('jeszcze nie wzięty')}`,
      `> ${E.TIMER} **Możesz zgłosić teraz:** ${block ? `${code('nie')} — ${block}` : code('tak')}`,
    ]] }));
  }
  if (action === 'start') {
    const block = urlopBlock(g, i.user.id);
    if (block) return replyV2(i, fail(block));
    return i.showModal(urlopModal());
  }
  if (action === 'end') {
    if (!g.urlopy?.[i.user.id]) return replyV2(i, fail('Nie jesteś na urlopie.'));
    await i.deferReply({ flags: V2_EPHEMERAL });
    const back = g.urlopy[i.user.id].hadSellerRole;
    await endUrlop(i.guild, i.user.id);
    return i.editReply(v2(ok(`Urlop zakończony${!back ? '' : unpaidOf(guild(i.guildId), i.user.id).length ? ' — ranga realizatora wróci po opłaceniu rozliczenia' : ' — ranga realizatora wróciła'}.`)));
  }
  if (action === 'form') {
    const block = urlopBlock(g, i.user.id);
    if (block) return replyV2(i, fail(block));
    const dni = Number(i.fields.getTextInputValue('dni').trim());
    if (!Number.isInteger(dni) || dni < 1 || dni > URLOP_MAX_DNI) return replyV2(i, fail(`Podaj liczbę dni od **1** do **${URLOP_MAX_DNI}**.`));
    const powod = i.fields.getTextInputValue('powod').trim().slice(0, 300);
    await i.deferReply({ flags: V2_EPHEMERAL });
    const from = Date.now();
    const to = from + dni * DAY_MS;
    const sellerRoleId = g.settings.sellerRoleId;
    const hadSellerRole = Boolean(sellerRoleId && i.member.roles.cache.has(sellerRoleId));
    const role = await urlopRole(i.guild);
    if (hadSellerRole) await i.member.roles.remove(sellerRoleId, 'Urlop').catch((e) => console.error('Urlop — ranga:', e.message));
    if (role) await i.member.roles.add(role.id, 'Urlop').catch((e) => console.error('Urlop — rola:', e.message));
    const gg = updateGuild(i.guildId, (x) => {
      (x.urlopy ??= {})[i.user.id] = { from, to, dni, powod, hadSellerRole };
      ((x.urlopyHist ??= {})[i.user.id] ??= []).push({ from, to, dni, powod });
    });
    await postUrlop(i.guild, memberCardView('Urlop', i.user, [
      ['Realizator', `<@${i.user.id}>`], ['Od', ts(from, 'f')], ['Do', `${ts(to, 'f')} (${ts(to, 'R')})`], ['Dni', code(dni)], ['Powód', code(powod)],
    ]));
    void gg;
    return i.editReply(v2(ok(`Urlop zapisany — **${dniTxt(dni)}**, do ${ts(to, 'f')}. Ranga realizatora wróci po urlopie.`)));
  }
}

/** Koniec urlopu (ręcznie albo po terminie): rola Urlop zdjęta, ranga realizatora wraca. */
async function endUrlop(dg, userId, auto = false) {
  const g = guild(dg.id);
  const u = g.urlopy?.[userId];
  if (!u) return;
  const member = await dg.members.fetch(userId).catch(() => null);
  // Nieopłacone rozliczenie: ranga wróci dopiero po zapłacie (razem z limitem).
  const unpaid = unpaidOf(g, userId);
  if (unpaid.length && u.hadSellerRole) updateGuild(dg.id, () => { for (const r of unpaid) r.prev = { ...(r.prev ?? {}), hadSellerRole: true }; });
  if (member) {
    if (g.settings.urlopRoleId) await member.roles.remove(g.settings.urlopRoleId, 'Koniec urlopu').catch(() => {});
    if (u.hadSellerRole && !unpaid.length && g.settings.sellerRoleId) await member.roles.add(g.settings.sellerRoleId, 'Koniec urlopu').catch((e) => console.error('Koniec urlopu — ranga:', e.message));
  }
  updateGuild(dg.id, (x) => { delete x.urlopy[userId]; });
  await postUrlop(dg, memberCardView('Koniec Urlopu', member?.user ?? null, [
    ['Realizator', `<@${userId}>`], ['Wrócił', ts(Date.now(), 'f')], ['Zakończony', code(auto ? 'automatycznie' : 'wcześniej, ręcznie')],
  ]));
}
function startUrlopTimer(client) {
  const tick = async () => {
    for (const dg of client.guilds.cache.values()) {
      for (const [uid, u] of Object.entries(guild(dg.id).urlopy ?? {})) if (u.to <= Date.now()) await endUrlop(dg, uid, true).catch((e) => console.error('Auto-koniec urlopu:', e.message));
    }
  };
  tick();
  setInterval(tick, 60_000);
}

const PANELS = {
  tickety: { name: 'Tickety', view: ticketPanelView },
  regulamin: { name: 'Regulamin', view: regulaminView },
  weryfikacja: { name: 'Weryfikacja', view: weryfikacjaView },
  kalkulator: { name: 'Kalkulator walut', view: kalkulatorView },
  czylegit: { name: 'Czy legit', view: czyLegitView },
  cenniki: { name: 'Cenniki (wszystkie tryby)', view: (g) => cennikListView(g) },
  sprzedaj: { name: 'Sprzedaj itemy (skup)', view: skupView },
  metody: { name: 'Metody płatności', view: metodyView },
  kolo: { name: 'Koło fortuny', view: koloView },
  drop: { name: 'Drop (wylosuj nagrodę)', view: dropView },
  nagrody: { name: 'Nagrody za zaproszenia', view: nagrodyView },
  zaproszeniainfo: { name: 'Informacje o zaproszeniach', view: zaproszeniaInfoView },
  regsprzedawcow: { name: 'Regulamin sprzedawców', view: regulaminSprzedawcowView },
  admincenniki: { name: 'Cenniki — administracja', view: adminCennikView },
  procenty: { name: 'Procenty (rozliczenia)', view: procentyView },
  urlop: { name: 'Zgłoś urlop', view: urlopPanelView },
  bonus: { name: 'Bonusy', view: bonusyView },
};


// ═══ KOMENDY SLASH ═════════════════════════════════════════════════════

const commands = new Map();
const command = (data, run) => commands.set(data.name, { data, run });
const replyV2 = (i, container, ephemeral = true) => i.reply(v2(container, { ephemeral }));

command(
  new SlashCommandBuilder()
    .setName('powitania')
    .setDescription('Powitania nowych osób')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((s) =>
      s.setName('ustaw').setDescription('Włącz powitania na kanale')
        .addChannelOption((o) => o.setName('channel').setDescription('Kanał powitań').addChannelTypes(ChannelType.GuildText).setRequired(true))
        .addChannelOption((o) => o.setName('rules').setDescription('Kanał #regulamin (link w powitaniu)').addChannelTypes(ChannelType.GuildText))
        .addStringOption((o) => o.setName('rules-link').setDescription('Albo link do regulaminu'))
        .addRoleOption((o) => o.setName('autorole').setDescription('Rola nadawana nowym osobom')))
    .addSubcommand((s) => s.setName('test').setDescription('Podgląd powitania'))
    .addSubcommand((s) => s.setName('pokaz').setDescription('Aktualne ustawienia'))
    .addSubcommand((s) => s.setName('wylacz').setDescription('Wyłącz powitania')),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'test') {
      return i.reply(v2(welcomeView(i.member, guild(i.guildId)), { ephemeral: true, content: `${i.user}`, allowedMentions: { parse: [] } }));
    }
    if (sub === 'pokaz') return replyV2(i, settingsView(guild(i.guildId)));
    if (sub === 'wylacz') {
      const g = updateGuild(i.guildId, (x) => Object.assign(x.settings, { welcomeChannelId: null, autoroleId: null }));
      return replyV2(i, settingsView(g));
    }
    const rulesLink = i.options.getString('rules-link');
    if (rulesLink && !isUrl(rulesLink)) return replyV2(i, fail('Link do regulaminu musi zaczynać się od http(s)://'));
    const g = updateGuild(i.guildId, (x) => {
      x.settings.welcomeChannelId = i.options.getChannel('channel').id;
      const rc = i.options.getChannel('rules');
      if (rc) x.settings.rulesChannelId = rc.id;
      if (rulesLink) x.settings.rulesUrl = rulesLink;
      const ar = i.options.getRole('autorole');
      if (ar) x.settings.autoroleId = ar.id;
    });
    return replyV2(i, settingsView(g));
  },
);

command(
  new SlashCommandBuilder()
    .setName('sprawdz')
    .setDescription('Sprawdź użytkownika')
    .setDMPermission(false)
    .addSubcommand((s) => s.setName('zaproszenia').setDescription('Kogo zaprosił')
      .addUserOption((o) => o.setName('osoba').setDescription('Kogo sprawdzić').setRequired(true))),
  async (i) => replyV2(i, invitedListView(i.options.getUser('osoba'), guild(i.guildId))),
);

command(
  new SlashCommandBuilder()
    .setName('zaproszenia')
    .setDescription('Twoje zaproszenia i ranking')
    .setDMPermission(false)
    .addSubcommand((s) => s.setName('sprawdz').setDescription('Ile osób zaprosił').addUserOption((o) => o.setName('user').setDescription('Kogo sprawdzić')))
    .addSubcommand((s) => s.setName('ranking').setDescription('Top 25 zapraszających')),
  async (i) => {
    const g = guild(i.guildId);
    if (i.options.getSubcommand() === 'ranking') return replyV2(i, invitesRanking(g), false);
    return replyV2(i, invitesView(i.options.getUser('user') ?? i.user, g));
  },
);

command(
  new SlashCommandBuilder()
    .setName('zaproszenia-admin')
    .setDescription('Zarządzanie zaproszeniami')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((s) => s.setName('kanal').setDescription('Kanał, na który idzie info, kto kogo zaprosił')
      .addChannelOption((o) => o.setName('channel').setDescription('Kanał zaproszeń (puste = wyłącz)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('min-wiek').setDescription('Od ilu dni konta liczy się zaproszenie (domyślnie 30)')
      .addIntegerOption((o) => o.setName('dni').setDescription('Liczba dni').setMinValue(0).setMaxValue(365).setRequired(true)))
    .addSubcommand((s) => s.setName('bonus').setDescription('Dodaj albo odejmij bonusowe zaproszenia')
      .addUserOption((o) => o.setName('user').setDescription('Komu').setRequired(true))
      .addIntegerOption((o) => o.setName('amount').setDescription('Ile (ujemne = odejmij)').setRequired(true)))
    .addSubcommand((s) => s.setName('reset').setDescription('Wyzeruj zaproszenia')
      .addUserOption((o) => o.setName('user').setDescription('Komu (puste = wszystkim)'))),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'kanal') {
      const ch = i.options.getChannel('channel');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.invitesChannelId = ch?.id ?? null; })));
    }
    if (sub === 'min-wiek') {
      const dni = i.options.getInteger('dni');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.minAccountDays = dni; })));
    }
    const user = i.options.getUser('user');
    if (sub === 'bonus') {
      const amount = i.options.getInteger('amount');
      return replyV2(i, invitesView(user, updateGuild(i.guildId, (x) => { (x.invites[user.id] ??= emptyInvites()).bonus = (x.invites[user.id].bonus ?? 0) + amount; })));
    }
    if (sub === 'reset') {
      updateGuild(i.guildId, (x) => {
        if (user) x.invites[user.id] = { ...emptyInvites(), resetAt: Date.now() };
        else { x.invites = {}; x.invitesResetAt = Date.now(); }
        recountInvites(x);
      });
      return replyV2(i, ok(user ? `Zaproszenia ${user} wyzerowane.` : 'Wszystkie zaproszenia wyzerowane.'));
    }
  },
);

command(
  new SlashCommandBuilder()
    .setName('konkurs').setDescription('Konkursy').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addSubcommand((s) => s.setName('start').setDescription('Rozpocznij konkurs')
      .addStringOption((o) => o.setName('prize').setDescription('Nagroda, np. 2x 10zł').setRequired(true).setMaxLength(100))
      .addStringOption((o) => o.setName('duration').setDescription('Czas, np. 30m, 2h, 1d, 1d12h').setRequired(true))
      .addIntegerOption((o) => o.setName('winners').setDescription('Liczba zwycięzców (domyślnie 1)').setMinValue(1).setMaxValue(20))
      .addStringOption((o) => o.setName('requirements').setDescription('Wymagania, np. status .gg/watershop').setMaxLength(300))
      .addChannelOption((o) => o.setName('channel').setDescription('Kanał (domyślnie ten)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('zakoncz').setDescription('Zakończ teraz').addStringOption((o) => o.setName('id').setDescription('ID wiadomości (puste = ostatni aktywny)')))
    .addSubcommand((s) => s.setName('reroll').setDescription('Wylosuj ponownie').addStringOption((o) => o.setName('id').setDescription('ID wiadomości (puste = ostatni zakończony)')))
    .addSubcommand((s) => s.setName('lista').setDescription('Aktywne konkursy')),
  async (i) => {
    const sub = i.options.getSubcommand();
    const g = guild(i.guildId);
    if (sub === 'start') {
      const ms = parseDuration(i.options.getString('duration'));
      if (!ms || ms < 60_000) return replyV2(i, fail('Podaj czas, np. `30m`, `2h`, `1d`.'));
      const channel = i.options.getChannel('channel') ?? i.channel;
      const k = {
        prize: i.options.getString('prize'), liczba: i.options.getInteger('winners') ?? 1,
        wymagania: i.options.getString('requirements'), endsAt: Date.now() + ms,
        participants: [], winners: [], by: i.user.id, channelId: channel.id, ended: false,
      };
      const msg = await channel.send(v2(konkursView(k, g), { allowedMentions: { parse: [] } }));
      updateGuild(i.guildId, (x) => { x.konkursy[msg.id] = k; });
      return replyV2(i, ok(`Konkurs wystartował: ${msg.url}`));
    }
    if (sub === 'lista') {
      const active = Object.entries(g.konkursy).filter(([, k]) => !k.ended);
      return replyV2(i, panel({
        title: 'Aktywne Konkursy', emoji: '🎁', g,
        blocks: [active.length
          ? active.map(([id, k]) => `> ${emojis.gift} × \`${k.prize}\` — ${emojis.timer} koniec ${ts(k.endsAt, 'R')} • ${emojis.people} ${k.participants.length} uczestników • \`${id}\``).join('\n')
          : '> *Brak aktywnych konkursów.*'],
      }));
    }
    const reroll = sub === 'reroll';
    const id = i.options.getString('id') ?? latestKonkurs(g, reroll);
    if (!id || !g.konkursy[id]) return replyV2(i, fail('Nie znalazłem konkursu.'));
    if (reroll && !g.konkursy[id].ended) return replyV2(i, fail('Ten konkurs jeszcze trwa — użyj `/konkurs zakoncz`.'));
    if (!reroll && g.konkursy[id].ended) return replyV2(i, fail('Ten konkurs już się zakończył — nowe losowanie: `/konkurs reroll`.'));
    await i.deferReply({ flags: V2_EPHEMERAL });
    const kk = await finishKonkurs(i.client, i.guildId, id, reroll);
    return i.editReply(v2(konkursView(kk, guild(i.guildId)), { allowedMentions: { parse: [] } }));
  },
);

command(
  new SlashCommandBuilder()
    .setName('czylegit').setDescription('Panel „Czy jesteśmy legit”').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => s.setName('podepnij').setDescription('Podepnij istniejącą wiadomość (np. stary panel z reakcjami)')
      .addStringOption((o) => o.setName('message').setDescription('Link do wiadomości albo jej ID (ID: z kanału, na którym wpisujesz)').setRequired(true)))
    .addSubcommand((s) => s.setName('pokaz').setDescription('Ile jest reakcji TAK')),
  async (i) => {
    const sub = i.options.getSubcommand();
    const g = guild(i.guildId);
    if (sub === 'podepnij') {
      const ref = parseMessageRef(i.options.getString('message'), i.channelId);
      if (!ref) return replyV2(i, fail('Podaj link do wiadomości (Kopiuj link do wiadomości) albo jej ID.'));
      const ch = await i.guild.channels.fetch(ref.channelId).catch(() => null);
      const msg = ch?.messages ? await ch.messages.fetch(ref.messageId).catch(() => null) : null;
      if (!msg) return replyV2(i, fail('Nie znalazłem tej wiadomości. Wpisz komendę na jej kanale albo podaj pełny link.'));
      updateGuild(i.guildId, (x) => { x.settings.czyLegit = { channelId: ch.id, messageId: msg.id }; });
      return replyV2(i, ok(`Podpięte: ${msg.url} — reakcje TAK: **${czyLegitCount(msg)}**. Od teraz reakcja NIE = przerwa 3 dni.`));
    }
    const cl = g.settings.czyLegit;
    const ch = cl?.channelId ? await i.guild.channels.fetch(cl.channelId).catch(() => null) : null;
    const msg = ch && cl.messageId ? await ch.messages.fetch(cl.messageId).catch(() => null) : null;
    if (!msg) return replyV2(i, fail('Brak panelu — `/panel typ:Czy legit` albo `/czylegit podepnij`.'));
    return replyV2(i, ok(`Reakcje TAK: **${czyLegitCount(msg)}** — ${msg.url}`));
  },
);

command(
  new SlashCommandBuilder()
    .setName('cennik').setDescription('Cenniki trybów (kalkulator walut)').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => s.setName('dodaj').setDescription('Dodaj tryb i wyślij panel cennika')
      .addStringOption((o) => o.setName('nazwa').setDescription('Np. Anarchia Lifesteal').setRequired(true).setMaxLength(60))
      .addStringOption((o) => o.setName('stawka').setDescription('Ile za 1 PLN, np. 10500 albo 16k').setRequired(true))
      .addStringOption((o) => o.setName('stawka50').setDescription(`Ile za 1 PLN od ${PROG_50} PLN (puste = jak zwykła)`))
      .addStringOption((o) => o.setName('jednostka').setDescription('Np. odłamki, $ (puste = bez)').setMaxLength(20))
      .addStringOption((o) => o.setName('emoji').setDescription('Emotka serwera na liście w tickecie, np. <:gg:123> albo 🍩').setMaxLength(80))
      .addChannelOption((o) => o.setName('channel').setDescription('Kanał panelu (domyślnie ten)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('panel').setDescription('Wyślij panel cennika jeszcze raz')
      .addStringOption((o) => o.setName('nazwa').setDescription('Tryb').setRequired(true).setAutocomplete(true))
      .addChannelOption((o) => o.setName('channel').setDescription('Kanał (domyślnie ten)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('usun').setDescription('Usuń tryb')
      .addStringOption((o) => o.setName('nazwa').setDescription('Tryb').setRequired(true).setAutocomplete(true)))
    .addSubcommand((s) => s.setName('lista').setDescription('Wszystkie cenniki')),
  async (i) => {
    const sub = i.options.getSubcommand();
    const g = guild(i.guildId);
    const channel = i.options.getChannel('channel') ?? i.channel;
    if (sub === 'lista') return replyV2(i, cennikListView(g));
    if (!isOwner(i.member, g)) return replyV2(i, fail('Cenniki mogą dodawać i zmieniać tylko ownerzy.'));
    if (sub === 'dodaj') {
      const name = i.options.getString('nazwa').trim();
      const key = cennikKey(name);
      const rate = parseAmount(i.options.getString('stawka'));
      const s50 = i.options.getString('stawka50');
      const rate50 = s50 ? parseAmount(s50) : null;
      if (!rate || (s50 && !rate50)) return replyV2(i, fail('Stawka to liczba, np. `10500`, `16k`, `3.5`.'));
      const em = i.options.getString('emoji')?.trim();
      if (em && !/^<a?:\w+:\d+>$/.test(em) && /[\w<>:]/.test(em)) return replyV2(i, fail('Emotka: wklej własną jako `<:nazwa:id>` albo zwykłą, np. 🍩.'));
      if (!g.cenniki[key] && Object.keys(g.cenniki).length >= MAX_CENNIKI) return replyV2(i, fail(`Najwyżej ${MAX_CENNIKI} cenników (limit listy w kalkulatorze).`));
      const c = { key, name, rate, rateText: i.options.getString('stawka').trim().slice(0, 20), rate50, rate50Text: rate50 ? s50.trim().slice(0, 20) : null, unit: i.options.getString('jednostka')?.trim() || null, emoji: i.options.getString('emoji')?.trim() || g.cenniki[key]?.emoji || null, updatedAt: Date.now(), panel: g.cenniki[key]?.panel ?? null };
      const msg = await channel.send(v2(cennikView(c, g)));
      updateGuild(i.guildId, (x) => { x.cenniki[key] = { ...c, panel: { channelId: channel.id, messageId: msg.id } }; });
      refreshPanel(i.client, i.guildId, 'admincenniki').catch(() => {});
      return replyV2(i, ok(`Cennik **${name}** gotowy: ${msg.url}`));
    }
    const key = i.options.getString('nazwa');
    const c = g.cenniki[key] ?? Object.values(g.cenniki).find((x) => x.name.toLowerCase() === key.toLowerCase());
    if (!c) return replyV2(i, fail('Nie ma takiego trybu — `/cennik lista`.'));
    if (sub === 'usun') {
      updateGuild(i.guildId, (x) => { delete x.cenniki[c.key]; });
      refreshPanel(i.client, i.guildId, 'admincenniki').catch(() => {});
      return replyV2(i, ok(`Usunięto cennik **${c.name}** (panel na kanale usuń ręcznie).`));
    }
    const msg = await channel.send(v2(cennikView(c, g)));
    updateGuild(i.guildId, (x) => { x.cenniki[c.key].panel = { channelId: channel.id, messageId: msg.id }; });
    return replyV2(i, ok(`Panel wysłany: ${msg.url}`));
  },
);

command(
  new SlashCommandBuilder()
    .setName('panel').setDescription('Wyślij panel na kanał').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) => o.setName('typ').setDescription('Który panel').setRequired(true)
      .addChoices(...Object.entries(PANELS).map(([value, p]) => ({ name: p.name, value }))))
    .addChannelOption((o) => o.setName('channel').setDescription('Kanał (domyślnie ten)').addChannelTypes(ChannelType.GuildText)),
  async (i) => {
    const typ = i.options.getString('typ');
    const channel = i.options.getChannel('channel') ?? i.channel;
    const g = guild(i.guildId);
    if (typ === 'weryfikacja' && !g.settings.verifyRoleId && !verifyLinkOf(g)) return replyV2(i, fail('Najpierw ustaw rolę: `/ustawienia weryfikacja rola:@Zweryfikowany`.'));
    if (typ === 'kalkulator' && !Object.keys(g.cenniki).length) return replyV2(i, fail('Najpierw dodaj cennik: `/cennik dodaj`.'));
    const msg = await channel.send(v2(PANELS[typ].view(g), { allowedMentions: { parse: [] } }));
    if (typ === 'czylegit') {
      updateGuild(i.guildId, (x) => { x.settings.czyLegit = { channelId: channel.id, messageId: msg.id }; });
      await addCzyLegitReactions(msg);
    }
    updateGuild(i.guildId, (x) => { x.panels = { ...(x.panels ?? {}), [typ]: { channelId: channel.id, messageId: msg.id, url: msg.url } }; });
    // Panele z przyciskami-linkami od razu wskazują na nowe miejsce.
    for (const other of ['sprzedaj', 'metody']) if (other !== typ) await refreshPanel(i.client, i.guildId, other);
    return replyV2(i, ok(`Panel **${PANELS[typ].name}** wysłany: ${msg.url}`));
  },
);

command(
  new SlashCommandBuilder()
    .setName('skup').setDescription('Panel „Sprzedaj itemy” — stałe oferty skupu').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => s.setName('oferta').setDescription('Dodaj / zmień stałą ofertę')
      .addStringOption((o) => o.setName('serwer').setDescription('Serwer, np. Anarchia Lifesteal').setRequired(true).setAutocomplete(true).setMaxLength(60))
      .addStringOption((o) => o.setName('co').setDescription('Co skupujecie, np. 100k albo Item o wartości 100k').setRequired(true).setMaxLength(80))
      .addStringOption((o) => o.setName('cena').setDescription('Ile płacicie, np. 5.5 - 6 zł').setRequired(true).setMaxLength(40)))
    .addSubcommand((s) => s.setName('usun').setDescription('Usuń stałą ofertę')
      .addStringOption((o) => o.setName('oferta').setDescription('Oferta').setRequired(true).setAutocomplete(true)))
    .addSubcommand((s) => s.setName('zasady').setDescription('Minimalna wartość i procent ceny')
      .addIntegerOption((o) => o.setName('min').setDescription('Minimalna wartość w zł (np. 20)').setMinValue(0))
      .addStringOption((o) => o.setName('procent').setDescription('Ile płacicie, np. 40-70%').setMaxLength(20))),
  async (i) => {
    const g = guild(i.guildId);
    if (!isOwner(i.member, g)) return replyV2(i, fail('Skup mogą zmieniać tylko ownerzy.'));
    const sub = i.options.getSubcommand();
    let msg;
    if (sub === 'oferta') {
      const serwer = i.options.getString('serwer').trim(); const co = i.options.getString('co').trim(); const cena = i.options.getString('cena').trim();
      const c = g.cenniki[serwer];
      const name = c ? c.name : serwer;
      updateGuild(i.guildId, (x) => {
        const list = (x.skup.oferty ??= []);
        const at = list.findIndex((o) => o.serwer.toLowerCase() === name.toLowerCase() && o.co.toLowerCase() === co.toLowerCase());
        if (at >= 0) list[at].cena = cena; else list.push({ serwer: name, co, cena });
      });
      msg = `Oferta **${name} · ${co}** » \`${cena}\` zapisana.`;
    } else if (sub === 'usun') {
      const idx = Number(i.options.getString('oferta'));
      if (!g.skup.oferty?.[idx]) return replyV2(i, fail('Nie ma takiej oferty.'));
      const o = g.skup.oferty[idx];
      updateGuild(i.guildId, (x) => { x.skup.oferty.splice(idx, 1); });
      msg = `Usunięto ofertę **${o.serwer} · ${o.co}**.`;
    } else {
      const min = i.options.getInteger('min'); const procent = i.options.getString('procent')?.trim();
      updateGuild(i.guildId, (x) => { if (min != null) x.skup.min = min; if (procent) x.skup.procent = procent; });
      msg = 'Zasady skupu zapisane.';
    }
    await refreshPanel(i.client, i.guildId, 'sprzedaj');
    refreshPanel(i.client, i.guildId, 'admincenniki').catch(() => {});
    const gg = guild(i.guildId);
    return replyV2(i, ok(`${msg}${gg.panels?.sprzedaj ? ` Panel odświeżony: ${gg.panels.sprzedaj.url}` : ' Wyślij panel: `/panel typ:Sprzedaj itemy`.'}`));
  },
);

command(
  new SlashCommandBuilder()
    .setName('rozliczenia').setDescription('Rozliczenia sprzedawców (procent od zrealizowanych zakupów)').setDMPermission(false)
    .addSubcommand((s) => s.setName('wyslij').setDescription('Wyślij rozliczenia wszystkim sprzedawcom w DM')
      .addStringOption((o) => o.setName('adres').setDescription('Adres LTC, na który sprzedawcy mają wysłać').setRequired(true).setMaxLength(250)))
    .addSubcommand((s) => s.setName('stan').setDescription('Kto ile ma do oddania od ostatniego rozliczenia'))
    .addSubcommand((s) => s.setName('napraw').setDescription('Anuluj rozliczenia wysłane dwa razy i wyślij usuniętą listę od nowa'))
    .addSubcommand((s) => s.setName('test').setDescription('Testowe rozliczenie tylko do Ciebie na DM — nikt inny nic nie dostaje')
      .addStringOption((o) => o.setName('adres').setDescription('Adres LTC do testu (domyślnie ten z ostatnich rozliczeń)').setMaxLength(250))),
  async (i) => {
    const g = guild(i.guildId);
    if (!isOwner(i.member, g)) return replyV2(i, fail('Rozliczenia robią tylko ownerzy.'));
    const sub = i.options.getSubcommand();
    if (sub === 'napraw') {
      const plan = planRepair(g);
      if (!plan) return replyV2(i, fail('Nie ma żadnych rozliczeń.'));
      await i.deferReply({ flags: V2_EPHEMERAL });
      return sendRepairPreview(i, g, plan);
    }
    if (sub === 'test') return sendRozlTest(i, g);
    if (sub !== 'wyslij') return runRozliczenia(i, g);
    if (rozlBusy.has(i.guildId)) return replyV2(i, fail('Rozliczenia **już się wysyłają** — poczekaj chwilę.'));
    const lastAt = Math.max(0, ...Object.values(g.rozliczenia ?? {}).filter((r) => r.status !== 'cancelled').map((r) => r.at));
    if (Date.now() - lastAt < ROZL_RESEND_AFTER) return replyV2(i, fail(`Rozliczenia były wysłane ${ts(lastAt, 'R')}. Kolejne najwcześniej ${ts(lastAt + ROZL_RESEND_AFTER, 'R')}. Zniknęła lista? Wpisz \`/rozliczenia napraw\`.`));
    rozlBusy.add(i.guildId);
    try { return await runRozliczenia(i, g); } finally { rozlBusy.delete(i.guildId); }
  },
);

command(
  new SlashCommandBuilder()
    .setName('akceptuj').setDescription('Akceptowanie wpłat (ownerzy)').setDMPermission(false)
    .addSubcommand((s) => s.setName('rozliczenia').setDescription('Zaakceptuj rozliczenie, gdy ktoś zapłacił inaczej niż przez bota')
      .addUserOption((o) => o.setName('osoba').setDescription('Kto zapłacił').setRequired(true))),
  async (i) => {
    const g = guild(i.guildId);
    if (!isOwner(i.member, g)) return replyV2(i, fail('Wpłaty akceptują tylko **ownerzy.**'));
    const kto = i.options.getUser('osoba');
    const list = unpaidOf(g, kto.id).sort((a, b) => b.amount - a.amount || a.at - b.at);
    if (!list.length) return replyV2(i, fail(`<@${kto.id}> nie ma niezapłaconego rozliczenia.`));
    await i.deferReply({ flags: V2_EPHEMERAL });
    if (list.length === 1) return i.editReply(v2(await acceptByCommand(i.client, i.guildId, list[0].id, i.user.id)));
    // Kilka niezapłaconych (np. wysłane dwa razy) — owner wybiera, które opłacono.
    const shown = list.slice(0, 5);
    return i.editReply(v2(panel({
      title: 'Które Rozliczenie?', g,
      blocks: [[`> <@${kto.id}> ma **${list.length}** niezapłacone. Kliknij to, za które zapłacił:`, ...shown.map((r, n) => `> **${n + 1}.** ${code(fmtPln(r.amount))} · wysłane ${ts(r.at, 'f')} · ${rzStatus(r)}`)]],
      rows: [shown.map((r, n) => new ButtonBuilder().setCustomId(`rozl:cmdacc:${i.guildId}:${r.id}`).setLabel(`${n + 1}. ${fmtPln(r.amount)}`).setEmoji(em(E.YES)).setStyle(ButtonStyle.Success))],
    })));
  },
);

/** /rozliczenia test: przykładowe rozliczenie na DM tego, kto wpisał. Bez zawieszenia, warnów i wpisu na liście. */
async function sendRozlTest(i, g) {
  const last = Object.values(g.rozliczenia ?? {}).sort((a, b) => b.at - a.at)[0];
  const address = cleanLtcAddress(i.options.getString('adres') ?? last?.address);
  if (!address) return replyV2(i, fail('Nie było jeszcze rozliczeń, więc podaj adres: `/rozliczenia test adres:`.'));
  if (!LTC_ADDRESS.test(address)) return replyV2(i, fail(`To nie wygląda na adres **LTC**: ${code(address.slice(0, 120))} — zaczyna się od \`ltc1\`, \`L\`, \`M\` albo \`3\`.`));
  await i.deferReply({ flags: V2_EPHEMERAL });
  const ltcPrice = await ltcPricePln();
  const r = { id: `test${i.user.id}`, test: true, guildId: i.guildId, sellerId: i.user.id, amount: MIN_ROZLICZENIE, obrot: 100, count: 1, address, ltc: ltcPrice ? uniqueLtc(g, MIN_ROZLICZENIE / ltcPrice) : null, ltcUnique: Boolean(ltcPrice), ltcPrice, at: Date.now(), status: 'pending' };
  const dm = await i.user.send(v2(settlementView(r, g))).catch(() => null);
  if (!dm) return i.editReply(v2(fail('Nie mogę napisać do Ciebie na DM — włącz wiadomości prywatne z tego serwera i spróbuj ponownie.')));
  updateGuild(i.guildId, (x) => { x.rozlTesty[r.id] = { ...r, dmChannelId: dm.channelId, dmMessageId: dm.id }; });
  return i.editReply(v2(ok('Testowe rozliczenie masz na **DM**. Nikt inny nic nie dostał.')));
}

/** /rozliczenia wyslij i stan. */
async function runRozliczenia(i, g) {
  // Ownerzy nie płacą rozliczeń.
  const ownerIds = new Set();
  for (const id of new Set(Object.values(g.tickets).map((t) => t.sellerId).filter(Boolean))) {
    const m = await i.guild.members.fetch(id).catch(() => null);
    if (m && isOwner(m, g)) ownerIds.add(id);
  }
  if (i.options.getSubcommand() !== 'stan' && !i.deferred) await i.deferReply({ flags: V2_EPHEMERAL });
  // Każdy realizator płaci min. 5 zł — także ten, kto nic nie zrobił.
  const sellers = (await zarobkiRows(i.guild)).map((r) => { const u = unsettledOf(g, r.id); return [r.id, { ...u, procentAmount: u.amount, amount: r.amount }]; });
  if (i.options.getSubcommand() === 'stan') {
    await i.deferReply({ flags: V2_EPHEMERAL }).catch(() => {});
    return i.editReply(v2(zarobkiView(g, await zarobkiRows(i.guild), 0)));
  }
  if (!sellers.length) return i.editReply(v2(fail('Brak realizatorów do rozliczenia — ustaw rangę realizatora: `/ustawienia tickety realizator:`.')));
  const address = cleanLtcAddress(i.options.getString('adres'));
  if (!LTC_ADDRESS.test(address)) return i.editReply(v2(fail(`To nie wygląda na adres **LTC**: ${code(address.slice(0, 120) || 'pusty')} — zaczyna się od \`ltc1\`, \`L\`, \`M\` albo \`3\`.`)));
  const dane = address;
  const ltcPrice = await ltcPricePln();
  const listCh = g.settings.rozliczeniaChannelId ? await i.guild.channels.fetch(g.settings.rozliczeniaChannelId).catch(() => null) : null;
  await i.editReply(v2(notice(`### ${E.TIMER} × Wysyłam rozliczenia: **${sellers.length}** osób…\n> Może to potrwać kilkanaście minut. **Nie wpisuj komendy drugi raz** i nie restartuj bota — napiszę, gdy skończę.`)));
  const batchId = Date.now().toString(36);
  const ids = []; let dmOk = 0;
  for (const [sellerId, u] of sellers) {
    const r = { id: `${batchId}${sellerId.slice(-4)}`, guildId: i.guildId, batchId, sellerId, amount: u.amount, procentAmount: u.procentAmount, obrot: u.obrot, count: u.count, tickets: u.ids, dane, address, ltc: ltcPrice ? uniqueLtc(guild(i.guildId), u.amount / ltcPrice) : null, ltcUnique: Boolean(ltcPrice), ltcPrice, by: i.user.id, at: Date.now(), status: 'pending' };
    const user = await i.client.users.fetch(sellerId).catch(() => null);
    const dm = user ? await user.send(v2(settlementView(r, g))).catch(() => null) : null;
    if (dm) dmOk++;
    Object.assign(r, { dm: Boolean(dm), dmChannelId: dm?.channelId ?? null, dmMessageId: dm?.id ?? null });
    ids.push(r.id);
    updateGuild(i.guildId, (x) => { x.rozliczenia[r.id] = r; for (const tid of u.ids) if (x.tickets[tid]) x.tickets[tid].rozlId = r.id; });
    await suspendForSettlement(i.guild, sellerId, r.id);
  }
  // Ownerzy: ich zakupy liczą się od nowa (bez rozliczenia).
  updateGuild(i.guildId, (x) => { for (const t of Object.values(x.tickets)) if (t.status === 'done' && ownerIds.has(t.sellerId) && !t.rozlId) t.rozlId = 'owner'; });
  const batch = { id: batchId, guildId: i.guildId, ids, at: Date.now(), dane, address, channelId: listCh?.id ?? null, messageId: null };
  updateGuild(i.guildId, (x) => { x.rozliczeniaBatches[batchId] = batch; });
  if (listCh) {
    const msg = await listCh.send(v2(rozliczeniaListView(guild(i.guildId), batch), { allowedMentions: { parse: [] } })).catch(() => null);
    if (msg) updateGuild(i.guildId, (x) => { x.rozliczeniaBatches[batchId].messageId = msg.id; });
  }
  return replyLate(i, ok(`Rozliczenia wysłane: **${ids.length}** sprzedawców (DM: ${dmOk}/${ids.length}) — do zapłaty mają **zawieszenie**.${g.settings.zawieszonyRoleId ? '' : ' (Ustaw rolę: `/ustawienia rozliczenia zawieszony:@rola`.)'}${listCh ? ` Lista: ${listCh}` : ' Ustaw kanał listy: `/ustawienia rozliczenia`.'}`));
}

command(
  new SlashCommandBuilder()
    .setName('warn').setDescription(`Warn dla sprzedawcy — ${MAX_WARNS}/${MAX_WARNS} = utrata rang`).setDMPermission(false)
    .addUserOption((o) => o.setName('osoba').setDescription('Komu').setRequired(true))
    .addStringOption((o) => o.setName('powod').setDescription('Powód').setRequired(true).setMaxLength(300)),
  async (i) => {
    const g = guild(i.guildId);
    if (!isOwner(i.member, g) && !i.member.permissions.has(PermissionFlagsBits.ManageGuild)) return replyV2(i, fail('Tylko administracja.'));
    const kto = i.options.getUser('osoba');
    if (kto.bot || kto.id === i.user.id) return replyV2(i, fail('Nie można dać warna tej osobie.'));
    await i.deferReply({ flags: V2_EPHEMERAL });
    const reason = i.options.getString('powod').trim();
    const gg = updateGuild(i.guildId, (x) => { (x.warns[kto.id] ??= []).push({ id: Date.now().toString(36), by: i.user.id, reason, at: Date.now() }); });
    const n = gg.warns[kto.id].length;
    if (n >= MAX_WARNS) await stripSellerRanks(i.guild, kto.id);
    const view = memberCardView('Warn Wystawiony', kto, [
      ['Użytkownik', `<@${kto.id}>`], ['Warny', code(`${n}/${MAX_WARNS}`)], ['Powód', code(reason)], ['Wystawiony przez', `<@${i.user.id}>`],
    ], n >= MAX_WARNS ? `**${MAX_WARNS}/${MAX_WARNS} warny** — rangi zabrane, trzeba je kupić od nowa.` : null);
    const res = await postZmiany(i.guild, view, kto.id);
    return i.editReply(v2(ok(`Warn dla ${kto} — **${n}/${MAX_WARNS}**${n >= MAX_WARNS ? ' • **rangi zabrane**' : ''}.${res.channel ? ` Info na ${res.channel}` : ' Ustaw kanał: `/ustawienia zmiany`.'}${res.dm ? ' i w DM.' : ' (DM zablokowane).'}`)));
  },
);

command(
  new SlashCommandBuilder()
    .setName('unwarn').setDescription('Usuń warna').setDMPermission(false)
    .addUserOption((o) => o.setName('osoba').setDescription('Komu').setRequired(true))
    .addIntegerOption((o) => o.setName('numer').setDescription('Który warn (1 = pierwszy; puste = ostatni)').setMinValue(1)),
  async (i) => {
    const g = guild(i.guildId);
    if (!isOwner(i.member, g) && !i.member.permissions.has(PermissionFlagsBits.ManageGuild)) return replyV2(i, fail('Tylko administracja.'));
    const kto = i.options.getUser('osoba');
    const list = g.warns[kto.id] ?? [];
    const num = i.options.getInteger('numer');
    const idx = num ? num - 1 : list.length - 1;
    if (idx < 0 || idx >= list.length) return replyV2(i, fail(`${kto} nie ma takiego warna.`));
    await i.deferReply({ flags: V2_EPHEMERAL });
    const removed = list[idx];
    const gg = updateGuild(i.guildId, (x) => { x.warns[kto.id].splice(idx, 1); });
    const n = gg.warns[kto.id].length;
    await postZmiany(i.guild, memberCardView('Warn Usunięty', kto, [
      ['Użytkownik', `<@${kto.id}>`], ['Warny', code(`${n}/${MAX_WARNS}`)], ['Usunięty warn', code(removed.reason)], ['Usunięty przez', `<@${i.user.id}>`],
    ]), kto.id);
    return i.editReply(v2(ok(`Warn usunięty ${kto} — teraz **${n}/${MAX_WARNS}**.`)));
  },
);

command(
  new SlashCommandBuilder()
    .setName('upomnienie').setDescription('Wystaw upomnienie').setDMPermission(false)
    .addUserOption((o) => o.setName('osoba').setDescription('Komu').setRequired(true))
    .addStringOption((o) => o.setName('powod').setDescription('Powód').setRequired(true).setMaxLength(300)),
  async (i) => {
    const g = guild(i.guildId);
    if (!isOwner(i.member, g) && !i.member.permissions.has(PermissionFlagsBits.ManageGuild)) return replyV2(i, fail('Tylko administracja.'));
    const kto = i.options.getUser('osoba');
    if (kto.bot || kto.id === i.user.id) return replyV2(i, fail('Nie można dać upomnienia tej osobie.'));
    await i.deferReply({ flags: V2_EPHEMERAL });
    const reason = i.options.getString('powod').trim();
    const gg = updateGuild(i.guildId, (x) => { (x.upomnienia[kto.id] ??= []).push({ id: Date.now().toString(36), by: i.user.id, reason, at: Date.now() }); });
    const n = gg.upomnienia[kto.id].length;
    const res = await postZmiany(i.guild, memberCardView('Upomnienie', kto, [
      ['Użytkownik', `<@${kto.id}>`], ['Upomnienia', code(n)], ['Powód', code(reason)], ['Wystawione przez', `<@${i.user.id}>`],
    ]), kto.id);
    return i.editReply(v2(ok(`Upomnienie dla ${kto} — to jego **${n}.** upomnienie.${res.channel ? ` Info na ${res.channel}` : ' Ustaw kanał: `/ustawienia zmiany`.'}${res.dm ? ' i w DM.' : ' (DM zablokowane).'}`)));
  },
);

command(
  new SlashCommandBuilder()
    .setName('ustawienia').setDescription('Ustawienia bota').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((s) => s.setName('owner').setDescription('Dodaj / zabierz rolę ownera (zmienia cenniki) — tylko właściciel serwera')
      .addRoleOption((o) => o.setName('rola').setDescription('Rola (drugi raz = usuń)').setRequired(true)))
    .addSubcommand((s) => s.setName('weryfikacja').setDescription('Rola nadawana przyciskiem weryfikacji')
      .addRoleOption((o) => o.setName('rola').setDescription('Rola po weryfikacji').setRequired(true)))
    .addSubcommand((s) => s.setName('rozliczenia').setDescription('Kanał listy rozliczeń i kanał logów wpłat')
      .addChannelOption((o) => o.setName('kanal').setDescription('Lista: kto ile ma zapłacić i czy zapłacił').addChannelTypes(ChannelType.GuildText))
      .addChannelOption((o) => o.setName('logi').setDescription('Logi wpłat do akceptacji (dla ownerów)').addChannelTypes(ChannelType.GuildText))
      .addRoleOption((o) => o.setName('zawieszony').setDescription('Rola na czas nieopłaconego rozliczenia')))
    .addSubcommand((s) => s.setName('zmiany').setDescription('Kanał zmian: warny i upomnienia (widoczny dla sprzedawców)')
      .addChannelOption((o) => o.setName('kanal').setDescription('Kanał zmian').addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand((s) => s.setName('ownermode').setDescription('Owner mode: ownerzy widzą nowe tickety 30 s przed realizatorami')
      .addBooleanOption((o) => o.setName('wlacz').setDescription('Włącz / wyłącz').setRequired(true)))
    .addSubcommand((s) => s.setName('drop').setDescription('Ranga Status — losuje drop bez wymagań (bez statusu i 12 h)')
      .addRoleOption((o) => o.setName('rola').setDescription('Ranga Status').setRequired(true)))
    .addSubcommand((s) => s.setName('nagrody').setDescription('Kanał logów wygranych (koło fortuny, drop) — dla administracji')
      .addChannelOption((o) => o.setName('logi').setDescription('Kanał logów wygranych').addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand((s) => s.setName('tickety').setDescription('Tickety: kategorie i rola realizatorów')
      .addChannelOption((o) => o.setName('kategoria').setDescription('Domyślna kategoria (gdy typ nie ma swojej)').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('zakup').setDescription('Kategoria ticketów ZAKUP').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('sprzedaz').setDescription('Kategoria ticketów SPRZEDAŻ').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('nagroda').setDescription('Kategoria ticketów ODBIÓR NAGRODY').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('pomoc').setDescription('Kategoria ticketów POMOC').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('oczekujace').setDescription('Kategoria OCZEKUJĄCE — tu trafiają przejęte tickety').addChannelTypes(ChannelType.GuildCategory))
      .addRoleOption((o) => o.setName('realizator').setDescription('Rola realizatorów (przejmują i zamykają tickety)'))
      .addChannelOption((o) => o.setName('logi').setDescription('Kanał logów ticketów (transkrypcje)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('bonusy').setDescription('Rangi poziomów bonusu (puste = bot zrobi 💎 Bonus …)')
      .addRoleOption((o) => o.setName('p250').setDescription('Ranga 250+'))
      .addRoleOption((o) => o.setName('p500').setDescription('Ranga 500+'))
      .addRoleOption((o) => o.setName('p1000').setDescription('Ranga 1000+'))
      .addRoleOption((o) => o.setName('p2500').setDescription('Ranga 2500+'))
      .addRoleOption((o) => o.setName('p5000').setDescription('Ranga 5000+')))
    .addSubcommand((s) => s.setName('urlopy').setDescription('Urlopy: kanał, logi, rola')
      .addChannelOption((o) => o.setName('kanal').setDescription('Kanał urlopów (widoczny dla realizatorów)').addChannelTypes(ChannelType.GuildText))
      .addChannelOption((o) => o.setName('logi').setDescription('Logi urlopów (administracja)').addChannelTypes(ChannelType.GuildText))
      .addRoleOption((o) => o.setName('rola').setDescription('Rola na czas urlopu (puste = bot zrobi 🏖️ Urlop)')))
    .addSubcommand((s) => s.setName('zakupy').setDescription('Kategorie ticketów zakupu według kwoty')
      .addChannelOption((o) => o.setName('od0').setDescription('Kategoria 0-49 zł').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('od50').setDescription('Kategoria 50-99 zł').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('od100').setDescription('Kategoria 100-199 zł').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('od200').setDescription('Kategoria 200-500 zł').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption((o) => o.setName('od500').setDescription('Kategoria 500+ zł').addChannelTypes(ChannelType.GuildCategory)))
    .addSubcommand((s) => s.setName('lc').setDescription('Legit checki i dzienne LC')
      .addChannelOption((o) => o.setName('kanal').setDescription('Kanał legit checków (np. #legit-check→2891)').addChannelTypes(ChannelType.GuildText))
      .addChannelOption((o) => o.setName('dzienne').setDescription('Kanał dzienne LC').addChannelTypes(ChannelType.GuildText))
      .addIntegerOption((o) => o.setName('numer').setDescription('Numer ostatniego LC (np. 2891 — następny będzie #2892)').setMinValue(0)))
    .addSubcommand((s) => s.setName('pokaz').setDescription('Wszystkie ustawienia')),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'pokaz') return replyV2(i, settingsView(guild(i.guildId)));
    if (sub === 'tickety') {
      const cat = i.options.getChannel('kategoria'); const role = i.options.getRole('realizator');
      const cats = Object.fromEntries(['zakup', 'sprzedaz', 'nagroda', 'pomoc', 'oczekujace'].map((k) => [k, i.options.getChannel(k)?.id]).filter(([, v]) => v));
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => {
        if (cat) x.settings.ticketCategoryId = cat.id; if (role) x.settings.sellerRoleId = role.id;
        const logi = i.options.getChannel('logi'); if (logi) x.settings.ticketLogsChannelId = logi.id;
        x.settings.ticketCategories = { ...(x.settings.ticketCategories ?? {}), ...cats };
      })));
    }
    if (sub === 'bonusy') {
      const set = Object.fromEntries(BONUS_TIERS.map((b) => [b.name, i.options.getRole(`p${b.name.replace('+', '')}`)?.id]).filter(([, v]) => v));
      if (!Object.keys(set).length) return replyV2(i, fail('Wybierz przynajmniej jedną rangę.'));
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.bonusRoles = { ...(x.settings.bonusRoles ?? {}), ...set }; })));
    }
    if (sub === 'urlopy') {
      const kanal = i.options.getChannel('kanal'); const logi = i.options.getChannel('logi'); const rola = i.options.getRole('rola');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { if (kanal) x.settings.urlopyChannelId = kanal.id; if (logi) x.settings.urlopyLogChannelId = logi.id; if (rola) x.settings.urlopRoleId = rola.id; })));
    }
    if (sub === 'zakupy') {
      const map = { od0: '0-49', od50: '50-99', od100: '100-199', od200: '200-500', od500: '500+' };
      const set = Object.fromEntries(Object.entries(map).map(([opt, key]) => [key, i.options.getChannel(opt)?.id]).filter(([, v]) => v));
      if (!Object.keys(set).length) return replyV2(i, fail('Wybierz przynajmniej jedną kategorię.'));
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.zakupKategorie = { ...(x.settings.zakupKategorie ?? {}), ...set }; })));
    }
    if (sub === 'rozliczenia') {
      const kanal = i.options.getChannel('kanal'); const logi = i.options.getChannel('logi');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { if (kanal) x.settings.rozliczeniaChannelId = kanal.id; if (logi) x.settings.rozliczeniaLogChannelId = logi.id; const z = i.options.getRole('zawieszony'); if (z) x.settings.zawieszonyRoleId = z.id; })));
    }
    if (sub === 'zmiany') {
      const kanal = i.options.getChannel('kanal');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.zmianyChannelId = kanal.id; })));
    }
    if (sub === 'ownermode') {
      const on = i.options.getBoolean('wlacz');
      updateGuild(i.guildId, (x) => { x.settings.ownerMode = on; });
      return replyV2(i, ok(on ? 'Owner mode **włączony** — nowe tickety zakupu i sprzedaży przez **30 s** widzą tylko ownerzy, potem realizatorzy.' : 'Owner mode **wyłączony** — realizatorzy widzą tickety od razu.'));
    }
    if (sub === 'drop') {
      const rola = i.options.getRole('rola');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.statusRoleId = rola.id; })));
    }
    if (sub === 'nagrody') {
      const logi = i.options.getChannel('logi');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.nagrodyLogChannelId = logi.id; })));
    }
    if (sub === 'lc') {
      const kanal = i.options.getChannel('kanal'); const dzienne = i.options.getChannel('dzienne'); const numer = i.options.getInteger('numer');
      // Bez numeru: bierzemy liczbę z nazwy kanału (np. „legit·check→2891”), żeby liczyć dalej.
      const fromName = kanal ? Number(/(\d+)\s*$/.exec(kanal.name)?.[1] ?? NaN) : NaN;
      const g = updateGuild(i.guildId, (x) => {
        if (kanal) x.settings.lcChannelId = kanal.id;
        if (dzienne) x.settings.dailyLcChannelId = dzienne.id;
        if (numer != null) x.counters.lc = numer; else if (Number.isFinite(fromName) && !x.counters.lc) x.counters.lc = fromName;
      });
      return replyV2(i, settingsView(g));
    }
    const role = i.options.getRole('rola');
    if (sub === 'weryfikacja') return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.verifyRoleId = role.id; })));
    if (i.guild.ownerId !== i.user.id) return replyV2(i, fail('Role ownera ustawia tylko właściciel serwera.'));
    const g = updateGuild(i.guildId, (x) => {
      const list = (x.settings.ownerRoleIds ??= []);
      if (list.includes(role.id)) list.splice(list.indexOf(role.id), 1); else list.push(role.id);
    });
    return replyV2(i, settingsView(g));
  },
);

// ─── Limity realizatorów ────────────────────────────────────────────────
// /limit nadaj osoba kwota → rola realizatora + limit w nicku „[ LIMIT 200 ] nick” (0 = „[ NO LIMIT ]”).
// Realizator przejmie tylko zamówienie do swojego limitu. Limit czytany też z nicku (np. ręcznie wpisany „[LIMIT 300]”).

const LIMIT_RE = /^\s*\[\s*(?:LIMIT\s*(\d+)|NO\s*LIMIT)\s*\]\s*/i;
const limitTag = (amount) => (amount > 0 ? `[ LIMIT ${amount} ]` : '[ NO LIMIT ]');
const stripLimit = (nick) => String(nick ?? '').replace(LIMIT_RE, '').trim();

/** Limit osoby: z bazy albo z nicku; null = brak limitu (bez ograniczeń), 0 = NO LIMIT. */
function limitOf(member, g) {
  const saved = g.limits?.[member.id];
  if (saved != null) return saved;
  const m = LIMIT_RE.exec(member.nickname ?? member.displayName ?? '');
  if (!m) return null;
  return m[1] ? Number(m[1]) : 0;
}
/** Czy osoba może przejąć zamówienie na tę kwotę. */
const withinLimit = (limit, pln) => limit == null || limit === 0 || !(pln > limit);

function limitsView(g, dg) {
  const list = Object.entries(g.limits ?? {}).sort((a, b) => (b[1] || Infinity) - (a[1] || Infinity));
  return panel({
    title: 'Limity Realizatorów', g,
    blocks: [list.length
      ? list.map(([id, n]) => `> **${emojis.arrow} × <@${id}>: ${code(n > 0 ? `${n} PLN` : 'NO LIMIT')}** · przejęcia naraz: ${code(przejeciaOf(g, id))}`).join('\n')
      : '> *Nikt nie ma jeszcze limitu — `/limit nadaj`.*',
    `-# ${emojis.arrow} Realizator przejmie tylko zamówienie do swojego limitu (kwota „Za ile?”).`],
  });
}

command(
  new SlashCommandBuilder()
    .setName('clear').setDescription('Usuń wiadomości z kanału').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) => o.setName('ilosc').setDescription('Ile wiadomości (1–100)').setRequired(true).setMinValue(1).setMaxValue(100)),
  async (i) => {
    const n = i.options.getInteger('ilosc');
    await i.deferReply({ flags: V2_EPHEMERAL });
    // Discord pozwala hurtem usuwać tylko wiadomości młodsze niż 14 dni.
    const deleted = await i.channel.bulkDelete(n, true).catch((e) => { console.error('Clear:', e.message); return null; });
    if (!deleted) return i.editReply(v2(fail('Nie udało się — bot potrzebuje uprawnienia „Zarządzanie wiadomościami”.')));
    return i.editReply(v2(ok(`Usunięto **${deleted.size}** ${deleted.size === 1 ? 'wiadomość' : 'wiadomości'}.${deleted.size < n ? '\n-# Starszych niż 14 dni Discord nie pozwala usuwać hurtem.' : ''}`)));
  },
);

command(
  new SlashCommandBuilder()
    .setName('limit').setDescription('Limity realizatorów').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) => s.setName('nadaj').setDescription('Nadaj rangę realizatora i limit (0 = bez limitu)')
      .addUserOption((o) => o.setName('osoba').setDescription('Komu').setRequired(true))
      .addIntegerOption((o) => o.setName('kwota').setDescription('Limit w PLN, np. 200 (0 = NO LIMIT)').setRequired(true).setMinValue(0).setMaxValue(1_000_000)))
    .addSubcommand((s) => s.setName('zabierz').setDescription('Zabierz rangę realizatora i limit')
      .addUserOption((o) => o.setName('osoba').setDescription('Komu').setRequired(true)))
    .addSubcommand((s) => s.setName('przejecia').setDescription(`Ile ticketów naraz może mieć przejętych (domyślnie ${DEFAULT_PRZEJECIA})`)
      .addUserOption((o) => o.setName('osoba').setDescription('Komu').setRequired(true))
      .addIntegerOption((o) => o.setName('ilosc').setDescription('Max przejętych ticketów naraz').setRequired(true).setMinValue(1).setMaxValue(50)))
    .addSubcommand((s) => s.setName('lista').setDescription('Wszystkie limity')),
  async (i) => {
    const sub = i.options.getSubcommand();
    const g = guild(i.guildId);
    if (sub === 'lista') return replyV2(i, limitsView(g, i.guild));
    if (!isOwner(i.member, g)) return replyV2(i, fail('Limity nadają tylko ownerzy.'));
    if (sub === 'przejecia') {
      const user = i.options.getUser('osoba');
      const ilosc = i.options.getInteger('ilosc');
      updateGuild(i.guildId, (x) => { (x.przejecia ??= {})[user.id] = ilosc; });
      return replyV2(i, panel({ title: 'Limit Przejęć', g: guild(i.guildId), blocks: [[
        `> **${emojis.arrow} × Osoba: <@${user.id}>**`,
        `> **${emojis.arrow} × Max przejętych naraz: ${code(ilosc)}**`,
      ]] }));
    }
    const user = i.options.getUser('osoba');
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    if (!member) return replyV2(i, fail('Tej osoby nie ma na serwerze.'));
    const roleId = g.settings.sellerRoleId;
    const base = stripLimit(member.nickname ?? member.user.globalName ?? member.user.username);
    const notes = [];
    refreshTicketAccess(i.guild); // nowy limit → widoczność otwartych ticketów
    if (sub === 'nadaj') {
      const amount = i.options.getInteger('kwota');
      const prev = g.limits?.[user.id];
      updateGuild(i.guildId, (x) => { (x.limits ??= {})[user.id] = amount; });
      if (roleId) await member.roles.add(roleId, `Limit ${amount} — nadał ${i.user.tag}`).catch(() => notes.push('nie mogę nadać rangi realizatora (rola bota za nisko)'));
      else notes.push('ustaw rangę realizatora: `/ustawienia tickety realizator:@rola`');
      await member.setNickname(`${limitTag(amount)} ${base}`.slice(0, 32), 'Limit realizatora').catch(() => notes.push('nie mogę zmienić nicku (właściciel serwera albo rola bota za nisko)'));
      await postZmiany(i.guild, memberCardView('Limit Nadany', user, [
        ['Osoba', `<@${user.id}>`],
        ['Limit', code(amount > 0 ? `${amount} PLN` : 'NO LIMIT')],
        prev != null && prev !== amount ? ['Poprzedni limit', code(prev > 0 ? `${prev} PLN` : 'NO LIMIT')] : null,
        ['Nadał', `<@${i.user.id}>`],
      ]), user.id);
      return replyV2(i, panel({ title: 'Limit Nadany', g: guild(i.guildId), blocks: [[
        `> **${emojis.arrow} × Osoba: <@${user.id}>**`,
        `> **${emojis.arrow} × Limit: ${code(amount > 0 ? `${amount} PLN` : 'NO LIMIT')}**`,
        roleId ? `> **${emojis.arrow} × Ranga: <@&${roleId}>**` : null,
      ], notes.length ? `-# ⚠️ ${notes.join(' · ')}` : null] }));
    }
    updateGuild(i.guildId, (x) => { delete (x.limits ??= {})[user.id]; forgetRanks(x, user.id); });
    if (roleId) await member.roles.remove(roleId, `Zabrał ${i.user.tag}`).catch(() => notes.push('nie mogę zabrać rangi'));
    if (member.nickname && LIMIT_RE.test(member.nickname)) await member.setNickname(base.slice(0, 32) || null, 'Limit zabrany').catch(() => notes.push('nie mogę zmienić nicku'));
    return replyV2(i, ok(`Zabrano limit i rangę realizatora <@${user.id}>.${notes.length ? `\n-# ⚠️ ${notes.join(' · ')}` : ''}`));
  },
);

command(
  new SlashCommandBuilder()
    .setName('zmien').setDescription('Zmiany w tickecie zakupu').setDMPermission(false)
    .setDefaultMemberPermissions(null)
    .addSubcommand((s) => s.setName('kwote').setDescription('Zmień kwotę zakupu — prowizja i waluta przeliczą się same')
      .addStringOption((o) => o.setName('kwota').setDescription('Nowa kwota w PLN, np. 30').setRequired(true).setMaxLength(12))),
  async (i) => {
    const g = guild(i.guildId);
    const t = g.tickets[i.channelId];
    if (!t || t.status) return replyV2(i, fail('Wpisz tę komendę na kanale otwartego ticketu.'));
    if ((t.type ?? 'zakup') !== 'zakup') return replyV2(i, fail('Kwotę zmienia się tylko w tickecie zakupu.'));
    if (!isSeller(i.member, g)) return replyV2(i, fail('Tylko obsługa ticketów może zmienić kwotę.'));
    const boss = isOwner(i.member, g) || i.member.permissions.has(PermissionFlagsBits.ManageGuild);
    if (t.claimedBy && t.claimedBy !== i.user.id && !boss) return replyV2(i, fail(`Kwotę zmienia ten, kto przejął ticket (<@${t.claimedBy}>), albo owner.`));
    const pln = parseAmount(i.options.getString('kwota'));
    if (!pln || pln < 1) return replyV2(i, fail('Podaj kwotę w PLN, np. `30`.'));
    const c = g.cenniki[t.cennikKey];
    if (!c) return replyV2(i, fail(t.cennikKey ? 'Cennik tego serwera został usunięty — nie mogę przeliczyć.' : 'Serwer „Inne” nie ma cennika — nie mogę przeliczyć.'));
    // Limit realizatora, który przejął ticket.
    if (t.claimedBy) {
      const seller = await i.guild.members.fetch(t.claimedBy).catch(() => null);
      const limit = seller ? limitOf(seller, g) : null;
      if (!withinLimit(limit, pln) && !boss) return replyV2(i, fail(`Limit <@${t.claimedBy}> to **${limit} PLN** — nowa kwota go przekracza.`));
    }
    const before = { pln: t.pln, waluta: walutaOf(t) };
    const { fee, r } = quoteZakup(c, methodOf(t.metodaKey) ?? PAYMENT_METHODS.find((x) => x.label === t.metoda), pln);
    const b = withBonus(g, t.userId, c, fee, pln, r);
    const gg = updateGuild(i.guildId, (x) => Object.assign(x.tickets[i.channelId], { pln, fee, waluta: b.waluta, bonus: b.bonus, bonusTier: b.bonusTier, plus50: r.plus50, unit: c.unit }));
    const nt = gg.tickets[i.channelId];
    await editTicketCard(i.channel, gg);
    if (!gg.tickets[i.channelId].claimedBy) {
      await moveTicket(i.channel, gg, 'zakup', false); // nowa kwota → kategoria przedziału
      await applySellerAccess(i.channel, i.guildId); // nowa kwota → widzą realizatorzy z odpowiednim limitem
    }
    return replyV2(i, panel({ title: 'Zmiana Kwoty', g: gg, blocks: [[
      `> **${emojis.arrow} × Kwota: ${code(`${fmtNum(before.pln)} PLN`)} → ${code(`${fmtNum(pln)} PLN`)}**`,
      fee ? `> **${emojis.arrow} × Prowizja: ${code(`${fmtNum(fee)} PLN`)}**` : null,
      `> **${emojis.arrow} × Klient otrzyma: ${code(before.waluta)} → ${code(walutaOf(nt))}**`,
      `-# Zmienił(a) <@${i.user.id}>`,
    ]] }), false);
  },
);

/** Przyciski konkursu: Dołącz (drugie kliknięcie = wypisz się) i Lista uczestników. */
async function handleKonkursButton(i, action) {
  const g = guild(i.guildId);
  const k = g.konkursy[i.message.id];
  if (!k) return replyV2(i, fail('Nie znalazłem tego konkursu.'));
  if (action === 'list') return replyV2(i, konkursParticipantsView(k, g));
  if (action !== 'join') return;
  if (k.ended || k.endsAt <= Date.now()) return replyV2(i, fail('Ten konkurs już się zakończył.'));
  const joined = k.participants.includes(i.user.id);
  const gg = updateGuild(i.guildId, (x) => {
    const p = x.konkursy[i.message.id].participants;
    if (joined) p.splice(p.indexOf(i.user.id), 1); else p.push(i.user.id);
  });
  await i.update({ ...v2(konkursView(gg.konkursy[i.message.id], gg), { allowedMentions: { parse: [] } }), attachments: [] });
  await i.followUp(v2(ok(joined ? 'Wypisałeś się z konkursu.' : 'Dołączyłeś do konkursu — powodzenia!'), { ephemeral: true })).catch(() => {});
}

/**
 * Discord daje 3 s na odpowiedź („Unknown interaction” po czasie — np. gdy hosting albo Discord zwolni).
 * Po 2 s bez odpowiedzi bot sam robi „myśli…”, a późniejsze reply/update/defer trafiają już w tę odpowiedź.
 */
function autoDefer(i) {
  if (!i.isRepliable?.() || i.isAutocomplete?.()) return;
  const timer = setTimeout(() => {
    if (i.replied || i.deferred || i.__modal) return;
    // Zapamiętane, żeby odpowiedź wysłana w trakcie defera poczekała na niego (inaczej 40060).
    i.__deferring = orig.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
  }, 2000);
  const done = async () => { clearTimeout(timer); if (i.__deferring) await i.__deferring; };
  const orig = { reply: i.reply.bind(i), deferReply: i.deferReply.bind(i), deferUpdate: i.deferUpdate?.bind(i), update: i.update?.bind(i), showModal: i.showModal?.bind(i) };
  const noEph = (o) => ({ ...o, flags: o?.flags != null ? (Number(o.flags) & ~MessageFlags.Ephemeral) : undefined });
  const isEph = (o) => Boolean(o?.ephemeral || (Number(o?.flags ?? 0) & MessageFlags.Ephemeral));
  i.reply = async (o) => {
    await done();
    if (i.deferred && !i.replied) {
      if (isEph(o)) return i.editReply(noEph(o));
      const m = await i.followUp(o); await i.deleteReply().catch(() => {}); return m;
    }
    return orig.reply(o);
  };
  i.deferReply = async (o) => { await done(); return i.deferred || i.replied ? null : orig.deferReply(o); };
  if (orig.deferUpdate) i.deferUpdate = async (o) => { await done(); return i.deferred || i.replied ? null : orig.deferUpdate(o); };
  if (orig.update) {
    i.update = async (o) => {
      await done();
      if (i.deferred && !i.replied) { await i.message?.edit(noEph(o)); return i.deleteReply().catch(() => {}); }
      return orig.update(o);
    };
  }
  if (orig.showModal) i.showModal = async (m) => { i.__modal = true; await done(); return orig.showModal(m); };
}

async function handleInteraction(i) {
  autoDefer(i);
  if (i.isButton() && i.inGuild() && i.customId.startsWith('konkurs:')) {
    return handleKonkursButton(i, i.customId.split(':')[1]).catch(async (err) => {
      console.error('Konkurs (przycisk):', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if ((i.isButton() || i.isModalSubmit()) && i.inGuild() && /^(calc|cennik):/.test(i.customId)) {
    return handleCennikInteraction(i).catch(async (err) => {
      console.error('Kalkulator / cennik:', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if ((i.isButton() || i.isModalSubmit() || i.isStringSelectMenu() || i.isUserSelectMenu()) && i.inGuild() && i.customId.startsWith('tk:')) {
    return handleTicketInteraction(i).catch(async (err) => {
      console.error('Ticket:', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if (i.isButton() && i.inGuild() && i.customId.startsWith('lc:confirm:')) {
    return confirmLc(i, i.customId.split(':')[2]).catch(async (err) => {
      console.error('Legit check:', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if ((i.isButton() || i.isStringSelectMenu() || i.isModalSubmit()) && i.inGuild() && i.customId.startsWith('adm:')) {
    return handleAdminCenniki(i).catch(async (err) => {
      console.error('Cenniki (administracja):', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if ((i.isButton() || i.isModalSubmit()) && i.customId.startsWith('rozl:')) {
    return handleRozl(i).catch(async (err) => {
      console.error('Rozliczenia:', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if (i.isButton() && i.inGuild() && i.customId.startsWith('zaproszeni:')) {
    const [, uid, page] = i.customId.split(':');
    const user = await i.client.users.fetch(uid).catch(() => null);
    if (!user) return replyV2(i, fail('Nie ma takiego użytkownika.'));
    await i.deferUpdate();
    return i.editReply({ ...v2(invitedListView(user, guild(i.guildId), Number(page) || 0)), attachments: [] }).catch((e) => console.error('Zaproszeni:', e.message));
  }
  if (i.isButton() && i.inGuild() && i.customId.startsWith('zarobki:')) {
    const g = guild(i.guildId);
    if (!isOwner(i.member, g)) return replyV2(i, fail('Tylko ownerzy.'));
    await i.deferUpdate();
    return i.editReply({ ...v2(zarobkiView(g, await zarobkiRows(i.guild), Number(i.customId.split(':')[1]) || 0)), attachments: [] }).catch((e) => console.error('Zarobki:', e.message));
  }
  if ((i.isStringSelectMenu() || i.isModalSubmit()) && i.inGuild() && i.customId.startsWith('urlop:')) {
    return handleUrlop(i).catch(async (err) => {
      console.error('Urlop:', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if ((i.isButton() || i.isModalSubmit()) && i.inGuild() && i.customId.startsWith('proc:')) {
    return handleProcenty(i).catch((e) => console.error('Procenty:', e.message));
  }
  if (i.isButton() && i.inGuild() && /^(kolo|drop):/.test(i.customId)) {
    return handleKoloDrop(i).catch(async (err) => {
      console.error('Koło / drop:', err);
      const payload = v2(fail('Coś poszło nie tak. Spróbuj ponownie.'), { ephemeral: true });
      if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
    });
  }
  if (i.isButton() && i.inGuild() && i.customId === 'weryf:go') {
    return handleWeryfikacja(i).catch((e) => console.error('Weryfikacja:', e.message));
  }
  if (i.isStringSelectMenu() && i.inGuild() && i.customId === 'regulamin:pick') {
    const sec = REGULAMIN.find((x) => x.id === i.values[0]);
    if (!sec) return;
    await replyV2(i, regulaminSectionView(guild(i.guildId), sec)).catch((e) => console.error('Regulamin:', e.message));
    // Lista wraca do „Wybierz dział…”, żeby dało się wybrać ten sam dział ponownie.
    return void i.message.edit({ ...v2(regulaminView(guild(i.guildId))), attachments: [] }).catch(() => {});
  }
  if (i.isAutocomplete() && i.inGuild() && i.commandName === 'cennik') {
    const q = String(i.options.getFocused() ?? '').toLowerCase();
    const list = Object.values(guild(i.guildId).cenniki).filter((c) => c.name.toLowerCase().includes(q)).slice(0, 25);
    return i.respond(list.map((c) => ({ name: c.name.slice(0, 100), value: c.key }))).catch(() => {});
  }
  if (i.isAutocomplete() && i.inGuild() && i.commandName === 'skup') {
    const q = String(i.options.getFocused() ?? '').toLowerCase();
    const g = guild(i.guildId);
    const list = i.options.getFocused(true).name === 'serwer'
      ? Object.values(g.cenniki).map((c) => ({ name: c.name, value: c.key }))
      : (g.skup.oferty ?? []).map((o, n) => ({ name: `${o.serwer} · ${o.co} » ${o.cena}`, value: String(n) }));
    return i.respond(list.filter((x) => x.name.toLowerCase().includes(q)).slice(0, 25).map((x) => ({ name: x.name.slice(0, 100), value: x.value }))).catch(() => {});
  }
  if (!i.isChatInputCommand() || !i.inGuild()) return;
  const cmd = commands.get(i.commandName);
  if (!cmd) return;
  try {
    await cmd.run(i);
  } catch (err) {
    console.error(`/${i.commandName}:`, err);
    const payload = v2(fail(`Coś poszło nie tak: ${String(err?.message ?? err).slice(0, 300)}`), { ephemeral: true });
    if (i.replied || i.deferred) await i.followUp(payload).catch(() => {});
    else await i.reply(payload).catch(() => {});
  }
}


// ═══ CACHE ZAPROSZEŃ ═══════════════════════════════════════════════════

const inviteCache = new Map();
const vanityCache = new Map();

async function cacheInvites(dg) {
  const invites = await dg.invites.fetch().catch(() => null);
  if (!invites) return null;
  inviteCache.set(dg.id, new Map(invites.map((inv) => [inv.code, { uses: inv.uses ?? 0, inviterId: inv.inviter?.id ?? null }])));
  if (dg.vanityURLCode) {
    const v = await dg.fetchVanityData().catch(() => null);
    if (v) vanityCache.set(dg.id, v.uses);
  }
  return invites;
}

async function findUsedInvite(dg) {
  const before = inviteCache.get(dg.id) ?? new Map();
  const vanityBefore = vanityCache.get(dg.id);
  const invites = await cacheInvites(dg);
  if (!invites) return { unknown: true };
  const used = invites.find((inv) => (inv.uses ?? 0) > (before.get(inv.code)?.uses ?? 0));
  if (used) return { inviterId: used.inviter?.id ?? null, code: used.code };
  // Link jednorazowy znika po użyciu — bierzemy autora z pamięci.
  const gone = [...before.keys()].filter((c) => !invites.has(c));
  if (gone.length === 1) return { code: gone[0], inviterId: before.get(gone[0])?.inviterId ?? null };
  if (vanityBefore != null && (vanityCache.get(dg.id) ?? 0) > vanityBefore) return { vanity: true };
  return { unknown: true };
}


// ═══ ZDARZENIA ══════════════════════════════════════════════════════════

// Discord potrafi wysłać to samo wejście dwa razy — drugie ignorujemy.
const recentJoins = new Map();
function isRepeatedJoin(member) {
  const key = `${member.guild.id}:${member.id}`;
  const last = recentJoins.get(key);
  const now = Date.now();
  recentJoins.set(key, now);
  for (const [k, at] of recentJoins) if (now - at > 120_000) recentJoins.delete(k);
  return last !== undefined && now - last < 120_000;
}

async function sendTo(dg, channelId, payload, what) {
  if (!channelId) return;
  const ch = await dg.channels.fetch(channelId).catch(() => null);
  if (!ch || ch.guildId !== dg.id) return channelId === DEFAULT_INVITES_CHANNEL ? undefined : console.warn(`${what} (${dg.name}): kanał ${channelId} nie istnieje albo bot go nie widzi.`);
  await ch.send(payload).catch((e) => console.error(`${what} nie wysłane:`, e.message));
}

async function onMemberAdd(member) {
  if (member.user.bot || isRepeatedJoin(member)) return;
  const found = await findUsedInvite(member.guild);
  const pre = guild(member.guild.id);
  const rejoin = Boolean(pre.joins?.[member.id]);
  // Anty-multi: konto podobne do zapraszającego → zaproszenie się nie liczy (bez kicka).
  if (found.inviterId && found.inviterId !== member.id) {
    const inviter = await member.client.users.fetch(found.inviterId).catch(() => null);
    const recent = Object.values(pre.joins ?? {}).filter((e) => e.inviterId === found.inviterId && Date.now() - e.at < MULTI_BURST.windowMs).length;
    found.multi = detectMulti(member.user, inviter, recent);
    if (found.multi) console.log(`🚫 Anty-multi: ${member.user.tag} → ${found.multi}`);
  }
  const g = updateGuild(member.guild.id, (x) => applyJoin(x, member.id, found, member.user.createdTimestamp));
  const entry = g.joins[member.id];
  console.log(`➕ ${member.user.tag}: ${found.vanity ? 'vanity' : entry.inviterId ? `zaprosił ${entry.inviterId}${entry.fake ? ' (za młode konto — nie liczy się)' : ''}` : 'nieznane zaproszenie'}`);

  if (g.settings.autoroleId) await member.roles.add(g.settings.autoroleId, 'Autorola').catch((e) => console.error('Autorola:', e.message));
  await sendTo(member.guild, g.settings.welcomeChannelId,
    v2(welcomeView(member, g), { content: `<@${member.id}>`, allowedMentions: { users: [member.id] } }), 'Powitanie');
  // Na kanał zaproszeń tylko wejścia z czyjegoś zaproszenia.
  if (entry.inviterId) {
    await sendTo(member.guild, g.settings.invitesChannelId,
      v2(inviteJoinView(member, g, found, multiFlags(member, g, rejoin)), { allowedMentions: { parse: [] } }), 'Info o zaproszeniu');
  }
}

/** Po starcie: kto wyszedł / wrócił, gdy bot był offline — zaproszenia zgodne z tym, kto naprawdę jest na serwerze. */
async function syncInviteMembers(dg, quiet = false) {
  const members = await dg.members.fetch().catch((e) => { console.warn(`Zaproszenia (członkowie ${dg.name}):`, e.message); return null; });
  if (!members) return;
  let changed = 0;
  updateGuild(dg.id, (x) => {
    for (const [id, e] of Object.entries(x.joins ?? {})) {
      const left = !members.has(id);
      if (Boolean(e.left) !== left) { e.left = left; changed++; }
    }
    recountInvites(x);
  });
  if (!quiet || changed) console.log(`📩 ${dg.name}: zaproszenia przeliczone${changed ? ` (poprawiono ${changed} wejść/wyjść)` : ''}`);
}

async function onMemberRemove(member) {
  if (member.user.bot) return;
  // Bez pożegnań — wyjście tylko odejmuje zaproszenie.
  updateGuild(member.guild.id, (x) => applyLeave(x, member.id));
}


// ═══ START ══════════════════════════════════════════════════════════════

const inviteUrl = (id) => `https://discord.com/oauth2/authorize?client_id=${id}&permissions=8&scope=bot+applications.commands`;

/** Wgrywa emotki z folderu emotki/ do emotek aplikacji i podpina je w E (zmieniony plik = nowa emotka). */
const emojiDir = join(__dirname, 'emotki');
const emojiHashFile = join(__dirname, 'data', 'emotki.json');
const EMOJI_FILE_RE = /^(?:watershop)?([a-z0-9]+)\.(png|gif|jpe?g|webp)$/i;
async function syncEmojis(client) {
  let files = [];
  try { files = readdirSync(emojiDir); } catch { /* brak folderu — zostają zwykłe emoji */ }
  const bySlot = new Map();
  for (const f of files) {
    const m = EMOJI_FILE_RE.exec(f);
    if (m && EMOJI_DEFAULTS[m[1].toUpperCase()]) bySlot.set(m[1].toUpperCase(), f);
  }
  const existing = await client.application.emojis.fetch().catch((e) => { console.error('Emotki aplikacji:', e.message); return null; });
  if (!existing) return;
  let hashes = {};
  try { hashes = JSON.parse(readFileSync(emojiHashFile, 'utf8')); } catch { /* pierwszy start */ }
  let added = 0;
  for (const slot of Object.keys(EMOJI_DEFAULTS)) {
    const name = `watershop${slot}`;
    let emoji = existing.find((x) => x.name === name) ?? null;
    const file = bySlot.get(slot);
    if (file) {
      const buf = readFileSync(join(emojiDir, file));
      const hash = createHash('sha1').update(buf).digest('hex');
      if (!emoji || hashes[slot] !== hash) {
        if (emoji) await emoji.delete().catch(() => {});
        emoji = await client.application.emojis.create({ attachment: buf, name }).catch((e) => { console.error(`Emotka ${name}:`, e.message); return null; });
        if (emoji) { hashes[slot] = hash; added++; }
      }
    }
    if (emoji) E[slot] = emoji.toString();
  }
  try { mkdirSync(dirname(emojiHashFile), { recursive: true }); writeFileSync(emojiHashFile, JSON.stringify(hashes, null, 2)); } catch { /* bez zapisu — przy starcie sprawdzi jeszcze raz */ }
  const used = Object.keys(EMOJI_DEFAULTS).filter((k) => E[k] !== EMOJI_DEFAULTS[k]).length;
  console.log(`😀 Emotki: ${used}/${Object.keys(EMOJI_DEFAULTS).length} własnych${added ? ` (wgrano teraz ${added})` : ''}.`);
}

/**
 * Emotki z serwerów (strzałka, czy legit, Anarchia/Minestar, stopka): gdy bota nie ma na serwerze z emotką,
 * Discord pokazuje sam tekst „:nazwa:”. Wtedy bot pobiera obrazek z CDN Discorda i wgrywa go jako swoją emotkę.
 */
async function mirrorExternalEmojis(client) {
  const slots = [
    [emojis, 'arrow'], [emojis, 'tak'], [emojis, 'nie'],
    ...Object.keys(SERVER_EMOJI).map((k) => [SERVER_EMOJI, k]), [EXT_EMOJI, 'footer'], [EXT_EMOJI, 'ana'],
  ];
  const existing = await client.application.emojis.fetch().catch(() => null);
  if (!existing) return;
  let fixed = 0;
  for (const [obj, k] of slots) {
    const m = /^<(a?):(\w{2,32}):(\d+)>$/.exec(obj[k] ?? '');
    if (!m) continue;
    const [, anim, name, id] = m;
    if (client.emojis.cache.has(id)) continue; // bot jest na serwerze z tą emotką — działa
    let emoji = existing.find((x) => x.name === name) ?? null;
    if (!emoji) {
      try {
        const res = await fetch(`https://cdn.discordapp.com/emojis/${id}.${anim ? 'gif' : 'png'}?size=128`, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        emoji = await client.application.emojis.create({ attachment: Buffer.from(await res.arrayBuffer()), name });
      } catch (e) { console.error(`Emotka ${name}:`, e.message); continue; }
    }
    obj[k] = emoji.toString();
    fixed++;
  }
  if (fixed) console.log(`😀 Emotki z serwerów wgrane do bota: ${fixed}.`);
}

async function onReady(c) {
  console.log(`✅ Zalogowano jako ${c.user.tag}`);
  console.log('🧩 Wersja bota: 2027-01-01 v2 (nagrody 130k / 300k)');
  console.log(`🔗 Link zaproszenia bota: ${inviteUrl(c.user.id)}`);
  console.log(`🏠 Serwery: ${c.guilds.cache.map((x) => `${x.name} (${x.id})`).join(', ') || 'brak — zaproś bota linkiem powyżej'}`);
  console.log(`🖼️ ${bannerReport()}`);
  await syncEmojis(c);
  await mirrorExternalEmojis(c);
  for (const dg of c.guilds.cache.values()) {
    const gd = guild(dg.id); // wczytuje bazę serwera (konkursy kończą się też po restarcie)
    if (!Object.keys(gd.cenniki ?? {}).length) updateGuild(dg.id, (x) => { x.cenniki = startCenniki(); });
    console.log(`📋 ${dg.name}: cenniki ${Object.keys(guild(dg.id).cenniki).length} (${Object.values(guild(dg.id).cenniki).map((x) => x.name).join(', ')})`);
    for (const cc of Object.values(gd.cenniki)) await refreshCennikPanel(dg, gd, cc); // nowy wygląd na starych panelach
    if (!(await cacheInvites(dg))) console.warn(`⚠️ ${dg.name}: bot nie ma uprawnienia „Zarządzanie serwerem” — nie policzy zaproszeń.`);
    await syncInviteMembers(dg);
    if (guild(dg.id).settings.sellerRoleId) await spamLogChannel(dg); // kanał logów od razu — tylko na serwerze sklepu
    await statusRole(dg, Boolean(guild(dg.id).panels?.drop)); // ranga Status (drop bez wymagań) — tylko tam, gdzie jest panel dropu
    for (const m of dg.members.cache.values()) trackShopStatus(m); // kto już ma status — liczymy od teraz
    // Otwarte tickety zakupu/sprzedaży: uprawnienia ustawione od nowa (przejęte widzi tylko ten, kto przejął).
    for (const [chId, tk] of Object.entries(guild(dg.id).tickets ?? {})) {
      const ch = dg.channels.cache.get(chId);
      if (ch && !tk.status && CLAIMABLE.has(tk.type ?? 'zakup')) {
        await setTicketPerms(ch, dg.id, tk.claimedBy ?? null).catch(() => {});
        if (tk.ownerUntil) scheduleOwnerRelease(ch, dg.id);
      }
    }
  }
  // Co 5 min: kto wyszedł / wrócił (też gdy Discord nie wysłał zdarzenia wyjścia).
  setInterval(() => { for (const dg of c.guilds.cache.values()) syncInviteMembers(dg, true).catch((e) => console.error('Zaproszenia (sync):', e.message)); }, 5 * 60_000);
  const body = [...commands.values()].map((cmd) => cmd.data.toJSON());
  const rest = new REST().setToken(DISCORD_TOKEN);
  try {
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(c.user.id, GUILD_ID), { body });
      console.log(`✅ ${body.length} komend zarejestrowanych na serwerze ${GUILD_ID}`);
    } else {
      await rest.put(Routes.applicationCommands(c.user.id), { body });
      console.log(`✅ ${body.length} komend zarejestrowanych globalnie (mogą pojawić się z opóźnieniem do godziny)`);
    }
  } catch (err) {
    console.error('Rejestracja komend nie powiodła się:', err.message);
  }
  startKonkursTimer(c);
  startRozliczeniaTimer(c);
  startUrlopTimer(c);
  startLcAutoConfirmTimer(c);
  startDailyLcTimer(c);
}

function start(readContent = true) {
  if (readContent) process.on('unhandledRejection', (e) => console.error('Nieobsłużony błąd:', e?.message ?? e));
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildInvites, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildMessageReactions, GatewayIntentBits.GuildPresences,
      ...(readContent ? [GatewayIntentBits.MessageContent] : [])], // treść wiadomości — tylko do antylinka
    // Partials: reakcje na starszych wiadomościach (np. podpiętym panelu sprzed restartu).
    partials: [Partials.Message, Partials.Reaction, Partials.User],
  });
  client.on(Events.MessageReactionAdd, (r, u) => onCzyLegitReaction(r, u).catch((e) => console.error('Czy legit:', e.message)));
  client.on(Events.MessageCreate, (m) => onSpamCheck(m).catch((e) => console.error('Antyspam:', e.message)));
  if (readContent) {
    const linkCheck = (m) => onLinkCheck(m).catch((e) => console.error('Antylink:', e.message));
    client.on(Events.MessageCreate, linkCheck);
    client.on(Events.MessageUpdate, (_old, m) => linkCheck(m)); // zaproszenie dopisane przez edycję
  }
  client.once(Events.ClientReady, onReady);
  client.on(Events.Error, (e) => console.error('Discord:', e?.message ?? e)); // bez tego jeden błąd wyłącza bota
  client.on(Events.InteractionCreate, (i) => handleInteraction(i).catch((e) => console.error('Interakcja:', e?.message ?? e)));
  client.on(Events.GuildMemberAdd, (m) => onMemberAdd(m).catch(console.error));
  client.on(Events.GuildMemberRemove, (m) => onMemberRemove(m).catch(console.error));
  // Limit w nicku albo ranga realizatora zmienione ręcznie → odśwież widoczność ticketów.
  client.on(Events.PresenceUpdate, (_old, now) => { try { trackShopStatus(now?.member); } catch (e) { console.error('Status:', e.message); } });
  client.on(Events.GuildMemberUpdate, (before, after) => {
    const roleId = guild(after.guild.id).settings.sellerRoleId;
    if (!roleId) return;
    if (before.nickname !== after.nickname || before.roles.cache.has(roleId) !== after.roles.cache.has(roleId)) refreshTicketAccess(after.guild);
  });
  client.on(Events.InviteCreate, (inv) => inviteCache.get(inv.guild?.id)?.set(inv.code, { uses: inv.uses ?? 0, inviterId: inv.inviter?.id ?? null }));
  client.on(Events.InviteDelete, (inv) => {
    // Nie kasujemy od razu: jednorazowy link znika w chwili wejścia, a autor jest potrzebny w findUsedInvite.
    setTimeout(() => inviteCache.get(inv.guild?.id)?.delete(inv.code), 10_000);
  });
  client.on(Events.GuildCreate, (dg) => cacheInvites(dg).catch(() => {}));
  client.on(Events.ChannelDelete, (ch) => {
    // Ręcznie usunięty kanał ticketu = ticket zamknięty w bazie.
    const g = ch.guild ? store.get(ch.guild.id) : null;
    if (g?.tickets?.[ch.id] && !g.tickets[ch.id].status) updateGuild(ch.guild.id, (x) => Object.assign(x.tickets[ch.id], { status: 'deleted', closedAt: Date.now() }));
  });
  client.login(DISCORD_TOKEN).catch((err) => {
    if (err?.code === 4014 || /disallowed intents/i.test(String(err?.message))) {
      if (readContent) {
        console.warn('⚠️ ANTYLINK NIE DZIAŁA: włącz w Developer Portal → Bot → „Message Content Intent” i zrób restart. Reszta bota uruchamia się normalnie.');
        client.destroy().catch(() => {});
        return start(false);
      }
      console.error('❌ Włącz w Developer Portal → Bot: „Server Members Intent” i „Presence Intent” (drop sprawdza status). Bez tego bot się nie uruchomi.');
    } else console.error('❌ Logowanie nie powiodło się:', err.message);
    process.exit(1);
  });
}


// ═══ SPRAWDZENIE OFFLINE (node index.js --check) ═══════════════════════

function selfTest() {
  const assert = (cond, msg) => { if (!cond) { console.error(`❌ ${msg}`); process.exit(1); } };
  const now = Date.now();
  const g = defaultGuild();
  const old = now - 400 * DAY_MS;
  const young = now - 5 * DAY_MS;

  applyJoin(g, 'a', { inviterId: 'X' }, old, now);
  assert(inviteTotal(g.invites.X) === 1, 'stare konto liczy się');
  applyJoin(g, 'b', { inviterId: 'X' }, young, now);
  assert(inviteTotal(g.invites.X) === 1 && g.invites.X.fake === 1, 'konto 5 dni nie liczy się');
  applyJoin(g, 'c', { inviterId: 'X' }, now - 29 * DAY_MS, now);
  assert(inviteTotal(g.invites.X) === 1, 'konto 29 dni nie liczy się');
  applyJoin(g, 'd', { inviterId: 'X' }, now - 31 * DAY_MS, now);
  assert(inviteTotal(g.invites.X) === 2, 'konto 31 dni liczy się');
  applyLeave(g, 'a');
  assert(inviteTotal(g.invites.X) === 1, 'wyjście odejmuje');
  applyLeave(g, 'a');
  assert(inviteTotal(g.invites.X) === 1, 'podwójne wyjście nie odejmuje drugi raz');
  applyLeave(g, 'b');
  assert(inviteTotal(g.invites.X) === 1 && g.invites.X.left === 1, 'wyjście za młodego konta nic nie zmienia');
  applyJoin(g, 'a', { inviterId: 'X' }, old, now);
  assert(inviteTotal(g.invites.X) === 2 && g.invites.X.regular === 2 && g.invites.X.left === 0, 'powrót nie nabija licznika');
  for (let n = 0; n < 5; n++) { applyLeave(g, 'd'); applyJoin(g, 'd', { inviterId: 'X' }, old, now); }
  assert(inviteTotal(g.invites.X) === 2, 'wychodzenie i wchodzenie w kółko nie nabija licznika');
  applyJoin(g, 'a', { inviterId: 'Y' }, old, now);
  assert(inviteTotal(g.invites.X) === 1 && inviteTotal(g.invites.Y) === 1, 'powrót z innego linku przenosi zaproszenie');
  applyJoin(g, 'self', { inviterId: 'self' }, old, now);
  assert(!g.invites.self, 'własny link się nie liczy');
  g.settings.minAccountDays = 0;
  applyJoin(g, 'e', { inviterId: 'Z' }, now - DAY_MS, now);
  assert(inviteTotal(g.invites.Z) === 1, 'min-wiek 0 = liczy się każde konto');
  g.settings.minAccountDays = 30;
  {
    const h = defaultGuild();
    applyJoin(h, 'p1', { inviterId: 'R' }, old, now - 1000); applyJoin(h, 'p2', { inviterId: 'R' }, old, now - 500); applyLeave(h, 'p1');
    assert(inviteTotal(h.invites.R) === 1 && invitedBy(h, 'R', Infinity).length === 2, 'ranking = /sprawdz (1 liczy się, 2 na liście)');
    h.invites.R.bonus = 3; recountInvites(h);
    assert(inviteTotal(h.invites.R) === 4, 'bonus zostaje po przeliczeniu');
    h.invites.R = { ...emptyInvites(), resetAt: now }; recountInvites(h);
    assert(inviteTotal(h.invites.R) === 0 && invitedBy(h, 'R', Infinity).length === 0, 'reset: stare wejścia się nie liczą');
  }
  applyJoin(g, 'm', { inviterId: 'Q', multi: 'test' }, old, now);
  assert(inviteTotal(g.invites.Q) === 0 && g.invites.Q.fake === 1, 'multikonto się nie liczy');
  const inv = { id: '1', username: 'kacperpvp', globalName: 'Kacper', avatar: 'abc' };
  assert(!detectMulti({ id: '2', username: 'kacperpvp2', globalName: 'Kacper', avatar: null }, inv), 'multi: podobny nick się liczy');
  assert(detectMulti({ id: '2', username: 'xyz', globalName: null, avatar: 'abc' }, inv), 'multi: ten sam awatar');
  assert(!detectMulti({ id: '2', username: 'zuzia_mc', globalName: 'Zuzia', avatar: 'def' }, inv), 'multi: obca osoba się liczy');
  assert(detectMulti({ id: '2', username: 'zuzia_mc', globalName: null, avatar: null }, inv, 4), 'multi: 5 wejść w 10 min');

  // Konkurs: zakończony panel nadal pokazuje wymagania, liczbę zwycięzców i organizatora.
  const konkurs = { prize: '2x 10zł', liczba: 2, wymagania: 'status .gg/watershop', endsAt: now + 3_600_000, participants: ['1', '2', '3'], winners: [], by: '9', channelId: 'k', ended: false };
  const konkursEnd = { ...konkurs, ended: true, endedAt: now, winners: drawWinners(konkurs.participants, 2) };
  assert(konkursEnd.winners.length === 2 && new Set(konkursEnd.winners).size === 2, 'losowanie 2 różnych zwycięzców');
  const endText = JSON.stringify(konkursView(konkursEnd, g).toJSON());
  for (const want of ['Wymagania:** status .gg/watershop', 'Zwycięzców:** `2`', 'Organizator:** <@9>', 'Zwycięzcy:**', 'Zakończony:**', 'Konkurs Zakończony']) {
    assert(endText.includes(want), `zakończony konkurs pokazuje: ${want}`);
  }
  const re = drawWinners(['1', '2', '3'], 1, ['1', '2']);
  assert(re[0] === '3', 'reroll losuje najpierw spośród tych, którzy nie wygrali');
  assert(parseDuration('1d12h') === 36 * 3_600_000 && parseDuration('30') === 1_800_000, 'parsowanie czasu');

  // Czy legit: rozpoznawanie emotek Water Shop™, przerwa 3 dni, linki do wiadomości.
  assert(isTakEmoji({ id: '1436422962680168622', name: 'watershopCHECKMARK' }) && isTakEmoji({ name: '✅' }) && !isTakEmoji({ id: '1479587846221463754', name: 'watershopNIE' }), 'reakcja TAK');
  assert(isNieEmoji({ id: '1479587846221463754', name: 'watershopNIE' }) && isNieEmoji({ name: '❌' }) && !isNieEmoji({ name: 'watershopCHECKMARK' }) && !isNieEmoji({ name: 'mnie' }), 'reakcja NIE');
  assert(CZY_LEGIT_TIMEOUT === 259_200_000, 'przerwa = 3 dni');
  const cz = JSON.stringify(czyLegitView(g).toJSON());
  assert(cz.includes('🌊 ・ Water Shop™ × Czy Jesteśmy Legit') && cz.includes(emojis.tak) && cz.includes(emojis.nie) && cz.includes('przerwą na 3 dni') && cz.includes('© '), 'panel Czy legit jak na screenie');
  const pr = parseMessageRef('https://discord.com/channels/1/22/333', 'x');
  assert(pr.channelId === '22' && pr.messageId === '333' && parseMessageRef('123456789012345678', 'c').channelId === 'c' && !parseMessageRef('abc', 'c'), 'link / ID wiadomości');

  // Cenniki i kalkulator (stawki ze screenów: Anarchia Lifesteal 10500 / 11000, Minestar SkyPvP 3.5 / 4 odłamki).
  assert(parseAmount('16k') === 16000 && parseAmount('10 500') === 10500 && parseAmount('3,5') === 3.5 && parseAmount('1.5m') === 1_500_000 && parseAmount('200 K') === 200_000 && parseAmount('10.500') === 10500 && parseAmount('20 zł') === 20, 'parsowanie kwot');
  assert(parseAmount('abc') === null && parseAmount('0') === null && parseAmount('-5') === null, 'złe kwoty odrzucone');
  const ls = { key: 'anarchia-lifesteal', name: 'Anarchia Lifesteal', rate: 10500, rate50: 11000, unit: null };
  ls.emoji = '<:gg:1478121224277197005>';
  const sky = { key: 'minestar-skypvp', name: 'Minestar SkyPvP', rate: 3.5, rate50: 4, unit: 'odłamki' };
  g.cenniki = { [ls.key]: ls, [sky.key]: sky };
  assert(cennikKey('Minestar Łódź SkyPvP!') === 'minestar-lodz-skypvp', 'klucz cennika');
  assert(receiveFor(ls, 20).amount === 210_000 && !receiveFor(ls, 20).plus50, '20 PLN = 210k (zwykła stawka)');
  assert(receiveFor(ls, 50).amount === 550_000 && receiveFor(ls, 50).plus50, '50 PLN = 550k (stawka 50+)');
  assert(payFor(ls, 210_000).pln === 20, '210k kosztuje 20 PLN');
  assert(payFor(ls, 500_000).pln === 47.62, '500k: 47.62 PLN po zwykłej stawce (taniej niż 50 PLN)');
  assert(payFor(ls, 530_000).pln === 50 && payFor(ls, 530_000).plus50, '530k: wystarczy 50 PLN ze stawką 50+ (zamiast 50.48)');
  assert(payFor(ls, 1_100_000).pln === 100, '1.1m = 100 PLN po stawce 50+');
  assert(payFor(sky, 200).pln === 50 && payFor(sky, 7).pln === 2, 'odłamki: 200 = 50 PLN, 7 = 2 PLN');
  assert(payFor({ rate: 1000, rate50: null }, 100_000).pln === 100, 'bez stawki 50+ liczy zwykłą');
  assert(fmtGame(210000, null) === '210 000 (210k)' && fmtGame(4, 'odłamki') === '4 odłamki', 'format wyniku');
  const cv = JSON.stringify(cennikView(ls, g).toJSON());
  assert(cv.includes('Cennik Anarchia Lifesteal') && cv.includes('`10.5k`') && cv.includes('`11k`') && JSON.stringify(cennikView({ ...ls, rateText: '10500', rate50Text: '11000' }, g).toJSON()).includes('`10500`') && cv.includes('cennik anarchia lifesteal') && !cv.includes('calc:quick') && !cv.includes('cennik:edit') && cv.includes('+4,8% więcej') && !cv.includes('Ile dostaniesz'), 'panel cennika');
  const rv = JSON.stringify(calcResultView(g, ls, 'receive', 20).toJSON());
  assert(rv.includes('210 000 (210k)') && rv.includes('550 000 (550k)'), 'wynik kalkulatora z podpowiedzią 50+');

  const tk = { number: 12, userId: '5', tryb: 'Anarchia Lifesteal', unit: null, pln: 15, waluta: 157500, plus50: false, metoda: 'KOD BLIK', claimedBy: null, status: null, wantText: '157 500 (157.5k)' };
  const lcx = { number: 2892, sellerId: '7', clientId: '5', pln: 15, walutaText: '157.5k', tryb: 'Anarchia Lifesteal', metoda: 'KOD BLIK', at: now };

  // Panele: walidacja w discord.js i limit 4000 znaków.
  const fakeGuild = { id: '1', memberCount: 123, vanityURLCode: null };
  const fakeUser = { id: 'b', username: 'tester', tag: 'tester', createdTimestamp: young, toString: () => '<@b>' };
  const member = { id: 'b', user: fakeUser, guild: fakeGuild, toString: () => '<@b>' };
  const buildViews = () => [
    welcomeView(member, g), inviteJoinView(member, g, { inviterId: 'X' }), invitedListView(member.user ?? member, g), inviteJoinView(member, g, { inviterId: 'X' }, ['domyślny awatar', 'młode konto']),
    konkursView(konkurs, g), konkursView(konkursEnd, g), konkursParticipantsView(konkursEnd, g), czyLegitView(g), czyLegitDmView(g, now + CZY_LEGIT_TIMEOUT),
    ticketPanelView(g), ticketCardView(tk, g), ticketCardView({ ...tk, claimedBy: '7' }, g), ticketCardView({ ...tk, status: 'done' }, g), ticketCardView({ type: 'sprzedaz', number: 3, userId: '5', co: '1M', tryb: 'Donut SMP', metoda: 'BLIK' }, g), ticketCardView({ type: 'nagroda', number: 4, userId: '5', zaCo: 'za 10 zaproszeń' }, g), ticketSettingsView(g), claimView(g, '7', '5', 'https://cdn.discordapp.com/embed/avatars/0.png', 200), claimView(g, '7', '5', null, null), pscInfoView(g), koloView(g), koloPrizesView(g), koloInvitesView(g, koloStats(g, '1')), dropView(g), nagrodyView({ ...g, cenniki: startCenniki() }), regulaminSprzedawcowView(), adminCennikView({ ...g, cenniki: startCenniki(), skup: { oferty: [{ serwer: 'Anarchia Lifesteal', co: '100 000$', cena: '6 zł' }] } }), procentyView(g), bonusyView(g), zarobkiView(g, Array.from({ length: 25 }, (_, n) => ({ id: String(n + 1), obrot: n, count: n % 2, amount: n ? 10 : 0 })), 1), urlopPanelView(g), memberCardView('Urlop', null, [['Dni', '`3`']]), settlementView({ id: 'r', guildId: '1', sellerId: '7', amount: 12.5, obrot: 250, count: 5, address: 'ltc1qxyz', ltc: 0.035, ltcPrice: 357, at: 1 }, g), paymentLogView({ id: 'r', guildId: '1', sellerId: '7', amount: 12.5, ltc: 0.035, txid: 'a'.repeat(64), chainNote: 'czeka', sentAt: 1 }, g), rozliczeniaListView({ ...g, rozliczenia: { r: { sellerId: '7', amount: 12.5, status: 'sent' } } }, { id: 'b', guildId: '1', ids: ['r'], at: 1 }), memberCardView('Warn Wystawiony', null, [['Warny', '`3/3`']], 'rangi zabrane'), skupView(g), metodyView(g), notifyDmView(g, { url: 'https://discord.com/channels/1/2' }), ticketCardView({ type: 'pomoc', number: 5, userId: '5', opis: 'pytanie' }, g), lcCardView(lcx, g, 'https://cdn.discordapp.com/icons/1/a.png')[0], lcCardView(lcx, g, null)[0], dailyLcView('2026-12-18', { count: 8, amount: 481 }, 'https://cdn.discordapp.com/icons/1/a.png'),
    cennikView(ls, g), cennikView(sky, g), cennikListView(g), kalkulatorView(g), regulaminView(g), weryfikacjaView(g), weryfikacjaView(g, VERIFY_LINKS['1389316452305211444']), ...REGULAMIN.map((x) => regulaminSectionView(g, x)), calcResultView(g, ls, 'receive', 20), calcResultView(g, ls, 'receive', 60), calcResultView(g, sky, 'send', 200), calcResultView(g, ls, 'send', 500_000),
    invitesView(fakeUser, g), invitesRanking(g), settingsView(g), ok('test'), fail('test'),
  ];
  const views = buildViews();
  for (const v of views) {
    const json = v.toJSON();
    const chars = JSON.stringify(json).match(/"content":"((?:[^"\\]|\\.)*)"/g)?.join('').length ?? 0;
    assert(chars <= 4000, `panel w limicie 4000 znaków (${chars})`);
  }
  for (const cmd of commands.values()) cmd.data.toJSON();
  // Własne emotki (emotki/): wszystkie panele i okienka muszą się dalej budować.
  for (const k of Object.keys(E)) E[k] = `<:watershop${k}:1478121224277197005>`;
  const custom = buildViews().map((v) => JSON.stringify(v.toJSON())).join('');
  for (const ty of Object.keys(TICKET_TYPES)) ticketOpenModal(g, ty).toJSON();
  const tkCard = JSON.stringify(ticketCardView(tk, g).toJSON()) + JSON.stringify(ticketPanelView(g).toJSON()) + JSON.stringify(ticketOpenModal(g, 'zakup').toJSON());
  assert(tkCard.includes('"name":"watershopCLOSE"') && tkCard.includes('"name":"watershopLOCK"') && tkCard.includes('"name":"watershopSETTINGS"') && tkCard.includes('"name":"watershopZAKUP"') && tkCard.includes('"name":"watershopBLIK"') && custom.includes('<:watershopTOP1:') === custom.includes('<:watershopTOP1:'), 'własne emotki w ticketach');
  assert(custom.includes('watershopSELLER') && custom.includes('watershopCOUNT') && custom.includes('watershopJOIN') && custom.includes('watershopYES'), 'własne emotki w LC / konkursach / komunikatach');
  Object.assign(E, EMOJI_DEFAULTS);
  quickCalcModal(ls, 'send').toJSON(); for (const ty of Object.keys(TICKET_TYPES)) ticketOpenModal(g, ty).toJSON(); failModal(true).toJSON(); failModal().toJSON();
  assert(zakupRange(10) === '0-49' && zakupRange(49) === '0-49' && zakupRange(50) === '50-99' && zakupRange(150) === '100-199' && zakupRange(200) === '200-500' && zakupRange(500) === '200-500' && zakupRange(501) === '500+', 'przedziały kategorii zakupów');
  { const ug = { urlopy: {}, urlopyHist: { u: [{ from: Date.UTC(2026, 11, 7, 10), dni: 3 }] } };
    assert(isWarsawMonday(Date.UTC(2026, 11, 21, 10)) && !isWarsawMonday(Date.UTC(2026, 11, 22, 10)) && urlopBlock(ug, 'u', Date.UTC(2026, 11, 21, 10))?.includes('W tym miesiącu') && urlopBlock(ug, 'u', Date.UTC(2027, 0, 4, 10)) === null && urlopBlock(ug, 'x', Date.UTC(2026, 11, 22, 10))?.includes('poniedziałki'), 'urlop: raz w miesiącu, tylko poniedziałek'); }
  { const bg = { tickets: { a: { userId: 'k', status: 'done', pln: 600 }, b: { userId: 'k', status: 'done', pln: 500 }, c: { userId: 'k', status: 'failed', pln: 999 } } };
    const ls = startCenniki()['anarchia-lifesteal'];
    const w = withBonus(bg, 'k', ls, 0, 10, { amount: 105000 });
    assert(clientSpent(bg, 'k') === 1100 && bonusTier(1100).name === '1000+' && bonusTier(249) === null && bonusTier(250).name === '250+' && bonusTier(5000).name === '5000+' && w.bonus === 1250 && w.waluta === 106250 && withBonus(bg, 'k', startCenniki()['anarchia-boxpvp'], 0, 10, { amount: 90000 }).bonus === 0, 'bonusy za wydatki'); }
  assert(shortTryb('Anarchia Lifesteal') === 'anarchia-lf' && shortTryb('Minestar Skypvp') === 'minestar-sky' && shortTryb('Anarchia Boxpvp') === 'anarchia-box', 'krótkie nazwy kanałów');
  assert(counterName('⭐・legit·check➔2894→2895', 2896, '→') === '⭐・legit·check➔2896' && counterName('⭐・legit·check➔2894', 2895, '→') === '⭐・legit·check➔2895' && counterName('dzienne-lc•4•5', 6, '•') === 'dzienne-lc•6', 'licznik: zachowana strzałka, naprawa sklejonych');
  assert(counterName('⭐・legit·check→2891', 2892, '→') === '⭐・legit·check→2892' && counterName('📅・dzienne-lc•2', 3, '•') === '📅・dzienne-lc•3' && counterName('dzienne-lc', 1, '•') === 'dzienne-lc•1', 'liczniki w nazwach kanałów');
  assert(counterName('📅・dzienne·lc➔12', 13, '•') === '📅・dzienne·lc➔13', 'dzienne LC: strzałka zostaje');
  const lcj = JSON.stringify(lcCardView(lcx, g, 'https://cdn.discordapp.com/icons/1/a.png').map((x) => x.toJSON()));
  assert(lcj.includes('Legit Check #2892') && lcj.includes('Sprzedawca') && lcj.includes('15.00 PLN') && lcj.includes('ANARCHIA LIFESTEAL') && lcj.includes('KOD BLIK') && lcj.includes('Zakup został potwierdzony') && lcj.includes('"type":11') && !lcj.includes('Klient') && !lcj.includes('Kupiona waluta'), 'karta LC jak na screenie (z miniaturką)');
  { const pj = JSON.stringify(lcCardView({ ...lcx, confirmed: false, ticketId: '55' }, g, null).map((x) => x.toJSON())); assert(pj.includes('lc:confirm:55') && pj.includes('Potwierdź zakup') && !pj.includes('"disabled":true'), 'LC przed potwierdzeniem: aktywny przycisk dla klienta'); }
  const dj = JSON.stringify(dailyLcView('2026-12-18', { count: 8, amount: 481 }, null).toJSON());
  assert(dj.includes('`8`') && dj.includes('`481 PLN`') && dj.includes('Dziękujemy za zaufanie') && dj.includes('18 grudnia 2026') && prevDay('2026-01-01') === '2025-12-31' && prevDay('2026-03-01') === '2026-02-28', 'dzienne LC');
  assert(fmtGame(receiveFor(ls, 15).amount, null) === tk.wantText, 'ticket liczy walutę z cennika');
  assert(feeFor(methodOf('blik'), 150) === 0 && feeFor(methodOf('kodblik'), 150) === 15 && feeFor(methodOf('kodblik'), 20) === 3 && feeFor(methodOf('mypsc'), 20) === 10 && feeFor(methodOf('mypsc'), 5) === 5, 'prowizje metod (z minimum)');
  const tp = JSON.stringify(ticketPanelView(g).toJSON());
  assert(tp.includes('❌ | Nic jeszcze nie wybrałeś!') && tp.includes('× ZAKUP') && tp.includes('× SPRZEDAZ') && tp.includes('× ODBIÓR NAGRODY') && tp.includes('× PROBLEM/PYTANIE') && tp.includes('Kliknij, aby uzyskać pomoc.'), 'panel ticketów jak na screenie');
  const sm = JSON.stringify(ticketOpenModal(g, 'sprzedaz').toJSON());
  assert(sm.includes('Co chcesz sprzedać?') && sm.includes('Przykład: 1M') && sm.includes('Na jakim serwerze?') && sm.includes('Czym chcesz otrzymać pieniądze?') && sm.includes('"label":"KOD BLIK"') && !sm.includes('prowizji'), 'sprzedaż: serwer i metoda z listy, bez prowizji');
  assert(JSON.stringify(ticketOpenModal(g, 'nagroda').toJSON()).includes('Za co chcesz odebrać nagrode?') && JSON.stringify(ticketOpenModal(g, 'pomoc').toJSON()).includes('W jakiej sprawie robisz ticketa?'), 'nagroda / pomoc jak na screenach');
  const card = (x) => JSON.stringify(ticketCardView(x, g).toJSON());
  assert(LTC_ADDRESS.test('ltc1qg82tcsjdv6k3jjgk0ckcfnkhxyp4p5pfuaz0n3') && LTC_ADDRESS.test(cleanLtcAddress('litecoin:LZ8zjc4Eq1L3Cd6yfnrM1Tuj7G4Lv3dQ5S?amount=1')) && !LTC_ADDRESS.test('bc1qxyz'), 'adres LTC');
  assert(/[0-9a-f]{64}/i.exec(`https://litecoinspace.org/tx/${'ab'.repeat(32)}`)?.[0] === 'ab'.repeat(32), 'TXID z linku');
  { const pg = { procenty: {}, cenniki: startCenniki(), tickets: {
      a: { status: 'done', sellerId: '7', pln: 100, dlaSklepu: 5 }, b: { status: 'done', sellerId: '7', pln: 50, dlaSklepu: 10 }, c: { status: 'done', sellerId: '7', pln: 30, dlaSklepu: 3, rozlId: 'x' }, d: { status: 'failed', sellerId: '7', pln: 99 } } };
    assert(procentFor(pg, { cennikKey: 'anarchia-lifesteal', tryb: 'Anarchia Lifesteal' }) === 5 && procentFor(pg, { cennikKey: 'anarchia-boxpvp' }) === 20 && procentFor(pg, { cennikKey: 'minestar-skypvp' }) === 5 && procentFor(pg, { cennikKey: 'donut-smp' }) === 30 && procentFor(pg, { cennikKey: 'pyk-mc' }) === 20 && procentFor(pg, { cennikKey: null, tryb: 'Inne' }) === 30 && procentFor(pg, { cennikKey: 'strychamc-lifesteal' }) === null, 'procenty po serwerach z listy');
    const u = unsettledOf(pg, '7'); assert(u.count === 2 && u.amount === 15 && u.obrot === 150, 'do oddania: tylko zrealizowane, nierozliczone');
    const pv = JSON.stringify(procentyView(pg).toJSON()); assert(pv.includes('**× Anarchia Boxpvp** `20%`') && pv.includes('**× Pyk MC** `20%`') && pv.includes('**× Inne** `30%`') && pv.includes('**× Strychamc Lifesteal** `nie ustawiono`') && pv.includes('proc:edit') && procentyOf(pg).length === 8, 'panel procentów = serwery z listy'); }
  const av = JSON.stringify(adminCennikView({ ...g, cenniki: startCenniki(), skup: { oferty: [{ serwer: 'Anarchia Lifesteal', co: '100 000$', cena: '6 zł' }] } }).toJSON());
  assert(av.includes('Cennik serwerów') && av.includes('**Anarchia Lifesteal** — od 0 zł: `10500` | od 50 zł: `11000` (za 1 zł)') && av.includes('skup: `6 zł` za `100 000$`') && av.includes('**KOD BLIK** — `10%`, min. `3 zł`') && av.includes('**BLIK** — `0%`') && av.includes('adm:cenniki') && av.includes('adm:prowizje'), 'panel cenników dla administracji');
  { const kb = methodOf('kodblik'); const before = { fee: kb.fee, min: kb.min }; applyProwizje({ prowizje: { kodblik: { fee: 12, min: 4 } } }); assert(feeFor(kb, 100) === 12 && feeFor(kb, 20) === 4, 'zmiana prowizji działa w ticketach'); Object.assign(kb, before); }
  const kg = { kolo: { used: { A: 1 } }, joins: {
    j1: { inviterId: 'A', left: false, at: 200 * DAY_MS, accountAt: 10 * DAY_MS }, j2: { inviterId: 'A', left: false, at: 200 * DAY_MS, accountAt: 100 * DAY_MS },
    j3: { inviterId: 'A', left: false, at: 200 * DAY_MS, accountAt: 150 * DAY_MS }, j4: { inviterId: 'A', left: true, at: 200 * DAY_MS, accountAt: 0 },
    j5: { inviterId: 'A', left: false, at: 200 * DAY_MS, accountAt: 0 }, j6: { inviterId: 'A', left: false, at: 200 * DAY_MS, accountAt: 1 } } };
  const ks = koloStats(kg, 'A');
  assert(ks.valid === 4 && ks.used === 1 && ks.available === 1 && koloStats({ joins: {}, kolo: { used: {} } }, 'B').missing === 2, 'koło: tylko konta 90+ dni, na serwerze, 2 zaproszenia = 1 obrót');
  assert(pickPrize(KOLO_PRIZES, 0).name === '25.000$' && pickPrize(KOLO_PRIZES, 0.76).name === '50.000$' && pickPrize(KOLO_PRIZES, 0.995).group === 'eve' && pickPrize(DROP_PRIZES, 0.5) === null && pickPrize(DROP_PRIZES, 0.01).name === '5 zł', 'losowanie nagród');
  assert(Math.abs(KOLO_PRIZES.reduce((a, p) => a + p.chance, 0) - 100) < 1e-9 && DROP_PRIZES.reduce((a, p) => a + p.chance, 0) === 22, 'szanse: koło 100%, drop 22%');
  assert(DROP_STATUS_RE.test('sklep .gg/watershop') && DROP_STATUS_RE.test('discord.gg/WaterShop') && !DROP_STATUS_RE.test('gg/watershopx'), 'status drop');
  const nv = JSON.stringify(nagrodyView({ ...g, cenniki: startCenniki() }).toJSON());
  assert(nv.includes('ANARCHIA LIFESTEAL') && nv.includes('5 zaproszeń - 130k') && nv.includes('10 zaproszeń - 300k') && nv.includes('2 lb + 32 odł') && nv.includes('<:gg:1540157490115776652>') && nv.includes('Minestar_Logo'), 'nagrody za zaproszenia');
  const ss = JSON.stringify(ticketOpenModal({ ...g, cenniki: startCenniki() }, 'zakup').toJSON());
  assert(ss.includes('"label":"INNE","value":"inne"') && ss.includes('"name":"gg"') && ss.includes('Minestar_Logo_V2_ac79ccf6d3') && /"label":"STRYCHAMC LIFESTEAL","value":"strychamc-lifesteal","emoji"/.test(ss) && ss.includes('"name":"pyk"') && ss.includes('"name":"DONUT"') && !/"label":"INNE","value":"inne","emoji"/.test(ss), 'lista serwerów: emotki wszystkich serwerów, INNE bez emotki');
  assert(card({ ...tk, tryb: 'Rapy', inne: true, waluta: null, unit: null }).includes('Klient otrzyma: `Do ustalenia`') && card({ ...tk, tryb: 'Rapy', inne: true, waluta: null }).includes('Serwer: `Rapy`') && ss.includes('inne_srv'), 'zakup INNE: wpisany serwer, do ustalenia');
  { const pg2 = { procenty: {}, cenniki: startCenniki() }; assert(procentFor(pg2, { inne: true, tryb: 'Rapy' }) === 25 && procentFor(pg2, { inne: true, tryb: 'Tron' }) === 30, 'procent INNE: Rapy 25%, reszta 30%'); }
  const sc = startCenniki();
  assert(Object.keys(sc).length === 7 && receiveFor(sc['anarchia-lifesteal'], 30).amount === 315000 && receiveFor(sc['anarchia-lifesteal'], 50).amount === 550000 && receiveFor(sc['minestar-skypvp'], 30).amount === 105 && receiveFor(sc['anarchia-boxpvp'], 50).amount === 475000 && receiveFor(sc['strychamc-lifesteal'], 60).amount === 690000 && receiveFor(sc['donut-smp'], 2).amount === 20000000 && sc['pyk-mc'] && defaultGuild().skup.oferty.length === 3, 'cenniki ze screena administracji');
  const tlv = JSON.stringify(ticketLogView({ type: 'zakup', userId: '5', pln: 30, status: 'done', lcNumber: 2892, claimedBy: '7' }, { channelName: '〢🛒・zakup-minestar-sky', ownerName: 'ziemniak213', closerName: 'cazbl', fileName: 'transkrypcja-1.html' }, g).toJSON());
  assert(tlv.includes('TRANSKRYPCJA TICKETA') && tlv.includes('**Kanał:** `〢🛒・zakup-minestar-sky`') && tlv.includes('**Właściciel:** `ziemniak213`') && tlv.includes('**Zamknięty przez:** `cazbl`') && tlv.includes('**Kategoria:** `zakup`') && tlv.includes('**Kwota:** `30 PLN`') && tlv.includes('Zrealizowany — potwierdzony w legit checku #2892') && tlv.includes('attachment://transkrypcja-1.html'), 'log ticketu jak wzór');
  assert(JSON.stringify(ticketLogView({ type: 'pomoc', userId: '5', status: 'closed', reason: 'rozwiązane' }, { channelName: 'x' }, g).toJSON()).includes('Zamknięty — rozwiązane') && mdToHtml('**a** `b`', { user: (x) => x, role: (x) => x, channel: (x) => x }).includes('<b>a</b>'), 'log pomocy + HTML');
  const skg = { ...g, panels: { tickety: { channelId: '9', url: 'https://discord.com/channels/1/9/10' }, metody: { channelId: '8', url: 'https://discord.com/channels/1/8/11' } }, skup: { min: 20, procent: '40-70%', oferty: [{ serwer: 'Anarchia Lifesteal', co: '100k', cena: '5.5 - 6 zł' }, { serwer: 'Anarchia Lifesteal', co: 'Item o wartości 100k', cena: '4 - 5 zł' }] } };
  const skv = JSON.stringify(skupView(skg).toJSON());
  assert(skv.includes('ANARCHIA LIFESTEAL') && skv.includes('5.5 - 6 zł') && skv.includes('min. `20 zł`') && skv.includes('discord.com/channels/1/9/10') && skv.includes('discord.com/channels/1/8/11') && skv.includes('Stwórz ticket'), 'panel Sprzedaj itemy z linkami');
  assert(!JSON.stringify(skupView({ ...g, panels: {} }).toJSON()).includes('"style":5'), 'bez wysłanych paneli — bez przycisków-linków');
  const cg = { settings: { ticketCategoryId: 'D', ticketCategories: { zakup: 'Z', oczekujace: 'O' } } };
  assert(typeCategory(cg, 'zakup') === 'Z' && typeCategory(cg, 'pomoc') === 'D' && typeCategory({ settings: {} }, 'zakup') === null, 'kategorie ticketów per typ');
  const sg = { tickets: { a: { status: 'done', sellerId: '7', pln: 100 }, b: { status: 'done', sellerId: '7', pln: 132 }, c: { status: 'failed', sellerId: '7', pln: 50 }, d: { status: 'done', sellerId: '8', pln: 10 } } };
  assert(sellerStats(sg, '7').count === 2 && sellerStats(sg, '7').sum === 232, 'statystyki realizatora (tylko zrealizowane)');
  const clv = JSON.stringify(claimView(sg, '7', '5', 'https://cdn.discordapp.com/embed/avatars/0.png', 0).toJSON());
  assert(clv.includes('Ticket został przejęty przez <@7>') && clv.includes('`2`') && clv.includes('`232 PLN`') && !clv.includes('Limit') && clv.includes('avatars/0.png'), 'karta Ticket Przejęty');
  const pv = JSON.stringify(pscInfoView(g).toJSON());
  assert(pv.includes('dopiero po przejęciu ticketa!') && pv.includes('NIGDY NIE PISZEMY DO CIEBIE NA PV') && PSC_METHODS.has('psc') && !PSC_METHODS.has('blik'), 'panel PSC');
  const zc = card({ ...tk, nick: 'oporowieckusio', pln: 5, tryb: 'Minestar Skypvp', metoda: 'blik', waluta: 17, unit: '$' });
  assert(zc.includes('Informacje o kliencie') && zc.includes('Ping: <@5>**') && zc.includes('Nick: `oporowieckusio`**') && zc.includes('Za ile?: `5`**') && zc.includes('Klient otrzyma: `17$`**') && zc.includes('tk:close') && zc.includes('tk:claim') && zc.includes('tk:settings'), 'karta zakupu: ❌ 🔒 ⚙️');
  const pc = card({ type: 'pomoc', number: 5, userId: '5', opis: 'x' });
  assert(pc.includes('tk:close') && pc.includes('tk:settings') && !pc.includes('tk:claim'), 'pomoc: tylko ❌ i ⚙️');
  assert(limitOf({ id: 'a', nickname: '[ LIMIT 200 ] emerald_macias' }, g) === 200 && limitOf({ id: 'b', nickname: '[LIMIT 300] x' }, g) === 300 && limitOf({ id: 'c', nickname: '[ NO LIMIT ] 481248__' }, g) === 0 && limitOf({ id: 'd', nickname: 'zwykly' }, g) === null, 'limit z nicku');
  g.limits = { e: 50 };
  assert(limitOf({ id: 'e', nickname: '[ LIMIT 999 ] x' }, g) === 50, 'limit z bazy ma pierwszeństwo');
  assert(withinLimit(200, 200) && !withinLimit(200, 201) && withinLimit(0, 99999) && withinLimit(null, 5000), 'limit: do kwoty włącznie, 0 / brak = bez limitu');
  assert(limitTag(200) === '[ LIMIT 200 ]' && limitTag(0) === '[ NO LIMIT ]' && stripLimit('[ LIMIT 200 ] emerald_macias') === 'emerald_macias', 'tag limitu w nicku');
  const kb = { ...tk, nick: 'itzz_janio_19', pln: 30, tryb: 'Anarchia LF', metoda: 'KOD BLIK', metodaKey: 'kodblik', fee: 3, waluta: 310500, unit: '$' };
  const kc = JSON.stringify(ticketCardView(kb, g).toJSON());
  assert(kc.includes('## * ') && kc.includes('Informacje o kliencie:') && kc.includes('Za ile?: `30`**') && kc.includes('Prowizja: `3 PLN (10%)`**') && kc.includes('Klient otrzyma: `310 500$`**'), 'karta w formacie użytkownika, z prowizją');
  assert(!JSON.stringify(ticketCardView({ ...kb, fee: 0, metoda: 'BLIK' }, g).toJSON()).includes('Prowizja'), 'BLIK bez prowizji — bez wiersza');
  const q = quoteZakup(ls, methodOf('kodblik'), 30);
  assert(q.fee === 3 && q.r.amount === 283_500, 'zakup 30 PLN kodem BLIK: prowizja 3 PLN, 27 PLN × 10500');
  { const q50 = quoteZakup({ rate: 10000, rate50: 10500 }, { fee: 15, min: 3 }, 50); assert(q50.fee === 7.5 && q50.r.amount === 446250 && q50.r.plus50, 'zakup 50 zł z prowizją 15% = 446 250 (stawka 50+)'); }
  const q2 = quoteZakup(ls, methodOf('mypsc'), 60);
  assert(q2.fee === 15 && q2.r.amount === 495_000 && q2.r.plus50, 'stawka 50+ od kwoty przed prowizją');
  const om = JSON.stringify(ticketOpenModal(g, 'zakup').toJSON());
  assert(om.includes('Tworzenie ticketa') && om.includes('Za ile?') && om.includes('Przykład: 150') && om.includes('Na jakim serwerze?') && om.includes('Czym płacisz?') && om.includes('KOD BLIK - 10% prowizji (min. 3 PLN)') && om.includes('ANARCHIA LIFESTEAL'), 'okienko zakupu jak na screenie');
  const owner = (id, roles = []) => ({ id, guild: { ownerId: 'O' }, roles: { cache: new Set(roles) } });
  g.settings.ownerRoleIds = ['R'];
  assert(isOwner(owner('O'), g) && isOwner(owner('x', ['R']), g) && !isOwner(owner('x', ['admin']), g), 'cenniki zmieniają tylko ownerzy');
  const regAll = REGULAMIN.map((x) => JSON.stringify(regulaminSectionView(g, x).toJSON())).join('');
  assert(!/MCBAZAR/.test(regAll) && regAll.includes('marce Water Shop™') && regAll.includes('300 PLN') && regAll.includes('[F&F]'), 'regulamin: treść, marka Water Shop™');
  {
    const at = now - 3_600_000; const A = 'ltc1qxyz';
    const r1 = { id: '1', address: A, at, amount: 5, ltc: 0.014007, ltcUnique: true, status: 'pending' };
    const r2 = { ...r1, id: '2', ltc: 0.014055 };
    const rg = { rozliczenia: { 1: r1, 2: r2 } };
    const tx = (sat, o = {}) => ({ found: true, sat, ltc: sat / 1e8, confirmed: true, time: now, ...o });
    const v = (r, res, covers = true) => judgeLtc(rg, r, 't', res, covers).do;
    assert(v(r1, tx(1400700)) === 'pay' && v(r1, tx(1400700, { confirmed: false, time: null })) === 'wait' && v(r1, null) === 'wait', 'LTC: dokładna kwota');
    assert(v(r1, tx(1400700, { time: at - 86_400_000 })) === 'reject', 'LTC: stara wpłata odrzucona');
    assert(v(r1, tx(1405500)) === 'reject' && v(r2, tx(1405500)) === 'pay', 'LTC: cudza wpłata odrzucona');
    assert(v(r1, tx(1400000)) === 'manual' && v(r1, tx(100), false) === 'reject' && v({ ...r1, ltcUnique: false }, tx(1400700)) === 'manual', 'LTC: niedokładna kwota → owner');
    r2.status = 'paid'; r2.txid = 't';
    assert(v(r1, tx(1400700)) === 'reject', 'LTC: użyty TXID');
    const ug = { rozliczenia: {} };
    for (let n = 0; n < 150; n++) ug.rozliczenia[n] = { ltc: uniqueLtc(ug, 0.014) };
    assert(new Set(Object.values(ug.rozliczenia).map((x) => x.ltc)).size === 150, 'LTC: unikalne końcówki');
    const q1 = { id: '1', address: A, at, amount: 5, ltc: 0.02895, ltcOld: [0.028715], ltcUnique: true, status: 'pending' };
    const q2 = { ...q1, id: '2', ltc: 0.02899, ltcOld: [0.028716] };
    const qg = { rozliczenia: { 1: q1, 2: q2 } };
    const qv = (r, sat) => judgeLtc(qg, r, 'q', tx(sat), true).do;
    assert(qv(q1, 2895000) === 'pay' && qv(q1, 2871500) === 'pay' && qv(q1, 2871600) === 'reject' && qv(q1, 2899000) === 'reject', 'LTC: po przeliczeniu kursu ważna też poprzednia kwota');
  }
  {
    const m = (ago, pings) => ({ at: now - ago, pings });
    assert(spamReason([m(8000, 2), m(4000, 2), m(0, 2)], now) === 'ping', 'antyspam: pingi po 2 osoby');
    assert(!spamReason([m(8000, 1), m(4000, 1), m(0, 1)], now) && !spamReason([m(4000, 2), m(0, 9)], now) && !spamReason([m(12000, 2), m(4000, 2), m(0, 2)], now), 'antyspam: pojedyncze pingi są ok');
    const six = Array.from({ length: 6 }, (_, n) => m((5 - n) * 1300, 0));
    assert(spamReason(six, now) === 'flood' && !spamReason(six, now, true) && !spamReason(six.slice(1), now), 'antyspam: zalewanie');
    antyspamView(g, '1', 'ping', true).toJSON(); antyspamView(g, '1', 'flood', false).toJSON();
    const inv = (t) => { const f = findInvites(t); return f.sites[0] ?? f.sure[0] ?? null; };
    for (const t of ['discord.gg/AbC12', 'https://discord.com/invite/AbC12', 'https://canary.discordapp.com/invite/AbC12', 'DISCORD . GG / AbC12', 'discord(dot)gg/AbC12', 'discord dot gg/AbC12',
      '[klik](https://discord.gg/AbC12)', '||discord.gg/||AbC12', 'dis\u200bcord.gg/AbC12', 'dіsсоrd.gg/AbC12', 'discord%2Egg/AbC12', '𝐝𝐢𝐬𝐜𝐨𝐫𝐝.gg/AbC12', 'discord.gg\\AbC12', 'wbijaj .gg/AbC12', 'd i s c o r d . g g / A b C 1 2',
      'https://discord.gg/invite/AbC12', 'discord://-/invite/AbC12', '**discord**.gg/AbC12']) assert(inv(t) === 'AbC12', `antylink: ${t} → ${inv(t)}`);
    assert(inv('dsc.gg/abc') && inv('https://disboard.org/server/123') && inv('https://top.gg/servers/123'), 'antylink: inne strony');
    for (const t of ['siema co tam', 'gg wp', 'discord.com/channels/1/2', 'mam 10k/20k', 'https://www.op.gg/summoners', 'ile za 50 zł?', 'discord jest spoko', 'gg/wp']) assert(!inv(t) && !findInvites(t).weak.length, `antylink: „${t}” jest ok`);
    antylinkLogView(g, { id: '1', username: 'x' }, '2', { link: 'discord.gg/x', name: 'Serwer' }, null).toJSON();
    for (const reason of ['ping', 'flood']) antyspamLogView(g, { user: { id: '1', username: 'x' }, channelId: '2', reason, list: six, removed: 6, until: now, error: reason === 'ping' ? null : 'x' }).toJSON();
  }
  {
    const link = VERIFY_LINKS['1389316452305211444'];
    const has = (v, t) => JSON.stringify(v.toJSON()).includes(t);
    store.set('1389316452305211444', g);
    assert(verifyLinkOf(g) === link && link.length <= 512 && has(weryfikacjaView(g), link) && !has(weryfikacjaView(g), 'weryf:go'), 'weryfikacja linkiem');
    store.delete('1389316452305211444');
    assert(has(weryfikacjaView(g), 'weryf:go'), 'weryfikacja: inny serwer ma zwykły przycisk');
  }
  for (const n of [1, 30, 60, 150]) {
    const rs = Array.from({ length: n * 2 }, (_, k) => ({ id: `r${k}`, batchId: k < n ? 'b1' : 'b2', guildId: '1', sellerId: `1${String(k % n).padStart(18, '0')}`, amount: k < n ? 1234.56 + k : 5, status: k < n && k % 3 === 0 ? 'paid' : 'pending', at: now + k, dm: false }));
    const rg = { ...g, rozliczenia: Object.fromEntries(rs.map((x) => [x.id, x])) };
    const plan = planRepair(rg);
    const size = (v) => { let t = 0; JSON.stringify(v.toJSON(), (k, x) => { if (k === 'content') t += x.length; return x; }); return t; };
    const list = rozliczeniaListView(rg, { ids: rs.slice(0, n).map((x) => x.id), at: now, address: 'x'.repeat(60), guildId: '1', id: 'b1' });
    const people = repairPeopleViews(rg, plan);
    for (const v of [list, repairView(rg, '1', plan), ...people]) assert(size(v) <= 4000, `rozliczenia: ${n} osób mieści się w wiadomości (${size(v)})`);
    assert(new Set(JSON.stringify(people.map((v) => v.toJSON())).match(/<@\d+>/g)).size === n && plan.rows.every((x) => x.keep.amount > 1000 && x.cancel.length === 1), `naprawa: ${n} osób, wszyscy pokazani`);
    if (n <= 60) assert(new Set(JSON.stringify(list.toJSON()).match(/<@\d+>/g)).size === n, `lista: ${n} osób, wszyscy pokazani`);
  }
  assert(Object.keys(PANELS).length === 17, '/panel: 17 typów');
  { let t = 0; JSON.stringify(zaproszeniaInfoView(g).toJSON(), (k, x) => { if (k === 'content') t += x.length; return x; }); assert(t < 4000, `panel zaproszeń mieści się w wiadomości (${t})`); }
  calcModal(g, 'receive').toJSON(); calcModal(g, 'send').toJSON(); cennikEditModal(ls).toJSON(); cennikEditModal(ls, true).toJSON();
  console.log(`✅ Logika zaproszeń, ${views.length} paneli i ${commands.size} komend przeszło sprawdzenie. ${bannerReport()}.`);
}

if (process.argv.includes('--check')) { selfTest(); process.exit(0); }

const configFile = join(__dirname, 'config.json');
const fileConfig = existsSync(configFile) ? JSON.parse(readFileSync(configFile, 'utf8')) : {};
const DISCORD_TOKEN = process.env.DISCORD_TOKEN || fileConfig.token;
const GUILD_ID = process.env.GUILD_ID || fileConfig.guildId;
if (!DISCORD_TOKEN || DISCORD_TOKEN === 'TUTAJ_WKLEJ_TOKEN') {
  console.error('Brak tokena. Wpisz go w config.json w polu "token" (albo ustaw DISCORD_TOKEN w .env).');
  process.exit(1);
}

start();
