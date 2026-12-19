// Water Shop™ Bot: powitania, zaproszenia, konkursy, „Czy legit”, cenniki i kalkulator walut (Components V2).
// Zaproszenie liczy się tylko wtedy, gdy konto osoby, która weszła, ma więcej niż miesiąc (30 dni).
// Uruchomienie: npm install && node index.js      (sprawdzenie offline: node index.js --check)
import 'dotenv/config';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  Partials,
  ComponentType,
  ContainerBuilder,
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
} from 'discord.js';


// ═══ KONFIGURACJA MARKI ════════════════════════════════════════════════

const brand = {
  name: 'Water Shop™',
  titleEmoji: '🌊',
  vanityFallback: 'watershop',
};

// Emoji w panelach. Własne emoji wpisujesz jako '<:nazwa:id>' (animowane: '<a:nazwa:id>');
// bot musi być na serwerze z tym emoji. W tytułach (blok kodu) działają tylko zwykłe emoji.
const emojis = {
  // Emotki Water Shop™
  arrow: '<a:watershopARROWBLUE:1478121224277197005>',   // fala — przed wierszami
  tak: '<a:watershopCHECKMARK:1436422962680168622>',      // Czy legit — TAK
  nie: '<a:watershopNIE:1479587846221463754>',            // Czy legit — NIE (przerwa 3 dni)
  // Zwykłe (do podmiany, gdy będą kolejne emotki Water Shop™)
  hello: '👋',
  alert: '⚠️',
  rules: '📜',
  heart: '💙',
  drop: '💧',
  mail: '📩',
  search: '🔎',
  calendar: '📅',
  no: '❌',
  yes: '✅',
  door: '🚪',
  person: '👤',
  gift: '🎁',
  trophy: '🏆',
  timer: '⏰',
  people: '👥',
  pin: '📌',
  confetti: '🎉',
  list: '📋',
  crown: '👑',
};

// Pasek po lewej we wszystkich panelach — wodny niebieski.
const ACCENT = 0x2fa8ff;

// Minimalny wiek konta (w dniach), żeby zaproszenie się liczyło. Zmienisz: /zaproszenia-admin min-wiek.
const DEFAULT_MIN_ACCOUNT_DAYS = 30;
const DAY_MS = 86_400_000;


// ═══ BAZA DANYCH (data/serwery/<ID serwera>.json) ═══════════════════════

const __dirname = dirname(fileURLToPath(import.meta.url));
const guildsDir = join(__dirname, 'data', 'serwery');
const store = new Map();

const emptyInvites = () => ({ regular: 0, left: 0, fake: 0, bonus: 0 });
// Fałszywe (za młode konta) nie wchodzą do „regular”, więc nie są odejmowane drugi raz.
const inviteTotal = (s) => (s ? s.regular - s.left + s.bonus : 0);

function defaultGuild() {
  return {
    settings: {
      welcomeChannelId: null, invitesChannelId: null,
      rulesChannelId: null, rulesUrl: null, autoroleId: null,
      minAccountDays: DEFAULT_MIN_ACCOUNT_DAYS,
      ownerRoleIds: [], verifyRoleId: null,
      czyLegit: { channelId: null, messageId: null }, // panel „Czy legit” (nowy albo podpięty stary)
    },
    invites: {}, // userId -> { regular, left, fake, bonus }
    joins: {},   // memberId -> { inviterId, vanity, code, fake, left, at, accountAt }
    cenniki: {},  // key -> { key, name, rate, rate50, unit, panel: { channelId, messageId } }
    konkursy: {}, // messageId -> { prize, liczba, wymagania, endsAt, participants, winners, by, channelId, ended, endedAt }
  };
}

function guild(id) {
  if (store.has(id)) return store.get(id);
  const g = defaultGuild();
  const file = join(guildsDir, `${id}.json`);
  if (existsSync(file)) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      Object.assign(g.settings, saved.settings ?? {});
      g.settings.czyLegit ??= { channelId: null, messageId: null };
      g.invites = saved.invites ?? {};
      g.joins = saved.joins ?? {};
      g.konkursy = saved.konkursy ?? {};
      g.cenniki = saved.cenniki ?? {};
    } catch (e) {
      console.error(`⚠️ Baza: uszkodzony plik ${file} (${e.message}) — zostawiam go, zaczynam od pustej bazy w pamięci.`);
      g.readOnly = true;
    }
  }
  store.set(id, g);
  return g;
}

