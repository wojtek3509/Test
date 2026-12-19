// Water Shop™ Bot: powitania, zaproszenia, konkursy i „Czy legit” (Components V2).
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
  MessageFlags,
  PermissionFlagsBits,
  REST,
  Routes,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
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
      czyLegit: { channelId: null, messageId: null }, // panel „Czy legit” (nowy albo podpięty stary)
    },
    invites: {}, // userId -> { regular, left, fake, bonus }
    joins: {},   // memberId -> { inviterId, vanity, code, fake, left, at, accountAt }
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
const footerText = () => `-# ${brand.titleEmoji} © ${new Date().getFullYear()} ${brand.name}`;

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

function panel({ title: t, emoji, big = false, blocks = [], g = null, banner = null, rows = [] }) {
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  if (t) c.addTextDisplayComponents((x) => x.setContent(title(t, emoji, big)));
  for (const b of blocks) {
    const text = blockText(b);
    if (text) c.addTextDisplayComponents((x) => x.setContent(text));
  }
  if (banner) addBanner(c, g, banner);
  for (const r of rows) if (r?.length) c.addActionRowComponents((ar) => ar.setComponents(...r));
  addSeparators(c);
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent(footerText()));
  return c;
}

const notice = (text) => new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents((t) => t.setContent(text));
const ok = (text) => notice(`### ${emojis.yes} × ${text}`);
const fail = (text) => notice(`### ${emojis.no} × ${text}`);


// ─── Banery (folder banery/ obok index.js) ─────────────────────────────
// Pliki: witamy.png, zaproszenia.png, konkurs.png, czy-legit.png (też .jpg/.webp/.gif).

const bannerDir = join(__dirname, 'banery');
const BANNER_KEYS = ['witamy', 'zaproszenia', 'konkurs', 'czy-legit'];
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
    .addSubcommand((s) => s.setName('panel').setDescription('Wyślij nowy panel (bot doda reakcje)')
      .addChannelOption((o) => o.setName('channel').setDescription('Kanał (domyślnie ten)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('podepnij').setDescription('Podepnij istniejącą wiadomość (np. stary panel z reakcjami)')
      .addStringOption((o) => o.setName('message').setDescription('Link do wiadomości albo jej ID (ID: z kanału, na którym wpisujesz)').setRequired(true)))
    .addSubcommand((s) => s.setName('pokaz').setDescription('Ile jest reakcji TAK')),
  async (i) => {
    const sub = i.options.getSubcommand();
    const g = guild(i.guildId);
    if (sub === 'panel') {
      const channel = i.options.getChannel('channel') ?? i.channel;
      const msg = await channel.send(v2(czyLegitView(g)));
      updateGuild(i.guildId, (x) => { x.settings.czyLegit = { channelId: channel.id, messageId: msg.id }; });
      await addCzyLegitReactions(msg);
      return replyV2(i, ok(`Panel „Czy legit” wysłany: ${msg.url}`));
    }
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
    if (!msg) return replyV2(i, fail('Brak panelu — `/czylegit panel` albo `/czylegit podepnij`.'));
    return replyV2(i, ok(`Reakcje TAK: **${czyLegitCount(msg)}** — ${msg.url}`));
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
    guild(dg.id); // wczytuje bazę serwera (konkursy kończą się też po restarcie)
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

  // Panele: walidacja w discord.js i limit 4000 znaków.
  const fakeGuild = { id: '1', memberCount: 123, vanityURLCode: null };
  const fakeUser = { id: 'b', username: 'tester', tag: 'tester', createdTimestamp: young, toString: () => '<@b>' };
  const member = { id: 'b', user: fakeUser, guild: fakeGuild, toString: () => '<@b>' };
  const views = [
    welcomeView(member, g), inviteJoinView(member, g, { inviterId: 'X' }),
    konkursView(konkurs, g), konkursView(konkursEnd, g), konkursParticipantsView(konkursEnd, g), czyLegitView(g), czyLegitDmView(g, now + CZY_LEGIT_TIMEOUT),
    invitesView(fakeUser, g), invitesRanking(g), settingsView(g), ok('test'), fail('test'),
  ];
  for (const v of views) {
    const json = v.toJSON();
    const chars = JSON.stringify(json).match(/"content":"((?:[^"\\]|\\.)*)"/g)?.join('').length ?? 0;
    assert(chars <= 4000, `panel w limicie 4000 znaków (${chars})`);
  }
  for (const cmd of commands.values()) cmd.data.toJSON();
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