function saveGuild(id) {
  const g = store.get(id);
  if (!g || g.readOnly || process.argv.includes('--check')) return;
  mkdirSync(guildsDir, { recursive: true });
  const file = join(guildsDir, `${id}.json`);
  const tmp = `${file}.tmp`;
  const { readOnly, ...data } = g;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, file);
}

function updateGuild(id, fn) { const g = guild(id); fn(g); saveGuild(id); return g; }


// ═══ LOGIKA ZAPROSZEŃ ══════════════════════════════════════════════════

const accountAgeDays = (createdAt, now = Date.now()) => (now - createdAt) / DAY_MS;

/** Cofa to, co poprzednie wejście tej osoby dodało zapraszającemu (ponowne wejście nie nabija licznika). */
function undoJoin(g, memberId) {
  const old = g.joins[memberId];
  if (!old?.inviterId || old.inviterId === memberId) return;
  const st = g.invites[old.inviterId];
  if (!st) return;
  if (old.fake) st.fake = Math.max(0, st.fake - 1);
  else {
    st.regular = Math.max(0, st.regular - 1);
    if (old.left) st.left = Math.max(0, st.left - 1);
  }
}

/**
 * Zapisuje wejście. found = { inviterId?, code?, vanity?, unknown? }.
 * Konto młodsze niż minAccountDays → zaproszenie „za młode konto” (nie liczy się).
 */
function applyJoin(g, memberId, found, accountCreatedAt, now = Date.now()) {
  undoJoin(g, memberId);
  const minDays = g.settings.minAccountDays ?? DEFAULT_MIN_ACCOUNT_DAYS;
  const fake = accountAgeDays(accountCreatedAt, now) < minDays;
  const inviterId = found.inviterId && found.inviterId !== memberId ? found.inviterId : null;
  g.joins[memberId] = {
    inviterId, vanity: Boolean(found.vanity), code: found.code ?? null,
    fake, left: false, at: now, accountAt: accountCreatedAt,
  };
  if (inviterId) {
    const st = (g.invites[inviterId] ??= emptyInvites());
    if (fake) st.fake++; else st.regular++;
  }
  return g.joins[memberId];
}

/** Wyjście: zaproszenie, które się liczyło, przechodzi do „wyszło”. */
function applyLeave(g, memberId) {
  const entry = g.joins[memberId];
  if (!entry || entry.left) return entry ?? null;
  entry.left = true;
  if (entry.inviterId && !entry.fake) (g.invites[entry.inviterId] ??= emptyInvites()).left++;
  return entry;
}

/** Ostatnie osoby zaproszone przez użytkownika. */
function invitedBy(g, inviterId, limit = 10) {
  return Object.entries(g.joins)
    .filter(([, e]) => e.inviterId === inviterId)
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
// Pliki: witamy.png, zaproszenia.png, konkurs.png, czy-legit.png, cenniki.png, kalkulator.png, regulamin.png, weryfikacja.png (też .jpg/.webp/.gif).

const bannerDir = join(__dirname, 'banery');
const BANNER_KEYS = ['witamy', 'zaproszenia', 'konkurs', 'czy-legit', 'cenniki', 'kalkulator', 'regulamin', 'weryfikacja'];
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

/** Log na kanale zaproszeń: kto wszedł, czyj link, czy się liczy. */
function inviteJoinView(member, g, found) {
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
      entry?.inviterId && entry.fake
        ? `-# ${emojis.no} Konto ma mniej niż ${daysPl(minDays)} — zaproszenie się nie liczy.`
        : null,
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

const TOP_LIMIT = 25;
function invitesRanking(g) {
  const medals = ['🥇', '🥈', '🥉'];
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
const isStaff = (member) => member.permissions.has(PermissionFlagsBits.ManageMessages) || member.permissions.has(PermissionFlagsBits.Administrator);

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
function receiveFor(c, pln) {
  const rate = pln >= PROG_50 ? rate50Of(c) : c.rate;
  return { amount: pln * rate, rate, plus50: pln >= PROG_50 && rate50Of(c) !== c.rate };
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
const isOwner = (member, g) => member.guild?.ownerId === member.id
  || (g.settings.ownerRoleIds ?? []).some((r) => member.roles?.cache?.has(r));

const EXAMPLE_PLN = [10, 20, 50, 100];

function cennikView(c, g) {
  const unit = c.unit ? ` ${c.unit}` : '';
  const bonus = c.rate50 > c.rate ? Math.round((c.rate50 / c.rate - 1) * 1000) / 10 : 0;
  const examples = EXAMPLE_PLN.map((pln) => {
    const r = receiveFor(c, pln);
    return `> ${r.plus50 ? '💎' : '💧'} ${code(`${pln} PLN`)} ${emojis.arrow} **${fmtShort(r.amount)}${unit}**`;
  });
  return panel({
    title: `Cennik ${c.name}`, g, banner: 'cenniki', bannerLast: true, footerExtra: `cennik ${c.name.toLowerCase()}`,
    blocks: [
      [
        `> ${emojis.arrow} **Tryb:** ${c.name}`,
        `> ${emojis.arrow} **Za 1 PLN otrzymasz:** ${code(`${rateText(c)}${unit}`)}`,
        `> ${emojis.arrow} **Za 1 PLN w zakupach od ${PROG_50} PLN:** ${code(`${rate50Text(c)}${unit}`)}${bonus ? ` · **+${String(bonus).replace('.', ',')}% więcej** 💎` : ''}`,
      ],
      [`**${emojis.gift} Ile dostaniesz:**`, ...examples],
      `-# ${emojis.arrow} Dokładnie policzysz przyciskiem poniżej — wynik widzisz tylko Ty. Cennik czyta też kalkulator walut.${c.updatedAt ? ` Aktualizacja: ${ts(c.updatedAt, 'R')}.` : ''}`,
    ],
    rows: [
      [
        new ButtonBuilder().setCustomId(`calc:quick:receive:${c.key}`).setLabel('Ile otrzymam?').setEmoji(emojis.arrow).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`calc:quick:send:${c.key}`).setLabel('Ile muszę dać?').setEmoji(emojis.arrow).setStyle(ButtonStyle.Secondary),
      ],
      [
        new ButtonBuilder().setCustomId(`cennik:edit:${c.key}`).setLabel('Zmień cennik').setEmoji('🛍️').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`cennik:plus50:${c.key}`).setLabel(`Stawka ${PROG_50}+`).setEmoji('💵').setStyle(ButtonStyle.Secondary),
      ],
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
        `> 💸 × **Musisz dać:** ${code(fmtPln(p.pln))}`,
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
      `> 💸 × **Otrzymasz:** ${code(fmtGame(r.amount, unit))}`,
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
  { id: 'ogolny', emoji: '📘', title: '1. Regulamin ogólny', body: [
    '**1.1** Dołączając na serwer akceptujesz regulamin ogólny.',
    '**1.2** Dokonując zakupu akceptujesz regulamin zamówień oraz regulamin płatności.',
    '**1.3** Nieznajomość regulaminu nie zwalnia użytkownika z obowiązku jego przestrzegania.',
    '**1.4** Regulamin może ulec zmianie w każdej chwili.',
    '**1.5** Zachowuj kulturę osobistą i szanuj innych użytkowników serwera.',
    '**1.6** Wszelkie formy obrażania, hejtowania czy nieodpowiedniego zachowania będą karane.',
    '**1.7** Staraj się pisać zgodnie z zasadami ortografii i gramatyki języka polskiego.',
    '**1.8** Zakaz reklamowania swoich usług w jakikolwiek sposób.',
  ] },
  { id: 'zamowienia', emoji: '📦', title: '2. Regulamin zamówień', body: [
    '**2.1** Po wysłaniu pieniędzy nie ma możliwości otrzymania zwrotu.',
    '**2.2** Nie odpowiadamy za to, jeżeli po zakupie lub wymianie dostaniesz bana.',
    '**2.3** Nie odpowiadamy za wysłanie kodu PSC przed przejęciem ticketu.',
    '**2.4** Zostawienie legit checka po zakupie jest obowiązkowe.',
    '**2.5** W przypadku braku jakiejkolwiek pisemnej komunikacji ze strony klienta przez 3 dni, sprzedający zastrzega sobie prawo do uznania zamówienia za anulowane.',
  ] },
  { id: 'platnosci', emoji: '💳', title: '3. Regulamin płatności', body: [
    '**3.1** Płatności i prowizje zobaczysz na kanale prowizji.',
    '**3.2** W przypadku płatności PayPal wymagamy opcji Rodzina i Znajomi **[F&F]**.',
    '**3.3** W przypadku płatności kodem paysafecard wymagamy paragonu potwierdzającego zakup.',
    '**3.4** Próby oszustwa lub płacenie kradzionymi pieniędzmi = brak produktu lub ban.',
    '**3.5** W przypadku wysłania pieniędzy na zły numer lub adres nie zwracamy środków.',
  ] },
  { id: 'zasady', emoji: '📋', title: '4. Zasady korzystania z serwera', body: [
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
  { id: 'ubezpieczenia', emoji: '🛡️', title: '5. Ubezpieczenia', body: [
    '**5.1** Przy zakupie posiadasz pełne ubezpieczenie do wysokości limitu realizatora przypisanego przy jego nicku.',
    '',
    '» Zgłoszenie w sprawie ubezpieczenia musisz utworzyć w ciągu **24 godzin**.',
    '» Maksymalna kwota ubezpieczenia: **300 PLN**.',
    '',
    '⚠️ **NIE UBEZPIECZAMY TRANSAKCJI WYKONANYCH W WIADOMOŚCIACH PRYWATNYCH.**',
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
        .addOptions(REGULAMIN.map((s) => ({ label: s.title, value: s.id, emoji: s.emoji }))),
    ]],
  });
}

function regulaminSectionView(g, s) {
  // Zasady (4) są dłuższe — dzielimy na dwa bloki, żeby czytało się lepiej.
  const lines = s.body.map(regulaminLine);
  const half = s.id === 'zasady' ? Math.ceil(lines.length / 2) : lines.length;
  return panel({
    title: s.title, g,
    blocks: [lines.slice(0, half), lines.slice(half)].filter((b) => b.length),
  });
}


// ─── Weryfikacja (przycisk = rola) ─────────────────────────────────────

function weryfikacjaView(g) {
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


// ─── /panel — wysyłanie paneli ─────────────────────────────────────────

const PANELS = {
  regulamin: { name: 'Regulamin', view: regulaminView },
  weryfikacja: { name: 'Weryfikacja', view: weryfikacjaView },
  kalkulator: { name: 'Kalkulator walut', view: kalkulatorView },
  czylegit: { name: 'Czy legit', view: czyLegitView },
  cenniki: { name: 'Cenniki (wszystkie tryby)', view: (g) => cennikListView(g) },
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
      return replyV2(i, invitesView(user, updateGuild(i.guildId, (x) => { (x.invites[user.id] ??= emptyInvites()).bonus += amount; })));
    }
    if (sub === 'reset') {
      updateGuild(i.guildId, (x) => { if (user) x.invites[user.id] = emptyInvites(); else x.invites = {}; });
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
      if (!g.cenniki[key] && Object.keys(g.cenniki).length >= MAX_CENNIKI) return replyV2(i, fail(`Najwyżej ${MAX_CENNIKI} cenników (limit listy w kalkulatorze).`));
      const c = { key, name, rate, rateText: i.options.getString('stawka').trim().slice(0, 20), rate50, rate50Text: rate50 ? s50.trim().slice(0, 20) : null, unit: i.options.getString('jednostka')?.trim() || null, updatedAt: Date.now(), panel: g.cenniki[key]?.panel ?? null };
      const msg = await channel.send(v2(cennikView(c, g)));
      updateGuild(i.guildId, (x) => { x.cenniki[key] = { ...c, panel: { channelId: channel.id, messageId: msg.id } }; });
      return replyV2(i, ok(`Cennik **${name}** gotowy: ${msg.url}`));
    }
    const key = i.options.getString('nazwa');
    const c = g.cenniki[key] ?? Object.values(g.cenniki).find((x) => x.name.toLowerCase() === key.toLowerCase());
    if (!c) return replyV2(i, fail('Nie ma takiego trybu — `/cennik lista`.'));
    if (sub === 'usun') {
      updateGuild(i.guildId, (x) => { delete x.cenniki[c.key]; });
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
    if (typ === 'weryfikacja' && !g.settings.verifyRoleId) return replyV2(i, fail('Najpierw ustaw rolę: `/ustawienia weryfikacja rola:@Zweryfikowany`.'));
    if (typ === 'kalkulator' && !Object.keys(g.cenniki).length) return replyV2(i, fail('Najpierw dodaj cennik: `/cennik dodaj`.'));
    const msg = await channel.send(v2(PANELS[typ].view(g), { allowedMentions: { parse: [] } }));
    if (typ === 'czylegit') {
      updateGuild(i.guildId, (x) => { x.settings.czyLegit = { channelId: channel.id, messageId: msg.id }; });
      await addCzyLegitReactions(msg);
    }
    return replyV2(i, ok(`Panel **${PANELS[typ].name}** wysłany: ${msg.url}`));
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
    .addSubcommand((s) => s.setName('pokaz').setDescription('Wszystkie ustawienia')),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'pokaz') return replyV2(i, settingsView(guild(i.guildId)));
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

async function handleInteraction(i) {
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
  if (!ch) return console.warn(`${what}: kanał ${channelId} nie istnieje albo bot go nie widzi.`);
  await ch.send(payload).catch((e) => console.error(`${what} nie wysłane:`, e.message));
}

async function onMemberAdd(member) {
  if (member.user.bot || isRepeatedJoin(member)) return;
  const found = await findUsedInvite(member.guild);
  const g = updateGuild(member.guild.id, (x) => applyJoin(x, member.id, found, member.user.createdTimestamp));
  const entry = g.joins[member.id];
  console.log(`➕ ${member.user.tag}: ${found.vanity ? 'vanity' : entry.inviterId ? `zaprosił ${entry.inviterId}${entry.fake ? ' (za młode konto — nie liczy się)' : ''}` : 'nieznane zaproszenie'}`);

  if (g.settings.autoroleId) await member.roles.add(g.settings.autoroleId, 'Autorola').catch((e) => console.error('Autorola:', e.message));
  await sendTo(member.guild, g.settings.welcomeChannelId,
    v2(welcomeView(member, g), { content: `<@${member.id}>`, allowedMentions: { users: [member.id] } }), 'Powitanie');
  await sendTo(member.guild, g.settings.invitesChannelId,
    v2(inviteJoinView(member, g, found), { allowedMentions: { parse: [] } }), 'Info o zaproszeniu');
}

async function onMemberRemove(member) {
  if (member.user.bot) return;
  // Bez pożegnań — wyjście tylko odejmuje zaproszenie.
  updateGuild(member.guild.id, (x) => applyLeave(x, member.id));
}


// ═══ START ══════════════════════════════════════════════════════════════

const inviteUrl = (id) => `https://discord.com/oauth2/authorize?client_id=${id}&permissions=8&scope=bot+applications.commands`;

async function onReady(c) {
  console.log(`✅ Zalogowano jako ${c.user.tag}`);
  console.log(`🔗 Link zaproszenia bota: ${inviteUrl(c.user.id)}`);
  console.log(`🏠 Serwery: ${c.guilds.cache.map((x) => `${x.name} (${x.id})`).join(', ') || 'brak — zaproś bota linkiem powyżej'}`);
  console.log(`🖼️ ${bannerReport()}`);
  for (const dg of c.guilds.cache.values()) {
    const gd = guild(dg.id); // wczytuje bazę serwera (konkursy kończą się też po restarcie)
    for (const cc of Object.values(gd.cenniki)) await refreshCennikPanel(dg, gd, cc); // nowy wygląd na starych panelach
    if (!(await cacheInvites(dg))) console.warn(`⚠️ ${dg.name}: bot nie ma uprawnienia „Zarządzanie serwerem” — nie policzy zaproszeń.`);
  }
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
}

function start() {
  process.on('unhandledRejection', (e) => console.error('Nieobsłużony błąd:', e?.message ?? e));
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildInvites, GatewayIntentBits.GuildMessageReactions],
    // Partials: reakcje na starszych wiadomościach (np. podpiętym panelu sprzed restartu).
    partials: [Partials.Message, Partials.Reaction, Partials.User],
  });
  client.on(Events.MessageReactionAdd, (r, u) => onCzyLegitReaction(r, u).catch((e) => console.error('Czy legit:', e.message)));
  client.once(Events.ClientReady, onReady);
  client.on(Events.InteractionCreate, handleInteraction);
  client.on(Events.GuildMemberAdd, (m) => onMemberAdd(m).catch(console.error));
  client.on(Events.GuildMemberRemove, (m) => onMemberRemove(m).catch(console.error));
  client.on(Events.InviteCreate, (inv) => inviteCache.get(inv.guild?.id)?.set(inv.code, { uses: inv.uses ?? 0, inviterId: inv.inviter?.id ?? null }));
  client.on(Events.InviteDelete, (inv) => {
    // Nie kasujemy od razu: jednorazowy link znika w chwili wejścia, a autor jest potrzebny w findUsedInvite.
    setTimeout(() => inviteCache.get(inv.guild?.id)?.delete(inv.code), 10_000);
  });
  client.on(Events.GuildCreate, (dg) => cacheInvites(dg).catch(() => {}));
  client.login(DISCORD_TOKEN).catch((err) => {
    if (err?.code === 4014 || /disallowed intents/i.test(String(err?.message))) {
      console.error('❌ Włącz „Server Members Intent” w Developer Portal → Bot. Bez tego powitania i zaproszenia nie działają.');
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
  assert(cv.includes('Cennik Anarchia Lifesteal') && cv.includes('`10.5k`') && cv.includes('`11k`') && JSON.stringify(cennikView({ ...ls, rateText: '10500', rate50Text: '11000' }, g).toJSON()).includes('`10500`') && cv.includes('cennik anarchia lifesteal') && cv.includes('cennik:plus50:anarchia-lifesteal') && cv.includes('calc:quick:receive:anarchia-lifesteal') && cv.includes('+4,8% więcej') && cv.includes('550k'), 'panel cennika');
  const rv = JSON.stringify(calcResultView(g, ls, 'receive', 20).toJSON());
  assert(rv.includes('210 000 (210k)') && rv.includes('550 000 (550k)'), 'wynik kalkulatora z podpowiedzią 50+');

  // Panele: walidacja w discord.js i limit 4000 znaków.
  const fakeGuild = { id: '1', memberCount: 123, vanityURLCode: null };
  const fakeUser = { id: 'b', username: 'tester', tag: 'tester', createdTimestamp: young, toString: () => '<@b>' };
  const member = { id: 'b', user: fakeUser, guild: fakeGuild, toString: () => '<@b>' };
  const views = [
    welcomeView(member, g), inviteJoinView(member, g, { inviterId: 'X' }),
    konkursView(konkurs, g), konkursView(konkursEnd, g), konkursParticipantsView(konkursEnd, g), czyLegitView(g), czyLegitDmView(g, now + CZY_LEGIT_TIMEOUT),
    cennikView(ls, g), cennikView(sky, g), cennikListView(g), kalkulatorView(g), regulaminView(g), weryfikacjaView(g), ...REGULAMIN.map((x) => regulaminSectionView(g, x)), calcResultView(g, ls, 'receive', 20), calcResultView(g, ls, 'receive', 60), calcResultView(g, sky, 'send', 200), calcResultView(g, ls, 'send', 500_000),
    invitesView(fakeUser, g), invitesRanking(g), settingsView(g), ok('test'), fail('test'),
  ];
  for (const v of views) {
    const json = v.toJSON();
    const chars = JSON.stringify(json).match(/"content":"((?:[^"\\]|\\.)*)"/g)?.join('').length ?? 0;
    assert(chars <= 4000, `panel w limicie 4000 znaków (${chars})`);
  }
  for (const cmd of commands.values()) cmd.data.toJSON();
  quickCalcModal(ls, 'send').toJSON();
  const owner = (id, roles = []) => ({ id, guild: { ownerId: 'O' }, roles: { cache: new Set(roles) } });
  g.settings.ownerRoleIds = ['R'];
  assert(isOwner(owner('O'), g) && isOwner(owner('x', ['R']), g) && !isOwner(owner('x', ['admin']), g), 'cenniki zmieniają tylko ownerzy');
  const regAll = REGULAMIN.map((x) => JSON.stringify(regulaminSectionView(g, x).toJSON())).join('');
  assert(!/MCBAZAR/.test(regAll) && regAll.includes('marce Water Shop™') && regAll.includes('300 PLN') && regAll.includes('[F&F]'), 'regulamin: treść, marka Water Shop™');
  assert(Object.keys(PANELS).length === 5, '/panel: 5 typów');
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
